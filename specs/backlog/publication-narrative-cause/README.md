# Publication narrative has no opening cause

Resolved in executable-modeling-documentation's web-analysis lot: the canonical publication
case declares its authoring action before generation begins. The recorded publication steps
and outcome assertions remain in place; the expanded case also checks the new analysis outputs.

Observed on 30 November 2026 while checking the analysis plan amendment.

`npx tsx comprehension_harness/render.ts --check` reports:

```text
gap: 19 step hits before any event in "executable-modeling-documentation#generation-narrative: E-commerce generates notebooks, readings, packaged JSON and documentation from one source using real models and fixed API responses"
```

The canonical case in `tests/narratives/test_example_publication.py` calls the generation
functions without an opening event. This is already present at commit 0825d288; the analysis
plan amendment adds only a planning comment to that case, leaving its body unchanged.

Investigate declaring the explicit authoring action before generation starts, preserving the
existing publication sequence and assertions. Re-run the narrative and full comprehension
check when addressing it. No runtime fix is included in this planning-only amendment.
