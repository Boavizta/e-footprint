"""Conversion and explicit execution of canonical modeling examples."""
from copy import deepcopy
import os
import re
import shutil
import tempfile
from urllib.parse import quote, unquote, urlsplit, urlunsplit
from pathlib import Path

import jupytext
import nbformat
from nbclient import NotebookClient
from nbconvert import MarkdownExporter

from efootprint.narrate import built, narrate, planned


def read_example_notebook(source_path: Path):
    built("executable-modeling-documentation#source-format:read-percent")
    narrate("The scenario source supplies prose, code cells and presentation tags without importing or executing its modeling code.", step="example-publication:read")
    notebook = jupytext.read(source_path, fmt="py:percent")
    for index, cell in enumerate(notebook.cells):
        cell["id"] = f"cell-{index:03d}"
    return notebook


def select_example_cells(notebook, *, without_plots: bool = False, baseline_only: bool = False,
                         section_ids: tuple[str, ...] = ()):
    built("executable-modeling-documentation#source-format:ordered-selection")
    narrate("Selection preserves source order: plot-dependent prose follows its plot cells, and packaged-model generation stops at the initial construction boundary.", step="example-publication:select")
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


def _cleared_notebook(notebook):
    cleared = deepcopy(notebook)
    for cell in cleared.cells:
        if cell.cell_type == "code":
            cell.outputs = []
            cell.execution_count = None
    return cleared


def write_example_presentations(example, *, output_dir: Path, check: bool = False):
    """Convert metadata's id/source_path and optional section_ids, returning named artifact paths.

    A check compares bytes without creating directories or changing any existing artifact.
    """
    built("executable-modeling-documentation#presentation-tools:convert")
    notebook = read_example_notebook(example.source_path)
    sections = getattr(example, "section_ids", ())
    complete = _cleared_notebook(select_example_cells(notebook, section_ids=sections))
    without_plots = _cleared_notebook(select_example_cells(notebook, section_ids=sections, without_plots=True))
    narrate("Conversion derives cleared notebooks and complete readings from the same source without running the scenario or contacting external services.", step="example-publication:convert")
    markdown, _ = MarkdownExporter().from_notebook_node(without_plots)
    contents = {
        "notebook": (f"{example.id}.ipynb", nbformat.writes(complete) + "\n"),
        "notebook_without_plots": (f"{example.id}_without_plots.ipynb", nbformat.writes(without_plots) + "\n"),
        "reading": (f"{example.id}.md", markdown),
        "python": (f"{example.id}.py", jupytext.writes(complete, fmt="py:percent")),
        "python_without_plots": (f"{example.id}_without_plots.py", jupytext.writes(without_plots, fmt="py:percent")),
    }
    paths = {name: Path(output_dir) / filename for name, (filename, _) in contents.items()}
    for name, (_, content) in contents.items():
        path = paths[name]
        if check:
            if not path.is_file() or path.read_bytes() != content.encode("utf-8"):
                raise ValueError(f"Generated example artifact is missing or stale: {path}")
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8")
    return paths


def _execute_notebook(notebook, *, work_dir: Path, setup: str):
    executed = deepcopy(notebook)
    executed.cells.insert(0, nbformat.v4.new_code_cell(setup))
    repository = str(Path(__file__).resolve().parents[2])
    environment = {**os.environ, "PYTHONPATH": os.pathsep.join(filter(None, (repository, os.environ.get("PYTHONPATH"))))}
    NotebookClient(executed, timeout=600, kernel_name="python3", resources={"metadata": {"path": str(work_dir)}}).execute(env=environment)
    executed.cells.pop(0)
    return executed


def build_example_documentation(example, *, output_dir: Path):
    """Execute a fresh reading and export outputs plus local chart/graph resources.

    The notebook runs in a temporary directory; only its presentation files reach output_dir.
    Sources explicitly display local files; copying a resource creates no additional display.
    """
    built("executable-modeling-documentation#presentation-tools:execute-docs")
    notebook = select_example_cells(read_example_notebook(example.source_path), section_ids=getattr(example, "section_ids", ()))
    narrate("Documentation execution publishes numerical outputs, charts and their resources from a fresh session; its results never overwrite the packaged model.", step="example-publication:publish")
    destination = Path(output_dir) / getattr(example, "doc_path", f"{example.id}.md")
    resource_name = f"{destination.stem}_files"
    resource_dir = destination.parent / resource_name
    with tempfile.TemporaryDirectory(prefix=f"efootprint-{example.id}-") as temporary:
        work_dir = Path(temporary).resolve()
        executed = _execute_notebook(notebook, work_dir=work_dir, setup="%matplotlib inline")

        def publish_local_url(match):
            url = urlsplit(match["url"])
            if url.scheme or url.netloc or not url.path:
                return match[0]
            local_path = (work_dir / unquote(url.path)).resolve()
            if not local_path.is_file() or not local_path.is_relative_to(work_dir):
                return match[0]
            resource_path = Path(resource_name) / local_path.relative_to(work_dir)
            published = urlunsplit(("", "", quote(resource_path.as_posix()), url.query, url.fragment))
            return f'{match["attribute"]}{match["quote"]}{published}{match["quote"]}'

        for cell in executed.cells:
            for output in cell.get("outputs", ()):
                data = output.get("data", {})
                if "text/html" in data:
                    data["text/html"] = re.sub(
                        r'''(?P<attribute>\b(?:src|href)\s*=\s*)(?P<quote>["'])(?P<url>.*?)(?P=quote)''',
                        publish_local_url, data["text/html"], flags=re.IGNORECASE)
        markdown, resources = MarkdownExporter().from_notebook_node(
            executed, resources={"unique_key": destination.stem, "output_files_dir": resource_name})
        destination.parent.mkdir(parents=True, exist_ok=True)
        for filename, data in resources.get("outputs", {}).items():
            path = destination.parent / filename
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        for path in sorted(work_dir.rglob("*")):
            if path.is_file():
                relative = path.relative_to(work_dir)
                target = resource_dir / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(path, target)
        destination.write_text(markdown, encoding="utf-8")
        notebook_path = destination.with_suffix(".ipynb")
        nbformat.write(executed, notebook_path)
    return {"reading": destination, "notebook": notebook_path, "resources": resource_dir}


def regenerate_example(example, *, output_path: Path):
    built("executable-modeling-documentation#baseline-tools:regenerate")
    notebook = select_example_cells(read_example_notebook(example.source_path), baseline_only=True, without_plots=True)
    narrate("Explicit regeneration saves the initial model with stable ids in an isolated session, leaving later experiments and visualizations outside the packaged example.", step="example-publication:baseline")
    target = Path(output_path).resolve()
    target.parent.mkdir(parents=True, exist_ok=True)
    setup = (
        "from efootprint.abstract_modeling_classes.modeling_object import ModelingObject\n"
        "from efootprint.abstract_modeling_classes.explainable_object_base_class import Source\n"
        "ModelingObject._use_name_as_id = True\n"
        "Source._use_name_as_id = True"
    )
    notebook.cells.append(nbformat.v4.new_code_cell(
        "from efootprint.api_utils.system_to_json import system_to_json\n"
        f"system_to_json(system, output_filepath={str(target)!r}, save_computed_state=False)"))
    with tempfile.TemporaryDirectory(prefix=f"efootprint-{example.id}-baseline-") as temporary:
        _execute_notebook(notebook, work_dir=Path(temporary), setup=setup)
    return target


def main():
    planned("executable-modeling-documentation#publication-command:command", "Expose python -m docs_sources.doc_utils.modeling_examples with convert, build-docs and regenerate, dispatching to `write_example_presentations`, `build_example_documentation` and `regenerate_example`.")
    raise NotImplementedError("planned: executable-modeling-documentation#publication-command")

