# %% [markdown]
# # Model a streaming service with a service builder
#
# Install a streaming service on one server, then describe a 20-minute 1080p
# session. The service derives bandwidth, CPU and RAM from its explicit cost
# coefficients instead of asking you to calculate those job values yourself.
# A second job captures an upload in the same journey. All sizes are illustrative.
# Install `efootprint` to run this source as ordinary Python.
#
# [Load this scenario](https://e-footprint.boavizta.org/example/video_streaming/)
# in the interface. For result attribution, relationships, timelines and comparison
# lessons, continue with the [web tutorial](https://boavizta.github.io/e-footprint/tutorial/#inspect-numerical-results).

# %%
from pathlib import Path
from efootprint.abstract_modeling_classes.source_objects import SourceObject, SourceValue
from efootprint.builders.services.video_streaming import VideoStreaming, VideoStreamingJob
from efootprint.builders.timeseries import ExplainableHourlyQuantitiesFromFormInputs
from efootprint.constants.countries import Countries
from efootprint.constants.sources import Sources
from efootprint.constants.units import u
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.network import Network
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.server_base import ServerTypes
from efootprint.core.hardware.storage import Storage
from efootprint.core.system import System
from efootprint.core.usage.job import Job
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern
from efootprint.narrate import built

built("executable-modeling-documentation#streaming-guide:scenario")

# %% [markdown]
# ## Install the service and create its job
#
# The autoscaling server uses a 1.2 PUE, 100 g CO2-eq/kWh electricity, 90%
# utilization and explicit background RAM/CPU needs. The generic server and service
# defaults remain hypotheses: replace them with measured hardware, power,
# compression and per-bitrate CPU costs for your deployment. The builder models
# delivery, not a complete video-production or transcoding pipeline.

# %%
storage = Storage.hdd()
server = Server.from_defaults(
    "Streaming server", server_type=ServerTypes.autoscaling(), storage=storage,
    power_usage_effectiveness=SourceValue(1.2 * u.dimensionless, Sources.HYPOTHESIS),
    average_carbon_intensity=SourceValue(100 * u.g / u.kWh, Sources.HYPOTHESIS),
    utilization_rate=SourceValue(0.9 * u.dimensionless, Sources.HYPOTHESIS),
    base_ram_consumption=SourceValue(300 * u.MB_ram, Sources.HYPOTHESIS),
    base_compute_consumption=SourceValue(2 * u.cpu_core, Sources.HYPOTHESIS))
video_streaming_service = VideoStreaming.from_defaults("Video streaming service", server=server)
streaming_job = VideoStreamingJob.from_defaults(
    "Watch 20 minutes", service=video_streaming_service,
    resolution=SourceObject("1080p (1920 x 1080)"), video_duration=SourceValue(20 * u.min))
video_upload_job = Job(
    "Upload captured video", server=server,
    data_transferred=SourceValue(20 * u.MB, Sources.USER_DATA),
    data_stored=SourceValue(20 * u.MB_stored, Sources.USER_DATA),
    request_duration=SourceValue(2 * u.s, Sources.HYPOTHESIS),
    compute_needed=SourceValue(1 * u.cpu_core, Sources.HYPOTHESIS),
    ram_needed=SourceValue(50 * u.MB_ram, Sources.HYPOTHESIS))
streaming_step = UsageJourneyStep(
    "20 min streaming", user_time_spent=SourceValue(20 * u.min, Sources.USER_DATA), jobs=[streaming_job])
upload_step = UsageJourneyStep(
    "Capture then upload", user_time_spent=SourceValue(70 * u.s, Sources.USER_DATA), jobs=[video_upload_job])
user_journey = UsageJourney("Streaming and upload journey", uj_steps=[streaming_step, upload_step])

# %% [markdown]
# ## Project editable demand
#
# Start with 43.8 million journeys in the first year, growing 170% per year over
# three 365-day years from January 2025. Unlike the old synthetic daily and seasonal
# arrays, the form-input builder spreads demand uniformly within each day and
# follows smooth exponential growth. It does not reproduce nightly troughs or
# seasonal peaks, so sizing and totals differ from that former demonstration.
# Edit these inputs in Python or the interface instead of treating them as a forecast.

# %% {"tags": ["baseline-end"]}
usage_pattern = UsagePattern(
    "Streaming viewers in France", usage_journeys=[user_journey], devices=[Device.laptop()],
    network=Network("Streaming Wi-Fi", bandwidth_energy_intensity=SourceValue(
        0.05 * u.kWh / u.GB, Sources.TRAFICOM_STUDY)), country=Countries.FRANCE(),
    hourly_occurrences=ExplainableHourlyQuantitiesFromFormInputs({
        "start_date": "2025-01-01", "modeling_duration_value": 3,
        "modeling_duration_unit": "year", "initial_volume": 43800000,
        "initial_volume_timespan": "year", "net_growth_rate_in_percentage": 170,
        "net_growth_rate_timespan": "year",
    }, source=Sources.HYPOTHESIS))
system = System("Video streaming service system", [usage_pattern], edge_usage_patterns=[])

# %% [markdown]
# ## Inspect derived resources and export
#
# These per-session values come from the service's compression, refresh rate and
# delivery coefficients. The period total also includes uploads, devices, network
# and storage. Inspect those assumptions before interpreting the total. See the
# [export lesson](https://boavizta.github.io/e-footprint/tutorial/#export-to-the-interface) for calculated snapshots
# and reference-first comparison files.

# %%
print("Dynamic bitrate:", streaming_job.dynamic_bitrate.display_quantity)
print("Data per session:", streaming_job.data_transferred.display_quantity)
print("CPU per concurrent stream:", streaming_job.compute_needed.display_quantity)
print("RAM per concurrent stream:", streaming_job.ram_needed.display_quantity)
print("Period total:", system.total_footprint.sum().display_quantity)
from efootprint.api_utils.system_to_json import system_to_json

output_dir = Path("video_streaming_outputs")
output_dir.mkdir(parents=True, exist_ok=True)
system_to_json(system, save_computed_state=False,
               output_filepath=str(output_dir / "video_streaming.json"))
