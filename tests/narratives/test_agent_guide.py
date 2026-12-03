"""Command and publication acceptance cases for installed modeling guidance."""
import inspect
import json
import re
from dataclasses import replace

import pytest

from comprehension_harness.python.declare import canonical, narrative, titled
from efootprint.agent_guide.__main__ import main


@titled("agent-guidance#command: An unknown name lists every available lookup, ordered by similarity, without a traceback [unknown-name-helps]")
def test_unknown_lookup(capsys):
    import difflib
    from efootprint.agent_guide.reference import LOOKUP_CLASSES
    from efootprint.agent_guide.topics import DOC_TOPICS

    assert main(["Servre"]) == 2
    captured = capsys.readouterr()
    expected = sorted(["examples", *LOOKUP_CLASSES, *DOC_TOPICS], key=lambda name: (
        -difflib.SequenceMatcher(None, "Servre", name).ratio(), name))
    assert captured.out == ""
    assert captured.err.splitlines() == ["Unknown lookup 'Servre'. Available names, closest first:", *expected]


@titled("agent-guidance#class-reference: Every modeling class, including abstract canonical classes, renders in-process without constructing a model [every-class-answers]")
def test_every_modeling_class_answers(monkeypatch):
    from efootprint.abstract_modeling_classes.modeling_object import AfterInitMeta
    from efootprint.abstract_modeling_classes.reactive_core import computed_slots
    from efootprint.agent_guide.reference import LOOKUP_CLASSES, render_class_reference, render_lookup_links
    from efootprint.all_classes_in_order import ALL_EFOOTPRINT_CLASSES_DICT

    def reject_construction(*args, **kwargs):
        raise AssertionError("Class lookup constructed a modeling object")

    monkeypatch.setattr(AfterInitMeta, "__call__", reject_construction)
    assert ALL_EFOOTPRINT_CLASSES_DICT.items() <= LOOKUP_CLASSES.items()
    for name, cls in LOOKUP_CLASSES.items():
        output = render_class_reference(cls)
        assert output.startswith(f"# {name}\n")
        for parameter in inspect.signature(cls.__init__).parameters.values():
            if parameter.name != "self" and parameter.kind not in (parameter.VAR_POSITIONAL, parameter.VAR_KEYWORD):
                assert f"### {parameter.name}\n" in output
        for attribute, slot in computed_slots(cls).items():
            assert f"### {attribute}\n" in output
            if slot.__doc__:
                assert render_lookup_links(inspect.cleandoc(slot.__doc__)) in output
        for field in ("pitfalls", "interactions", "disambiguation"):
            description = getattr(cls, field, None)
            if description:
                assert render_lookup_links(inspect.cleandoc(description)) in output
        assert not re.search(r"\{(?:class|param|calc|doc):", output)


@titled("agent-guidance#canonical-topics: Topics preserve published prose and Python blocks in order, allowing for link presentation and omitted outputs and plots [one-text-per-topic]")
def test_shared_topic_text():
    from efootprint.agent_guide.reference import render_lookup_links
    from efootprint.agent_guide.topics import DOC_TOPICS, EXPLANATION_TOPICS, TOPIC_PATHS, read_topic
    pytest.importorskip("nbformat")
    pytest.importorskip("jupytext")
    pytest.importorskip("nbclient")
    pytest.importorskip("nbconvert")
    from docs_sources.doc_utils import modeling_examples

    def code_blocks(text):
        return re.findall(r"^```(?:python)?\s*\n(.*?)^```", text, re.MULTILINE | re.DOTALL)

    for name in DOC_TOPICS:
        source = TOPIC_PATHS[name].read_text()
        command = read_topic(name)
        assert code_blocks(command) == code_blocks(source)
        assert command == render_lookup_links(source)
        assert read_topic(name, target="website") == render_lookup_links(source, target="website")
    presentations = {entry.id: entry for entry in modeling_examples.registered_presentations()}
    for name in set(DOC_TOPICS) - set(EXPLANATION_TOPICS):
        presentation = presentations[name]
        notebook = modeling_examples._presentation_notebook(presentation, website_links=True)
        notebook = modeling_examples.select_example_cells(notebook, without_plots=True)
        expected = modeling_examples.MarkdownExporter().from_notebook_node(notebook)[0]
        assert read_topic(name, target="website").strip() == render_lookup_links(expected, target="website").strip()
    probe = "[Smart building](smart_building.md) and [Setup](get_started.md)\n\n```python\nvalue = '{class:Server}'\n```\n"
    rendered = render_lookup_links(probe)
    assert "Smart building (`python -m efootprint.agent_guide smart_building`)" in rendered
    assert "[Setup](https://boavizta.github.io/e-footprint/get_started/)" in rendered
    assert "value = '{class:Server}'" in rendered


@titled("agent-guidance#guide-assembly: The default guide preserves canonical prose and every tutorial Python block in order [one-text-per-explanation]")
def test_canonical_guide_sections():
    from pathlib import Path
    from efootprint.agent_guide.guide import read_bug_report_checklist, render_guide
    from efootprint.agent_guide.topics import read_topic

    for target in ("command", "website"):
        guide = render_guide(target=target)
        purpose = read_topic("why_efootprint", target=target).split("<!-- efootprint:purpose -->", 1)[1]
        purpose = purpose.split("<!-- /efootprint:purpose -->", 1)[0].strip()
        selected = [purpose, *(read_topic(name, target=target).strip() for name in (
            "efootprint_scope", "methodology", "modeling_with_ai", "web_vs_edge", "modeling_from_python", "ecommerce"))]
        cursor = 0
        for section in selected:
            index = guide.index(section, cursor)
            cursor = index + len(section)
        tutorial = read_topic("ecommerce", target=target)
        prerequisites = tutorial.split("```", 1)[0]
        assert all(text in prerequisites for text in (
            "https://api.boavizta.org", "efootprint[boaviztapi]", "USE_BOAVIZTAPI_PACKAGE=1"))
        pattern = r"^```(?:python)?[^\n]*\n(.*?)^```"
        assert re.findall(pattern, guide, re.MULTILINE | re.DOTALL) == re.findall(
            pattern, tutorial, re.MULTILINE | re.DOTALL)
        assert "This page lays out" not in guide
        assert read_bug_report_checklist() in guide
        template = (Path(__file__).resolve().parents[2] / ".github/ISSUE_TEMPLATE/bug_report.md").read_text()
        assert read_bug_report_checklist() == template.split(
            "<!-- efootprint:bug-report-checklist", 1)[1].split("-->", 1)[0].strip()
    source = (Path(__file__).resolve().parents[2] / "docs_sources/doc_utils/main.py").read_text()
    assert 'write_text(render_guide(target="website"))' in source


@titled("agent-guidance#guide-assembly: Installed links resolve locally, including Smart building links from Industrial IoT and Edge hardware [references-resolve]")
def test_emitted_lookups(capsys):
    from efootprint.agent_guide.guide import render_guide
    from efootprint.agent_guide.reference import LOOKUP_CLASSES, render_class_reference
    from efootprint.agent_guide.topics import DOC_TOPICS, read_topic

    outputs = [render_guide(), *(read_topic(name) for name in DOC_TOPICS),
               *(render_class_reference(cls) for cls in LOOKUP_CLASSES.values())]
    names = set()
    for output in outputs:
        names.update(re.findall(r"`python -m efootprint\.agent_guide ([A-Za-z_]\w*)`", output))
        for destination in re.findall(r"\]\(https://boavizta\.github\.io/e-footprint/([^)#?]+)", output):
            assert destination.rstrip("/") not in {*LOOKUP_CLASSES, *DOC_TOPICS}
    assert names == {*LOOKUP_CLASSES, *DOC_TOPICS}
    for name in sorted(names):
        assert main([name]) == 0
        assert capsys.readouterr().out
    for topic in ("iot_industrial", "hardware_edge_index"):
        assert "`python -m efootprint.agent_guide smart_building`" in read_topic(topic)
        assert "](smart_building.md)" in read_topic(topic, target="website")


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


@titled("agent-guidance#class-reference: Registered scenarios appear by JSON class in both lookups, with explanations ranked first and shared guides using their own prose [examples-by-class]")
def test_example_lookup_by_class(tmp_path, monkeypatch):
    from efootprint.agent_guide import examples, reference
    from efootprint.modeling_examples import HOW_TO_EXAMPLES, HOW_TO_GUIDES, INTRODUCTORY_EXAMPLES
    from efootprint.modeling_examples.how_to import registry

    scenarios = {entry.id: entry for entry in (*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES)}
    for class_name, cls in reference.LOOKUP_CLASSES.items():
        output = reference.render_class_reference(cls)
        expected = {entry.id for entry in (*INTRODUCTORY_EXAMPLES, *HOW_TO_GUIDES)
                    if class_name in examples.read_example_classes(scenarios[getattr(entry, "example_id", entry.id)])}
        actual = set(re.findall(r"^- .*`python -m efootprint.agent_guide (\w+)`", output, re.MULTILINE))
        assert actual == expected

    scenario = replace(INTRODUCTORY_EXAMPLES[0], id="registered", json_path=tmp_path / "model.json",
                       reading_path=tmp_path / "scenario.md")
    scenario.json_path.write_text(json.dumps({"efootprint_version": "test", "Sources": {}, "Server": {}, "Job": {}}))
    scenario.reading_path.write_text("Only code names the class.\n```python\nServer()\n```\n")
    first = registry.HowToGuide("first", "First guide", "first.md", scenario.id)
    second = registry.HowToGuide("second", "Second guide", "second.md", scenario.id)
    monkeypatch.setattr(registry, "HERE", tmp_path)
    first.reading_path.write_text("The `Job` sets the work.\n")
    second.reading_path.write_text("The `Server` hosts the work.\n")
    for module in (examples, reference):
        monkeypatch.setattr(module, "INTRODUCTORY_EXAMPLES", (scenario,))
        monkeypatch.setattr(module, "HOW_TO_EXAMPLES", ())
    monkeypatch.setattr(reference, "HOW_TO_GUIDES", (first, second))
    assert examples.read_example_classes(scenario) == {"Server", "Job"}
    assert "registered" in examples.render_examples()
    server = reference.render_class_reference(reference.LOOKUP_CLASSES["Server"])
    job = reference.render_class_reference(reference.LOOKUP_CLASSES["Job"])
    assert server.index("Second guide") < server.index("E-commerce web and database") < server.index("First guide")
    assert job.index("First guide") < job.index("E-commerce web and database") < job.index("Second guide")


@titled("agent-guidance#entry-pointers: README URLs are absolute and repository destinations match tracked files [readme-links-resolve]")
def test_readme_links():
    import subprocess
    from pathlib import Path
    from urllib.parse import unquote, urlsplit

    root = Path(__file__).resolve().parents[2]
    readme = (root / "README.md").read_text()
    tracked = set(subprocess.check_output(["git", "ls-files"], cwd=root, text=True).splitlines())
    destinations = re.findall(r"!?\[[^\]]+\]\(([^)]+)\)", readme)
    destinations.extend(re.findall(r'<(?:img|a)\b[^>]*(?:src|href)=[\'"]([^\'"]+)', readme))
    assert destinations
    for destination in destinations:
        url = urlsplit(destination)
        assert url.scheme in {"https", "http", "mailto"}, destination
        path = unquote(url.path).replace("\\", "")
        if url.netloc == "github.com" and path.startswith("/Boavizta/e-footprint/"):
            kind, branch, repository_path = path.removeprefix("/Boavizta/e-footprint/").split("/", 2)
            assert kind in {"tree", "blob"} and branch == "main"
            assert repository_path in tracked or any(name.startswith(repository_path.rstrip("/") + "/") for name in tracked)
        if url.netloc == "raw.githubusercontent.com" and path.startswith("/Boavizta/e-footprint/main/"):
            assert path.removeprefix("/Boavizta/e-footprint/main/") in tracked
    setup = readme.split("```text\n", 1)[1].split("```", 1)[0].strip().splitlines()
    assert len(setup) == 2 and "pip install efootprint" in setup[0]
    assert "Before modeling" in setup[1] and "python -m efootprint.agent_guide" in setup[1]


@narrative("An agent consults class metadata")
class TestClassMetadata:
    """A class lookup reads the installed class metadata and prints a reference with usable lookup links."""

    @canonical(steps=("class-metadata:resolve-class", "class-metadata:read-metadata", "class-metadata:format-reference"))
    @titled("agent-guidance#command: Command and website references agree on descriptions, defaults, allowed values and pitfalls, retaining docstrings for empty calculated attributes [one-text-per-class]")
    def test_shared_class_reference(self, tmp_path, monkeypatch, capsys):
        pytest.importorskip("jinja2")
        from docs_sources.doc_utils import generate_object_reference as website
        from efootprint.abstract_modeling_classes.reactive_core import computed_slots
        from efootprint.agent_guide.reference import LOOKUP_CLASSES, class_reference_metadata, render_lookup_links
        from efootprint.narrate import event

        monkeypatch.setattr(website, "generated_mkdocs_sourcefiles_path", str(tmp_path))
        event("An agent requests the installed Server class reference.")
        assert main(["Server"]) == 0
        output = capsys.readouterr().out
        metadata = class_reference_metadata(LOOKUP_CLASSES["Server"])
        website.write_object_reference_file(LOOKUP_CLASSES["Server"])
        page = render_lookup_links((tmp_path / "Server.md").read_text())
        for field in ("class_description", "disambiguation", "interactions", "pitfalls"):
            assert metadata[field] in output and metadata[field] in page
        for parameter in metadata["params"]:
            assert parameter in output and parameter in page
        for description in metadata["calculated_attrs"].values():
            assert description in output and description in page
        monkeypatch.setattr(website, "_PLACEHOLDER_HANDLERS", website.build_doc_placeholder_handlers())
        cls = LOOKUP_CLASSES["Server"]
        for name, slot in computed_slots(cls).items():
            if slot.__doc__:
                rendered = render_lookup_links(website.calc_attr_to_md(cls, {}, name))
                assert render_lookup_links(inspect.cleandoc(slot.__doc__)) in rendered
                assert "calculus_graph" not in rendered
        cloud = class_reference_metadata(LOOKUP_CLASSES["BoaviztaCloudServer"])
        assert any("Allowed values" in parameter or "Choices depend on" in parameter for parameter in cloud["params"])
        website.write_object_reference_file(LOOKUP_CLASSES["BoaviztaCloudServer"])
        cloud_page = render_lookup_links((tmp_path / "BoaviztaCloudServer.md").read_text())
        assert all(parameter in cloud_page for parameter in cloud["params"])
