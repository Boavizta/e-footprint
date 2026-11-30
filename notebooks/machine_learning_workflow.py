# %% [markdown]
# # Model a machine-learning workflow
#
# Model training and inference separately to inspect their contributions and change
# their demand independently. This example describes your own workloads using
# illustrative resource assumptions.
#
# Install `efootprint` and
# [load the scenario in the interface](https://e-footprint.boavizta.org/example/machine_learning_workflow/).
# The [web tutorial](https://boavizta.github.io/e-footprint/tutorial/#inspect-numerical-results) covers result attribution
# and visualization.

# %% [markdown]
# ## Training infrastructure
#
# Resource needs and retained data are specified per training run. Replace generic
# GPU defaults with hardware and power measurements for your training setup.

# %%
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.builders.timeseries import ExplainableHourlyQuantitiesFromFormInputs
from efootprint.constants.countries import Countries
from efootprint.constants.sources import Sources
from efootprint.constants.units import u
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.gpu_server import GPUServer
from efootprint.core.hardware.network import Network
from efootprint.core.hardware.server_base import ServerTypes
from efootprint.core.hardware.storage import Storage
from efootprint.core.system import System
from efootprint.core.usage.job import GPUJob
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern
from efootprint.narrate import built


built("executable-modeling-documentation#ml-guide:sequential-source")
training_storage = Storage.from_defaults("Training dataset storage")
training_server = GPUServer.from_defaults(
    "Training GPU server", server_type=ServerTypes.autoscaling(),
    compute=SourceValue(8 * u.gpu), storage=training_storage)
training_job = GPUJob(
    "Annual retraining", server=training_server,
    request_duration=SourceValue(8 * u.hour),
    compute_needed=SourceValue(8 * u.gpu),
    ram_needed=SourceValue(640 * u.GB_ram),
    data_transferred=SourceValue(500 * u.GB),
    data_stored=SourceValue(50 * u.GB_stored))

# %% [markdown]
# ## Inference infrastructure
#
# Use a representative inference request to estimate duration, memory and GPU needs.
# Training and inference use separate servers here.

# %%
inference_storage = Storage.from_defaults("Inference cache storage")
inference_server = GPUServer.from_defaults(
    "Inference GPU server", server_type=ServerTypes.autoscaling(),
    compute=SourceValue(4 * u.gpu), storage=inference_storage)
inference_job = GPUJob(
    "Inference GPU job", server=inference_server,
    request_duration=SourceValue(2 * u.s),
    compute_needed=SourceValue(1 * u.gpu),
    ram_needed=SourceValue(40 * u.GB_ram),
    data_transferred=SourceValue(20 * u.kB),
    data_stored=SourceValue(0 * u.kB_stored))

training_step = UsageJourneyStep.from_defaults("Training run", jobs=[training_job])
training_journey = UsageJourney("Retraining journey", uj_steps=[training_step])
inference_step = UsageJourneyStep.from_defaults("Inference call", jobs=[inference_job])
inference_journey = UsageJourney("Inference journey", uj_steps=[inference_step])

network = Network.wifi_network()
laptop = Device.laptop()
france = Countries.FRANCE()
start_date = "2025-01-01"

# %% [markdown]
# ## Editable annual demand
#
# The demand builder spreads annual training volume uniformly across hours; it does
# not schedule individual runs. That smooth workload omits bursts that can affect
# capacity needs.
#
# Use custom hourly timeseries for scheduled training. Edit those in Python and
# re-export; their values cannot be manually edited in the interface.

# %% {"tags": ["baseline-end"]}
training_pattern = UsagePattern(
    "Annual retraining pattern", [training_journey], [], network, france,
    ExplainableHourlyQuantitiesFromFormInputs({
        "start_date": start_date,
        "modeling_duration_value": 3,
        "modeling_duration_unit": "year",
        "initial_volume": 12,
        "initial_volume_timespan": "year",
        "net_growth_rate_in_percentage": 0,
        "net_growth_rate_timespan": "year",
    }, source=Sources.USER_DATA))
inference_pattern = UsagePattern(
    "Production inference pattern", [inference_journey], [laptop], network, france,
    ExplainableHourlyQuantitiesFromFormInputs({
        "start_date": start_date,
        "modeling_duration_value": 3,
        "modeling_duration_unit": "year",
        "initial_volume": 73000,
        "initial_volume_timespan": "year",
        "net_growth_rate_in_percentage": 25,
        "net_growth_rate_timespan": "year",
    }, source=Sources.USER_DATA))

system = System(
    "Machine learning workflow system", [training_pattern, inference_pattern],
    edge_usage_patterns=[])


# %% [markdown]
# ## Inspect and export
#
# Compare training and inference over the full modeled period. Use the
# [e-commerce export lesson](https://boavizta.github.io/e-footprint/tutorial/#export-to-the-interface) to choose between
# inputs-only models, calculated snapshots and comparisons.

# %%
print("Period total:", system.total_footprint.sum().display_quantity)
print("Training starts:", training_pattern.hourly_occurrences.sum().display_quantity)
print("Inference starts:", inference_pattern.hourly_occurrences.sum().display_quantity)
from pathlib import Path
from efootprint.api_utils.system_to_json import system_to_json

output_dir = Path("machine_learning_workflow_outputs")
output_dir.mkdir(parents=True, exist_ok=True)
system_to_json(system, save_computed_state=False,
               output_filepath=str(output_dir / "machine_learning_workflow.json"))
