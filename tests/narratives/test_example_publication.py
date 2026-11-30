"""Recorded documentation generation from the e-commerce scenario."""
import json

from comprehension_harness.python.declare import canonical, narrative, titled
from efootprint.narrate import event
from tests.optional_dependencies import needs_viz
from tests.test_modeling_examples import _ECOMMERCE_API_SETUP, _ecommerce_presentation


@narrative("A modeling scenario becomes published examples", scope="doc")
class TestExamplePublication:
    """E-commerce demonstrates the generation pattern to follow when adding or editing a scenario:
    one ordered source supplies the notebook, reading, packaged model and executed documentation."""

    @canonical(steps=("example-publication:read", "example-publication:select", "example-publication:convert",
                      "example-publication:baseline", "example-publication:publish"))
    @needs_viz
    @titled("executable-modeling-documentation#generation-narrative: E-commerce generates notebooks, readings, packaged JSON and documentation from one source using real models and fixed API responses")
    def test_ecommerce_source_becomes_published_examples(self, tmp_path, monkeypatch):
        event("An author generates the e-commerce presentations and explicitly executes its baseline and documentation.")
        example = _ecommerce_presentation()
        import nbformat
        from docs_sources.doc_utils import modeling_examples
        from efootprint.modeling_examples.introductory.registry import INTRODUCTORY_EXAMPLES

        execute = modeling_examples._execute_notebook

        def execute_with_fixed_external_responses(notebook, *, work_dir, setup):
            return execute(notebook, work_dir=work_dir, setup=setup + "\n" + _ECOMMERCE_API_SETUP)

        monkeypatch.setattr(modeling_examples, "_execute_notebook", execute_with_fixed_external_responses)
        converted = modeling_examples.write_example_presentations(example, output_dir=tmp_path / "converted")
        modeling_examples.write_example_presentations(example, output_dir=tmp_path / "converted", check=True)
        baseline = modeling_examples.regenerate_example(example, output_path=tmp_path / "baseline.json")
        documentation = modeling_examples.build_example_documentation(example, output_dir=tmp_path / "docs")

        for key in ("notebook", "notebook_without_plots"):
            notebook = nbformat.read(converted[key], as_version=4)
            assert all(not cell.get("outputs") and cell.get("execution_count") is None for cell in notebook.cells)
        assert json.loads(baseline.read_text()) == json.loads(INTRODUCTORY_EXAMPLES[0].json_path.read_text())
        reading = documentation["reading"].read_text()
        assert "Period total:" in reading and "Smaller pages:" in reading
        assert "Exported model and reference-first comparison" in reading
        assert reading.count('<iframe') == 4
        assert 'tutorial_files/ecommerce_footprints.html' in reading
        assert 'tutorial_files/ecommerce_power_graph.html' in reading
        for filename in ("ecommerce_footprints.html", "ecommerce_power_graph.html", "ecommerce_sankey.html",
                         "ecommerce_relationships.html", "ecommerce_hourly_use.png", "ecommerce_cumulative_use.png"):
            assert (documentation["resources"] / filename).is_file()
        for section, filename in (("Follow footprint allocation", "ecommerce_sankey.html"),
                                  ("Inspect the shopping relationships", "ecommerce_relationships.html")):
            assert reading.index(section) < reading.index(f'tutorial_files/{filename}')
        timeline = reading.split("## Read hourly and cumulative server footprints", 1)[1].split("## Compare", 1)[0]
        assert timeline.count("![png](tutorial_files/") == 2
        plot_free = converted["python_without_plots"].read_text()
        for absent in ("ImpactRepartitionSankey", "object_relationship_graph_to_file", "use_footprint.plot",
                       "Follow footprint allocation", "Inspect the shopping relationships",
                       "Read hourly and cumulative server footprints", "IPython"):
            assert absent not in plot_free
        assert "Period total:" in plot_free and "Export to the interface" in plot_free
        executed = nbformat.read(documentation["notebook"], as_version=4)
        assert all(output.output_type != "error" for cell in executed.cells for output in cell.get("outputs", ()))
