# %% [markdown]
# # Model an Industrial IoT fleet
#
# Factory sensors collect machine data and upload readings to a shared server.
# Analysts use a dashboard to inspect them. Build a site template, deploy a fleet,
# then compare the footprint of sending fewer uploads.
#
# The assumptions are illustrative. Install `efootprint` to run the example;
# `efootprint[boaviztapi]` adds an offline fallback for Boavizta hardware sizing.
# [Load this scenario in the interface](https://e-footprint.boavizta.org/example/iot_industrial/).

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
# Uploads and dashboard requests share one server and its storage. Keep their jobs
# separate to distinguish incoming data, retained readings and analyst activity.
#
# The server stays provisioned. Its Boavizta profile is a hardware proxy, and its
# idle-power assumption is zero; use measured values for an assessment.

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
# An `EdgeDeviceGroup` describes one site's composition. Deploying this template
# across fifteen sites gives a fleet of 750 sensors. Group multiplicity scales both
# local resource needs and uploads; multiplying them again would double-count work.
#
# The local processes run continuously. Replace their illustrative resource needs
# with measurements from your sensors.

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
# A constant recurrent quantity describes the same per-device demand in every hour.
# The upload frequency therefore applies to each sensor throughout its lifetime,
# rather than once per site or once per week. Cloud jobs receive and store the data.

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
# Deployment inputs count new sites. Stopping deployment does not stop the devices:
# each cohort keeps running for its usage lifetime. Analyst demand has its own
# horizon and a smooth profile without working-hour peaks.
#
# Sensor electricity uses the selected country's mix; the server uses an explicit
# electricity factor. Custom hourly demand can be edited in Python and re-exported,
# but cannot be manually edited in the interface.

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
# The total combines six years of fleet activity with three years of analyst demand.
# It therefore covers a longer period than the dashboard projection. Compare each
# pattern's attributed contribution before refining its assumptions.

# %%
print("Period total:", system.total_footprint.sum().display_quantity)
print("Sensors per site:", factory_sensor.total_nb_of_units.display_quantity)
print("Site starts:", edge_usage_pattern.hourly_deployment_starts.sum().display_quantity)
for pattern in (edge_usage_pattern, analyst_usage_pattern):
    total = sum(attribution.attributed_footprint(pattern, phase) for phase in LifeCyclePhases)
    print(pattern.name, total.sum().display_quantity)

# %% [markdown]
# ## Compare fewer uploads
#
# Duplicate the model and halve the upload frequency. This isolates the effect on
# cloud work and transfers while keeping the fleet and its local processes unchanged.
# The comparison remains conditional on the example's assumptions.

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
# Set `output_dir` near the start. The single-model file contains the original
# fleet; the comparison lists that reference first and the fewer-upload variant
# second.
#
# Set `include_calculated_values = True` for complete calculated snapshots.
# The [web export lesson](https://boavizta.github.io/e-footprint/tutorial/#export-to-the-interface) explains the file
# options and comparison workflow.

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
print("Exported model and reference-first comparison to", output_dir)
