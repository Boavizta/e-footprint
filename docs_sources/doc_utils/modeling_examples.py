"""Conversion and explicit execution of canonical modeling examples."""
import argparse
from copy import deepcopy
import os
import re
import shutil
import tempfile
from urllib.parse import quote, unquote, urlsplit, urlunsplit
from pathlib import Path
from types import SimpleNamespace

import jupytext
import nbformat
from nbclient import NotebookClient
from nbconvert import MarkdownExporter

from efootprint.narrate import built, narrate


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


def _presentation_notebook(example, *, website_links: bool = False):
    """Add focused-guide navigation and resolve tutorial links for the presentation."""
    notebook = select_example_cells(read_example_notebook(example.source_path),
                                    section_ids=getattr(example, "section_ids", ()))
    if example.id == "database_modeling":
        introduction, pitfalls = Path(__file__).with_name("database_modeling.md").read_text().split("<!-- worked-example -->")
        notebook.cells = [nbformat.v4.new_markdown_cell(introduction.strip(), id="database-introduction"),
                          *notebook.cells,
                          nbformat.v4.new_markdown_cell(pitfalls.strip(), id="database-pitfalls")]
    elif example.id == "server_to_server_interaction":
        notebook.cells.insert(0, nbformat.v4.new_markdown_cell(
            f"# {example.name}\n\n"
            "Connect an application's jobs and its database queries in one usage journey.\n\n"
            "[Load the full e-commerce scenario](https://e-footprint.boavizta.org/example/ecommerce/).",
            id="interaction-introduction"))
    if getattr(example, "section_ids", ()):
        notebook.cells.append(nbformat.v4.new_markdown_cell(
            f"Continue with the [complete tutorial]({example.tutorial_doc_path}#geographic-demand) "
            "to add demand and inspect the model's footprint.",
            id="guide-continuation"))
    if not website_links:
        # Canonical prose uses MkDocs destinations; downloaded readings have no website base URL.
        from efootprint.modeling_examples.introductory.registry import INTRODUCTORY_EXAMPLES

        for cell in notebook.cells:
            if cell.cell_type == "markdown":
                if example.id == "database_modeling":
                    for page in ("Server", "Storage", "Job", "server_to_server_interaction"):
                        cell.source = cell.source.replace(
                            f"]({page}.md", f"](https://boavizta.github.io/e-footprint/{page}/")
                for tutorial in INTRODUCTORY_EXAMPLES:
                    cell.source = cell.source.replace(
                        f"]({tutorial.doc_path}#", f"](https://boavizta.github.io/e-footprint/{Path(tutorial.doc_path).stem}/#")
    return notebook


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
    notebook = _presentation_notebook(example)
    complete = _cleared_notebook(notebook)
    without_plots = _cleared_notebook(select_example_cells(notebook, without_plots=True))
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


def build_example_documentation(example, *, output_dir: Path, website_links: bool = False):
    """Execute a fresh reading and export outputs plus local chart/graph resources.

    The notebook runs in a temporary directory; only its presentation files reach output_dir.
    Sources explicitly display local files; copying a resource creates no additional display.
    """
    built("executable-modeling-documentation#presentation-tools:execute-docs")
    notebook = _presentation_notebook(example, website_links=website_links)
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



def build_website_example_documentation(example, *, output_dir: Path):
    """Publish one executed view with MkDocs URLs and cleared presentation downloads."""
    paths = build_example_documentation(example, output_dir=output_dir, website_links=True)
    content = paths["reading"].read_text()
    # Raw HTML iframe URLs are not rewritten by MkDocs when it creates page directories.
    resource_name = paths["resources"].name
    content = content.replace(f'src="{resource_name}/', f'src="../{resource_name}/')
    content = content.replace(f"src='{resource_name}/", f"src='../{resource_name}/")
    content = re.sub(r'(<iframe[^>]*src="([^"]+)")',
                     r'<p><a href="\2" target="_blank">Open visualization in a full window</a></p>\n\1', content)
    download_dir = Path(output_dir) / "downloads"
    download_dir.mkdir(exist_ok=True)
    notebooks = Path(__file__).resolve().parents[2] / "notebooks"
    for suffix in (".ipynb", "_without_plots.ipynb", ".py", "_without_plots.py"):
        filename = f"{example.id}{suffix}"
        shutil.copyfile(notebooks / filename, download_dir / filename)
    downloads = (f"[Notebook](downloads/{example.id}.ipynb) · "
                 f"[Notebook without plots](downloads/{example.id}_without_plots.ipynb) · "
                 f"[Python](downloads/{example.id}.py) · "
                 f"[Python without plots](downloads/{example.id}_without_plots.py)\n\n")
    paths["reading"].write_text(downloads + content)
    return paths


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


def registered_presentations():
    """Return the tutorials and prerequisite-complete guides the website publishes."""
    from efootprint.modeling_examples.how_to.registry import HOW_TO_EXAMPLES, HOW_TO_GUIDES
    from efootprint.modeling_examples.introductory.registry import INTRODUCTORY_EXAMPLES

    examples = {example.id: example for example in (*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES)}
    sourcefiles = Path(__file__).resolve().parents[1] / "mkdocs_sourcefiles"
    return (*INTRODUCTORY_EXAMPLES, *(
        SimpleNamespace(id=guide.id, name=guide.name, source_path=examples[guide.example_id].source_path,
                        doc_path=guide.doc_path, section_ids=guide.section_ids,
                        tutorial_doc_path=getattr(examples[guide.example_id], "doc_path", None),
                        reading_path=(sourcefiles / guide.doc_path if guide.section_ids
                                      else examples[guide.example_id].reading_path))
        for guide in HOW_TO_GUIDES
    ))


def main():
    built("executable-modeling-documentation#publication-command:command")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operation", choices=("convert", "build-docs", "regenerate"))
    parser.add_argument("ids", nargs="*", help="Scenario or presentation ids; omitted means all")
    parser.add_argument("--output-dir", type=Path)
    parser.add_argument("--check", action="store_true", help="Compare conversions without executing or writing")
    arguments = parser.parse_args()
    if arguments.check and arguments.operation != "convert":
        parser.error("--check is only available for convert")
    repository = Path(__file__).resolve().parents[2]
    if arguments.operation == "regenerate":
        from efootprint.modeling_examples.how_to.registry import HOW_TO_EXAMPLES
        from efootprint.modeling_examples.introductory.registry import INTRODUCTORY_EXAMPLES
        entries = (*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES)
    else:
        entries = registered_presentations()
    unknown = set(arguments.ids) - {entry.id for entry in entries}
    if unknown:
        parser.error("Unknown ids: " + ", ".join(sorted(unknown)))
    for entry in entries:
        if arguments.ids and entry.id not in arguments.ids:
            continue
        if arguments.operation == "regenerate":
            target = (arguments.output_dir / f"{entry.id}.json" if arguments.output_dir else entry.json_path)
            regenerate_example(entry, output_path=target)
        elif arguments.operation == "build-docs":
            build_website_example_documentation(entry, output_dir=(arguments.output_dir or
                                        repository / "docs_sources" / "generated_mkdocs_sourcefiles"))
        else:
            paths = write_example_presentations(entry, output_dir=arguments.output_dir or repository / "notebooks",
                                                check=arguments.check)
            if arguments.output_dir is None:
                # Preserve annotations owned by the suspended agent-guidance plan on generated guide readings.
                markers = "\n\n".join(line for line in entry.reading_path.read_text().splitlines()
                                       if "@planned agent-guidance#" in line) if entry.reading_path.exists() else ""
                content = (markers + "\n\n" if markers else "") + paths["reading"].read_text()
                if arguments.check:
                    if entry.reading_path.read_text() != content:
                        raise ValueError(f"Generated example reading is stale: {entry.reading_path}")
                else:
                    entry.reading_path.write_text(content)


if __name__ == "__main__":
    main()
