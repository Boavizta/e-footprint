# %% [markdown]
# # Model a machine-learning workflow
#
# Model training and inference as separate patterns sharing France and Wi-Fi.
# This focused example supplies illustrative GPU resource assumptions, numerical
# inspection and an editable demand projection. It does not estimate an external
# model provider's training. See the [web tutorial](https://boavizta.github.io/e-footprint/tutorial/#inspect-numerical-results)
# for broader attribution and visualization lessons.
#
# [Load this scenario](https://e-footprint.boavizta.org/example/machine_learning_workflow/)
# in the interface. Install `efootprint` to run the source as ordinary Python.

# %% [markdown]
# ## Training infrastructure
#
# The training job uses eight GPUs, 640 GB RAM and 500 GB transferred per run.
# Default GPU power and manufacturing values are hypotheses, not measurements of
# a specific accelerator. Dedicated storage and an autoscaling server serve each
# workload. Retained data grows by 50 GB per training run.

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
# Each two-second inference uses one GPU. The hardware and job sizes are illustrative;
# replace these assumptions with measured duration, memory, power and hardware data.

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
# Training has twelve runs per year, each using eight GPUs for eight hours. The
# volume builder spreads those runs uniformly across hours: it does not schedule
# twelve bursts or a weekly pulse. Inference starts at 73,000 calls per year and
# grows 25% annually. Both profiles cover three years from January 2025.
#
# Custom hourly arrays can express scheduled bursts, but their values cannot be
# edited manually in the interface; update them in Python and re-export.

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
# Inspect the total and the two patterns before refining their assumptions.
# These quantities cover the full modeled period, not a single training run.
# The [e-commerce export lesson](https://boavizta.github.io/e-footprint/tutorial/#export-to-the-interface) explains
# inputs-only models, calculated snapshots and ordered comparisons.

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
