"""Coverage of documentation example completeness and reader context."""
import pytest

from comprehension_harness.python.declare import planned_test, titled
from tests.optional_dependencies import needs_viz


@titled("edge-hardware-guide#catalogue-references: Every registered concrete class has exactly one reference example from a packaged scenario [every-class-in-a-scenario]")
def test_packaged_reference_examples_cover_all_concrete_classes():
    import json

    from docs_sources.doc_utils.generate_object_reference import _get_mod_objs_to_document
    from efootprint.all_classes_in_order import ALL_EFOOTPRINT_CLASSES
    from efootprint.api_utils.json_to_system import load_system_document
    from efootprint.modeling_examples import (
        HOW_TO_EXAMPLES, HOW_TO_GUIDES, INTRODUCTORY_EXAMPLES, HowToGuide,
    )

    examples = _get_mod_objs_to_document()
    actual_classes = [type(obj) for obj, _ in examples]
    assert set(actual_classes) == set(ALL_EFOOTPRINT_CLASSES)
    assert len(actual_classes) == len(set(actual_classes))

    scenario_objects = {}
    for scenario in (*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES):
        _, objects, _ = load_system_document(json.loads(scenario.json_path.read_text()))
        scenario_objects[scenario.id] = objects
    for obj, origin in examples:
        assert origin in (*INTRODUCTORY_EXAMPLES, *HOW_TO_GUIDES)
        scenario_id = origin.example_id if isinstance(origin, HowToGuide) else origin.id
        original = scenario_objects[scenario_id][obj.id]
        assert type(obj) is type(original)
        assert obj.name == original.name


@needs_viz
@titled("edge-hardware-guide#catalogue-references: Reference pages name their example and link to its tutorial or guide, including all eleven smart-building classes")
def test_reference_pages_link_to_packaged_scenario_guides(tmp_path, monkeypatch):
    """Test real reference pages link their selected scenario and guide."""
    pytest.importorskip("jinja2")
    from docs_sources.doc_utils import generate_object_reference as reference

    examples = reference._get_mod_objs_to_document()
    selected = {type(obj).__name__: (obj, origin) for obj, origin in examples}
    monkeypatch.setattr(reference, "generated_mkdocs_sourcefiles_path", str(tmp_path))
    monkeypatch.setattr(reference, "_PLACEHOLDER_HANDLERS", reference.build_doc_placeholder_handlers())
    # The strict documentation build verifies graph export. This case checks page context.
    monkeypatch.setattr(reference.ExplainableObject, "calculus_graph_to_file", lambda self, *args, **kwargs: None)
    expected = {
        "Country": "tutorial.md", "EdgeUsageJourney": "tutorial_edge.md",
        "GPUServer": "machine_learning_workflow.md", "VideoStreaming": "video_streaming.md",
        "EcoLogitsGenAIExternalAPI": "ai_chatbot.md",
        "EcoLogitsGenAIExternalAPIJob": "ai_chatbot.md",
        "EcoLogitsGenAIExternalAPIServer": "ai_chatbot.md",
        "EcoLogitsVideoGenExternalAPI": "genai_video.md",
        "EcoLogitsVideoGenExternalAPIJob": "genai_video.md",
        "EcoLogitsVideoGenExternalAPIServer": "genai_video.md",
        "EdgeCPUComponent": "smart_building.md",
        "EdgeRAMComponent": "smart_building.md",
        "EdgeWorkloadComponent": "smart_building.md",
        "EdgeDevice": "smart_building.md",
        "RecurrentEdgeComponentNeed": "smart_building.md",
        "RecurrentEdgeStorageNeed": "smart_building.md",
        "RecurrentEdgeDeviceNeed": "smart_building.md",
        "EdgeAppliance": "smart_building.md",
        "EdgeApplianceComponent": "smart_building.md",
        "RecurrentEdgeWorkload": "smart_building.md",
        "RecurrentEdgeWorkloadNeed": "smart_building.md",
    }
    for class_name, destination in expected.items():
        obj, origin = selected[class_name]
        filename = reference.write_object_reference_file(obj, origin)
        page = (tmp_path / filename).read_text()
        assert destination == origin.doc_path
        assert f"**{obj.name}**" in page
        assert f"[{origin.name}]({destination})" in page

    rendered = []
    monkeypatch.setattr(reference, "_get_mod_objs_to_document", lambda: examples)
    monkeypatch.setattr(reference, "write_object_reference_file",
                        lambda obj, origin: rendered.append((obj, origin)) or f"{type(obj).__name__}.md")
    reference.generate_object_reference()
    assert rendered == list(examples)


@planned_test("agent-guidance#class-reference: Missing concrete-class examples stop documentation generation before reference pages are written and name every missing class")
def test_missing_documentation_examples_fail_loudly():
    pass

@planned_test("agent-guidance#class-reference: Timeseries lookups print nested form-input field descriptions with resolved links without constructing examples")
def test_timeseries_lookup_fields():
    pass

@planned_test("agent-guidance#executable-doc-examples: Converted how-to examples execute their documented operations against real models")
def test_executable_topic_examples():
    pass
