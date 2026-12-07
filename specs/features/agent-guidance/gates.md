# Agent guidance gates

## Standing calls

The installed-wheel modeling trials are qualitative validation after delivery. They use the three briefs in [Acceptance beyond deterministic checks](plan.md#acceptance-beyond-deterministic-checks).

The active Codex chat used `gpt-6.2-sol` with high reasoning for supervision.

## Checklist

1. Build the completed delivery with `poetry build --format wheel`. In a directory outside the checkout, install the resulting wheel in a fresh virtual environment and confirm `python -m efootprint.agent_guide` prints the guide.
2. Give each brief to a fresh modeling session with access to that installation and no access to the repository. Record modeling mistakes, commands and source reads, and whether the model runs. Open each emitted model file in the interface and record the result. Compare the three sessions with the trial observations in the plan.

Verdict: Passed. The 27.2.0 wheel built from `0de664b7` printed the guide from an
installation outside the checkout. The Web, GenAI and Edge briefs each ran with
an upfront guide instruction, with an available guide and no instruction, and
with the guide unavailable. Worker sandboxes blocked the checkout. All nine
submitted models ran independently, all 15 exports opened in the local
interface, and all five comparison dashboards rendered. The guide displaced
direct source reading in every brief. Upfront instructions also reduced
full-session tool calls and tokens in every same-wheel pair. One run per brief
and condition leaves final quality and overall effort effects uncertain.

## Leads for the global review

- ~~Model diagnostics. Compare the guide's quantity and duplication examples with the errors in `efootprint/abstract_modeling_classes/modeling_object.py` and `efootprint/core/system.py`.~~ The tutorial recipes use the recovery actions named in those errors.
- ~~Modeling guidance. Check that the weekly-pattern profile and range fields render clearly in `efootprint/agent_guide/reference.py` and `docs_sources/doc_utils/generate_object_reference.py`.~~ Command and website output preserve the hierarchy after `1ca0d962`.
- ~~Shared lookups. Confirm that `efootprint/agent_guide/guide.py` selects the canonical purpose section. Compare how the installed command and website present nested fields in `efootprint/agent_guide/reference.py`.~~ Both presentations render the canonical purpose section and the same nested fields.
- ~~Guide publication. Confirm that the Boavizta prerequisites survive conversion and assembly from `efootprint/modeling_examples/introductory/_authoring/ecommerce.py` through `docs_sources/doc_utils/modeling_examples.py` and `efootprint/agent_guide/guide.py`.~~ Both presentations state the prerequisites before the first tutorial code block after `36bd7ab3`.

## End-of-run gate

- `MPLBACKEND=Agg poetry run pytest` passed with 1,915 tests and one skip.
- `poetry run python -m docs_sources.doc_utils.main` and `poetry run mkdocs build --strict` passed.
- `node comprehension_harness/map.mjs check agent-guidance` passed with all four lots delivered.
- `npm run comprehension:render` generated the plan and delivery pages.

## Spend

```text
Usage snapshot: 578 requests · USD API-equivalent (tokens only) · rates 2026-12-01
Known subtotal: 10.4806; unpriced: 63; unattributed: 0
Known tokens: input 2,107,381; cached 65,379,840; write 0; output 125,081
Coverage: 0 source errors; 4 registered intervals missing measurements. Standard mode assumed for 578 requests.
  implementer: 4.8943 (follow-up 0.0000); 192 requests; gpt-6.1-sol; effort medium
  light: 0.0489 (follow-up 0.0000); 28 requests; gpt-6-luna; effort medium
  reviewer: 2.3903 (follow-up 0.5877); 76 requests; gpt-6.1-sol; effort high
  reviewer-global: 0.4330 (follow-up 0.0000); 15 requests; gpt-6.1-sol; effort high
  subagent: 0.0000 (follow-up 0.0000); 63 requests; codex-auto-review; effort low
  supervisor: 2.7141 (follow-up 0.0000); 204 requests; gpt-6.2-sol; effort high
  e-footprint/agent-guidance run A task 1: 1.3855; attempts 1; active 7.7 min
  e-footprint/agent-guidance run A task 2: 1.2668; attempts 1; active 78.1 min
  e-footprint/agent-guidance run A task 3: 2.7607; attempts 1; active 150.4 min
  e-footprint/agent-guidance run A task 4: 1.8717; attempts 1; active 10.7 min
Unassigned-to-task overhead: 3.1960. No inference about completed-task quality or subscription limits.
  Unpriced: codex-auto-review: unknown model (63 requests)
```
