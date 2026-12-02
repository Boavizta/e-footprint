"""Coverage of documentation example completeness and reader context."""
import pytest

from comprehension_harness.python.declare import planned_test, titled
from tests.optional_dependencies import needs_viz


# @planned.remove edge-hardware-guide#catalogue-references The planned concrete-class coverage title below takes over this case and checks the origin of each example.

@titled("Scenario objects and supplements cover each expected reference class exactly once")
def test_reference_examples_cover_each_expected_class_once():
    """Test that examples and supplements yield one object per expected reference class."""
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
    actual_classes = [type(obj).__name__ for obj, _ in examples]
    assert set(actual_classes) == expected_classes
    assert len(actual_classes) == len(expected_classes)


# Extend and retitle the coverage case above. Compare exact object types with the concrete-class registry,
# and check that each selected object is present in the packaged model identified by its origin. No case is added.
@planned_test("edge-hardware-guide#catalogue-references: Every registered concrete class has exactly one reference example from a packaged scenario [every-class-in-a-scenario]")
def test_packaged_reference_examples_cover_all_concrete_classes():
    pass


# @planned.remove edge-hardware-guide#catalogue-references The planned reference links title below takes over this case and checks all eleven smart-building reference pages.

@needs_viz
@titled("Reference pages name their example and link its tutorial or how-to, omitting the context block for supplements")
def test_reference_pages_link_their_example_context(tmp_path, monkeypatch):
    """Test real reference pages link catalogue origins and omit context for supplements."""
    pytest.importorskip("jinja2")
    from docs_sources.doc_utils import generate_object_reference as reference
    examples = reference._get_mod_objs_to_document()
    selected = {type(obj).__name__: (obj, origin) for obj, origin in examples}
    monkeypatch.setattr(reference, "generated_mkdocs_sourcefiles_path", str(tmp_path))
    monkeypatch.setattr(reference, "_PLACEHOLDER_HANDLERS", reference.build_doc_placeholder_handlers())
    # Each task has at least one reference class; supplements are intentionally unlinked.
    expected = {
        "Country": "tutorial.md", "EdgeUsageJourney": "tutorial_edge.md",
        "GPUServer": "machine_learning_workflow.md", "VideoStreaming": "video_streaming.md",
        "EcoLogitsGenAIExternalAPI": "ai_chatbot.md",
        "EcoLogitsGenAIExternalAPIJob": "ai_chatbot.md",
        "EcoLogitsGenAIExternalAPIServer": "ai_chatbot.md",
        "EcoLogitsVideoGenExternalAPI": "genai_video.md",
        "EcoLogitsVideoGenExternalAPIJob": "genai_video.md",
        "EcoLogitsVideoGenExternalAPIServer": "genai_video.md",
        "EdgeWorkloadComponent": None,
    }
    for class_name, destination in expected.items():
        obj, origin = selected[class_name]
        filename = reference.write_object_reference_file(obj, origin)
        page = (tmp_path / filename).read_text()
        if destination is None:
            assert origin is None
            assert "## Example context" not in page
        else:
            assert destination == origin.doc_path
            assert f"**{obj.name}**" in page
            assert f"[{origin.name}]({destination})" in page

    rendered = []
    monkeypatch.setattr(reference, "_get_mod_objs_to_document", lambda: examples)
    monkeypatch.setattr(reference, "write_object_reference_file",
                        lambda obj, origin: rendered.append((obj, origin)) or f"{type(obj).__name__}.md")
    reference.generate_object_reference()
    assert rendered == list(examples)


# Extend and retitle the reference links case above with all eleven smart-building links.
# Keep the existing tutorial destinations for shared classes and the page-generation coverage. No case is added.
@planned_test("edge-hardware-guide#catalogue-references: Reference pages name their example and link to its tutorial or guide, including all eleven smart-building classes")
def test_reference_pages_link_to_packaged_scenario_guides():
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
