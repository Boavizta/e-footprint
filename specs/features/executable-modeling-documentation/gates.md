# Executable modeling documentation — gates

## Standing calls

This run delivers only generation-tools and web-pilot, in that order. Pilot approval is required before remaining-scenarios starts. No publication or archive is authorized by this run.

## Checklist

1. Open [the executed e-commerce tutorial](pilot/tutorial.html), then review the [cleared notebook](../../../notebooks/ecommerce.ipynb) and [plot-free reading](../../../efootprint/modeling_examples/introductory/ecommerce.md). The [artifact index](pilot/README.md) links all versions, the baseline, and interface exports. Check the modeling assumptions, teaching sequence, numerical inspection, comparison, and exports before approving further scenario migration. Temporary workflow markers remain visible until feature archive; they are not modeling instructions.

   Verdict: approved by the user on 30 November 2026; the user will launch the remaining implementation separately.

2. After web-analysis is implemented, review its regenerated pilot artifacts: Sankey allocation and unchanged totals between columns, readable object relationships, and hourly versus cumulative server footprints. Check the explanations, units and smooth-demand interpretation, and confirm that plot-free views remain complete before remaining-scenarios begins.

   Verdict: pending; the expanded artifacts are not implemented yet.

## Post-run operations

None.

## Evidence

Validate the generated pilot retained by fdbe94b9. [Provenance and artifact links](pilot/README.md): generated on 30 November 2026 with live Boavizta Scaleway ent1-s/ent1-l responses, independently of fixed test responses. Later commits that change tests or plan records do not change these numerical outputs.

Original pilot approval: granted by the user on 30 November 2026. The expanded web-analysis artifacts require the separate validation in checklist item 2 before remaining-scenarios starts.

## Watch in normal use

None recorded.

## Parked

No lot parked. Remaining-scenarios, reference-pages, and publish-documentation are outside this run.

## Leads for the global review

### generation-tools

Review catalogue metadata compatibility and final documentation resource URLs when those lots land. Watch overlap between full Python conversion and canonical percent sources. The delivery's global review follows its final lot in a later run.

### web-pilot

Check catalogue paths and passive reading when the catalogue lands. Regenerate derived artifacts after archive strips temporary workflow calls. Recheck website resource URLs and visualization CDN dependencies at publication. The current HTML preview's chart and four-node explanation graph were visually inspected in isolated headless Chrome, appearing once beside their explanatory prose.

The full comprehension check's existing publication-narrative cause gap is recorded in [the backlog](../../backlog/publication-narrative-cause/README.md).

## End-of-run gate

generation-tools: full suite after review fixes passed (1,846 passed, 29 skipped). Four planned tooling tests pass. Independent FULL review findings resolved in 51627e04 and f58664cf.

web-pilot: full suite after the independent FULL review's test-isolation fix a8678ebe passed (1,848 passed, 26 skipped). No remaining review findings. Conversion freshness and final approved-plan check pass; both authorized lots read as delivered. Strict MkDocs build is deferred to publish-documentation because this run does not change the website content or build. The remaining delivery's global review is not started.

## Spend

```text
Usage snapshot: 297 requests · USD API-equivalent (tokens only) · rates 2026-09-30
Known subtotal: 4.5682; unpriced: 39; unattributed: 0
Known tokens: input 733,639; cached 28,735,488; write 0; output 72,935
Coverage: 0 source errors; 2 registered intervals missing measurements. Standard mode assumed for 297 requests.
  implementer: 1.7289 (follow-up 0.0000); 84 requests; gpt-6.1-sol; effort medium
  reviewer: 1.2222 (follow-up 0.4320); 58 requests; gpt-6.1-sol; effort high
  subagent: 0.3480 (follow-up 0.0000); 46 requests; codex-auto-review, gpt-6.1-sol; effort high, low, medium
  supervisor: 1.2691 (follow-up 0.0000); 109 requests; gpt-6.1-sol; effort high
  e-footprint/executable-modeling-documentation run pilot task 1: 1.1723; attempts 1; active 5.6 min
  e-footprint/executable-modeling-documentation run pilot task 2: 1.7788; attempts 1; active 0.0 min
Unassigned-to-task overhead: 1.6171. No inference about completed-task quality or subscription limits.
  Unpriced: codex-auto-review: unknown model (39 requests)
```

This is the collected snapshot before the final handoff commit, not a complete billed cost; unpriced and missing measurements remain explicit.
