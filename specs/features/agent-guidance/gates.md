# Agent guidance gates

## Standing calls

The installed-wheel modeling trials are qualitative validation after delivery. They use the three briefs in [Acceptance beyond deterministic checks](plan.md#acceptance-beyond-deterministic-checks).

The supervisor used the active Codex chat. Its model and reasoning settings were not verified against the repository's supervisor recommendation.

## Checklist

1. Build the completed delivery with `poetry build --format wheel`. In a directory outside the checkout, install the resulting wheel in a fresh virtual environment and confirm `python -m efootprint.agent_guide` prints the guide.
2. Give each brief to a fresh modeling session with access to that installation and no access to the repository. Record modeling mistakes, commands and source reads, and whether the model runs. Open each emitted model file in the interface and record the result. Compare the three sessions with the trial observations in the plan.

Verdict:

## Leads for the global review

- Model diagnostics. Compare the guide's quantity and duplication examples with the errors in `efootprint/abstract_modeling_classes/modeling_object.py` and `efootprint/core/system.py`.
- Modeling guidance. Check that the weekly-pattern profile and range fields render clearly in `efootprint/agent_guide/reference.py` and `docs_sources/doc_utils/generate_object_reference.py`.
- Shared lookups. Confirm that `efootprint/agent_guide/guide.py` selects the canonical purpose section. Compare how the installed command and website present nested fields in `efootprint/agent_guide/reference.py`.
- Guide publication. Confirm that the Boavizta prerequisites survive conversion and assembly from `efootprint/modeling_examples/introductory/_authoring/ecommerce.py` through `docs_sources/doc_utils/modeling_examples.py` and `efootprint/agent_guide/guide.py`.
