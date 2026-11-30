# Executable modeling documentation — gates

## Standing calls

The original run delivered generation-tools and web-pilot. On 30 November 2026 the user explicitly requested implementation from lot 3 through the end: web-analysis, remaining-scenarios, reference-pages and publish-documentation. This authorizes continuing through the expanded pilot visual review; checklist item 2 remains a post-run validation. No publication or archive is authorized. The supervisor uses the session model rather than the implementer-hard role’s pinned model; implementation and independent reviews use the prescribed roles.

## Checklist

1. Open [the executed e-commerce tutorial](pilot/tutorial.html), then review the [cleared notebook](../../../notebooks/ecommerce.ipynb) and [plot-free reading](../../../efootprint/modeling_examples/introductory/ecommerce.md). The [artifact index](pilot/README.md) links all versions, the baseline, and interface exports. Check the modeling assumptions, teaching sequence, numerical inspection, comparison, and exports before approving further scenario migration. Temporary workflow markers remain visible until feature archive; they are not modeling instructions.

   Verdict: approved by the user on 30 November 2026; the user will launch the remaining implementation separately.

2. After web-analysis is implemented, review its regenerated pilot artifacts: Sankey allocation and unchanged totals between columns, readable object relationships, and hourly versus cumulative server footprints. Check the explanations, units and smooth-demand interpretation, and confirm that plot-free views remain complete. The user authorized the remaining implementation in this run; record any visual corrections here.

   Verdict: pending user validation. Expanded artifacts are implemented in 65af0283, regenerated from live Boavizta responses; independent review found the relationship graph readable. See pilot/README.md for provenance and artifact links.

## Post-run operations

The interface shared-starter handoff remains separate: author and approve its companion plan in the interface checkout before replacing the interface-local IoT starter with the packaged iot_industrial baseline. This run changes only the library repository. No release or website publication is performed.

## Evidence

Validate the generated pilot retained by fdbe94b9. [Provenance and artifact links](pilot/README.md): generated on 30 November 2026 with live Boavizta Scaleway ent1-s/ent1-l responses, independently of fixed test responses. Later commits that change tests or plan records do not change these numerical outputs.

Original pilot approval: granted by the user on 30 November 2026. The expanded web-analysis artifacts retain the separate post-run validation in checklist item 2.

## Watch in normal use

None recorded.

## Parked

No lot parked.

## Leads for the global review

### generation-tools

Review catalogue metadata compatibility and final documentation resource URLs when those lots land. Watch overlap between full Python conversion and canonical percent sources. The delivery's global review follows its final lot in a later run.

### web-pilot

Check catalogue paths and passive reading when the catalogue lands. Regenerate derived artifacts after archive strips temporary workflow calls. Recheck website resource URLs and visualization CDN dependencies at publication. The current HTML preview's chart and four-node explanation graph were visually inspected in isolated headless Chrome, appearing once beside their explanatory prose.

The publication narrative opening-event gap recorded in [the backlog](../../backlog/publication-narrative-cause/README.md) was resolved by web-analysis; the full comprehension check now passes.

### web-analysis

Independent STANDARD review found no issues. Check Sankey sizing and resource URLs in the final website layout, preserve plot-free numerical/export completeness in IoT, and regenerate derived artifacts after archive strips workflow markers. No shared visualization helpers were added.

### remaining-scenarios

Independent FULL review found no issues. Inspect IoT visual layout in the final website, verify published resource/download URLs, and remove the temporary focused-guide assertion branch when source sections land. Catalogue paths and all four packaged baselines are ready for reference consolidation. The interface starter handoff remains pending its companion plan.

### reference-pages

Independent STANDARD review found no issues. Verify context links in the regenerated website and examine repeated scenario loading between reference generation and placeholder discovery. All 45 previously documented concrete classes remain represented once. Suspended agent-guidance retains ownership of old chat-kit pointers and its reference-system annotations.

### publish-documentation

FULL review found and resolved command/site formatting divergence, generated-download indexing and IoT Sankey crowding (d978f756, 3ab9ca2f, 6af743b2). The shared website wrapper is the publication boundary for both command and full build; the generic renderer remains standalone. Recheck enlarged IoT layout after the final build. All 42 node labels and 51 links, their amounts and hover text match the prior chart. Technical column headers are replaced by adjacent ordered prose; aggregation and packaged inputs are unchanged. Final site links/downloads and reference context destinations were checked.

## End-of-run gate

generation-tools: full suite after review fixes passed (1,846 passed, 29 skipped). Four planned tooling tests pass. Independent FULL review findings resolved in 51627e04 and f58664cf.

web-pilot: full suite after the independent FULL review's test-isolation fix a8678ebe passed (1,848 passed, 26 skipped). No remaining review findings. Conversion freshness and final approved-plan check pass; both authorized lots read as delivered. Strict MkDocs build is deferred to publish-documentation because this run does not change the website content or build. The remaining delivery's global review is not started.

web-analysis: full suite passed (1,848 passed, 27 skipped, 134 subtests); narrow publication/baseline/export checks and approved-plan check pass. Full comprehension check passes after the missing publication opening event was corrected. Independent review found no issues.

remaining-scenarios: full suite passed (1,862 passed, 23 skipped, 134 subtests); final narrow suite passed all 36 tests. Strict MkDocs passed against the pre-integration generated site. Independent FULL review found no issues and independently verified conversion freshness for all four scenarios. Plan check passes with generated-artifact decisions recorded in plan.md.

reference-pages: full suite passed (1,864 passed, 21 skipped); both planned narrow tests pass. Explicit isolated generation produced all 45 reference pages and their calculation graphs using live Boavizta data. Strict pre-integration MkDocs and the approved-plan check pass. Independent review found no issues.

publish-documentation: six-view fresh notebook/Python matrix with and without plots passes. Review fixes passed six tooling and 38 scenario/publication checks; all conversion freshness checks pass. Live full generation produced 45 references and six executed views, with zero missing local targets, 24 downloads and 28 origin links. Strict MkDocs passed before the final review fixes; the full end-of-run gate follows global review.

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
