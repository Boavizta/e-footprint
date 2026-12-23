# Testing — e-footprint

This is the canonical testing guide. `tests/AGENTS.md` is a thin pointer to this file.

## Test layers

Per-commit tests run only cheap, deterministic, plot-free examples. `tests/test_notebooks.py`
runs every published tutorial and focused guide's committed plot-free Python script in a fresh
process with fixed external API responses; a packaged scenario's script must end on the packaged
model (ids normalized), so later experiments preserve the initial model. Other example tests run
plot-free cells as plain Python scripts (`_run_example_sequence`), not Jupyter kernels. Executing
the presentations with plots and in Jupyter, against live data, belongs to the documentation
build (`python -m docs_sources.doc_utils.main`), a required release check that fails on any cell
error; the e-commerce publication narrative is the one test that builds real tutorial docs.
Fixed external API responses are installed only by tests; authors and documentation builds use
normal data-backed builders.
`tests/test_example_presentations.py` and `python -m docs_sources.doc_utils.modeling_examples
convert --check` verify committed conversions without execution or network requests.

- **Unit tests** (in `tests/`) — individual `ModelingObject` classes in isolation. Focus: computed-attribute getters, validation logic, error handling.
- **Integration tests** (in `tests/integration_tests/`) — complete system workflows. JSON serialization round-trips. Has its own `tests/integration_tests/AGENTS.md` for layer-specific patterns.
- **Performance tests** (in `tests/performance_tests/`) — large-system benchmarks. The big-system fixture (`big_system.json`, canonical format with the repartition matrix filled) is gitignored (too heavy to commit) and regenerated locally with `python tests/performance_tests/generate_big_system.py`; the fixture-dependent tests skip when it is absent (e.g. in CI). `baseline_results.json` is the committed benchmark reference file (force-added past the repo-wide `*.json` ignore), recorded on the pre-overhaul eager engine; `test_perf_gates.py` diffs the pull engine's serialized weight, load-to-ready, nudge-and-read loop, engine overhead and peak memory against it.

Model-engine memory work lives in `performance/memory/`: its native profiler loads with e-footprint only, synthetic
shared-child scenarios expose materialized slot counts, and dated fresh-process measurements remain evidence rather
than platform-independent memory thresholds. Keep deterministic cache-shape assertions in `tests/performance_tests/`.

## Narrative tests (`tests/narratives/`)

A narrative test crosses the steps of one narrative in order so that its page can be drawn
(`npm run comprehension:render`, then `specs/comprehension_harness/`). The code tells it itself:
`narrate` at each step and `event` at its cause, imported from `efootprint/narrate.py` and inert
outside a test run of this repository. The test declares the narrative with
`comprehension_harness/python/declare.py`.

Select narratives and variants for their value as guides through the code, following
[`workflow.md` § "Narratives"](../comprehension_harness/workflow.md#narratives); which test holds
what is its § ["Test ownership"](../comprehension_harness/workflow.md#test-ownership).
An ordinary unit or integration test can own a complete behaviour. Keep it outside
`tests/narratives/` when it does not belong to a narrative's question. Crossing the same branch
does not make two tests redundant: compare their assertions before deleting either. When removing
a variant, keep necessary coverage in an existing ordinary test, or move the case if it alone
holds that coverage.

The page tells the test body alone. Fixture setup and teardown remain recorded for coverage and plan
evidence, with separate hit limits and clocks per phase; they contribute no narrative steps or statistics.

Declarations:

- `@narrative("<title>")` on a test class; the first paragraph of its docstring is the summary. A narrative of
  the engine adds `tags=("mechanism",)`. One that goes through a flow another narrative tells names it,
  `rides_on=("<title>", …)`: its page folds those steps and links the page that tells them.
- Its first test is the reference case, the one the page tells step by step, unless another is
  marked `@canonical`. The other tests are variants that materially change the reader's
  understanding of the same question, such as a different kind of edit or a consequential failure.
- It builds real objects, never mocks, and asserts what the flow gives, as any test does. The
  steps are recorded, not asserted.

`comprehension_harness/python/collector.py` is loaded for every pytest run (`tests/conftest.py`)
and writes what each test crossed under `node_modules/.cache/comprehension_harness/stories/`; a
test that crosses no call costs nothing. `npm run comprehension:render -- --check` holds
a narrative to its form. How each declaration is spelled: `.agents/repository.md` § "The stack".

The stack's own tests are `comprehension_harness/python/tests/`, collected by a bare `pytest` run.
Four of them hold what a user of the published package relies on: the calls do nothing and never
call a watch where no collector is installed; their module imports the standard library alone;
`efootprint/narrate.py` is a copy of the reference these two are held on,
`comprehension_harness/python/narrate.py`; and this repository's own source passes the index's
refusals.

## What NOT to test in unit tests

Things covered by integration tests are duplication:

- Initialization (unless special logic).
- Container/aggregation properties (unless special logic).
- `default_values` or `calculated_attributes` contents.

Also don’t test:
- Inheritance or parent class methods.
- Shared base-class behavior already covered elsewhere.
- When a complex test implies simpler tests pass, skip the simpler tests.

Prefer the simplest readable test that proves the class-specific logic.

When logic is shared by several subclasses via a base class, test it once in its own `test_<base>_base.py` module that exercises the base class directly (instantiate it when concrete, or mock its collaborators), rather than re-testing it through each subclass. Subclass test files then only cover subclass-specific logic.

## What TO test in unit tests

1. **Computed-attribute getters** — happy path, error conditions, boundary cases. Read the attribute to compute it; use `recompute_attribute(obj, "attr"[, key])` from `tests/utils.py` to force a fresh computation after changing raw inputs in place, and `patch_attribute(obj, "attr", value)` to pin a computed (or input) attribute for a with-block without computing it.
2. **Validation logic.**
3. **Custom business logic** not covered by integration tests.

The architecture contract in `tests/abstract_modeling_classes/test_computed_getter_guard_contract.py`
requires every computed getter containing a direct `raise` or `assert` to use `guard=True`. It deliberately
detects only explicit failures in the getter body; Python exceptions raised transitively by arithmetic,
conversions, helpers, or libraries are not statically enumerable.

## Standard test file structure

```python
import unittest
from unittest import TestCase

from efootprint.core.path.to.class import ClassName
from efootprint.core.path.to.dependency import DependencyClass
from tests.utils import create_mod_obj_mock


class TestClassName(TestCase):
    def setUp(self):
        self.mock_dependency = create_mod_obj_mock(DependencyClass, "Mock Dependency")
        self.test_object = ClassName("test name", dependency=self.mock_dependency)

    def test_attribute_happy_path(self):
        """Test attribute computation in normal conditions."""
        self.mock_dependency.value = 100
        self.mock_dependency.other_value = 50
        # Formula: attribute = value * 2 + other_value

        expected = 100 * 2 + 50  # 250
        self.assertEqual(expected, self.test_object.attribute)

    def test_attribute_invalid_input(self):
        """Test attribute computation raises error for invalid input."""
        self.mock_dependency.value = -1

        with self.assertRaises(ValueError) as context:
            recompute_attribute(self.test_object, "attribute")

        self.assertIn("must be positive", str(context.exception))


if __name__ == "__main__":
    unittest.main()
```

## Key principles

### Make tests self-contained

When testing computed attributes, set all input values **in the test itself** (or add a comment with the formula), so developers don't have to navigate back to setUp:

```python
# ✅ All values visible in test
def test_total_energy(self):
    """Test total energy calculation."""
    self.mock_component.power = 100  # watts
    self.mock_component.duration = 3600  # seconds
    # Formula: energy = power * duration

    expected = 100 * 3600  # 360000 joules
    self.assertEqual(expected, recompute_attribute(self.test_object, "total_energy"))
```

### Use `create_mod_obj_mock` for ModelingObject mocks

Always use `create_mod_obj_mock` from `tests.utils`. It sets `spec`, `name`, `id`, and `explainable_object_dicts_containers` correctly:

```python
from tests.utils import create_mod_obj_mock

# ✅ CORRECT
mock_device = create_mod_obj_mock(EdgeDevice, "My device", power=SourceValue(100 * u.W))
```

If `create_mod_obj_mock` is missing an attribute your test needs, **extend `create_mod_obj_mock`** (in a backwards-compatible way) rather than patching at the test level. This keeps test utility centralized and avoids duplicating setup boilerplate.

Tests must adapt to production interfaces, not the reverse. If a production API changes, update test doubles and helpers to match the real contract — don't add production fallbacks purely to satisfy unrealistic test fixtures.

Prefer compact test setup. If a mocked `ModelingObject` fits cleanly on one line and stays under the 120 character limit, keep it on one line.

### Use real ExplainableObjects, not mocks

```python
# ✅ CORRECT
from efootprint.abstract_modeling_classes.explainable_quantity import ExplainableQuantity
from efootprint.constants.units import u

real_value = ExplainableQuantity(100 * u.GB, "test value")
```

### Setting `modeling_obj_containers`

Cannot set directly (it's a property). Use the utility:

```python
from tests.utils import create_mod_obj_mock, set_modeling_obj_containers

mock_container = create_mod_obj_mock(ContainerClass, "Mock container")
set_modeling_obj_containers(self.test_object, [mock_container])
```

### Mocking properties

Use `new_callable=PropertyMock`:

```python
from unittest.mock import patch, PropertyMock

@patch('module.ClassName.property_name', new_callable=PropertyMock)
def test_something(self, mock_property):
    mock_property.return_value = expected_value
```

When an object relationship property is not the focus of the test and recreating the full object graph would make the test heavier, patch that relationship property instead of rebuilding the whole structure.

### Object IDs in tests

`ModelingObject._use_name_as_id` is set to `True` in `tests/conftest.py`, so object IDs derive from names. This makes IDs predictable in tests but creates bugs when several objects share the same name (IDs are dict keys). **Give each object a unique name in tests, even if the name itself is not important.**

## Test naming and documentation

- **Method names:** `test_<method_or_attribute>_<scenario>`.
- **Docstrings:** always `"""Test <what> <under what conditions>."""`.

## Test isolation

- Make all changes to a test file at once when fixing/editing.
- If a test modifies shared state, either reset it at end or use a patch.
- For shared integration fixtures mutated in place: register a local rollback closure before mutation, run it unconditionally in `finally` or via `cleanup_stack()`.

```python
def restore_job():
    current_jobs = [job for job in self.step.jobs if job.name == "job 2"]
    restored_job = current_jobs[0] if current_jobs else Job.from_defaults("job 2", server=self.server)
    self.step.jobs = [restored_job]

with self.cleanup_stack() as cleanup:
    cleanup.callback(restore_job)
    self.step.jobs = []
    self.job_2.self_delete()
```

For the common pattern "make a change, assert the impact, roll back, assert baseline restored", `cleanup_stack()` can carry the generic footprint assertions:

```python
with self.cleanup_stack(
    verify_changed_before_cleanup=[self.device],
    verify_unchanged_before_cleanup=[self.server, self.storage],
) as cleanup:
    cleanup.callback(...)
    ...
    self.assertNotEqual(self.system.total_footprint, self.initial_footprint)
```

`cleanup_stack()` always checks after rollback that `system.total_footprint` matches the initial baseline. Opt in to the pre-rollback check with `verify_total_footprint_changed_before_cleanup=True` for mutation tests where the system is expected to differ from baseline before cleanup.

## Optional dependency groups

A test that exercises plotting, graph rendering or the `boaviztapi` package is decorated with `@needs_viz` or `@needs_boaviztapi` from `tests/optional_dependencies.py`, which skips it when the group is not installed. The `bare-core` CI job runs the whole suite on a core-only install: a test that fails there either lacks its marker or reveals a core path that wrongly needs an optional package.

## Matplotlib backend

When running tests that exercise plotting code, prefer:

```bash
MPLBACKEND=Agg poetry run pytest ...
```

In some shell environments, matplotlib tries to use the macOS GUI backend and aborts the Python process instead of failing cleanly.

## Important concepts

- **`default_values`:** parameters can be omitted in `.from_defaults()`, **not** in `__init__`.
- **ExplainableObjects:** without parents should have a label.

## Test attribution with non-trivial cases

For attribution tests, prefer exercising real share logic instead of only trivial one-need cases. If the code is supposed to split impact across sibling needs, include at least one test where a component has several needs so the proportional split is actually covered.

**Conservation harness.** Every `attribution_atoms(phase)` builder is gated by the generic harness in `tests/core/attribution/conservation.py` (`assert_source_atoms_conserve`): Σ atoms per (phase, stream) must equal that stream's footprint and the eager totals, on a real multi-pattern model. A missed containment cell fails loudly — add a harness entry whenever a new source family gets an atom builder.

## Defending against on-demand attribution bugs

`total_footprint` only walks the impact-source side of the graph; the attribution layer (atom builders, folds, `attribution.attributed_footprint`, Sankey-facing paths, the repartition-matrix structures) lives in computed slots and plain methods that fire only when something asks for them. Bugs in those paths stay invisible until a UI feature reaches in.

`IntegrationTestBaseClass.run_test_materialize_all_computed_structures` runs on every fixture (code + `_from_json`) and forces every `@computed_structure` on every linked object (and the system, including `impact_repartition_matrix`) to compute. A successfully built system should always materialize cleanly. When adding a computed structure to a modeling class, this test covers it automatically. Unit tests read structures like any attribute; `recompute_attribute` / `attach_attribute` / `patch_attribute` from `tests/utils.py` handle them exactly like other computed slots.

For everything else — plain `@property`, methods, dict-attr lookups, new behavioural shapes on existing APIs — the materialization walk does not reach the new call site. When a feature consumes such a public API for the first time, add one assertion in the relevant integration fixture (`run_test_*` method in the appropriate base class) that touches it. One line is enough; the goal is presence in a run, not deep validation. The `task-review` skill flags this as a checklist item.

## When refactors change test shape

When a class is refactored to compute per-source dicts first and totals as sums, simplify tests to match: one focused test for per-source computation, one focused test for summation/property reuse. Don't keep older overlapping end-to-end tests.

## Layer-specific patterns

- `tests/AGENTS.md` — points here.
- `tests/integration_tests/AGENTS.md` — integration test patterns.

## Bug-batch reproductions

A `bug-fixes` diagnosis commits one test per confirmed bug that asserts the expected behavior and fails for the diagnosed reason, marked `@pytest.mark.xfail(strict=True, reason="bug-fixes-<YYYY-MM> Task N")`, so the suite stays green until the fix removes the marker. Run them unmasked with `pytest --runxfail <test ids>` to read the real traceback. Prefer an existing test as the home: a parametrized case via `pytest.param(..., marks=...)`, or a sibling test reusing the setup that folds back in when the marker goes. Never wrap an existing passing test in the marker. Rules and exceptions: `.agents/skills/bug-fixes/SKILL.md#reproduction-test`.
