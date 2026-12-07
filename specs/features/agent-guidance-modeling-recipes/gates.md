# Agent guide modeling recipes — gates

## Standing calls

- The three lots require no user-held validation, evidence, or post-run operation.
- The supervisor ran on GPT-6.2 Sol with high reasoning. The delegated roles use their configured models.

## Found on the way

- Calling `.copy()` on a `SourceValue` in a custom string-keyed `ExplainableObjectDict` raises `AttributeError` because the entry's `id` reads `key.id`. This predates the ownership lot. The built-in inputs checked use modeling objects as keys.

## Leads for the global review

- ~~Check scalar ownership across copied and reopened inputs and the performance setup.~~ Equal-ID comparison objects remained independently editable in both export modes. The performance helper prepares distinct scalars before timing.
- ~~Check the common attribution recipe and usage-pattern IDs.~~ The guide command and website derive their recipes from the same Markdown. Both source breakdowns use the France usage-pattern ID and agree when the hourly series are summed.
- ~~Check the shared Boavizta fixture and assumption scope in the derived guides.~~ The fixture serves direct and notebook execution. Commit `c08d3021` regenerated both derived guides, which now execute offline with the shared assumption in scope.

## End-of-run gate

- Full pytest suite passed with 1,922 tests and 1 skip.
- Published documentation regeneration and `mkdocs build --strict` passed.
- E-commerce and both derived guide conversions matched their authoring source. The delivery map and comprehension render checks passed.

## Spend

The snapshot precedes the close-out commit and response.

```text
Usage snapshot: 493 requests · USD API-equivalent (tokens only) · rates 2026-12-01
Known subtotal: 6.3161; unpriced: 26; unattributed: 0
Known tokens: input 1,423,837; cached 64,252,416; write 0; output 117,903
Coverage: 0 source errors; 0 registered intervals missing measurements. Standard mode assumed for 493 requests.
  implementer: 1.2061 (follow-up 0.0000); 182 requests; gpt-6-luna, gpt-6.1-sol; effort high, medium
  light: 0.0384 (follow-up 0.0000); 18 requests; gpt-6-luna; effort medium
  reviewer: 2.0303 (follow-up 0.6622); 83 requests; gpt-6.1-sol; effort high
  reviewer-global: 0.3736 (follow-up 0.0000); 14 requests; gpt-6.1-sol; effort high
  subagent: 0.5124 (follow-up 0.0000); 31 requests; codex-auto-review, gpt-6-luna, gpt-6.1-sol; effort high, low, medium
  supervisor: 2.1552 (follow-up 0.0000); 165 requests; gpt-6.2-sol; effort high
  e-footprint/agent-guidance-modeling-recipes run A task 1: 1.9294; attempts 1; active 3.7 min
  e-footprint/agent-guidance-modeling-recipes run A task 2: 0.6753; attempts 1; active 14.3 min
  e-footprint/agent-guidance-modeling-recipes run A task 3: 0.6317; attempts 1; active 0.0 min
Unassigned-to-task overhead: 3.0796. No inference about completed-task quality or subscription limits.
  Unpriced: codex-auto-review: unknown model (26 requests)
```
