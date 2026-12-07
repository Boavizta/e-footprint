# %% [markdown]
# # How to model edge hardware
#
# Choose the hardware description from the information you have. Use
# [EdgeComputer](https://boavizta.github.io/e-footprint/EdgeComputer/) for a computer with CPU, RAM and storage;
# the [Industrial IoT tutorial](https://boavizta.github.io/e-footprint/tutorial_edge/) walks through that builder.
# Assemble an [EdgeDevice](https://boavizta.github.io/e-footprint/EdgeDevice/) when you need separate component
# assumptions, such as a gateway with a radio. Use [EdgeAppliance](https://boavizta.github.io/e-footprint/EdgeAppliance/)
# for a sealed device described by aggregate manufacturing carbon and a power curve.
#
# Here we will assemble a gateway, add thermostats and cameras, then deploy them
# across office buildings. Each device has its own activity, so we can inspect
# which hardware and lifecycle phase contributes most to the fleet footprint.
# The numbers are illustrative hypotheses for learning the model.
#
# [Load the scenario in the interface](https://e-footprint.boavizta.org/example/smart_building/).
# Install `efootprint` to run the Python cells.

# %%
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.builders.hardware.edge.edge_appliance import EdgeAppliance
from efootprint.builders.timeseries import (
    ExplainableHourlyQuantitiesFromFormInputs,
    ExplainableRecurrentQuantitiesFromConstant,
    ExplainableRecurrentQuantitiesFromWeeklyPattern,
)
from efootprint.builders.usage.edge.recurrent_edge_workload import RecurrentEdgeWorkload
from efootprint.constants.countries import Countries
from efootprint.constants.sources import Sources
from efootprint.constants.units import u
from efootprint.core.hardware.edge.edge_cpu_component import EdgeCPUComponent
from efootprint.core.hardware.edge.edge_device import EdgeDevice
from efootprint.core.hardware.edge.edge_device_group import EdgeDeviceGroup
from efootprint.core.hardware.edge.edge_ram_component import EdgeRAMComponent
from efootprint.core.hardware.edge.edge_storage import EdgeStorage
from efootprint.core.hardware.edge.edge_workload_component import EdgeWorkloadComponent
from efootprint.core.hardware.network import Network
from efootprint.core.system import System
from efootprint.core.usage.edge.edge_function import EdgeFunction
from efootprint.core.usage.edge.edge_usage_journey import EdgeUsageJourney
from efootprint.core.usage.edge.edge_usage_pattern import EdgeUsagePattern
from efootprint.core.usage.edge.recurrent_edge_component_need import RecurrentEdgeComponentNeed
from efootprint.core.usage.edge.recurrent_edge_device_need import RecurrentEdgeDeviceNeed
from efootprint.core.usage.edge.recurrent_edge_storage_need import RecurrentEdgeStorageNeed

# %% [markdown]
# ## Assemble the gateway
#
# Give each component its own manufacturing carbon, power and capacity. The CPU's
# two cores include 0.2 cores of standing work. The RAM's 4 GB include 1 GB of
# standing use. Activities below add to those baseline needs.
#
# We set service and hardware lifespans to eight years throughout, so the results
# allocate the full manufacturing footprint to the service. Lifespans must cover
# the usage span. `.from_defaults()` fills inputs we have left unspecified,
# including one unit of each component.

# %%
cpu = EdgeCPUComponent.from_defaults(
    "Gateway CPU",
    carbon_footprint_manufacturing_per_unit=SourceValue(10 * u.kg, Sources.HYPOTHESIS),
    power_per_unit=SourceValue(8 * u.W, Sources.HYPOTHESIS),
    idle_power_per_unit=SourceValue(2 * u.W, Sources.HYPOTHESIS),
    compute_per_unit=SourceValue(2 * u.cpu_core, Sources.HYPOTHESIS),
    base_compute_consumption=SourceValue(0.2 * u.cpu_core, Sources.HYPOTHESIS),
    lifespan=SourceValue(8 * u.year, Sources.HYPOTHESIS))
ram = EdgeRAMComponent.from_defaults(
    "Gateway RAM",
    carbon_footprint_manufacturing_per_unit=SourceValue(8 * u.kg, Sources.HYPOTHESIS),
    power_per_unit=SourceValue(3 * u.W, Sources.HYPOTHESIS),
    idle_power_per_unit=SourceValue(1 * u.W, Sources.HYPOTHESIS),
    ram_per_unit=SourceValue(4 * u.GB_ram, Sources.HYPOTHESIS),
    base_ram_consumption=SourceValue(1 * u.GB_ram, Sources.HYPOTHESIS),
    lifespan=SourceValue(8 * u.year, Sources.HYPOTHESIS))

# %% [markdown]
# The SSD uses `EdgeStorage.ssd`'s embodied-carbon coefficient of 160 kg CO₂e per
# TB. Its 256 GB capacity holds 16 GB of baseline data plus the logs added below.
# A storage component represents retained capacity and manufacturing here.
#
# Describe the radio with [EdgeWorkloadComponent](https://boavizta.github.io/e-footprint/EdgeWorkloadComponent/).
# Its power varies linearly between 1 W idle and 4 W at full workload. The
# recurrent need will use `concurrent`, a 0–1 utilisation quantity.

# %%
ssd = EdgeStorage.ssd(
    "Gateway SSD", storage_capacity_per_unit=SourceValue(256 * u.GB_stored, Sources.HYPOTHESIS),
    base_storage_need=SourceValue(16 * u.GB_stored, Sources.HYPOTHESIS),
    lifespan=SourceValue(8 * u.year, Sources.HYPOTHESIS))
radio = EdgeWorkloadComponent.from_defaults(
    "Gateway radio",
    carbon_footprint_manufacturing_per_unit=SourceValue(5 * u.kg, Sources.HYPOTHESIS),
    power_per_unit=SourceValue(4 * u.W, Sources.HYPOTHESIS),
    idle_power_per_unit=SourceValue(1 * u.W, Sources.HYPOTHESIS),
    lifespan=SourceValue(8 * u.year, Sources.HYPOTHESIS))
gateway = EdgeDevice(
    "Building gateway", components=[cpu, ram, ssd, radio],
    structure_carbon_footprint_manufacturing=SourceValue(15 * u.kg, Sources.HYPOTHESIS),
    lifespan=SourceValue(8 * u.year, Sources.HYPOTHESIS))

# %% [markdown]
# ## Describe one gateway's working week
#
# `ExplainableRecurrentQuantitiesFromWeeklyPattern`
# stores editable day profiles. Days run from Monday (0) to Sunday (6), and ranges
# include their start hour and exclude their end hour. Weekday office hours are
# 07:00–19:00. CPU demand is 1.2 cores during those hours and 0.3 otherwise.
# Radio load follows the same schedule at 0.6 and 0.2. RAM holds a constant 2 GB.
#
# A [RecurrentEdgeComponentNeed](https://boavizta.github.io/e-footprint/RecurrentEdgeComponentNeed/) targets one component.
# Collect the three needs in a [RecurrentEdgeDeviceNeed](https://boavizta.github.io/e-footprint/RecurrentEdgeDeviceNeed/)
# to describe the gateway's building-automation activity. All inputs describe one
# gateway before group composition and deployments scale its impact.

# %%
cpu_need = RecurrentEdgeComponentNeed(
    "Automation CPU", edge_component=cpu,
    recurrent_need=ExplainableRecurrentQuantitiesFromWeeklyPattern({
        "unit": "cpu_core", "profiles": [
            {"name": "Weekdays", "days": [0, 1, 2, 3, 4], "baseline": 0.3,
             "ranges": [{"start": 7, "end": 19, "value": 1.2}]},
            {"name": "Weekend", "days": [5, 6], "baseline": 0.3, "ranges": []},
        ]}, source=Sources.HYPOTHESIS))
ram_need = RecurrentEdgeComponentNeed(
    "Automation RAM", edge_component=ram,
    recurrent_need=ExplainableRecurrentQuantitiesFromConstant(
        {"constant_value": 2, "constant_unit": "GB_ram"}, source=Sources.HYPOTHESIS))
radio_need = RecurrentEdgeComponentNeed(
    "Automation radio", edge_component=radio,
    recurrent_need=ExplainableRecurrentQuantitiesFromWeeklyPattern({
        "unit": "concurrent", "profiles": [
            {"name": "Weekdays", "days": [0, 1, 2, 3, 4], "baseline": 0.2,
             "ranges": [{"start": 7, "end": 19, "value": 0.6}]},
            {"name": "Weekend", "days": [5, 6], "baseline": 0.2, "ranges": []},
        ]}, source=Sources.HYPOTHESIS))
automation = RecurrentEdgeDeviceNeed(
    "Building automation", edge_device=gateway,
    recurrent_edge_component_needs=[cpu_need, ram_need, radio_need])

# %% [markdown]
# ### Keep event logs
#
# [RecurrentEdgeStorageNeed](https://boavizta.github.io/e-footprint/RecurrentEdgeStorageNeed/) describes net writes and
# deletes in each hour. A constant 2 MB per hour accumulates over each deployment's
# eight years. Together with the 16 GB baseline, it reaches about 156 GB, within
# the SSD's 256 GB capacity. Use a separate device need to keep logging distinct
# from automation when inspecting the model.

# %%
log_writes = RecurrentEdgeStorageNeed(
    "Event log writes", edge_component=ssd,
    recurrent_need=ExplainableRecurrentQuantitiesFromConstant(
        {"constant_value": 2, "constant_unit": "MB_stored"}, source=Sources.HYPOTHESIS))
event_logs = RecurrentEdgeDeviceNeed(
    "Keep event logs", edge_device=gateway, recurrent_edge_component_needs=[log_writes])

# %% [markdown]
# ## Add the sealed appliances
#
# An [EdgeAppliance](https://boavizta.github.io/e-footprint/EdgeAppliance/) holds aggregate manufacturing carbon and
# idle/full power. It creates an internal `EdgeApplianceComponent` that follows
# those power inputs, with zero extra manufacturing carbon. A
# [RecurrentEdgeWorkload](https://boavizta.github.io/e-footprint/RecurrentEdgeWorkload/) creates a `RecurrentEdgeWorkloadNeed`
# on that component. Supply the appliance's manufacturing figure once.
#
# The thermostat uses 0.4 workload in office hours and 0.1 outside them. Its power
# therefore stays between the 0.5 W idle and 1.5 W full-load inputs.

# %%
thermostat = EdgeAppliance(
    "Thermostat", carbon_footprint_manufacturing=SourceValue(3 * u.kg, Sources.HYPOTHESIS),
    power=SourceValue(1.5 * u.W, Sources.HYPOTHESIS),
    idle_power=SourceValue(0.5 * u.W, Sources.HYPOTHESIS),
    lifespan=SourceValue(8 * u.year, Sources.HYPOTHESIS))
thermostat_activity = RecurrentEdgeWorkload(
    "Regulate room temperature", edge_device=thermostat,
    recurrent_workload=ExplainableRecurrentQuantitiesFromWeeklyPattern({
        "unit": "concurrent", "profiles": [
            {"name": "Weekdays", "days": [0, 1, 2, 3, 4], "baseline": 0.1,
             "ranges": [{"start": 7, "end": 19, "value": 0.4}]},
            {"name": "Weekend", "days": [5, 6], "baseline": 0.1, "ranges": []},
        ]}, source=Sources.HYPOTHESIS))

# %% [markdown]
# The camera uses 0.5 workload by day. Infrared operation increases it to 1 from
# 20:00 to 07:00 every day. Represent this overnight interval with two ranges.
# Idle power is already 4 W, so even daytime operation draws 5.5 W.

# %%
camera = EdgeAppliance(
    "Security camera", carbon_footprint_manufacturing=SourceValue(12 * u.kg, Sources.HYPOTHESIS),
    power=SourceValue(7 * u.W, Sources.HYPOTHESIS),
    idle_power=SourceValue(4 * u.W, Sources.HYPOTHESIS),
    lifespan=SourceValue(8 * u.year, Sources.HYPOTHESIS))
camera_activity = RecurrentEdgeWorkload(
    "Monitor building", edge_device=camera,
    recurrent_workload=ExplainableRecurrentQuantitiesFromWeeklyPattern({
        "unit": "concurrent", "profiles": [
            {"name": "Every day", "days": [0, 1, 2, 3, 4, 5, 6], "baseline": 0.5,
             "ranges": [{"start": 0, "end": 7, "value": 1},
                        {"start": 20, "end": 24, "value": 1}]},
        ]}, source=Sources.HYPOTHESIS))

# %% [markdown]
# ## Compose and deploy the buildings
#
# Put ten thermostats and four cameras on a floor, then six floors and one gateway
# in each building. [EdgeDeviceGroup](https://boavizta.github.io/e-footprint/EdgeDeviceGroup/) supplies these
# multiplicities to the activities already attached to the device templates.
#
# Collect the local activities into functions and one `EdgeUsageJourney`. They
# describe the work of active hardware. Deployment starts will supply the fleet
# volume and timing.

# %%
floor = EdgeDeviceGroup(
    "Office floor", edge_device_counts={
        thermostat: SourceValue(10 * u.dimensionless, Sources.HYPOTHESIS),
        camera: SourceValue(4 * u.dimensionless, Sources.HYPOTHESIS)})
building = EdgeDeviceGroup(
    "Office building", edge_device_counts={gateway: SourceValue(1 * u.dimensionless)},
    sub_group_counts={floor: SourceValue(6 * u.dimensionless, Sources.HYPOTHESIS)})
automation_function = EdgeFunction(
    "Building control and logs", recurrent_edge_device_needs=[automation, event_logs],
    recurrent_server_needs=[])
comfort_function = EdgeFunction(
    "Room comfort", recurrent_edge_device_needs=[thermostat_activity], recurrent_server_needs=[])
security_function = EdgeFunction(
    "Building security", recurrent_edge_device_needs=[camera_activity], recurrent_server_needs=[])
journey = EdgeUsageJourney(
    "Smart building working week", edge_functions=[automation_function, comfort_function, security_function])

# %% [markdown]
# `ExplainableHourlyQuantitiesFromFormInputs` spreads 20 new buildings per year
# across a two-year rollout starting on 2026-01-01. Every building operates for
# eight years after its own start, including after the rollout ends.
# `Network.wifi_network` and Germany provide the deployment context. The
# activities here are local hardware workloads; server jobs and transferred
# payloads would need their own needs.
#
# Finish construction with a `System` containing the edge pattern. The packaged
# example saves this baseline before the result inspection below.

# %%
starts = ExplainableHourlyQuantitiesFromFormInputs({
    "start_date": "2026-01-01",
    "modeling_duration_value": 2, "modeling_duration_unit": "year",
    "initial_volume": 20, "initial_volume_timespan": "year",
    "net_growth_rate_in_percentage": 0, "net_growth_rate_timespan": "year",
}, source=Sources.HYPOTHESIS)
deployment = EdgeUsagePattern(
    "Office building rollout", edge_usage_journeys=[journey],
    network=Network.wifi_network(), country=Countries.GERMANY(),
    usage_span=SourceValue(8 * u.year, Sources.HYPOTHESIS), hourly_deployment_starts=starts)

# %% {"tags": ["baseline-end"]}
system = System("Smart office buildings", usage_patterns=[], edge_usage_patterns=[deployment])

# %% [markdown]
# ## Inspect the fleet footprint
#
# Multiply the group composition by the number of deployment starts to obtain
# fleet counts. The device footprint properties already include both factors.
# Sum the hourly footprint series over the period and print manufacturing and
# use separately to see what drives the result. Component manufacturing includes
# an equal share of the device chassis.

# %%
building_count = starts.value.magnitude.sum()
for device in (gateway, thermostat, camera):
    count = building_count * device.total_nb_of_units.value.magnitude
    manufacturing = device.instances_manufacturing_footprint.sum().to(u.t).value.magnitude
    use = device.use_footprint.sum().to(u.t).value.magnitude
    print(f"{device.name}: {count:,.0f} units; manufacturing {manufacturing:.1f} t CO₂e; use {use:.1f} t CO₂e")
print(f"Fleet total: {system.total_footprint.sum().to(u.t).value.magnitude:.1f} t CO₂e")
print(f"Gateway SSD manufacturing: {ssd.instances_manufacturing_footprint.sum().to(u.t).value.magnitude:.1f} t CO₂e")

# %% [markdown]
# The prototype gave approximately 11.5/143 t CO₂e manufacturing/use for cameras,
# 7.2/41 t for thermostats and 3.2/8.7 t for gateways. Compare those rounded
# values with the executed output above. The fleet contains 40 gateways, 2,400
# thermostats and 960 cameras, with roughly 215 t CO₂e overall.
#
# Appliance use dominates because thousands of devices draw power throughout
# eight years, including idle hours. Cameras have the largest use footprint,
# with high standing power and full infrared load each night. Across the fleet,
# the SSDs' 256 GB capacity and embodied-carbon coefficient give about 1.64 t of
# manufacturing. Their 0.15 t share of the gateway chassis brings the allocated
# total to the displayed 1.8 t after rounding. Check the SSD coefficient against
# your hardware before using the example for a decision.
#
# To adapt the model, replace hardware hypotheses with measured or sourced data,
# edit the weekly profiles, and adjust building composition and rollout. Keep
# activity per device; the group and deployment links supply fleet scaling.
