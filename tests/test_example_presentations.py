"""Planned checks of generated example artifacts."""
import nbformat
import pytest

from comprehension_harness.python.declare import planned_test, titled
from docs_sources.doc_utils.modeling_examples import read_example_notebook, select_example_cells


@planned_test("executable-modeling-documentation#publication-command: `main` exposes explicit conversion, documentation execution and packaged-model regeneration commands")
def test_example_authoring_command_operations():
    pass


@planned_test("executable-modeling-documentation#presentations: Conversion reproduces committed cleared notebooks and output-free readings without executing scenarios")
def test_generated_example_presentations_are_current():
    pass


@titled("executable-modeling-documentation#source-format: Percent metadata preserves source order, explicit sections, construction boundaries and plot-dependent prose across supported selections")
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


@planned_test("executable-modeling-documentation#presentation-tools: Conversion clears outputs and writes reproducible notebook, Markdown and Python artifacts without executing selected cells")
def test_conversion_is_passive_and_reproducible():
    pass


@planned_test("executable-modeling-documentation#presentation-tools: Documentation execution isolates kernels and output directories, embeds generated resources and propagates cell failures")
def test_documentation_execution_is_isolated_and_retains_resources():
    pass


@planned_test("executable-modeling-documentation#baseline-tools: Construction regeneration uses stable object and source ids without changing parent-process flags or running later cells")
def test_construction_regeneration_is_deterministic_and_isolated():
    pass
