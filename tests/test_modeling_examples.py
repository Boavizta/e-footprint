"""Tests for the ``efootprint.modeling_examples.how_to`` package.

Each test is parametrized over ``HOW_TO_EXAMPLES`` so adding a new example
automatically exercises load, compute, doc cross-references, and round-trip
stability against its authoring script.
"""
import inspect
import json
from collections import Counter
from pathlib import Path

import pytest

from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
from efootprint.abstract_modeling_classes.contextual_modeling_object_attribute import ContextualModelingObjectAttribute
from efootprint.abstract_modeling_classes.explainable_hourly_quantities import ExplainableHourlyQuantities
from efootprint.abstract_modeling_classes.explainable_recurrent_quantities import ExplainableRecurrentQuantities
from efootprint.api_utils.json_to_system import load_system, load_systems
from efootprint.api_utils.system_to_json import system_to_json
from efootprint.builders.timeseries import (
    ExplainableHourlyQuantitiesFromFormInputs,
    ExplainableRecurrentQuantitiesFromConstant,
    ExplainableRecurrentQuantitiesFromWeeklyPattern,
)
from efootprint.modeling_examples import load_introductory_example_system, load_example_system
from efootprint.modeling_examples.how_to.registry import (
    HOW_TO_GUIDES, HOW_TO_EXAMPLES, HowToGuide, HowToExample)
from efootprint.modeling_examples.introductory.registry import (
    INTRODUCTORY_EXAMPLES,
    IntroductoryExample,
)
from comprehension_harness.python.declare import planned_test, titled
from tests.optional_dependencies import needs_viz

MKDOCS_SOURCEFILES = (
    Path(__file__).resolve().parent.parent / "docs_sources" / "mkdocs_sourcefiles")

# Every loadable scenario a guide may point at: how-to examples plus introductory ones.
LOADABLE_EXAMPLE_IDS = {t.id for t in HOW_TO_EXAMPLES} | {t.id for t in INTRODUCTORY_EXAMPLES}

_example_params = pytest.mark.parametrize(
    "example", HOW_TO_EXAMPLES, ids=lambda t: t.id)
_guide_params = pytest.mark.parametrize(
    "guide", HOW_TO_GUIDES, ids=lambda g: g.id)
_introductory_example_params = pytest.mark.parametrize(
    "example", INTRODUCTORY_EXAMPLES, ids=lambda t: t.id)


def _modeling_object_ids(system_data: dict) -> list[str]:
    metadata_keys = {"efootprint_version", "Sources"}
    return [
        payload["id"]
        for class_key, objects_by_id in system_data.items()
        if class_key not in metadata_keys
        for payload in objects_by_id.values()
    ]


def _assert_input_timeseries_are_editable_builders(system, example_id: str) -> None:
    checked = []
    for obj in [system, *system.all_linked_objects]:
        obj = obj._value if isinstance(obj, ContextualModelingObjectAttribute) else obj
        init_params = inspect.signature(type(obj).__init__).parameters
        for attr_name in init_params:
            if attr_name in ("self", "name") or not hasattr(obj, attr_name):
                continue
            value = getattr(obj, attr_name)
            if isinstance(value, ExplainableHourlyQuantities):
                assert isinstance(value, ExplainableHourlyQuantitiesFromFormInputs), (
                    f"{example_id}: {type(obj).__name__}.{attr_name} on {obj.name!r} must use "
                    "ExplainableHourlyQuantitiesFromFormInputs so it is editable in the interface.")
                assert value.form_inputs["modeling_duration_value"] > 0
                assert value.form_inputs["modeling_duration_unit"]
                checked.append((obj, attr_name))
            elif isinstance(value, ExplainableRecurrentQuantities):
                assert isinstance(value, (ExplainableRecurrentQuantitiesFromConstant,
                                          ExplainableRecurrentQuantitiesFromWeeklyPattern)), (
                    f"{example_id}: {type(obj).__name__}.{attr_name} on {obj.name!r} must use "
                    "ExplainableRecurrentQuantitiesFromConstant so it is editable in the interface.")
                checked.append((obj, attr_name))
    assert checked, f"{example_id}: expected at least one input timeseries to validate."


@_example_params
def test_example_json_exists_and_loads(example: HowToExample):
    assert example.json_path.is_file(), f"{example.json_path} does not exist"
    with open(example.json_path) as f:
        json.load(f)


@_example_params
def test_example_modeling_object_ids_are_globally_unique(example: HowToExample):
    with open(example.json_path) as f:
        system_data = json.load(f)
    duplicates = [
        object_id for object_id, count in Counter(_modeling_object_ids(system_data)).items()
        if count > 1
    ]
    assert duplicates == [], (
        f"Example {example.id} has duplicate modeling-object ids: {duplicates}. "
        "Object ids are global in the interface cache, even across different classes.")


@_example_params
def test_example_loads_via_json_to_system(example: HowToExample):
    system = load_example_system(example.id)
    assert system is not None
    assert system.__class__.__name__ == "System"


@_example_params
def test_example_computes_total_footprint(example: HowToExample):
    system = load_example_system(example.id)
    assert not isinstance(system.total_footprint, EmptyExplainableObject), (
        f"Example {example.id} produced an empty total_footprint")


@_example_params
def test_example_input_timeseries_are_editable_builders(example: HowToExample):
    _assert_input_timeseries_are_editable_builders(load_example_system(example.id), example.id)



def test_example_metadata_schema():
    ids_seen: set[str] = set()
    for example in HOW_TO_EXAMPLES:
        for field in ("id", "name", "description"):
            value = getattr(example, field)
            assert isinstance(value, str) and value.strip(), (
                f"{example.id}.{field} must be a non-empty string")
        assert example.category == "how_to", f"{example.id} category must be 'how_to'"
        assert example.id not in ids_seen, f"Duplicate example id {example.id}"
        ids_seen.add(example.id)


def test_guide_metadata_schema():
    ids_seen: set[str] = set()
    for guide in HOW_TO_GUIDES:
        for field in ("id", "name", "doc_path"):
            value = getattr(guide, field)
            assert isinstance(value, str) and value.strip(), (
                f"{guide.id}.{field} must be a non-empty string")
        assert (guide.example_id is None) != (guide.source_path is None), (
            f"{guide.id} must declare a picker example or a standalone Python source.")
        assert guide.id not in ids_seen, f"Duplicate guide id {guide.id}"
        ids_seen.add(guide.id)


@_guide_params
def test_guide_example_id_resolves_to_a_loadable_example(guide: HowToGuide):
    if guide.example_id is not None:
        assert guide.example_id in LOADABLE_EXAMPLE_IDS, (
            f"Guide {guide.id} points at missing picker example {guide.example_id!r}.")


@_guide_params

def test_guide_doc_path_exists(guide: HowToGuide):
    if guide.example_id is None:
        assert guide.source_path.is_file()
    else:
        example = next(entry for entry in [*HOW_TO_EXAMPLES, *INTRODUCTORY_EXAMPLES] if entry.id == guide.example_id)
        assert example.source_path.is_file() and example.reading_path.is_file()
    assert guide.reading_path.is_file()
    assert guide.doc_path.endswith(".md") and not Path(guide.doc_path).is_absolute()



@_guide_params

def test_how_to_page_references_its_example(guide: HowToGuide):
    """Only guides associated with scenarios link to the picker."""
    pytest.importorskip("nbconvert")
    pytest.importorskip("jupytext")
    from nbconvert import MarkdownExporter
    from docs_sources.doc_utils.modeling_examples import _presentation_notebook, registered_presentations, select_example_cells
    presentation = next(entry for entry in registered_presentations() if entry.id == guide.id)
    selected = select_example_cells(_presentation_notebook(presentation, website_links=True), without_plots=True)
    text, _ = MarkdownExporter().from_notebook_node(selected)
    if guide.example_id is None:
        assert "https://e-footprint.boavizta.org/example/" not in text
    else:
        assert f"https://e-footprint.boavizta.org/example/{guide.example_id}/" in text, (
            f"How-to page {guide.doc_path} does not link directly to example {guide.example_id}.")
    assert "{{ config.extra.interface_base_url }}" not in text


@_introductory_example_params
def test_introductory_example_json_exists_and_loads(example: IntroductoryExample):
    assert example.json_path.is_file(), f"{example.json_path} does not exist"
    with open(example.json_path) as f:
        json.load(f)


@_introductory_example_params
def test_introductory_example_loads_via_json_to_system(example: IntroductoryExample):
    system = load_introductory_example_system(example.id)
    assert system is not None
    assert system.__class__.__name__ == "System"


@_introductory_example_params
def test_introductory_example_input_timeseries_are_editable_builders(example: IntroductoryExample):
    _assert_input_timeseries_are_editable_builders(load_introductory_example_system(example.id), example.id)


@needs_viz
@titled("Example sources regenerate the packaged models, and full runs preserve their inputs with and without plots")
def test_example_runs_preserve_packaged_model_inputs(tmp_path, monkeypatch):
    """Test that construction regenerates packaged models and full runs preserve their inputs."""
    _ecommerce_presentation()  # Skip execution-only checks when notebook tooling is absent.
    examples = [*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES]
    from docs_sources.doc_utils import modeling_examples
    from efootprint.abstract_modeling_classes.explainable_object_base_class import Source
    from efootprint.abstract_modeling_classes.modeling_object import ModelingObject

    flags_before = ModelingObject._use_name_as_id, Source._use_name_as_id
    execute = modeling_examples._execute_notebook

    def execute_with_fixed_external_responses(notebook, *, work_dir, setup):
        return execute(notebook, work_dir=work_dir, setup=setup + "\n" + _FIXED_BOAVIZTA_RESPONSE_SETUP)

    for example in examples:
        with monkeypatch.context() as baseline_patch:
            baseline_patch.setattr(modeling_examples, "_execute_notebook", execute_with_fixed_external_responses)
            generated = modeling_examples.regenerate_example(example, output_path=tmp_path / f"{example.id}.json")
        registry = [*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES]
        committed = json.loads(next(entry.json_path for entry in registry if entry.id == example.id).read_text())
        assert json.loads(generated.read_text()) == committed
        assert (ModelingObject._use_name_as_id, Source._use_name_as_id) == flags_before
        for without_plots in (False, True):
            work = tmp_path / f"{example.id}-{without_plots}"
            work.mkdir()
            _run_example_sequence(example, work, without_plots=without_plots, after=(
                "system_to_json(system, save_computed_state=False, output_filepath='retained-original.json')"
            ))
            retained = json.loads((work / "retained-original.json").read_text())
            assert _normalize_generated_ids(retained) == _normalize_generated_ids(committed)



# Build and install an artifact in isolation; block notebook tooling and networking while listing entries and reading their packaged content.
@titled("`main` answers every form offline from a core-only wheel that also supports passive catalogue reading")
def test_installed_example_reading_is_passive(tmp_path):
    import shutil
    import subprocess
    import sys
    import zipfile

    poetry = shutil.which("poetry")
    if poetry is None:
        pytest.skip("needs Poetry CLI to build the installed-example wheel")
    root = Path(__file__).resolve().parents[1]
    subprocess.run([poetry, "build", "--format", "wheel", "--output", str(tmp_path / "dist")],
                   cwd=root, check=True, capture_output=True, text=True)
    wheel = next((tmp_path / "dist").glob("*.whl"))
    installed = tmp_path / "installed"
    with zipfile.ZipFile(wheel) as archive:
        archive.extractall(installed)
    code = r'''import importlib.abc
import pathlib
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])

class BlockExecutionImports(importlib.abc.MetaPathFinder):
    def find_spec(self, fullname, path=None, target=None):
        if fullname.split(".")[0] in {"jupytext", "nbclient", "nbformat", "nbconvert", "IPython"}:
            raise AssertionError("Notebook tooling imported: " + fullname)
        if fullname.startswith(("efootprint.core", "efootprint.builders", "efootprint.abstract_modeling_classes")):
            raise AssertionError("Modeling imported: " + fullname)

sys.meta_path.insert(0, BlockExecutionImports())

def no_side_effects(event, args):
    if event.startswith("socket.") or event in {"os.mkdir", "os.remove", "os.rename", "os.rmdir"}:
        raise AssertionError((event, args))
    if event == "open":
        mode = args[1]
        if isinstance(mode, str) and any(flag in mode for flag in "wax+"):
            raise AssertionError((event, args))

sys.addaudithook(no_side_effects)
from efootprint.modeling_examples import list_how_to_examples, list_introductory_examples, list_how_to_guides
examples = [*list_how_to_examples(), *list_introductory_examples()]
assert [example.id for example in examples] == [
    "machine_learning_workflow", "video_streaming", "ai_chatbot", "genai_video", "smart_building", "ecommerce", "iot_industrial"]
assert [(example.id, example.name) for example in examples if example.id in {"ai_chatbot", "genai_video"}] == [
    ("ai_chatbot", "AI chatbot"), ("genai_video", "GenAI marketing video")]
for example in examples:
    assert pathlib.Path(sys.argv[1]) in example.source_path.parents
    assert example.json_path.read_text().startswith("{")
    assert "#" in example.reading_path.read_text()
    assert "# %%" in example.source_path.read_text()
guides = list_how_to_guides()
assert len(guides) == 8
attribution = next(guide for guide in guides if guide.id == "attributing_footprint")
assert attribution.example_id is None
assert pathlib.Path(sys.argv[1]) in attribution.source_path.parents
assert "# %%" in attribution.source_path.read_text()
assert "Hosted inference by physical source" in attribution.reading_path.read_text()
assert [(guide.id, guide.name, guide.doc_path, guide.example_id, guide.section_ids)
        for guide in guides if guide.id in {"ai_chatbot", "genai_video", "smart_building"}] == [
    ("ai_chatbot", "How to model calls to a hosted language model", "ai_chatbot.md", "ai_chatbot", ()),
    ("genai_video", "How to model generative video", "genai_video.md", "genai_video", ()),
    ("smart_building", "How to model edge hardware", "smart_building.md", "smart_building", ())]
'''
    subprocess.run([sys.executable, "-I", "-c", code, str(installed)], cwd=tmp_path,
                   check=True, capture_output=True, text=True)

    import venv
    environment = tmp_path / "core"
    venv.EnvBuilder(with_pip=True).create(environment)
    python = environment / ("Scripts/python.exe" if sys.platform == "win32" else "bin/python")
    subprocess.run([str(python), "-m", "pip", "install", "--disable-pip-version-check", str(wheel)],
                   cwd=tmp_path, check=True, capture_output=True, text=True)
    command_code = r'''import contextlib
import importlib.util
import io
import pathlib
import re
import sys
sys.dont_write_bytecode = True
assert all(importlib.util.find_spec(name) is None for name in (
    "matplotlib", "plotly", "pyvis", "boaviztapi", "jupytext", "nbclient", "nbformat", "nbconvert", "IPython"))

def offline(event, args):
    if event in {"socket.connect", "socket.bind", "socket.getaddrinfo", "os.mkdir", "os.remove", "os.rename", "os.rmdir"}:
        raise AssertionError((event, args))
    if event == "open":
        mode = args[1]
        if isinstance(mode, str) and any(flag in mode for flag in "wax+"):
            raise AssertionError((event, args))

sys.addaudithook(offline)
import efootprint
from efootprint.agent_guide.__main__ import main
from efootprint.agent_guide.guide import read_bug_report_checklist
from efootprint.agent_guide.reference import LOOKUP_CLASSES
from efootprint.agent_guide.topics import DOC_TOPICS
assert pathlib.Path(sys.argv[1]) not in pathlib.Path(efootprint.__file__).parents
lookup_names = set()
for arguments in ([], ["examples"], *([name] for name in LOOKUP_CLASSES), *([name] for name in DOC_TOPICS)):
    stdout, stderr = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
        result = main(arguments)
    assert result == 0 and stdout.getvalue() and not stderr.getvalue(), arguments
    lookup_names.update(re.findall(r"`python -m efootprint\.agent_guide ([A-Za-z_]\w*)`", stdout.getvalue()))
    if not arguments:
        assert read_bug_report_checklist() in stdout.getvalue()
assert lookup_names == {*LOOKUP_CLASSES, *DOC_TOPICS}
stdout, stderr = io.StringIO(), io.StringIO()
with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
    result = main(["Servre"])
assert result == 2 and not stdout.getvalue() and "Traceback" not in stderr.getvalue()
assert set(stderr.getvalue().splitlines()[1:]) == {"examples", *LOOKUP_CLASSES, *DOC_TOPICS}
'''
    subprocess.run([str(python), "-I", "-c", command_code, str(root)], cwd=tmp_path,
                   check=True, capture_output=True, text=True)


@titled("agent-guidance-modeling-recipes#reopen-exports: Tutorial exports stay comparable and e-commerce prints the reopened model and reference-first comparison footprints")
def test_tutorial_exports_keep_models_comparable(tmp_path, monkeypatch):
    import efootprint.builders.hardware.boavizta_cloud_server as cloud
    monkeypatch.setattr(cloud, "call_boaviztapi", _fixed_cloud_response)
    for example_id, reference_name, variant_name in (
        ("ecommerce", "E-commerce web and database system", "E-commerce with smaller catalogue pages"),
        ("iot_industrial", "Factory sensors and analysis system", "Factory sensors with fewer uploads"),
    ):
        for materialized in (False, True):
            work_dir = tmp_path / f"{example_id}-{materialized}"
            chosen = Path(f"chosen-{example_id}") if not materialized else tmp_path / f"chosen-{example_id}"
            destination = work_dir / chosen
            work_dir.mkdir()
            executed = _run_example_sequence(_scenario_presentation(example_id), work_dir, without_plots=True, output_dir=chosen,
                                    materialized=materialized)
            export_message = next(output.text for cell in executed.cells for output in cell.get("outputs", ())
                                  if output.output_type == "stream" and "Exported model and reference-first comparison" in output.text)
            assert export_message.strip() == f"Exported model and reference-first comparison to {chosen}"
            assert {path.name for path in destination.iterdir()} == {f"{example_id}.json", f"{example_id}_comparison.json"}
            assert not (work_dir / f"{example_id}_outputs").exists()
            single = json.loads((destination / f"{example_id}.json").read_text())
            comparison = json.loads((destination / f"{example_id}_comparison.json").read_text())
            reference, variant = comparison["models"]
            reference_system = next(iter(reference["System"].values()))
            variant_system = next(iter(variant["System"].values()))
            assert reference_system["name"] == reference_name
            assert variant_system["name"] == variant_name
            assert reference_system["id"] != variant_system["id"]
            assert next(iter(single["System"].values()))["id"] == reference_system["id"]
            if materialized:
                assert single["System"] == reference["System"]
            for class_name in reference.keys() - {"efootprint_version", "Sources", "System", "calculation_graph"}:
                assert reference[class_name].keys() == variant[class_name].keys()
            assert ("calculation_graph" in single) is materialized
            if materialized:
                assert next(iter(single["System"].values()))["total_footprint"]
                assert single["calculation_graph"]
            if example_id == "ecommerce":
                jobs = {job["name"]: job for job in reference["Job"].values()}
                variant_jobs = {job["name"]: job for job in variant["Job"].values()}
                assert jobs["Serve catalog page"]["data_transferred"]["value"] != (
                    variant_jobs["Serve catalog page"]["data_transferred"]["value"])
                output_text = "\n".join(
                    output.text for cell in executed.cells for output in cell.get("outputs", ())
                    if output.output_type == "stream")
                labels = ("Reopened model:", "Comparison reference:", "Smaller-page variant:")
                result_lines = [line for line in output_text.splitlines() if line.startswith(labels)]
                loaded_models = [load_system(single), *load_systems(comparison)]
                assert result_lines == [
                    f"{label} {model.total_footprint.sum().display_quantity}"
                    for label, model in zip(labels, loaded_models, strict=True)
                ]
            else:
                upload = next(iter(reference["RecurrentServerNeed"].values()))
                changed_upload = next(iter(variant["RecurrentServerNeed"].values()))
                assert upload["recurrent_volume_per_edge_device"]["form_inputs"]["constant_value"] == 1
                assert changed_upload["recurrent_volume_per_edge_device"]["form_inputs"]["constant_value"] == 0.5


@titled("Fifteen grouped sites retain 750 sensors, one-month starts, six-year usage and three-year dashboard demand with editable recurrent inputs")
@needs_viz
def test_iot_site_grouping_preserves_deployment_assumptions(tmp_path):
    _run_example_sequence(_scenario_presentation("iot_industrial"), tmp_path, without_plots=True, after="""
import numpy as np
assert len(site.edge_device_counts) == 1 and not site.sub_group_counts
assert site.edge_device_counts[factory_sensor].value.magnitude == 50
assert factory_sensor.total_nb_of_units.value.magnitude == 50
starts = edge_usage_pattern.hourly_deployment_starts
assert starts.form_inputs["modeling_duration_value"] == 1
assert starts.form_inputs["modeling_duration_unit"] == "month"
assert len(starts.value) == 30 * 24 and np.isclose(starts.value.magnitude.sum(), 15)
assert np.isclose(starts.value.magnitude.sum() * factory_sensor.total_nb_of_units.value.magnitude, 750)
assert edge_usage_pattern.usage_span.to(u.year).value.magnitude == 6
assert analyst_usage_pattern.hourly_occurrences.form_inputs["modeling_duration_value"] == 3
assert analyst_usage_pattern.hourly_occurrences.form_inputs["modeling_duration_unit"] == "year"
for process in (measure_machine_data, keep_recent_readings):
    for attr in ("recurrent_compute_needed", "recurrent_ram_needed", "recurrent_storage_needed"):
        assert isinstance(getattr(process, attr), ExplainableRecurrentQuantitiesFromConstant)
assert upload_sensor_data.recurrent_volume_per_edge_device.form_inputs == {"constant_value": 1, "constant_unit": "occurrence"}
""")


@titled("IoT analysis publishes attribution, site relationships and hourly/cumulative footprints while plot-free views retain numerical results")
@needs_viz
def test_iot_analysis_publications(tmp_path, monkeypatch):
    example = _scenario_presentation("iot_industrial")
    from docs_sources.doc_utils import modeling_examples
    execute = modeling_examples._execute_notebook

    def execute_fixed(notebook, *, work_dir, setup):
        return execute(notebook, work_dir=work_dir, setup=setup + "\n" + _FIXED_BOAVIZTA_RESPONSE_SETUP)

    monkeypatch.setattr(modeling_examples, "_execute_notebook", execute_fixed)
    example = _scenario_presentation("iot_industrial")
    docs = modeling_examples.build_example_documentation(example, output_dir=tmp_path / "docs")
    reading = docs["reading"].read_text()
    for filename in ("iot_sankey.html", "iot_relationships.html", "iot_hourly_use.png", "iot_cumulative_use.png"):
        assert (docs["resources"] / filename).is_file()
    graph_html = (docs["resources"] / "iot_relationships.html").read_text()
    import re
    nodes = json.loads(re.search(r"nodes = new vis.DataSet\((\[.*?\])\);", graph_html)[1])
    labels = {node["label"].replace("\n", " ") for node in nodes}
    for name in ("Factory site", "Factory sensor", "Upload sensor readings", "Sensor data server"):
        assert name in labels
    assert reading.count("<iframe") == 2
    assert "Follow fleet and cloud attribution" in reading and "Period total:" in reading
    assert "Read hourly and cumulative fleet footprints" in reading
    assert reading.count("![png](tutorial_edge_files/") == 2
    converted = modeling_examples.write_example_presentations(example, output_dir=tmp_path / "converted")
    plot_free = converted["python_without_plots"].read_text()
    for absent in ("IPython", "ImpactRepartitionSankey", "build_object_relationships_graph", ".plot(",
                   "Follow fleet and cloud attribution", "Read hourly and cumulative fleet footprints"):
        assert absent not in plot_free
    assert "Period total:" in plot_free and "Fewer uploads:" in plot_free
    work = tmp_path / "plot-free"
    work.mkdir()
    _run_example_sequence(example, work, without_plots=True)


@titled("Training retains twelve annual runs with uniform hourly demand and editable inference growth")
def test_ml_example_retains_annual_training_volume(tmp_path):
    executed = _run_example_sequence(_scenario_presentation("machine_learning_workflow"), tmp_path,
                                     without_plots=True, after="""
import numpy as np
assert training_pattern.hourly_occurrences.form_inputs["initial_volume"] == 12
assert training_pattern.hourly_occurrences.form_inputs["initial_volume_timespan"] == "year"
assert training_pattern.hourly_occurrences.form_inputs["net_growth_rate_in_percentage"] == 0
values = training_pattern.hourly_occurrences.value.magnitude
assert np.allclose(values, values[0])
assert np.isclose(values[0], 12 / (365 * 24))
assert inference_pattern.hourly_occurrences.form_inputs["net_growth_rate_in_percentage"] == 25
assert inference_pattern.hourly_occurrences.value.magnitude[-1] > inference_pattern.hourly_occurrences.value.magnitude[0]
""")
    assert executed.cells


def _ecommerce_presentation():
    return _scenario_presentation("ecommerce")


def _fixed_cloud_response(url, params):
    assert url == "https://api.boavizta.org/v1/cloud/instance"
    assert params["provider"] == "scaleway"
    assert params["instance_type"] in ("ent1-s", "ent1-l", "dev1-s")
    large = params["instance_type"] == "ent1-l"
    return {
        "impacts": {"gwp": {"embedded": {"value": 400 if large else 100}}},
        "verbose": {
            "avg_power": {"unit": "W", "value": 80 if large else 20},
            "use_time_ratio": {"value": 1},
            "memory": {"unit": "GB", "value": 64 if large else 16},
            "vcpu": {"value": 32 if large else 8},
        },
    }


_FIXED_BOAVIZTA_RESPONSE_SETUP = (
    "import efootprint.builders.hardware.boavizta_cloud_server as cloud\n\n"
    + inspect.getsource(_fixed_cloud_response)
    + "\ncloud.call_boaviztapi = _fixed_cloud_response\n"
)


def _scenario_presentation(example_id):
    pytest.importorskip("jupytext")
    pytest.importorskip("nbclient")
    pytest.importorskip("nbconvert")
    return next(entry for entry in [*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES] if entry.id == example_id)


def _run_ecommerce_sequence(work_dir, **kwargs):
    return _run_example_sequence(_ecommerce_presentation(), work_dir, **kwargs)


def _run_example_sequence(example, work_dir, *, without_plots, after="", output_dir=None, materialized=False):
    import nbformat
    from docs_sources.doc_utils import modeling_examples
    notebook = modeling_examples.select_example_cells(
        modeling_examples.read_example_notebook(example.source_path), without_plots=without_plots)
    if output_dir is not None:
        for cell in notebook.cells:
            cell.source = cell.source.replace(f'output_dir = Path("{example.id}_outputs")',
                                              f"output_dir = Path({str(output_dir)!r})")
    for cell in notebook.cells:
        cell.source = cell.source.replace("include_calculated_values = False",
                                          f"include_calculated_values = {materialized!r}")
    notebook.cells.append(nbformat.v4.new_code_cell(
        "from efootprint.api_utils.system_to_json import system_to_json\n" + after))
    return modeling_examples._execute_notebook(
        notebook, work_dir=work_dir,
        setup=("%matplotlib inline\n" if not without_plots else "") + _FIXED_BOAVIZTA_RESPONSE_SETUP)


def _normalize_generated_ids(document):
    identifiers = {
        key: (f"Source:{value['name']}:{value['link']}" if group == "Sources"
              else f"{group}:{value['name']}")
        for group, values in document.items() if isinstance(values, dict)
        for key, value in values.items()
    }

    def normalize(value):
        if isinstance(value, dict):
            return {identifiers.get(key, key): (item if key in ("name", "label") else normalize(item))
                    for key, item in value.items()}
        if isinstance(value, list):
            return [normalize(item) for item in value]
        return identifiers.get(value, value) if isinstance(value, str) else value

    return normalize(document)
