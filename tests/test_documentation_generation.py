"""Coverage of documentation example completeness and reader context."""
import pytest

from comprehension_harness.python.declare import titled
from tests.optional_dependencies import needs_viz


@titled("Every registered concrete class has exactly one reference example from a packaged scenario")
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
@titled("Reference pages name their example and link to its tutorial or guide, including all eleven smart-building classes")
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
                        lambda obj, origin=None: rendered.append((obj, origin)) or f"{type(obj).__name__}.md")
    reference.generate_object_reference()
    assert rendered[:len(examples)] == list(examples)
    from efootprint.agent_guide.reference import LOOKUP_CLASSES
    assert {obj.__name__ for obj, _ in rendered[len(examples):]} == set(LOOKUP_CLASSES) - set(selected)


@needs_viz
@titled("agent-guidance#class-reference: Every class lookup has a website page, and the timeseries pages share nested form fields with the command")
def test_website_class_lookup_pages(tmp_path, monkeypatch):
    import re
    from pathlib import Path
    from xml.etree import ElementTree

    import markdown

    from docs_sources.doc_utils import generate_object_reference as reference
    from efootprint.agent_guide.reference import LOOKUP_CLASSES, render_class_reference
    from efootprint.builders.timeseries import (
        ExplainableHourlyQuantitiesFromFormInputs,
        ExplainableRecurrentQuantitiesFromConstant,
        ExplainableRecurrentQuantitiesFromWeeklyPattern,
    )

    monkeypatch.setattr(reference, "generated_mkdocs_sourcefiles_path", str(tmp_path))
    monkeypatch.setattr(reference.ExplainableObject, "calculus_graph_to_file", lambda self, *args, **kwargs: None)
    reference.generate_object_reference()
    pages = {name: (tmp_path / f"{name}.md").read_text() for name in LOOKUP_CLASSES}
    for name in LOOKUP_CLASSES:
        assert reference._PLACEHOLDER_HANDLERS["class"](name) == f"[{name}]({name}.md)"
    for page in pages.values():
        for name, anchor in re.findall(r"\]\(([A-Z]\w*)\.md(?:#([\w_]+))?\)", page):
            assert name in pages
            if anchor:
                assert f"### {anchor}\n" in pages[name]
    navigation = (Path(__file__).resolve().parents[1] / "mkdocs.yml").read_text()
    for cls in (ExplainableHourlyQuantitiesFromFormInputs, ExplainableRecurrentQuantitiesFromConstant,
                ExplainableRecurrentQuantitiesFromWeeklyPattern):
        assert f"{cls.__name__}.md" in navigation
        command = render_class_reference(cls)
        page = pages[cls.__name__]
        assert "## Backwards links" not in page and "## Example context" not in page
        descriptions = [cls.param_descriptions["form_inputs"]]
        while descriptions:
            description = descriptions.pop()
            for field, value in description.items():
                if isinstance(value, dict):
                    descriptions.append(value)
                else:
                    assert value in page and value in command
                if field != "items":
                    assert f"`{field}`" in page and f"`{field}`" in command
    weekly = pages[ExplainableRecurrentQuantitiesFromWeeklyPattern.__name__]
    form_inputs = weekly.split("### form_inputs\n", 1)[1].split("\n### ", 1)[0]
    rendered = ElementTree.fromstring("<root>" + markdown.markdown(form_inputs) + "</root>")
    fields = {item.find("code").text: item for item in rendered.findall("./ul/li")}
    assert set(fields) == {"unit", "profiles"}
    profile_fields = {item.find("code").text: item for item in fields["profiles"].findall("./ul/li")}
    assert set(profile_fields) == {"name", "days", "baseline", "ranges"}
    range_fields = {item.find("code").text for item in profile_fields["ranges"].findall("./ul/li")}
    assert range_fields == {"start", "end", "value"}
