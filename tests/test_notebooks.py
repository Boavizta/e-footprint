"""Execute the committed presentations as users receive them, in fresh sessions."""
import os
from pathlib import Path
import subprocess
import sys

import pytest

pytest.importorskip("jupytext")
nbformat = pytest.importorskip("nbformat")
pytest.importorskip("nbclient")
pytest.importorskip("nbconvert")

from comprehension_harness.python.declare import titled
from docs_sources.doc_utils.modeling_examples import _execute_notebook, registered_presentations
from tests.optional_dependencies import needs_viz
from tests.test_modeling_examples import _ECOMMERCE_API_SETUP


@needs_viz
@titled("executable-modeling-documentation#presentations: Published notebook and Python sequences execute in fresh sessions with fixed external responses, with and without plots [selected-example-runs]")
def test_published_sequences_execute_from_fresh_sessions(tmp_path):
    repository = Path(__file__).resolve().parents[1]
    for presentation in registered_presentations():
        for without_plots in (False, True):
            stem = presentation.id + ("_without_plots" if without_plots else "")
            notebook_work = tmp_path / f"{stem}-notebook"
            notebook_work.mkdir()
            notebook = nbformat.read(repository / "notebooks" / f"{stem}.ipynb", as_version=4)
            executed = _execute_notebook(notebook, work_dir=notebook_work,
                                         setup="%matplotlib inline\n" + _ECOMMERCE_API_SETUP)
            assert all(output.output_type != "error" for cell in executed.cells
                       for output in cell.get("outputs", ()))
            if presentation.id in {"machine_learning_workflow", "video_streaming"}:
                assert not (notebook_work / f"{presentation.id}_outputs").exists()
            if presentation.id == "machine_learning_workflow":
                printed = "\n".join(output.text for cell in executed.cells
                                    for output in cell.get("outputs", ()) if output.output_type == "stream")
                assert "Training footprint:" in printed and "Inference footprint:" in printed
            python_work = tmp_path / f"{stem}-python"
            python_work.mkdir()
            script = repository / "notebooks" / f"{stem}.py"
            subprocess.run([sys.executable, "-c", _ECOMMERCE_API_SETUP +
                            f"\nimport runpy\nrunpy.run_path({str(script)!r}, run_name='__main__')"],
                           cwd=python_work, env={**os.environ, "MPLBACKEND": "Agg"},
                           check=True, capture_output=True, text=True, timeout=120)
            if presentation.id in {"machine_learning_workflow", "video_streaming"}:
                assert not (python_work / f"{presentation.id}_outputs").exists()
