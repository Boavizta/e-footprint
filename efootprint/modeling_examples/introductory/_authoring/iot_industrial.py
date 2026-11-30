# %% [markdown]
# # Model an Industrial IoT fleet
#
# Factory sensors measure machine data, upload readings to a shared server, and
# analysts inspect them through a dashboard. Build one site template, deploy it
# fifteen times, inspect fleet/cloud contributions and compare fewer uploads on a
# duplicate. This tutorial is independent of the web tutorial; all sizes below
# are illustrative assumptions, not a measured assessment.
#
# Install `efootprint` to run the plot-free source as ordinary Python. Boavizta
# server sizing normally queries its API; `efootprint[boaviztapi]` adds its
# offline fallback.
# [Open the interface](https://e-footprint.boavizta.org/example/iot_industrial/)
# after exporting your model.

# %% [markdown] {"tags": ["notebook-setup"]}
# Optional chart cells need `efootprint[viz]` and Jupyter/IPython.

# %%
from efootprint.abstract_modeling_classes.source_objects import SourceObject, SourceValue
from efootprint.builders.hardware.boavizta_cloud_server import BoaviztaCloudServer
from efootprint.builders.hardware.edge.edge_computer import EdgeComputer
from efootprint.builders.timeseries import (
    ExplainableHourlyQuantitiesFromFormInputs,
    ExplainableRecurrentQuantitiesFromConstant,
)
from efootprint.builders.usage.edge.recurrent_edge_process import RecurrentEdgeProcess
from efootprint.constants.countries import Countries
from efootprint.constants.sources import Sources
from efootprint.constants.units import u
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.edge.edge_storage import EdgeStorage
from efootprint.core.hardware.network import Network
from efootprint.core.hardware.server_base import ServerTypes
from efootprint.core.hardware.storage import Storage
from efootprint.core.system import System
from efootprint.core.usage.edge.edge_function import EdgeFunction
from efootprint.core.usage.edge.edge_usage_journey import EdgeUsageJourney
from efootprint.core.usage.edge.edge_usage_pattern import EdgeUsagePattern
from efootprint.core.usage.edge.recurrent_server_need import RecurrentServerNeed
from efootprint.core.usage.job import Job
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern

from efootprint.core.hardware.edge.edge_device_group import EdgeDeviceGroup
from efootprint.comparison.duplication import duplicate_system
from efootprint.core import attribution
from efootprint.core.lifecycle_phases import LifeCyclePhases
from efootprint.narrate import built
from pathlib import Path

built("executable-modeling-documentation#edge-tutorial:scenario")
output_dir = Path("iot_industrial_outputs")
include_calculated_values = False

# %% [markdown]
# ## Cloud work and dashboard journeys
#
# Each upload receives 30 kB and stores a 25 kB reading. Three dashboard steps
# open the view, load recent data and prepare a report. Per-call durations, CPU,
# RAM, transfers and storage changes are explicit below. The server starts with
# 500 GB stored. Shared jobs belong to one server rather than separate copies.

# %%
server_storage = Storage.from_defaults(
    "Sensor readings storage", base_storage_need=SourceValue(500 * u.GB_stored))
data_server = BoaviztaCloudServer.from_defaults(
    "Sensor data server", server_type=ServerTypes.on_premise(),
    provider=SourceObject("scaleway"),
    instance_type=SourceObject("ent1-l"),
    base_ram_consumption=SourceValue(4 * u.GB_ram),
    base_compute_consumption=SourceValue(0.25 * u.cpu_core),
    average_carbon_intensity=SourceValue(100 * u.g / u.kWh),
    storage=server_storage)

receive_sensor_data = Job(
    "Receive sensor upload", server=data_server,
    request_duration=SourceValue(200 * u.ms),
    compute_needed=SourceValue(0.05 * u.cpu_core),
    ram_needed=SourceValue(80 * u.MB_ram),
    data_transferred=SourceValue(30 * u.kB),
    data_stored=SourceValue(0 * u.kB_stored))
store_sensor_data = Job(
    "Store sensor reading", server=data_server,
    request_duration=SourceValue(250 * u.ms),
    compute_needed=SourceValue(0.08 * u.cpu_core),
    ram_needed=SourceValue(100 * u.MB_ram),
    data_transferred=SourceValue(8 * u.kB),
    data_stored=SourceValue(25 * u.kB_stored))

open_dashboard = Job(
    "Open analysis dashboard", server=data_server,
    request_duration=SourceValue(150 * u.ms),
    compute_needed=SourceValue(0.08 * u.cpu_core),
    ram_needed=SourceValue(120 * u.MB_ram),
    data_transferred=SourceValue(800 * u.kB),
    data_stored=SourceValue(0 * u.kB_stored))
load_recent_readings = Job(
    "Load recent sensor readings", server=data_server,
    request_duration=SourceValue(600 * u.ms),
    compute_needed=SourceValue(0.25 * u.cpu_core),
    ram_needed=SourceValue(300 * u.MB_ram),
    data_transferred=SourceValue(2 * u.MB),
    data_stored=SourceValue(0 * u.kB_stored))
run_daily_report = Job(
    "Prepare daily analysis report", server=data_server,
    request_duration=SourceValue(2 * u.s),
    compute_needed=SourceValue(0.5 * u.cpu_core),
    ram_needed=SourceValue(512 * u.MB_ram),
    data_transferred=SourceValue(1 * u.MB),
    data_stored=SourceValue(200 * u.kB_stored))

dashboard_steps = [
    UsageJourneyStep.from_defaults("Open the dashboard", jobs=[open_dashboard]),
    UsageJourneyStep.from_defaults("Review recent readings", jobs=[load_recent_readings]),
    UsageJourneyStep.from_defaults("Create a daily report", jobs=[run_daily_report]),
]
analyst_journey = UsageJourney("Analyst reviews sensor data", uj_steps=dashboard_steps)

# %% [markdown]
# ## One site contains fifty sensors
#
# An EdgeDeviceGroup is a composition template: fifty copies of one sensor design,
# without nested groups. One deployment below is one site. Fifteen site starts
# therefore retain the original fleet of 750 sensors. Group multiplicity scales
# both local resource needs and cloud upload volume; do not multiply either again.
#
# Two illustrative always-on processes each request one CPU core and 1 GB RAM, with
# zero net local writes. Each sensor keeps 2 GB locally. These are hypotheses to
# replace with measurements, not specifications of a particular sensor.

# %%
edge_storage = EdgeStorage.from_defaults(
    "Sensor local storage", base_storage_need=SourceValue(2 * u.GB_stored))
factory_sensor = EdgeComputer.from_defaults(
    "Factory sensor", storage=edge_storage,
    base_compute_consumption=SourceValue(0.02 * u.cpu_core))

site = EdgeDeviceGroup(
    "Factory site", edge_device_counts={factory_sensor: SourceValue(50 * u.dimensionless)})

# %% [markdown]
# ## Recurrent sensing and uploads
#
# Constant recurrent builders describe the same need in every typical-week hour.
# Each sensor uploads once per hour, all week, for its deployment's full lifetime.
# This is continuous demand, not one upload per site or one upload each week.
# The cloud server receives and stores each upload through the two jobs above.
# These compact inputs remain editable after importing JSON into the interface.

# %%
measure_machine_data = RecurrentEdgeProcess.from_defaults(
    "Measure temperature and vibration",
    edge_device=factory_sensor,
    recurrent_compute_needed=ExplainableRecurrentQuantitiesFromConstant(
        {"constant_value": 1, "constant_unit": "cpu_core"}, source=Sources.HYPOTHESIS),
    recurrent_ram_needed=ExplainableRecurrentQuantitiesFromConstant(
        {"constant_value": 1, "constant_unit": "GB_ram"}, source=Sources.HYPOTHESIS),
    recurrent_storage_needed=ExplainableRecurrentQuantitiesFromConstant(
        {"constant_value": 0, "constant_unit": "GB_stored"}, source=Sources.HYPOTHESIS))
keep_recent_readings = RecurrentEdgeProcess.from_defaults(
    "Keep recent readings on the sensor",
    edge_device=factory_sensor,
    recurrent_compute_needed=ExplainableRecurrentQuantitiesFromConstant(
        {"constant_value": 1, "constant_unit": "cpu_core"}, source=Sources.HYPOTHESIS),
    recurrent_ram_needed=ExplainableRecurrentQuantitiesFromConstant(
        {"constant_value": 1, "constant_unit": "GB_ram"}, source=Sources.HYPOTHESIS),
    recurrent_storage_needed=ExplainableRecurrentQuantitiesFromConstant(
        {"constant_value": 0, "constant_unit": "GB_stored"}, source=Sources.HYPOTHESIS))
upload_sensor_data = RecurrentServerNeed.from_defaults(
    "Upload sensor readings", edge_device=factory_sensor,
    recurrent_volume_per_edge_device=ExplainableRecurrentQuantitiesFromConstant(
        {"constant_value": 1, "constant_unit": "occurrence"}, source=Sources.HYPOTHESIS),
    jobs=[receive_sensor_data, store_sensor_data])

edge_function = EdgeFunction(
    "Sensor records and uploads readings",
    recurrent_edge_device_needs=[measure_machine_data, keep_recent_readings],
    recurrent_server_needs=[upload_sensor_data])
edge_usage_journey = EdgeUsageJourney.from_defaults(
    "Sensor working week", edge_functions=[edge_function])

# %% [markdown]
# ## Deployment and analyst demand
#
# Fifteen site starts are spread uniformly across the first 30-day month, with
# no growth. Every deployment remains active for six years; starts stop after the
# first month, but devices keep running. Dashboard demand covers three 365-day
# years, starting at 14,400 sessions per year and growing 5% annually. That builder
# spreads demand uniformly within each day and creates no working-hour peaks.
#
# The server is provisioned on premise using a Scaleway ent1-l hardware profile as
# a sizing proxy, with 100 g CO2-eq/kWh electricity. Server idle power retains its
# default zero assumption. Sensor electricity follows the French country mix.
#
# Custom hourly timeseries are supported, but their values cannot be edited
# manually in the interface; update those values in Python and re-export.

# %% {"tags": ["baseline-end"]}
laptop = Device.laptop()
network = Network.wifi_network()
france = Countries.FRANCE()

analyst_usage_pattern = UsagePattern(
    "Daily analyst sessions", {analyst_journey: SourceValue(1 * u.dimensionless)}, [laptop],
    network, france,
    ExplainableHourlyQuantitiesFromFormInputs({
        "start_date": "2025-01-01",
        "modeling_duration_value": 3,
        "modeling_duration_unit": "year",
        "initial_volume": 14400,
        "initial_volume_timespan": "year",
        "net_growth_rate_in_percentage": 5,
        "net_growth_rate_timespan": "year",
    }, source=Sources.USER_DATA))

edge_usage_pattern = EdgeUsagePattern(
    "Factory sites starting up",
    edge_usage_journeys=[edge_usage_journey],
    network=network,
    country=france,
    usage_span=SourceValue(6 * u.year),
    hourly_deployment_starts=ExplainableHourlyQuantitiesFromFormInputs({
        "start_date": "2025-01-01",
        "modeling_duration_value": 1,
        "modeling_duration_unit": "month",
        "initial_volume": 15,
        "initial_volume_timespan": "month",
        "net_growth_rate_in_percentage": 0,
        "net_growth_rate_timespan": "month",
    }, source=Sources.USER_DATA))

system = System(
    "Factory sensors and analysis system",
    [analyst_usage_pattern],
    edge_usage_patterns=[edge_usage_pattern])


# %% [markdown]
# ## Inspect numerical results
#
# The period total includes the fleet's six-year activity and the three-year
# analyst projection. It is not a three-year fleet assessment. Start with totals
# and each pattern's attributed contribution before refining assumptions. These
# numerical results and the comparison remain available without plotting.

# %%
print("Period total:", system.total_footprint.sum().display_quantity)
print("Sensors per site:", factory_sensor.total_nb_of_units.display_quantity)
print("Site starts:", edge_usage_pattern.hourly_deployment_starts.sum().display_quantity)
for pattern in (edge_usage_pattern, analyst_usage_pattern):
    total = sum(attribution.attributed_footprint(pattern, phase) for phase in LifeCyclePhases)
    print(pattern.name, total.sum().display_quantity)

# %% [markdown] {"tags": ["plot"]}
# ## Follow fleet and cloud attribution
#
# Read from physical devices, server, storage and network toward the sensing and
# analyst activities. The always-on sensors and six-year upload workload differ
# from the three-year dashboard demand. Hover the flows to identify the largest
# contributions under these assumptions before deciding what to refine.
# Successive columns allocate the same period footprint; never add their totals.
# From left to right they show the system total, lifecycle phase, country, usage
# pattern, journey, step or edge function, recurrent need, job or component need,
# object category, edge device, then physical hardware/components. Hover nodes
# to read full object names, amounts and percentages. Open the generated chart
# file for a wider view.

# %% {"tags": ["plot"]}
built("executable-modeling-documentation#edge-tutorial:impact-analysis")
from IPython.display import IFrame, display
from efootprint.utils.impact_repartition import ImpactRepartitionSankey

ImpactRepartitionSankey(system, display_column_information=False).figure(
    filename="iot_sankey.html", height=900, width=1800)
display(IFrame("iot_sankey.html", width="100%", height=950))

# %% [markdown] {"tags": ["plot"]}
# ## Inspect site relationships
#
# The site groups fifty sensor copies. Recurring processes use their CPU, RAM and
# storage; the upload need connects the sensor to cloud jobs on the data server.
# Edges describe relationships, not emissions. This view hides country, network,
# dashboard patterns and internal component objects to focus on site composition
# and the edge-to-cloud connection. The usage and composition roots share the
# same sensor node. Hidden objects still contribute to the model.

# %% {"tags": ["plot"]}
built("executable-modeling-documentation#edge-tutorial:site-relationships")
from efootprint.utils.object_relationships_graphs import build_object_relationships_graph

hidden_classes = ["System", "Country", "Network", "Storage", "Device", "UsagePattern",
                  "EdgeComponent", "RecurrentEdgeComponentNeed"]
site_graph = build_object_relationships_graph(
    edge_usage_pattern, classes_to_ignore=hidden_classes, notebook=True, width="100%", height="600px")
build_object_relationships_graph(site, input_graph=site_graph, classes_to_ignore=hidden_classes)
site_graph.write_html("iot_relationships.html", notebook=True)
display(IFrame("iot_relationships.html", width="100%", height=650))

# %% [markdown] {"tags": ["plot"]}
# ## Read hourly and cumulative fleet footprints
#
# This use-phase attribution includes sensor electricity, uploads and the cloud
# work allocated to the edge pattern, excluding analyst activity and manufacturing.
# The first curve is the footprint in each hourly bin; the second accumulates it
# since the start. Axes use a suitable mass unit of CO2-eq. The first-month rollout
# raises the active fleet; each cohort then operates for six years before stopping.
# A rising cumulative curve alone does not mean hourly impact is increasing.
# The dashboard ends after three years and is outside these fleet-only curves.

# %% {"tags": ["plot"]}
built("executable-modeling-documentation#edge-tutorial:fleet-timeline")
fleet_use = attribution.attributed_footprint(edge_usage_pattern, LifeCyclePhases.USE)
fleet_use.plot(filepath="iot_hourly_use.png", plt_show=True)
fleet_use.plot(filepath="iot_cumulative_use.png", cumsum=True, plt_show=True)

# %% [markdown]
# ## Compare fewer uploads
#
# Duplicate the original and halve per-sensor upload frequency from one to 0.5
# occurrences per hour. This changes cloud work and transfers, leaving the sensor
# count, lifetime and local process needs unchanged. Corresponding objects keep
# their IDs for comparison, while the duplicated system receives a different ID.
# Any footprint difference is conditional on these illustrative assumptions.

# %%
fewer_uploads = duplicate_system(system)
fewer_uploads.name = "Factory sensors with fewer uploads"
variant_upload = next(obj for obj in fewer_uploads.all_linked_objects if obj.id == upload_sensor_data.id)
variant_upload.recurrent_volume_per_edge_device = ExplainableRecurrentQuantitiesFromConstant(
    {"constant_value": 0.5, "constant_unit": "occurrence"}, source=Sources.HYPOTHESIS)
print("Original:", system.total_footprint.sum().display_quantity)
print("Fewer uploads:", fewer_uploads.total_footprint.sum().display_quantity)
print("Difference:", (fewer_uploads.total_footprint - system.total_footprint).sum().display_quantity)

# %% [markdown]
# ## Export to the interface
#
# Set output_dir near the start to choose where files are written. The single model
# contains the original fleet. The comparison holds that reference first and the
# fewer-upload variant second. Both export paths work without plotting.
#
# The [web export lesson](https://boavizta.github.io/e-footprint/tutorial/#export-to-the-interface) explains inputs-only
# imports and calculated snapshots. Set include_calculated_values to True to
# materialize all serializable results before exporting both models. These files
# are independent of explicit packaged-starter regeneration.

# %%
built("executable-modeling-documentation#edge-exports:edge-files")
from efootprint.api_utils.system_to_json import (
    materialize_serialized_state, system_to_json, systems_to_json,
)

output_dir.mkdir(parents=True, exist_ok=True)
if include_calculated_values:
    materialize_serialized_state(system)
    materialize_serialized_state(fewer_uploads)
system_to_json(system, save_computed_state=include_calculated_values,
               output_filepath=str(output_dir / "iot_industrial.json"))
systems_to_json([system, fewer_uploads],
                output_filepath=str(output_dir / "iot_industrial_comparison.json"))
print("Exported model and reference-first comparison to", output_dir.resolve())
