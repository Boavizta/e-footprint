"""Reference examples reuse packaged scenarios, with supplements for uncovered classes."""
import json

import numpy as np

from efootprint.abstract_modeling_classes.contextual_modeling_object_attribute import ContextualModelingObjectAttribute
from efootprint.abstract_modeling_classes.source_objects import SourceRecurrentValues, SourceValue
from efootprint.api_utils.json_to_system import load_system_document
from efootprint.builders.external_apis.ecologits.ecologits_external_api import (
    EcoLogitsGenAIExternalAPI, EcoLogitsGenAIExternalAPIJob)
from efootprint.builders.external_apis.ecologits.ecologits_video_external_api import (
    EcoLogitsVideoGenExternalAPI, EcoLogitsVideoGenExternalAPIJob)
from efootprint.builders.hardware.edge.edge_appliance import EdgeAppliance
from efootprint.builders.time_builders import create_hourly_usage_from_frequency
from efootprint.builders.usage.edge.recurrent_edge_workload import RecurrentEdgeWorkload
from efootprint.constants.countries import Countries
from efootprint.constants.units import u
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.edge.edge_cpu_component import EdgeCPUComponent
from efootprint.core.hardware.edge.edge_device import EdgeDevice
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
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern
from efootprint.modeling_examples import INTRODUCTORY_EXAMPLES, HOW_TO_EXAMPLES, HOW_TO_GUIDES
from efootprint.modeling_examples.reference_system import build_reference_system
from efootprint.narrate import planned

planned("agent-guidance#canonical-example:shared-model-source", "Replace this example body with `build_reference_system`, leaving optional Boavizta graph examples in documentation tooling.")


def _supplementary_examples():
    """Provide only classes absent from the task-oriented packaged scenarios."""
    planned("library-owned-examples#reference-examples:supplements", "Build the edge supplements alone: the two APIs, their jobs and the web journey and usage pattern that call them go.")
    genai = EcoLogitsGenAIExternalAPI.from_defaults("Reference text generation API")
    video = EcoLogitsVideoGenExternalAPI.from_defaults("Reference video generation API")
    genai_job = EcoLogitsGenAIExternalAPIJob.from_defaults("Reference text generation", external_api=genai)
    video_job = EcoLogitsVideoGenExternalAPIJob.from_defaults("Reference video generation", external_api=video)
    step = UsageJourneyStep.from_defaults("Reference API calls", jobs=[genai_job, video_job])
    journey = UsageJourney("Reference API journey", uj_steps=[step])
    country = Countries.FRANCE()
    network = Network.from_defaults("Reference supplement network")
    starts = create_hourly_usage_from_frequency(timespan=1 * u.day, input_volume=1, frequency="daily")
    usage = UsagePattern("Reference API demand", usage_journeys=[journey], country=country, network=network,
                         devices=[Device.from_defaults("Reference API client")], hourly_occurrences=starts)

    cpu = EdgeCPUComponent.from_defaults("Reference custom CPU")
    ram = EdgeRAMComponent.from_defaults("Reference custom RAM")
    storage = EdgeStorage.from_defaults("Reference custom storage")
    workload = EdgeWorkloadComponent.from_defaults("Reference workload component")
    device = EdgeDevice.from_defaults("Reference custom edge device", components=[cpu, ram, storage, workload])
    cpu_need = RecurrentEdgeComponentNeed("Reference CPU need", edge_component=cpu,
                                        recurrent_need=SourceRecurrentValues(np.ones(168, dtype=np.float32) * u.cpu_core))
    storage_need = RecurrentEdgeStorageNeed("Reference storage writes", edge_component=storage,
                                          recurrent_need=SourceRecurrentValues(np.zeros(168, dtype=np.float32) * u.MB_stored))
    device_need = RecurrentEdgeDeviceNeed("Reference custom device need", edge_device=device,
                                         recurrent_edge_component_needs=[cpu_need, storage_need])
    appliance = EdgeAppliance.from_defaults("Reference sealed appliance")
    appliance_need = RecurrentEdgeWorkload.from_defaults("Reference appliance workload", edge_device=appliance)
    function = EdgeFunction("Reference supplementary hardware", recurrent_edge_device_needs=[device_need, appliance_need],
                            recurrent_server_needs=[])
    edge_journey = EdgeUsageJourney("Reference supplement journey", edge_functions=[function])
    edge_usage = EdgeUsagePattern("Reference supplement deployment", edge_usage_journeys=[edge_journey],
                                 network=network, country=country, hourly_deployment_starts=starts.copy(),
                                 usage_span=SourceValue(1 * u.day))
    # These short contexts give supplementary getters real demand without defining another tutorial.
    System("Reference supplements", usage_patterns=[usage], edge_usage_patterns=[edge_usage])
    return (genai, genai_job, genai.server, video, video_job, video.server,
            cpu, ram, workload, device, cpu_need, storage_need, device_need,
            appliance, appliance.appliance_component, appliance_need, appliance_need.workload_need)


def build_documentation_examples():
    examples = {}
    for scenario in (*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES):
        _, objects, _ = load_system_document(json.loads(scenario.json_path.read_text()))
        origin = scenario if scenario in INTRODUCTORY_EXAMPLES else next(
            guide for guide in HOW_TO_GUIDES if guide.example_id == scenario.id)
        for obj in objects.values():
            examples.setdefault(type(obj), (obj, origin))
    for obj in _supplementary_examples():
        if isinstance(obj, ContextualModelingObjectAttribute):
            obj = obj._value
        examples.setdefault(type(obj), (obj, None))
    return tuple(examples.values())
