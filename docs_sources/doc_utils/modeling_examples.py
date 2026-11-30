"""Planned conversion and explicit execution of canonical modeling examples."""
from copy import deepcopy
from pathlib import Path

import jupytext

from efootprint.narrate import built, narrate, planned


def read_example_notebook(source_path: Path):
    built("executable-modeling-documentation#source-format:read-percent")
    narrate.planned("example-publication:read", "The scenario source supplies prose, code cells and presentation tags without importing or executing its modeling code.", changes=("executable-modeling-documentation#source-format:read-percent",))
    notebook = jupytext.read(source_path, fmt="py:percent")
    for index, cell in enumerate(notebook.cells):
        cell["id"] = f"cell-{index:03d}"
    return notebook


def select_example_cells(notebook, *, without_plots: bool = False, baseline_only: bool = False,
                         section_ids: tuple[str, ...] = ()):
    built("executable-modeling-documentation#source-format:ordered-selection")
    narrate.planned("example-publication:select", "Selection preserves source order: plot-dependent prose follows its plot cells, and packaged-model generation stops at the initial construction boundary.", changes=("executable-modeling-documentation#source-format:ordered-selection",))
    selected = deepcopy(notebook)
    cells = notebook.cells
    if baseline_only:
        boundaries = [index for index, cell in enumerate(cells) if "baseline-end" in cell.metadata.get("tags", ())]
        if len(boundaries) != 1:
            raise ValueError("Construction selection requires exactly one baseline-end cell binding system")
        cells = cells[:boundaries[0] + 1]
    section_tags = {f"section:{section_id}" for section_id in section_ids}
    selected.cells = [
        deepcopy(cell) for cell in cells
        if (not without_plots or not {"plot", "notebook-setup"}.intersection(cell.metadata.get("tags", ())))
        and (not section_tags or section_tags.intersection(cell.metadata.get("tags", ())))
    ]
    return selected


def write_example_presentations(example, *, output_dir: Path, check: bool = False):
    planned("executable-modeling-documentation#presentation-tools:convert", "Use `read_example_notebook` and `select_example_cells` to write cleared notebooks and output-free Markdown/Python; convert --check compares committed artifacts without execution.")
    narrate.planned("example-publication:convert", "Conversion derives cleared notebooks and complete readings from the same source without running the scenario or contacting external services.", changes=("executable-modeling-documentation#presentation-tools:convert",))
    raise NotImplementedError("planned: executable-modeling-documentation#presentation-tools")


def build_example_documentation(example, *, output_dir: Path):
    planned("executable-modeling-documentation#presentation-tools:execute-docs", "Use `read_example_notebook` and `select_example_cells` to execute fresh notebooks and retain their outputs and resources in generated documentation.")
    narrate.planned("example-publication:publish", "Documentation execution publishes numerical outputs, charts and their resources from a fresh session; its results never overwrite the packaged model.", changes=("executable-modeling-documentation#presentation-tools:execute-docs",))
    raise NotImplementedError("planned: executable-modeling-documentation#presentation-tools")


def regenerate_example(example, *, output_path: Path):
    planned("executable-modeling-documentation#baseline-tools:regenerate", "Use `read_example_notebook` and `select_example_cells` to execute construction with deterministic ids in a fresh kernel and save inputs-only JSON.")
    narrate.planned("example-publication:baseline", "Explicit regeneration saves the initial model with stable ids in an isolated session, leaving later experiments and visualizations outside the packaged example.", changes=("executable-modeling-documentation#baseline-tools:regenerate",))
    raise NotImplementedError("planned: executable-modeling-documentation#baseline-tools")


def main():
    planned("executable-modeling-documentation#publication-command:command", "Expose python -m docs_sources.doc_utils.modeling_examples with convert, build-docs and regenerate, dispatching to `write_example_presentations`, `build_example_documentation` and `regenerate_example`.")
    raise NotImplementedError("planned: executable-modeling-documentation#publication-command")

