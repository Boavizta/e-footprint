# %% [markdown]
# # How to read a footprint per tenant or per provider
#
# ## Runnable example: countries, jobs and hosted inference
#
# This example builds a small web service and a hosted language-model call. Each country gets its own
# [UsagePattern](https://boavizta.github.io/e-footprint/UsagePattern/); both patterns trigger the same journey and share the web server. The values are
# illustrative inputs, while the infrastructure and hosted-model data come from local defaults.

# %%
from efootprint.abstract_modeling_classes.source_objects import SourceObject, SourceValue
from efootprint.builders.external_apis.ecologits.ecologits_external_api import (
    EcoLogitsGenAIExternalAPI, EcoLogitsGenAIExternalAPIJob)
from efootprint.builders.timeseries import ExplainableHourlyQuantitiesFromFormInputs
from efootprint.constants.countries import Countries
from efootprint.constants.sources import Sources
from efootprint.constants.units import u
from efootprint.core.attribution import node_totals_and_links_by_phase_in_kg
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.network import Network
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.server_base import ServerTypes
from efootprint.core.hardware.storage import Storage
from efootprint.core.lifecycle_phases import LifeCyclePhases
from efootprint.core.system import System
from efootprint.core.usage.job import Job, JobBase
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern

storage = Storage.ssd("Web storage", base_storage_need=SourceValue(10 * u.GB_stored))
web_server = Server.from_defaults(
    "Web server", server_type=ServerTypes.autoscaling(), storage=storage)
web_job = Job.from_defaults("Serve a page", server=web_server)

hosted_model = EcoLogitsGenAIExternalAPI(
    "Hosted model", provider=SourceObject("openai"), model_name=SourceObject("gpt-4.1-nano"))
inference_job = EcoLogitsGenAIExternalAPIJob(
    "Answer with the hosted model", external_api=hosted_model,
    output_token_count=SourceValue(500 * u.dimensionless))

step = UsageJourneyStep.from_defaults("Open and ask", jobs=[web_job, inference_job])
journey = UsageJourney("Ask a question", {step: SourceValue(1 * u.dimensionless)})
demand = {
    "start_date": "2025-01-01",
    "modeling_duration_value": 1,
    "modeling_duration_unit": "year",
    "initial_volume": 1000,
    "initial_volume_timespan": "year",
    "net_growth_rate_in_percentage": 0,
    "net_growth_rate_timespan": "year",
}
france = UsagePattern(
    "French users", {journey: SourceValue(1 * u.dimensionless)},
    [Device.laptop()], Network.wifi_network(), Countries.FRANCE(),
    ExplainableHourlyQuantitiesFromFormInputs(demand, source=Sources.USER_DATA))
united_states = UsagePattern(
    "US users", {journey: SourceValue(1 * u.dimensionless)},
    [Device.laptop()], Network.wifi_network(), Countries.UNITED_STATES(),
    ExplainableHourlyQuantitiesFromFormInputs(demand, source=Sources.USER_DATA))
system = System("Two-country service", [france, united_states], edge_usage_patterns=[])

# %% [markdown]
# Fold the cached period matrix by usage pattern and job, with one usage pattern per country. Each
# pattern includes the end-user device, network and server-side impacts. A job-to-pattern link counts
# the paths through that job, including its network traffic.

# %%
by_phase = node_totals_and_links_by_phase_in_kg(
    system, tuple(LifeCyclePhases), (JobBase, UsagePattern))
for phase, (totals, links) in by_phase.items():
    print(phase.value)
    for pattern in (france, united_states):
        print("Country", pattern.country.name, totals.get(pattern, 0.0), "kg CO2e")
    for job in (web_job, inference_job):
        print("Job", job.name, totals.get(job, 0.0), "kg CO2e")
    for (job, pattern), value in links.items():
        if pattern.id == france.id:
            print("France job path", job.name, value, "kg CO2e")

# %% [markdown]
# ### Hosted inference by physical source
#
# The system matrix holds period sums in kilograms. Filter its rows by the French usage pattern and
# the hosted inference job, then group into a separate result keyed by source and lifecycle phase.
# The matrix rows remain unchanged.

# %%
from collections import defaultdict

period_by_source_and_phase = defaultdict(float)
for row in system.impact_repartition_matrix:
    if row["up"] == france.id and row.get("job") == inference_job.id:
        period_by_source_and_phase[(row["source"], row["phase"])] += row["value"]

objects_by_id = {obj.id: obj for obj in system.all_linked_objects}
for (source_id, phase), kg in sorted(period_by_source_and_phase.items(), key=lambda item: item[0][1:]):
    print(phase, objects_by_id[source_id].name, kg, "kg CO2e")

# %% [markdown]
# ### Hourly breakdown
#
# The attribution API yields the unsummed hourly values. Add the series by source for the same country
# and job, then inspect the first few hours. Each value in `hourly_by_source` remains a full modeled
# period series.

# %%
from efootprint.core import attribution

hourly_by_source = {}
for phase in LifeCyclePhases:
    for atom in attribution.atoms(system, phase):
        if atom.up.id != france.id or atom.job is None or atom.job.id != inference_job.id:
            continue
        key = (atom.source.id, phase)
        hourly_by_source[key] = hourly_by_source[key] + atom.value if key in hourly_by_source else atom.value

for (source_id, phase), series in hourly_by_source.items():
    first_hours = series.to(u.kg).value.magnitude[:3]
    print(phase.value, objects_by_id[source_id].name, first_hours, "kg CO2e per hour")

# %% [markdown]
# A system's footprint can answer two different questions:
#
# - **Per tenant** — *who caused the impact?* Demand-side: attribute the
#   footprint to the end users (a customer, a business unit, a country) who
#   triggered it.
# - **Per provider** — *where does it run?* Supply-side: group the
#   infrastructure (servers and their storage) by the cloud or hosting
#   provider that operates it.
#
# Use attributed footprints for the first question and group infrastructure
# for the second.

# %% [markdown]
# ## Per tenant (demand-side)
#
# Model **one [UsagePattern](https://boavizta.github.io/e-footprint/UsagePattern/) per tenant** to attribute impact across
# end-user devices, network, servers and storage.
#
# ```python
# from efootprint.constants.units import u
# from efootprint.core.attribution import attributed_footprint
# from efootprint.core.lifecycle_phases import LifeCyclePhases
#
# # `system` is your already-built System, with one UsagePattern per tenant
# for phase in (LifeCyclePhases.MANUFACTURING, LifeCyclePhases.USE):
#     for tenant in system.usage_patterns:
#         print(phase.value, tenant.name, attributed_footprint(tenant, phase).sum().to(u.kg))
# ```
#
# Sum the hourly attributed footprint with `.sum()` for a period total.

# %% [markdown]
# ## Per provider (supply-side)
#
# Group [BoaviztaCloudServer](https://boavizta.github.io/e-footprint/BoaviztaCloudServer/) objects by their `provider` key and include
# their attached [Storage](https://boavizta.github.io/e-footprint/Storage/). This key identifies the hardware profile's
# provider. When a profile is only a sizing proxy for on-premise hardware,
# use your own operator labels for a hosting-provider breakdown.
#
# ```python
# from collections import defaultdict
#
# from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
# from efootprint.builders.hardware.boavizta_cloud_server import BoaviztaCloudServer
# from efootprint.constants.units import u
# from efootprint.core.attribution import attributed_footprint
# from efootprint.core.lifecycle_phases import LifeCyclePhases
#
# # `system` is your already-built System
# infra_by_provider = defaultdict(list)
# for server in system.servers:
#     if isinstance(server, BoaviztaCloudServer):
#         # the server carries its provider; its attached storage rides along
#         infra_by_provider[server.provider.value] += [server, server.storage]
#
# for provider, infra in infra_by_provider.items():
#     total = sum(
#         (attributed_footprint(obj, phase)
#          for obj in infra for phase in LifeCyclePhases),
#         start=EmptyExplainableObject())
#     print(provider, total.sum().to(u.kg))
# ```
#
# These totals combine manufacturing and use. Keep separate totals per phase
# to distinguish their contributions.
#
# ### Boundary
#
# A plain [Server](https://boavizta.github.io/e-footprint/Server/) has no `provider` attribute and is skipped by this
# grouping. Add your own labels to include it and its storage. Network and
# end-user devices are also outside this breakdown; use the per-tenant view
# for the full footprint across all tiers.
