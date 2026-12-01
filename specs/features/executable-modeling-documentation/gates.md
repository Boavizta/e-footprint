# Executable modeling documentation — gates

## Standing calls

On 1 December 2026 the user approved the delivery and requested archive after the e-commerce
graph correction. The graph starts from the system with the existing filters. Verification
confirmed that both shopping patterns link to one journey in the pilot. The full suite passed
with 1,868 tests, 18 skipped and 134 subtests. Conversion freshness and the full strict MkDocs
build passed. Outstanding publication checks and the interface handoff are tracked on the roadmap.

The original run delivered generation-tools and web-pilot. On 30 November 2026 the user explicitly requested implementation from lot 3 through the end: web-analysis, remaining-scenarios, reference-pages and publish-documentation. This authorizes continuing through the expanded pilot visual review; checklist item 2 remains a post-run validation. No publication or archive is authorized. Implementation and independent reviews use the prescribed roles.

## Checklist

1. Open [the executed e-commerce tutorial](pilot/tutorial.html), then review the [cleared notebook](../../../notebooks/ecommerce.ipynb) and [plot-free reading](../../../efootprint/modeling_examples/introductory/ecommerce.md). The [artifact index](pilot/README.md) links all versions, the baseline, and interface exports. Check the modeling assumptions, teaching sequence, numerical inspection, comparison, and exports before approving further scenario migration. Temporary workflow markers remain visible until feature archive; they are not modeling instructions.

   Verdict: original pilot approved by the user on 30 November 2026; remaining implementation was subsequently requested in this run.

2. After web-analysis is implemented, review its regenerated pilot artifacts: Sankey allocation and unchanged totals between columns, readable object relationships, and hourly versus cumulative server footprints. Check the explanations, units and smooth-demand interpretation, and confirm that plot-free views remain complete. The rewritten walkthrough should explain each object before its construction, how the links form the model, and how to interpret the resulting calculations. The user authorized the remaining implementation in this run; record any visual corrections here.

   Verdict: pending user validation. Expanded artifacts are implemented in 65af0283, regenerated from live Boavizta responses; independent review found the relationship graph readable. See pilot/README.md for provenance and artifact links.

3. Run `poetry run mkdocs serve` against the freshly generated documentation and open `/tutorial_edge/`. Follow the full-window Sankey link; check that the enlarged chart and its adjacent ordered column explanation are readable. Check the site relationship graph and hourly/cumulative fleet views, including their independent explanations. Review the walkthrough of per-device activity, site multiplicity and deployment starts as well as the plots. The layout fix preserves all 42 nodes and 51 links; a post-fix browser screenshot was unavailable during review.

   Verdict: pending user visual validation.

## Post-run operations

The interface shared-starter handoff remains separate: author and approve its companion plan in the interface checkout before replacing the interface-local IoT starter with the packaged iot_industrial baseline. This run changes only the library repository. No release or website publication is performed.

## Evidence

The current [pilot provenance and artifact index](pilot/README.md) describes the live Boavizta regeneration retained by a79a49a8. It includes expanded web analysis, portable links and explicitly tracked image resources. Fixed external responses are confined to tests. Packaged baseline JSON was not changed by the final review fixes.

Original pilot approval was granted on 30 November 2026. The expanded artifacts and final IoT layout retain checklist items 2 and 3 as post-run validations.

## Watch in normal use

None recorded.

## Parked

No delivery lot parked. An unrelated existing, unused reference-navigation auto-update defect was surfaced by global review and recorded in [the backlog](../../backlog/reference-navigation-auto-update/README.md). The normal documentation build does not enable that option.

## Leads for the global review

### generation-tools

Review catalogue metadata compatibility and final documentation resource URLs when those lots land. Watch overlap between full Python conversion and canonical percent sources. These leads were checked by the final global review.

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

### Global review outcome

Whole-delivery FULL review is closed with no open findings after c506a140 and a79a49a8. The installed-reading test now explicitly skips when the optional Poetry wheel builder is unavailable; normal real-wheel assertions pass. Canonical prose uses portable public links across notebook, reading and website outputs. All six website views and the live-data pilot were regenerated. Repeated reference loading is bounded documentation-build overhead; no extra caching layer was added. The unused optional navigation-updater defect is recorded under Parked.

## End-of-run gate

generation-tools: full suite after review fixes passed (1,846 passed, 29 skipped). Four planned tooling tests pass. Independent FULL review findings resolved in 51627e04 and f58664cf.

web-pilot: full suite after the independent FULL review's test-isolation fix a8678ebe passed (1,848 passed, 26 skipped). No remaining review findings. Conversion freshness and final approved-plan check pass; both authorized lots read as delivered. Strict MkDocs build is deferred to publish-documentation because this run does not change the website content or build. This records the original pilot run; the complete delivery has since received its global review.

web-analysis: full suite passed (1,848 passed, 27 skipped, 134 subtests); narrow publication/baseline/export checks and approved-plan check pass. Full comprehension check passes after the missing publication opening event was corrected. Independent review found no issues.

remaining-scenarios: full suite passed (1,862 passed, 23 skipped, 134 subtests); final narrow suite passed all 36 tests. Strict MkDocs passed against the pre-integration generated site. Independent FULL review found no issues and independently verified conversion freshness for all four scenarios. Plan check passes with generated-artifact decisions recorded in plan.md.

reference-pages: full suite passed (1,864 passed, 21 skipped); both planned narrow tests pass. Explicit isolated generation produced all 45 reference pages and their calculation graphs using live Boavizta data. Strict pre-integration MkDocs and the approved-plan check pass. Independent review found no issues.

publish-documentation: six-view fresh notebook/Python matrix with and without plots passes. Review fixes passed six tooling and 38 scenario/publication checks; all conversion freshness checks pass. Live full generation produced 45 references and six executed views, with zero missing local targets, 24 downloads and 28 origin links. Strict MkDocs passed before the final review fixes; the full end-of-run gate follows global review.

Final continuation gate after all review fixes: **1,866 passed, 18 skipped** in 102.19 seconds. Strict MkDocs build passed (1.36 seconds), conversion freshness passed, and the full comprehension check passed, including narratives/causes, plan, commits and tests. No open review findings or parked delivery lots remain. Expanded web and enlarged IoT visual checks remain user validations above.

Follow-up fixes: acc3da67 keeps website tutorial links local, resolves standalone links to public documentation and confines continuation text to focused guides. In 6c8ee4f1 the database guide regains its framing, assumptions and pitfalls around the shared executable example; both tutorials print the reader-selected export directory without resolving the documentation kernel's temporary path. All six views and the live pilot were regenerated. Final follow-up gates passed: 44 focused tests; full suite 1,866 passed and 18 skipped; strict MkDocs, conversion freshness and full comprehension. All 16 database reference links were verified against built target IDs.

Prose cleanup (9b29e1c8): both tutorials and all six how-to pages remove obsolete implementation comparisons, generation details and value-by-value narration while retaining modeling choices, limitations, result interpretation and pitfalls. Executable scenario ASTs, code blocks and packaged JSON are unchanged. All derived presentations and the live review preview are refreshed. Checks passed: full suite 1,866 passed and 18 skipped; strict MkDocs (1.84 seconds); conversion freshness; full comprehension. The preview uses the same fresh live e-commerce execution as the website build.

Tutorial pedagogy follow-up: the e-commerce and IoT prose now follows the old quickstart's teaching progression with the current API. It introduces units and sourced inputs, explains construction and relationships beside smaller code cells, distinguishes work from demand/deployments, and interprets calculated results and changes. The executable Python ASTs and input values are unchanged. Focused-guide extracts, cleared downloads, executed website views and the live preview are regenerated. Checks passed: 1,866 tests, 18 skipped and the existing expected failure; strict MkDocs; conversion freshness; full comprehension. Reader validation remains in checklist items 2 and 3.

How-to export follow-up (e200db10): ML and streaming no longer call serialization or create default export directories at the end of their examples. The executed pages contain numerical printouts and no returned JSON display; export guidance remains in the tutorial. Derived presentations and the two legacy Markdown copies are refreshed. Baseline construction and packaged inputs are unchanged. Full suite passed (1,866 passed, 18 skipped, existing expected failure), along with strict MkDocs, conversion freshness and comprehension checks.

## Spend

Continuation run (`remaining`), collected before the final handoff commit:

```text
Usage snapshot: 640 requests · USD API-equivalent (tokens only) · rates 2026-09-30
Known subtotal: 11.1127; unpriced: 79; unattributed: 0
Known tokens: input 1,765,302; cached 75,851,904; write 0; output 154,121
Coverage: 0 source errors; 2 registered intervals missing measurements. Standard mode assumed for 640 requests.
  implementer: 4.5363 (follow-up 0.3759); 210 requests; gpt-6.1-sol; effort medium
  light: 0.0263 (follow-up 0.0000); 17 requests; gpt-6-luna; effort medium
  reviewer: 1.7047 (follow-up 0.6366); 73 requests; gpt-6.1-sol; effort high
  reviewer-global: 1.2852 (follow-up 0.8714); 32 requests; gpt-6.1-sol; effort high
  subagent: 0.7429 (follow-up 0.0000); 93 requests; codex-auto-review, gpt-6-luna, gpt-6.1-sol; effort high, low, medium
  supervisor: 2.8173 (follow-up 0.0000); 215 requests; gpt-6.1-sol; effort high
  e-footprint/executable-modeling-documentation run remaining task 3: 0.7373; attempts 1; active 0.0 min
  e-footprint/executable-modeling-documentation run remaining task 4: 1.6718; attempts 1; active 0.0 min
  e-footprint/executable-modeling-documentation run remaining task 5: 0.9434; attempts 1; active 0.0 min
  e-footprint/executable-modeling-documentation run remaining task 6: 2.8884; attempts 1; active 7.0 min
Unassigned-to-task overhead: 4.8717. No inference about completed-task quality or subscription limits.
  Unpriced: codex-auto-review: unknown model (79 requests)
```

This is the collected token-cost estimate, not a complete billed cost. Unpriced requests and missing measurements remain explicit; the previous pilot-run snapshot remains in Git history.
