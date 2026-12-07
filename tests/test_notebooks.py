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
from tests.test_modeling_examples import _FIXED_BOAVIZTA_RESPONSE_SETUP


@needs_viz
@titled("Published notebook and Python sequences execute in fresh sessions with fixed external responses, with and without plots")
def test_published_sequences_execute_from_fresh_sessions(tmp_path):
    repository = Path(__file__).resolve().parents[1]
    for presentation in registered_presentations():
        expected_summary_labels = {
            "smart_building": ("Building gateway", "Thermostat", "Security camera", "Fleet total", "Gateway SSD manufacturing"),
            "ai_chatbot": ("Period total", "AI jobs footprint", "Web jobs footprint"),
            "genai_video": ("Period total", "Draft jobs footprint", "Final jobs footprint", "Upload job footprint"),
        }.get(presentation.id, ())
        for without_plots in (False, True):
            stem = presentation.id + ("_without_plots" if without_plots else "")
            notebook_work = tmp_path / f"{stem}-notebook"
            notebook_work.mkdir()
            notebook = nbformat.read(repository / "notebooks" / f"{stem}.ipynb", as_version=4)
            executed = _execute_notebook(notebook, work_dir=notebook_work,
                                         setup="%matplotlib inline\n" + _FIXED_BOAVIZTA_RESPONSE_SETUP)
            assert all(output.output_type != "error" for cell in executed.cells
                       for output in cell.get("outputs", ()))
            printed = "\n".join(output.text for cell in executed.cells
                                for output in cell.get("outputs", ()) if output.output_type == "stream")
            if presentation.id in {"machine_learning_workflow", "video_streaming"}:
                assert not (notebook_work / f"{presentation.id}_outputs").exists()
            if presentation.id == "machine_learning_workflow":
                assert "Training footprint:" in printed and "Inference footprint:" in printed
            python_work = tmp_path / f"{stem}-python"
            python_work.mkdir()
            script = repository / "notebooks" / f"{stem}.py"
            python_result = subprocess.run(
                [sys.executable, "-c", _FIXED_BOAVIZTA_RESPONSE_SETUP +
                 f"\nimport runpy\nrunpy.run_path({str(script)!r}, run_name='__main__')"],
                cwd=python_work, env={**os.environ, "MPLBACKEND": "Agg"},
                check=True, capture_output=True, text=True, timeout=120)
            if expected_summary_labels:
                for output in (printed, python_result.stdout):
                    observed_labels = tuple(
                        label for line in output.splitlines() for label in expected_summary_labels
                        if line.strip().startswith(label))
                    assert observed_labels == expected_summary_labels
            if presentation.id == "attributing_footprint":
                for output in (printed, python_result.stdout):
                    for label in ("Country France", "Country United States", "Job Serve a page",
                                  "France job path Answer with the hosted model"):
                        assert label in output
                    hosted_use = [line for line in output.splitlines() if line.startswith("Use Hosted model server ")]
                    assert any(line.endswith("kg CO2e") for line in hosted_use)
                    assert any(line.endswith("kg CO2e per hour") for line in hosted_use)
            if presentation.id == "smart_building":
                for output in (printed, python_result.stdout):
                    for summary in (
                        "Building gateway: 40 units; manufacturing 3.2 t CO₂e; use 8.7 t CO₂e",
                        "Thermostat: 2,400 units; manufacturing 7.2 t CO₂e; use 40.9 t CO₂e",
                        "Security camera: 960 units; manufacturing 11.5 t CO₂e; use 143.3 t CO₂e",
                    ):
                        assert summary in output
            if presentation.id in {"machine_learning_workflow", "video_streaming"}:
                assert not (python_work / f"{presentation.id}_outputs").exists()
