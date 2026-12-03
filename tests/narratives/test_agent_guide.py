"""Planned command-level acceptance cases for installed modeling guidance."""
import json
import re

from comprehension_harness.python.declare import canonical, narrative, planned_test, titled
from efootprint.agent_guide.__main__ import main


@planned_test("agent-guidance#command: An unknown name lists every available lookup, ordered by similarity, without a traceback [unknown-name-helps]")
def test_unknown_lookup():
    pass


@planned_test("agent-guidance#class-reference: Every modeling class, including abstract canonical classes, renders in-process without constructing a model [every-class-answers]")
def test_every_modeling_class_answers():
    pass


@planned_test("agent-guidance#canonical-topics: Topics preserve published prose and Python blocks in order, allowing for link presentation and omitted outputs and plots [one-text-per-topic]")
def test_shared_topic_text():
    pass


@planned_test("agent-guidance#guide-assembly: The default guide preserves canonical prose and every tutorial Python block in order [one-text-per-explanation]")
def test_canonical_guide_sections():
    pass


@planned_test("agent-guidance#guide-assembly: Installed links resolve locally, including Smart building links from Industrial IoT and Edge hardware [references-resolve]")
def test_emitted_lookups():
    pass


@titled("agent-guidance#example-discovery: Every packaged example appears with a description and existing absolute script and JSON paths [every-example-listed]")
def test_example_catalogue(monkeypatch):
    from efootprint.agent_guide.examples import read_example_classes, render_examples
    from efootprint.api_utils import json_to_system
    from efootprint.modeling_examples import HOW_TO_EXAMPLES, INTRODUCTORY_EXAMPLES

    def reject_model_loading(*args, **kwargs):
        raise AssertionError("Catalogue lookup must read JSON without loading a model")

    monkeypatch.setattr(json_to_system, "load_system_document", reject_model_loading)
    output = render_examples()
    for example in (*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES):
        assert example.name in output and example.description in output
        assert f"python -m efootprint.agent_guide {example.id}" in output
        for path in (example.source_path, example.json_path):
            assert path.resolve().is_absolute() and path.is_file()
            assert str(path.resolve()) in output
        classes = set(json.loads(example.json_path.read_text())) - {"Sources", "efootprint_version"}
        assert read_example_classes(example) == classes
        assert all(re.search(rf"\b{class_name}\b", output) for class_name in classes)


@planned_test("agent-guidance#class-reference: Registered scenarios appear by JSON class in both lookups, with explanations ranked first and shared guides using their own prose [examples-by-class]")
def test_example_lookup_by_class():
    pass


@planned_test("agent-guidance#entry-pointers: README URLs are absolute and repository destinations match tracked files [readme-links-resolve]")
def test_readme_links():
    pass


@narrative("An agent consults class metadata")
class TestClassMetadata:
    """A class lookup reads the installed class metadata and prints a reference with usable lookup links."""

    @canonical(steps=("class-metadata:resolve-class", "class-metadata:read-metadata", "class-metadata:format-reference"))
    @planned_test("agent-guidance#command: Command and website references agree on descriptions, defaults, allowed values and pitfalls, retaining docstrings for empty calculated attributes [one-text-per-class]")
    def test_shared_class_reference(self):
        pass
