"""Planned coverage of documentation example completeness."""
from comprehension_harness.python.declare import planned_test, titled


# Capture the existing concrete-class set before consolidation; the suspended agent guide owns broader registry-completeness work.
@titled("executable-modeling-documentation#reference-examples: Scenario objects and explicit supplements preserve every currently documented class without duplicate class pages")
def test_scenario_reference_examples_preserve_documented_classes():
    """Test packaged scenarios and minimal supplements preserve the prior reference class set."""
    from docs_sources.doc_utils.docs_case import build_documentation_examples
    examples = build_documentation_examples()
    expected_classes = {
        'BoaviztaCloudServer',
        'Country',
        'Device',
        'EcoLogitsGenAIExternalAPI',
        'EcoLogitsGenAIExternalAPIJob',
        'EcoLogitsGenAIExternalAPIServer',
        'EcoLogitsVideoGenExternalAPI',
        'EcoLogitsVideoGenExternalAPIJob',
        'EcoLogitsVideoGenExternalAPIServer',
        'EdgeAppliance',
        'EdgeApplianceComponent',
        'EdgeCPUComponent',
        'EdgeComputer',
        'EdgeComputerCPUComponent',
        'EdgeComputerRAMComponent',
        'EdgeDevice',
        'EdgeDeviceGroup',
        'EdgeFunction',
        'EdgeRAMComponent',
        'EdgeStorage',
        'EdgeUsageJourney',
        'EdgeUsagePattern',
        'EdgeWorkloadComponent',
        'GPUJob',
        'GPUServer',
        'Job',
        'Network',
        'RecurrentEdgeComponentNeed',
        'RecurrentEdgeDeviceNeed',
        'RecurrentEdgeProcess',
        'RecurrentEdgeProcessCPUNeed',
        'RecurrentEdgeProcessRAMNeed',
        'RecurrentEdgeProcessStorageNeed',
        'RecurrentEdgeStorageNeed',
        'RecurrentEdgeWorkload',
        'RecurrentEdgeWorkloadNeed',
        'RecurrentServerNeed',
        'Server',
        'Storage',
        'System',
        'UsageJourney',
        'UsageJourneyStep',
        'UsagePattern',
        'VideoStreaming',
        'VideoStreamingJob',
    }
    actual_classes = [type(obj).__name__ for obj in examples]
    assert set(actual_classes) == expected_classes
    assert len(actual_classes) == len(expected_classes)



@planned_test("executable-modeling-documentation#reference-context: Reference pages name their example and link its tutorial or how-to, omitting the context block for supplements")
def test_reference_pages_link_their_example_context():
    pass


@planned_test("agent-guidance#class-reference: Missing concrete-class examples stop documentation generation before reference pages are written and name every missing class")
def test_missing_documentation_examples_fail_loudly():
    pass


@planned_test("agent-guidance#class-reference: Timeseries lookups print nested form-input field descriptions with resolved links without constructing examples")
def test_timeseries_lookup_fields():
    pass


@planned_test("agent-guidance#executable-doc-examples: Converted how-to examples execute their documented operations against real models")
def test_executable_topic_examples():
    pass
