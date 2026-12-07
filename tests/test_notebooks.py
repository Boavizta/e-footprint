"""Run the committed plot-free presentations as users receive them, in fresh processes.

Executing with plots and in Jupyter belongs to the documentation build (`docs_sources/doc_utils/main.py`).
"""
import json
from pathlib import Path

import pytest

from comprehension_harness.python.declare import titled
from efootprint.modeling_examples.how_to.registry import HOW_TO_EXAMPLES, HOW_TO_GUIDES
from efootprint.modeling_examples.introductory.registry import INTRODUCTORY_EXAMPLES
from tests.test_modeling_examples import _normalize_generated_ids, _run_python

# The published presentations (`registered_presentations()`, read without the notebook tooling).
PRESENTATION_IDS = [entry.id for entry in (*INTRODUCTORY_EXAMPLES, *HOW_TO_GUIDES)]
# Presentations sharing a packaged example's id run its whole scenario; section guides have their own ids.
PACKAGED_JSON_PATHS = {example.id: example.json_path for example in (*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES)}


@pytest.mark.parametrize("presentation_id", PRESENTATION_IDS)
@titled("Published plot-free Python scripts run in fresh processes with fixed external responses, print their "
        "results and, for packaged scenarios, end on the packaged model")
def test_published_plot_free_scripts_run_in_fresh_processes(presentation_id, tmp_path):
    script = Path(__file__).resolve().parents[1] / "notebooks" / f"{presentation_id}_without_plots.py"
    exported = tmp_path / "exported.json"
    work_dir = tmp_path / "work"
    work_dir.mkdir()
    code = f"import runpy\nnamespace = runpy.run_path({str(script)!r}, run_name='__main__')\n"
    json_path = PACKAGED_JSON_PATHS.get(presentation_id)
    if json_path is not None:
        code += ("from efootprint.api_utils.system_to_json import system_to_json\n"
                 f"system_to_json(namespace['system'], save_computed_state=False, output_filepath={str(exported)!r})\n")
    output = _run_python(code, work_dir)

    if json_path is not None:
        assert _normalize_generated_ids(json.loads(exported.read_text())) == (
            _normalize_generated_ids(json.loads(json_path.read_text())))
    if presentation_id in {"machine_learning_workflow", "video_streaming"}:
        assert not (work_dir / f"{presentation_id}_outputs").exists()
    if presentation_id == "machine_learning_workflow":
        assert "Training footprint:" in output and "Inference footprint:" in output
    expected_summary_labels = {
        "smart_building": ("Building gateway", "Thermostat", "Security camera", "Fleet total", "Gateway SSD manufacturing"),
        "ai_chatbot": ("Period total", "AI jobs footprint", "Web jobs footprint"),
        "genai_video": ("Period total", "Draft jobs footprint", "Final jobs footprint", "Upload job footprint"),
    }.get(presentation_id, ())
    if expected_summary_labels:
        observed_labels = tuple(label for line in output.splitlines() for label in expected_summary_labels
                                if line.strip().startswith(label))
        assert observed_labels == expected_summary_labels
    if presentation_id == "attributing_footprint":
        for label in ("Country France", "Country United States", "Job Serve a page",
                      "France job path Answer with the hosted model"):
            assert label in output
        hosted_use = [line for line in output.splitlines() if line.startswith("Use Hosted model server ")]
        assert any(line.endswith("kg CO2e") for line in hosted_use)
        assert any(line.endswith("kg CO2e per hour") for line in hosted_use)
    if presentation_id == "smart_building":
        for summary in (
            "Building gateway: 40 units; manufacturing 3.2 t CO₂e; use 8.7 t CO₂e",
            "Thermostat: 2,400 units; manufacturing 7.2 t CO₂e; use 40.9 t CO₂e",
            "Security camera: 960 units; manufacturing 11.5 t CO₂e; use 143.3 t CO₂e",
        ):
            assert summary in output
