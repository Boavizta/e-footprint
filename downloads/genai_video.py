# %% [markdown]
# # Model generative video
#
# A marketing team produces a short social-media video with external generative-AI
# services. The team has no web service of its own. Its journey writes prompts,
# explores draft clips, generates two final clips, edits them on a laptop and
# uploads the finished video to a social network's CDN.
#
# [Load the scenario in the interface](https://e-footprint.boavizta.org/example/genai_video/).
# Install `efootprint` to run the Python cells.

# %%
from efootprint.abstract_modeling_classes.source_objects import SourceObject, SourceValue
from efootprint.builders.external_apis.ecologits.ecologits_external_api import (
    EcoLogitsGenAIExternalAPI, EcoLogitsGenAIExternalAPIJob)
from efootprint.builders.external_apis.ecologits.ecologits_video_external_api import (
    EcoLogitsVideoGenExternalAPI, EcoLogitsVideoGenExternalAPIJob)
from efootprint.builders.hardware.boavizta_cloud_server import BoaviztaCloudServer
from efootprint.builders.timeseries import ExplainableHourlyQuantitiesFromFormInputs
from efootprint.constants.countries import Countries
from efootprint.constants.sources import Sources
from efootprint.constants.units import u
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.network import Network
from efootprint.core.hardware.server_base import ServerTypes
from efootprint.core.hardware.storage import Storage
from efootprint.core.system import System
from efootprint.core.usage.job import Job
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern

# %% [markdown]
# ## Choose the prompt and video providers
#
# The prompt-writing API uses a text model. The two
# [EcoLogitsVideoGenExternalAPI](https://boavizta.github.io/e-footprint/EcoLogitsVideoGenExternalAPI/) objects identify
# the video providers and models. Choose a provider first, then one of its available
# models. Each API can serve several jobs with different generation settings.

# %%
llm_api = EcoLogitsGenAIExternalAPI(
    "Text Generation LLM API",
    provider=SourceObject("openai"),
    model_name=SourceObject("gpt-4.1-mini"))

seedance_api = EcoLogitsVideoGenExternalAPI(
    "Seedance video generation API",
    provider=SourceObject("bytedance"),
    model_name=SourceObject("seedance-1.5-pro"))

veo_api = EcoLogitsVideoGenExternalAPI(
    "Google Veo video generation API",
    provider=SourceObject("google"),
    model_name=SourceObject("veo-3.0"))

# %% [markdown]
# ## Describe draft and final clips
#
# The text job supplies output tokens for one prompt-writing call. A
# [EcoLogitsVideoGenExternalAPIJob](https://boavizta.github.io/e-footprint/EcoLogitsVideoGenExternalAPIJob/) supplies the
# resolution, duration and audio setting for one generated clip.
#
# Draft and final clips are all eight seconds long and have audio disabled. Drafts
# use 720p, while final clips use 1080p. Their footprint difference therefore comes
# from resolution and the number of attempts. These provider estimates depend on
# EcoLogits' assumptions.

# %%
prompt_iteration_job = EcoLogitsGenAIExternalAPIJob(
    "Prompt writing iteration", external_api=llm_api,
    output_token_count=SourceValue(400 * u.dimensionless))

draft_seedance_job = EcoLogitsVideoGenExternalAPIJob(
    "Draft clip attempt (Seedance)", external_api=seedance_api,
    resolution=SourceObject("720p (1280 x 720)"),
    duration=SourceValue(8 * u.s), with_audio=SourceObject(False))

draft_veo_job = EcoLogitsVideoGenExternalAPIJob(
    "Draft clip attempt (Veo)", external_api=veo_api,
    resolution=SourceObject("720p (1280 x 720)"),
    duration=SourceValue(8 * u.s), with_audio=SourceObject(False))

final_veo_job = EcoLogitsVideoGenExternalAPIJob(
    "Final clip (Veo, 8s)", external_api=veo_api,
    resolution=SourceObject("1080p (1920 x 1080)"),
    duration=SourceValue(8 * u.s), with_audio=SourceObject(False))

final_seedance_job = EcoLogitsVideoGenExternalAPIJob(
    "Final clip (Seedance, 8s)", external_api=seedance_api,
    resolution=SourceObject("1080p (1920 x 1080)"),
    duration=SourceValue(8 * u.s), with_audio=SourceObject(False))

# %% [markdown]
# ## Count the share of a third party's CDN
#
# The social network owns the CDN. We represent the server and storage that handle
# the upload, and choose a serverless server type to count the fraction of server
# and storage used. Autoscaling would instead provision whole instances. This choice
# is what keeps the CDN share small in this scenario.
#
# Storage retains the uploaded data for about five years with three replicas. The
# upload's duration, CPU, RAM, traffic and stored bytes describe one upload.

# %%
cdn_storage = Storage.from_defaults(
    "CDN video storage",
    storage_capacity=SourceValue(1 * u.TB_stored),
    data_replication_factor=SourceValue(3 * u.dimensionless),
    data_storage_duration=SourceValue(43830 * u.hour),  # ~5 years of retention
    base_storage_need=SourceValue(0 * u.GB_stored))

cdn_server = BoaviztaCloudServer.from_defaults(
    "CDN (Content Delivery Network) of social network",
    server_type=ServerTypes.serverless(),
    provider=SourceObject("scaleway"),
    instance_type=SourceObject("dev1-s"),
    power_usage_effectiveness=SourceValue(1.2 * u.dimensionless),
    average_carbon_intensity=SourceValue(100 * u.g / u.kWh),
    base_ram_consumption=SourceValue(0 * u.GB_ram),
    base_compute_consumption=SourceValue(0 * u.cpu_core),
    storage=cdn_storage)

upload_job = Job(
    "Upload final video to social network CDN", server=cdn_server,
    request_duration=SourceValue(
        2 * u.s,
        comment="The CDN's serverless type counts only the fraction of server and storage used by this upload. "
                "Autoscaling would provision whole instances."),
    compute_needed=SourceValue(0.1 * u.cpu_core),
    ram_needed=SourceValue(150 * u.MB_ram),
    data_transferred=SourceValue(15 * u.MB),
    data_stored=SourceValue(15000 * u.kB_stored))

# %% [markdown]
# ## Repeat jobs within a step
#
# A job's weight in [UsageJourneyStep](https://boavizta.github.io/e-footprint/UsageJourneyStep/) is the number of times
# it runs in that step. This journey has three prompt iterations, three draft
# attempts per provider and one final clip per provider. The demand projection later
# repeats the complete journey.
#
# The editing step has user time and an empty jobs dictionary. It keeps laptop use
# in the journey without adding a server job. The usage pattern's laptop also covers
# the other steps' user time.

# %%
prompt_step = UsageJourneyStep(
    "Create a prompt for video gen", user_time_spent=SourceValue(5 * u.min),
    jobs={prompt_iteration_job: 3})

explore_step = UsageJourneyStep(
    "Explore and iterate", user_time_spent=SourceValue(9 * u.min),
    jobs={draft_seedance_job: 3, draft_veo_job: 3})

generate_step = UsageJourneyStep(
    "Generate the final video", user_time_spent=SourceValue(3 * u.min),
    jobs={final_veo_job: 1, final_seedance_job: 1})

edit_step = UsageJourneyStep(
    "Edit and mix the final clips on computer", user_time_spent=SourceValue(15 * u.min),
    jobs={})

publish_step = UsageJourneyStep(
    "Publish to the social network", user_time_spent=SourceValue(2 * u.min),
    jobs={upload_job: 1})

journey = UsageJourney(
    "Create a social video",
    uj_steps=[prompt_step, explore_step, generate_step, edit_step, publish_step])

# %% [markdown]
# ## Set the production cadence
#
# The team produces one short video per week, represented by 52 journeys per year
# with no growth. The usage pattern supplies the laptop, Wi-Fi and country. Change
# this cadence and the step weights independently when your production process
# differs.

# %% {"tags": ["baseline-end"]}
usage_pattern = UsagePattern(
    "Video production users", {journey: SourceValue(1 * u.dimensionless)},
    [Device.laptop()], Network.wifi_network(),
    Countries.FRANCE(),
    ExplainableHourlyQuantitiesFromFormInputs({
        "start_date": "2026-01-01",
        "modeling_duration_value": 1,
        "modeling_duration_unit": "year",
        "initial_volume": 52,
        "initial_volume_timespan": "year",
        "net_growth_rate_in_percentage": 0,
        "net_growth_rate_timespan": "year",
    }, source=Sources.USER_DATA,
        comment="52 journeys per year = one short social video produced and posted per week."))

system = System("GenAI for Marketing video on social", [usage_pattern], edge_usage_patterns=[])

# %% [markdown]
# ## Read the footprint by activity
#
# The period total covers the full journey. The activity comparison adds both
# manufacturing and usage footprint attributed to the draft, final and upload jobs.
# The prompt-writing API and laptop also contribute to the total.
#
# This example illustrates how repeated video-generation attempts affect a campaign.
# The [web tutorial](https://boavizta.github.io/e-footprint/tutorial/#inspect-numerical-results) explains attribution views,
# and the [export lesson](https://boavizta.github.io/e-footprint/tutorial/#export-to-the-interface) covers saved files.

# %%
from efootprint.core import attribution
from efootprint.core.lifecycle_phases import LifeCyclePhases

print("Period total:", system.total_footprint.sum().display_quantity)
for activity, jobs in (
    ("Draft jobs", (draft_seedance_job, draft_veo_job)),
    ("Final jobs", (final_veo_job, final_seedance_job)),
    ("Upload job", (upload_job,)),
):
    footprint = sum(attribution.attributed_footprint(job, phase)
                    for job in jobs for phase in LifeCyclePhases)
    print(activity, "footprint:", footprint.sum().display_quantity)

# %% [markdown]
# ## Pitfalls
#
# - **Repeating the volume twice.** Step weights count attempts within one video
#   production journey. Annual demand repeats the whole journey.
# - **Reading user time as server duration.** The editing step uses the laptop for
#   fifteen minutes and has no job. Each generation job has its own clip duration.
# - **Confusing third-party ownership with allocation.** The serverless type counts
#   resource fractions. Choosing autoscaling instead counts whole provisioned instances.
# - **Changing several clip settings at once.** Keep duration, resolution, audio and
#   attempt count explicit when comparing generation options.
# - **Treating a published clip as all production attempts.** The upload stores the
#   final video. Drafts still contribute their generation footprint.
