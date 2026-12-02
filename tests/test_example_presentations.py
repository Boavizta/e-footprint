"""Planned checks of generated example artifacts."""
import json
from pathlib import Path
from types import SimpleNamespace

import pytest

nbformat = pytest.importorskip("nbformat")
pytest.importorskip("jupytext")
pytest.importorskip("nbclient")
pytest.importorskip("nbconvert")

from comprehension_harness.python.declare import planned_test, titled
from docs_sources.doc_utils import modeling_examples
from docs_sources.doc_utils.modeling_examples import (
    build_example_documentation, read_example_notebook, regenerate_example, select_example_cells, write_example_presentations,
)
from tests.optional_dependencies import needs_viz


@titled("`main` exposes explicit conversion, documentation execution and packaged-model regeneration commands")
def test_example_authoring_command_operations(tmp_path, monkeypatch):
    import sys
    source = tmp_path / "source.py"
    source.write_text("# %%\nsystem = 1\n")
    entry = SimpleNamespace(id="ecommerce", source_path=source, doc_path="tutorial.md")
    monkeypatch.setattr(modeling_examples, "registered_presentations", lambda: (entry,))
    monkeypatch.setattr(sys, "argv", ["modeling_examples", "convert", "ecommerce", "--output-dir", str(tmp_path)])
    modeling_examples.main()
    assert (tmp_path / "ecommerce.ipynb").is_file()
    monkeypatch.setattr(sys, "argv", [*sys.argv, "--check"])
    modeling_examples.main()
    calls = []

    def rendered_documentation(example, *, output_dir, website_links):
        assert website_links is True
        calls.append((example.id, {"output_dir": output_dir}))
        output_dir.mkdir(parents=True, exist_ok=True)
        reading = output_dir / example.doc_path
        reading.write_text('<iframe src="tutorial_files/chart.html"></iframe>')
        return {"reading": reading, "resources": output_dir / "tutorial_files"}

    monkeypatch.setattr(modeling_examples, "build_example_documentation", rendered_documentation)
    command_output = tmp_path / "command"
    monkeypatch.setattr(sys, "argv", ["modeling_examples", "build-docs", "ecommerce", "--output-dir", str(command_output)])
    modeling_examples.main()
    website_output = tmp_path / "website"
    paths = modeling_examples.build_website_example_documentation(entry, output_dir=website_output)
    command_reading = (command_output / entry.doc_path).read_text()
    assert command_reading == paths["reading"].read_text()
    assert '<iframe src="../tutorial_files/chart.html">' in command_reading
    assert '<a href="../tutorial_files/chart.html" target="_blank">Open visualization in a full window</a>' in command_reading
    notebooks = Path(__file__).resolve().parents[1] / "notebooks"
    for suffix in (".ipynb", "_without_plots.ipynb", ".py", "_without_plots.py"):
        filename = f"ecommerce{suffix}"
        assert f"downloads/{filename}" in command_reading
        assert (command_output / "downloads" / filename).read_bytes() == (notebooks / filename).read_bytes()
        assert (website_output / "downloads" / filename).read_bytes() == (notebooks / filename).read_bytes()
    monkeypatch.setattr(modeling_examples, "regenerate_example",
                        lambda example, **kwargs: calls.append((example.id, kwargs)))
    monkeypatch.setattr(sys, "argv", ["modeling_examples", "regenerate", "ecommerce", "--output-dir", str(tmp_path)])
    modeling_examples.main()
    assert calls == [("ecommerce", {"output_dir": command_output}),
                     ("ecommerce", {"output_dir": website_output}),
                     ("ecommerce", {"output_path": tmp_path / "ecommerce.json"})]
    for arguments in (("convert", "missing"), ("build-docs", "--check")):
        monkeypatch.setattr(sys, "argv", ["modeling_examples", *arguments])
        with pytest.raises(SystemExit) as error:
            modeling_examples.main()
        assert error.value.code == 2


@titled("Conversion reproduces committed cleared notebooks and output-free readings without executing scenarios")
def test_generated_example_presentations_are_current(monkeypatch):
    import sys
    monkeypatch.setattr(modeling_examples, "_execute_notebook",
                        lambda *args, **kwargs: pytest.fail("freshness checking executed a scenario"))
    monkeypatch.setattr(sys, "argv", ["modeling_examples", "convert", "--check"])
    modeling_examples.main()
    notebooks = Path(__file__).resolve().parents[1] / "notebooks"
    for presentation in modeling_examples.registered_presentations():
        website = modeling_examples._presentation_notebook(presentation, website_links=True)
        website_prose = "\n".join(cell.source for cell in website.cells if cell.cell_type == "markdown")
        assert "https://boavizta.github.io/e-footprint/tutorial/" not in website_prose
        scenario_id = presentation.id if presentation.id in {"ai_chatbot", "genai_video", "smart_building"} else "ecommerce"
        scenario_url = f"https://e-footprint.boavizta.org/example/{scenario_id}/"
        scenario_label = {
            "ecommerce": "Load this scenario in the interface",
            "ai_chatbot": "Load the scenario in the interface",
            "genai_video": "Load the scenario in the interface",
            "smart_building": "Load the scenario in the interface",
            "database_modeling": "Load the full e-commerce scenario",
            "server_to_server_interaction": "Load the full e-commerce scenario",
        }.get(presentation.id)
        if scenario_label:
            assert website_prose.count(scenario_url) == 1
            assert f"[{scenario_label}]({scenario_url})" in website_prose
            assert f"[{scenario_label}]({scenario_url})" in website.cells[0].source
        if getattr(presentation, "section_ids", ()):
            assert website.cells[-1].source.startswith("Continue with the [complete tutorial](tutorial.md#geographic-demand)")
        elif presentation.id in {"iot_industrial", "machine_learning_workflow", "video_streaming"}:
            assert "](tutorial.md#" in website_prose
        if presentation.id == "iot_industrial":
            assert "[How to model edge hardware](smart_building.md)" in website_prose
        if presentation.id == "database_modeling":
            assert website.cells[0].source.startswith("# How to model a database")
            for explanation in ("buffer", "tables and indexes", "data_storage_duration", "data_replication_factor",
                                "net durable growth", "## Pitfalls", "Averaging different operations", "`Source`"):
                assert explanation in website_prose
            assert "](Server.md#base_ram_consumption)" in website_prose
            assert "](server_to_server_interaction.md)" in website_prose
            code = "\n".join(cell.source for cell in website.cells if cell.cell_type == "code")
            assert "UsagePattern" not in code and "duplicate_system" not in code and "output_dir" not in code
        if presentation.id == "server_to_server_interaction":
            assert website.cells[0].source.startswith("# How to model server-to-server interaction")
            assert "## Pitfalls" in website.cells[-2].source
            assert "](UsageJourneyStep.md)" in website_prose and "](methodology.md)" in website_prose
            code = "\n".join(cell.source for cell in website.cells if cell.cell_type == "code")
            assert "output_dir" not in code and "include_calculated_values" not in code
        if presentation.id == "machine_learning_workflow":
            assert "## Pitfalls" in website.cells[-1].source
            assert "](GPUServer.md)" in website_prose and "](EcoLogitsGenAIExternalAPI.md)" in website_prose
            assert "[how to model calls to a hosted language model](ai_chatbot.md)" in " ".join(website_prose.split())
        if presentation.id == "video_streaming":
            assert "## Pitfalls" in website.cells[-1].source
            assert "](VideoStreaming.md)" in website_prose and "](VideoStreamingJob.md)" in website_prose
        for suffix in (".md", ".ipynb", "_without_plots.ipynb", ".py", "_without_plots.py"):
            contents = (notebooks / f"{presentation.id}{suffix}").read_text()
            if scenario_label:
                assert contents.count(scenario_url) == 1
                assert f"[{scenario_label}]({scenario_url})" in contents
            if getattr(presentation, "section_ids", ()):
                assert contents.count("[complete tutorial]") == 1
                assert "https://boavizta.github.io/e-footprint/tutorial/#geographic-demand" in contents
            elif presentation.id == "ecommerce":
                assert "[complete tutorial]" not in contents and "[full tutorial]" not in contents
                assert "## Pitfalls" not in contents and "# How to model a database" not in contents
            if presentation.id == "iot_industrial":
                assert "[How to model edge hardware](https://boavizta.github.io/e-footprint/smart_building/)" in contents
                assert "](smart_building.md)" not in contents
            if presentation.id == "database_modeling":
                assert "How to model a database" in contents and "Pitfalls" in contents
                assert "https://boavizta.github.io/e-footprint/Server/#base_ram_consumption" in contents
                assert "https://boavizta.github.io/e-footprint/server_to_server_interaction/" in contents
                assert "{param:" not in contents and "{class:" not in contents
            if presentation.id == "server_to_server_interaction":
                assert "## Pitfalls" in contents
                assert "https://boavizta.github.io/e-footprint/UsageJourneyStep/" in contents
                assert "](UsageJourneyStep.md)" not in contents and "](methodology.md)" not in contents
            if presentation.id == "machine_learning_workflow":
                assert "## Pitfalls" in contents
                assert "https://boavizta.github.io/e-footprint/GPUServer/" in contents
                assert "](GPUServer.md)" not in contents and "](EcoLogitsGenAIExternalAPI.md)" not in contents
                assert "[how to model calls to a hosted language model](https://boavizta.github.io/e-footprint/ai_chatbot/)" in " ".join(contents.split())
            if presentation.id == "video_streaming":
                assert "## Pitfalls" in contents
                assert "https://boavizta.github.io/e-footprint/VideoStreaming/" in contents
                assert "](VideoStreaming.md)" not in contents and "](VideoStreamingJob.md)" not in contents
            for unsupported in ("{{ config.extra.interface_base_url }}", "](tutorial.md", "](tutorial_edge.md"):
                assert unsupported not in contents, f"Website-only link in {presentation.id}{suffix}"


@titled("Downloaded presentations use public addresses for arbitrary local page links, preserving fragments and leaving external and same-page links intact")
def test_downloaded_presentations_resolve_relative_page_links(tmp_path):
    source = tmp_path / "scenario.py"
    source.write_text('''# %% [markdown]
# [Class page](AnyClass.md#details) and [tutorial](guides/topic.md?mode=full#section).
# [External](https://example.com/guide.md) and [same page](#current-section).
# [Other file](data.json) and ![diagram](diagram.md) stay as authored.
# [Angle](<AnyClass.md#details>) and [reference][page] and [angle reference][angle-page].
#
# [page]: AnyClass.md#details "Page title"
# [angle-page]: <guides/topic.md?mode=full#section>
''')
    example = SimpleNamespace(id="example", source_path=source)

    notebook = modeling_examples._presentation_notebook(example)
    prose = "\n".join(cell.source for cell in notebook.cells if cell.cell_type == "markdown")

    assert "[Class page](https://boavizta.github.io/e-footprint/AnyClass/#details)" in prose
    assert "[tutorial](https://boavizta.github.io/e-footprint/guides/topic/?mode=full#section)" in prose
    assert "[External](https://example.com/guide.md)" in prose
    assert "[same page](#current-section)" in prose
    assert "[Other file](data.json)" in prose
    assert "![diagram](diagram.md)" in prose
    assert "[Angle](<https://boavizta.github.io/e-footprint/AnyClass/#details>)" in prose
    assert "[reference][page] and [angle reference][angle-page]" in prose
    assert '[page]: https://boavizta.github.io/e-footprint/AnyClass/#details "Page title"' in prose
    assert "[angle-page]: <https://boavizta.github.io/e-footprint/guides/topic/?mode=full#section>" in prose


@titled("Percent metadata preserves source order, explicit sections, construction boundaries and plot-dependent prose across supported selections")
def test_percent_cell_selections_preserve_the_published_views(tmp_path):
    source = tmp_path / "scenario.py"
    source.write_text('''# %% [markdown] {"tags": ["section:intro"]}
# A complete model.
# %% {"tags": ["notebook-setup"]}
raise RuntimeError("reading must never execute")
# %% {"tags": ["section:imports"]}
value = 1
# %% {"tags": ["section:model", "baseline-end"]}
system = value
# %% {"tags": ["section:inspection"]}
print(system)
# %% [markdown] {"tags": ["plot", "section:inspection"]}
# The chart below shows the result.
# %% {"tags": ["plot", "section:inspection"]}
plot(system)
# %% {"tags": ["section:experiment"]}
variant = system + 1
''')
    notebook = read_example_notebook(source)
    original = nbformat.writes(notebook)
    assert notebook.cells[0].cell_type == "markdown"
    assert notebook.cells[3].metadata.tags == ["section:model", "baseline-end"]
    assert len(select_example_cells(notebook).cells) == 8
    assert [cell.source for cell in select_example_cells(notebook, without_plots=True).cells] == [
        "A complete model.", "value = 1", "system = value", "print(system)", "variant = system + 1"]
    assert [cell.source for cell in select_example_cells(notebook, baseline_only=True, without_plots=True).cells] == [
        "A complete model.", "value = 1", "system = value"]
    assert [cell.source for cell in select_example_cells(
        notebook, section_ids=("model", "imports")).cells] == ["value = 1", "system = value"]
    assert [cell.source for cell in select_example_cells(
        notebook, section_ids=("inspection",), without_plots=True).cells] == ["print(system)"]
    assert nbformat.writes(notebook) == original
    notebook.cells[3].metadata.tags.remove("baseline-end")
    with pytest.raises(ValueError, match="exactly one baseline-end"):
        select_example_cells(notebook, baseline_only=True)


@titled("Conversion clears outputs and writes reproducible notebook, Markdown and Python artifacts without executing selected cells")
def test_conversion_is_passive_and_reproducible(tmp_path, monkeypatch):
    source = tmp_path / "source.py"
    source.write_text('''# %% [markdown]
# The complete lesson.
# %%
raise AssertionError("conversion executed a cell")
# %% [markdown] {"tags": ["plot"]}
# Plot-dependent explanation.
# %% {"tags": ["plot"]}
plot()
# %% [markdown] {"tags": ["notebook-setup"]}
# Notebook setup instructions.
# %% {"tags": ["notebook-setup"]}
raise AssertionError("notebook setup executed")
''')
    notebook = read_example_notebook(source)
    notebook.cells[1].outputs = [nbformat.v4.new_output("stream", text="sentinel-output")]
    notebook.cells[1].execution_count = 42
    monkeypatch.setattr(modeling_examples, "read_example_notebook", lambda path: notebook)
    example = SimpleNamespace(id="lesson", source_path=source)
    output = tmp_path / "derived"
    paths = write_example_presentations(example, output_dir=output)
    before = {name: path.read_bytes() for name, path in paths.items()}
    assert all(b"sentinel-output" not in data for data in before.values())
    for name in ("notebook", "notebook_without_plots"):
        derived = nbformat.read(paths[name], as_version=4)
        assert all(cell.outputs == [] and cell.execution_count is None for cell in derived.cells if cell.cell_type == "code")
    reading = paths["reading"].read_text()
    assert "The complete lesson." in reading
    assert "Plot-dependent explanation." not in reading
    assert "plot()" not in reading
    assert "Notebook setup instructions." not in reading
    assert "notebook setup executed" not in reading
    assert "Plot-dependent explanation." in paths["python"].read_text()
    assert "Notebook setup instructions." in paths["python"].read_text()
    assert "Plot-dependent explanation." not in paths["python_without_plots"].read_text()
    compile(paths["python"].read_text(), str(paths["python"]), "exec")
    write_example_presentations(example, output_dir=output)
    write_example_presentations(example, output_dir=output, check=True)
    assert {name: path.read_bytes() for name, path in paths.items()} == before
    paths["reading"].write_text("stale")
    with pytest.raises(ValueError, match="stale"):
        write_example_presentations(example, output_dir=output, check=True)
    assert paths["reading"].read_text() == "stale"
    missing = tmp_path / "missing"
    with pytest.raises(ValueError, match="missing or stale"):
        write_example_presentations(example, output_dir=missing, check=True)
    assert not missing.exists()


@titled("Documentation execution isolates kernels and output directories, embeds generated resources and propagates cell failures")
@needs_viz
def test_documentation_execution_is_isolated_and_retains_resources(tmp_path):
    source = tmp_path / "source.py"
    source.write_text('''# %% [markdown]
# Executed results
# See the [export lesson](tutorial.md#export-to-the-interface).
# %%
from pathlib import Path
import matplotlib.pyplot as plt
from IPython.display import IFrame, display
seen = globals().get("seen", 0) + 1
print(f"fresh session: {seen}")
print(Path.cwd())
plt.plot([1, 2], [3, 4]);
# %% [markdown]
# Before graph
# %%
Path("graphs").mkdir()
Path("graphs/graph with spaces.html").write_text('<html><script src="graph.js"></script>real graph</html>')
Path("graphs/graph.js").write_text("window.graphLoaded = true;")
Path("graphs/shape.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
display(IFrame("graphs/graph with spaces.html", width=700, height=400))
# %% [markdown]
# After graph
''')
    example = SimpleNamespace(id="lesson", source_path=source, doc_path="lesson.md")
    first = build_example_documentation(example, output_dir=tmp_path / "first")
    second = build_example_documentation(example, output_dir=tmp_path / "second", website_links=True)
    assert "](https://boavizta.github.io/e-footprint/tutorial/#export-to-the-interface)" in first["reading"].read_text()
    assert "](tutorial.md#export-to-the-interface)" in second["reading"].read_text()
    assert "](tutorial.md#export-to-the-interface)" in nbformat.read(second["notebook"], as_version=4).cells[0].source
    for artifacts in (first, second):
        markdown = artifacts["reading"].read_text()
        assert "fresh session: 1" in markdown
        assert "fresh session: 2" not in markdown
        iframe = 'src="lesson_files/graphs/graph%20with%20spaces.html"'
        assert markdown.count(iframe) == 1
        assert markdown.index("Before graph") < markdown.index(iframe) < markdown.index("After graph")
        assert "![shape]" not in markdown
        assert (artifacts["resources"] / "graphs/shape.svg").is_file()
        assert (artifacts["resources"] / "graphs/graph.js").read_text() == "window.graphLoaded = true;"
        assert list(artifacts["resources"].glob("*.png"))
        executed = nbformat.read(artifacts["notebook"], as_version=4)
        assert any(cell.get("outputs") for cell in executed.cells)
        assert not any(cell.source == "%matplotlib inline" for cell in executed.cells)
    assert not (tmp_path / "graphs").exists()
    assert not Path("graphs/graph with spaces.html").exists()
    source.write_text("# %%\nraise RuntimeError('authoring failure')\n")
    with pytest.raises(Exception, match="authoring failure"):
        build_example_documentation(example, output_dir=tmp_path / "failed")
    assert not (tmp_path / "failed").exists()


@titled("Construction regeneration uses stable object and source ids without changing parent-process flags or running later cells")
def test_construction_regeneration_is_deterministic_and_isolated(tmp_path):
    from efootprint.abstract_modeling_classes.explainable_object_base_class import Source
    from efootprint.abstract_modeling_classes.modeling_object import ModelingObject
    from efootprint.api_utils.json_to_system import load_system
    from efootprint.api_utils.system_to_json import system_to_json

    source = tmp_path / "source.py"
    source.write_text('''# %% {"tags": ["notebook-setup"]}
raise AssertionError("baseline ran notebook setup")
# %%
from efootprint.abstract_modeling_classes.explainable_object_base_class import Source
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.builders.time_builders import create_source_hourly_values_from_list
from efootprint.constants.countries import Countries
from efootprint.constants.units import u
from efootprint.core.hardware.network import Network
from efootprint.core.system import System
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_pattern import UsagePattern
source = Source("measured network energy")
network = Network("network", SourceValue(0.05 * u.kWh / u.GB, source))
journey = UsageJourney("visit", [])
pattern = UsagePattern("visits", [journey], [], network, Countries.FRANCE(), create_source_hourly_values_from_list([1, 2]))
# %% {"tags": ["baseline-end"]}
system = System("tiny system", [pattern], [])
# %%
raise AssertionError("baseline ran later experiments")
# %% {"tags": ["plot"]}
raise AssertionError("baseline ran plots")
''')
    flags = ModelingObject._use_name_as_id, Source._use_name_as_id
    example = SimpleNamespace(id="lesson", source_path=source)
    first = regenerate_example(example, output_path=tmp_path / "first.json")
    second = regenerate_example(example, output_path=tmp_path / "second.json")
    assert first.read_bytes() == second.read_bytes()
    assert (ModelingObject._use_name_as_id, Source._use_name_as_id) == flags
    document = json.loads(first.read_text())
    loaded = load_system(document)
    assert loaded.id == "tiny-system"
    assert loaded.usage_patterns[0].network.id == "network"
    assert loaded.usage_patterns[0].network.bandwidth_energy_intensity.source.id == "measured-network-energy"
    assert document == system_to_json(loaded, save_computed_state=False)
    assert not (tmp_path / "lesson.md").exists()
