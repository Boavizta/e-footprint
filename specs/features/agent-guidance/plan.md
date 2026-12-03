# Agent guidance — plan

The [guide preview](guide-preview.md) shows the default reading order using the shipped e-commerce
tutorial. The installed command is a new flow. Its class lookup has a planned narrative, and the
scenario readings build on the [existing publication flow](../../comprehension_harness/narratives/a-modeling-scenario-becomes-published-examples.html).

## #scenario-readings

Ship the database and server-to-server guides as Markdown with explanations and runnable Python code.

Reuse the converter, selected tutorial sections and guide framing. Write the Markdown under
`efootprint/modeling_examples/how_to/`. The website publishes executed views, including any plots
and outputs.

## #canonical-topics

Serve the installed command and the website's explanation pages from shared documentation sources.

Package `why_efootprint`, `efootprint_scope`, `methodology`, `web_vs_edge`, `attributing_footprint`,
`hardware_edge_index`, `usage_edge_index`, `serverless_modeling`, `modeling_from_python` and
`modeling_with_ai`. Derive scenario lookups from the tutorial and how-to registries. Preserve the
published URLs. The getting-started and team pages stay on the website. Compare installed scenario
text with the plot-free publication view.

Note: **The topic registry maps lookup names to website paths.** `DOC_TOPICS` in `agent_guide.topics`
holds the map. The guide can use
`EXPLANATION_TOPICS` and `SCENARIO_TOPICS` to select the relevant groups.

## #example-discovery

List the packaged scenarios and the modeling classes they build from their existing catalogue entries and input JSON.

The registries already supply titles, descriptions and paths to the installed script and model.
The tutorial's export cells show where user-created files go.

## #class-reference

Render installed class metadata and ranked example links while sharing authoritative descriptions with the website.

Keep the website template, the packaged-example selection and its existing coverage and origin
tests. Example objects supply website context and graphs. Command output reads class metadata without
constructing those objects. Both use the same descriptions, defaults and choices, including
computed docstrings for empty example results.

Note: **The command can dispatch exact class names.** `LOOKUP_CLASSES` in `agent_guide.reference`
provides the lookup.

## #python-guidance

Give modelers a short explanation of how e-footprint updates a model and when to inspect the reactive core.

Explain how `abstract_modeling_classes` tracks dependencies, validates edits and recomputes affected
results on read. Model and inspect results through the public API, including `.explain()`. Inspect
the reactive core when a minimal example points to a suspected library bug. Class references and
tutorials own builder and country assumptions.

## #modeling-workflow

Document how to agree on a model with an AI agent, choose editable timeseries and handle suspected library bugs.

Agree on boundaries, scale, consequential assumptions and an overview before coding. Ask which AI
model and hosting arrangement apply. Explain when to use editable builders and discuss custom-array
editability before choosing one. The e-commerce tutorial owns the export recipes. Have the agent
draft a report and leave the decision to submit it to the user.

## #support-results

Complete the methodology's guidance on uncertainty and prioritizing potential savings.

Methodology owns uncertainty and effort proportional to absolute savings. Link its existing
numerical inspection guidance to the tutorials. Keep sizing details with server metadata.

## #bug-reporting

Put the bug-report checklist in the existing GitHub template and include it in the agent guide.

Use one marked Markdown comment in the [issue template](../../../.github/ISSUE_TEMPLATE/bug_report.md)
so the checklist is visible while filling in an issue. Poetry maps the same file into the wheel
and preserves its source path in the sdist. The guide extracts that comment verbatim. Check the
excerpt in the existing guide parity and installed-wheel cases.

## #guide-assembly

Assemble the same default guide for the command and website, including the complete output-free e-commerce tutorial and catalogue lookups.

Changed: **Keep the e-commerce tutorial prerequisites in the published reading.** The approved guide used the canonical output-free reading. Its conversion dropped the notebook-only setup, leaving readers without the hosted Boavizta API requirement or the offline `efootprint[boaviztapi]` option. The tutorial now states both in its canonical prose, and the guide test checks that they survive conversion and assembly. This affects #guide-assembly:default-guide. → commit 36bd7ab3

Use the preview's reading order and canonical sources. One renderer selects the sections and
adapts links for each presentation. Link to builder references for exact timeseries inputs.
Check the Smart building links from Industrial IoT and Edge hardware in both presentations.
Regenerate the documentation before `poetry run mkdocs build --strict`.

## #command

Provide the module command, installed resources and helpful lookup dispatch on the bare core installation.

No argument prints the guide. Try `examples`, an exact class, then an exact topic for one argument.
Unknown names return a nonzero status and list all names, with close matches first. Use `argparse`,
`difflib` and package resources. Extend the existing wheel test with a separate offline, core-only
subprocess outside the checkout.

## #entry-pointers

Point agents and users at the command from the package and README, and make README destinations work on PyPI.

The pasteable two lines install efootprint and instruct an agent to run the guide before modeling.
Convert repository-relative links and image paths, including root-relative paths, to GitHub source or
raw-image URLs. Preserve external and mail links. Check repository destinations against tracked
files in tests and verify external destinations once during delivery.

## #trial-pitfalls

Put the trial runs' silent modeling traps in their owning class references without changing defaults or calculations.

Cloud idle power defaults to zero and server electricity does not follow usage country. Hourly
form-input volumes are uniform within each day, with 30-day months and 365-day years. Longer edge
lifespans allocate only part of manufacturing over shorter usage. Compare raw and provisioned
server instances when investigating oversized hardware; a rounding gap alone proves no preferred
replacement size.

## #trial-errors

Replace the trial runs' obscure quantity and ownership errors, remove the unused volume key and silence the cloud-class import log.

Constructor labels run before attachment checks, so preflight is needed there as well as at the
existing live-input boundary. Reuse resolved annotations and reject only already-invalid numbers,
including quantity unions; neither coerce values nor catch unrelated failures. Hydration is
unchanged. Preserve ownership enforcement and failed-construction cleanup, extending the approved
cases. Remove only the ignored volume key and import log.

## #retire-chat-kit

Remove the earlier prompt and trial kit once their useful guidance has canonical homes reused by the installed guide.

Preserve the behavioral advice through #modeling-workflow, sizing advice through #trial-pitfalls,
result interpretation through #support-results and exports through the e-commerce tutorial in
#guide-assembly. Remove the tracked kit assets once those explanations are available.

## One reference for every emitted name

#class-reference uses the modeling class registry and supplies constructor references for Source,
source-value wrappers and the documented timeseries builders.

#canonical-topics and #guide-assembly resolve relative Markdown links, public documentation URLs
and class placeholders to the relevant lookup commands, preserving labels and section context.
Both `smart_building.md` and the public Smart building page lead to the `smart_building` lookup.
Website-only pages use public URLs. External links keep their destinations and Python blocks are
copied verbatim.

## Examples by class

#class-reference and #example-discovery read the top-level class blocks of packaged model JSON on
demand, skipping metadata keys such as `Sources` and `efootprint_version`. Registering a scenario
adds it to both views.

Among scenarios that build the class, show the guides that name it in prose first. Count inline
references and use catalogue order within each group. Focused guides share the classes of their
scenario and use their own prose for ranking. The website keeps its existing example context.

## Acceptance beyond deterministic checks

Review #guide-assembly for gaps, repetition and navigation that sends readers to the website.
Repeat the briefs using the installed wheel and guide with no repository access. Compare modeling
mistakes, exploration and interface output. On 27.1.0, the three trial runs each read 12–23 source
files, roughly 2,000 lines, before writing a model. They took about 20 tool calls and 127k–136k
tokens per run. All three models ran, and all five exported files opened in the interface.
Use the single run per brief as qualitative evidence.

Web: a French sports-booking platform, 400,000 bookings yearly growing 15% yearly, smartphones on
mobile networks, an autoscaling Python API and dedicated Postgres server; three years, editable
volumes, interface output, dominant emissions and oversizing.

GenAI: 50,000 monthly support conversations on laptops over wifi in France and Germany, six calls
of 800 output tokens to a mid-size hosted model; compare without and with the assistant over two
years, ready for the interface.

Edge: 500 building kits deployed yearly for three years in France, each with a four-core/eight-GB
gateway and 40 wired sensors using a few watts, eight years in service and hourly cloud uploads;
compare the sensors, gateway and cloud contributions.


## Rules no test holds

- **examples-run** The existing scenario suite runs the packaged examples and the documentation build
  runs the focused guides. Topic and guide parity checks protect the Python blocks and their order
  when the command prints them.
- **one-guide** The command and website call the same guide renderer. The canonical-section test
  checks the assembled content and the strict documentation build checks publication of the page.

## Delivery

- **model-diagnostics** #trial-errors — Land constructor preflight and live input validation with the construction and optional-quantity cases. Keep the failed-construction and ownership assertions.
- **modeling-guidance** #trial-pitfalls #python-guidance #modeling-workflow #support-results — Write the source guidance before assembly. The builder metadata and its existing completeness and placeholder checks land together.
- **shared-lookups** #example-discovery #scenario-readings #class-reference #canonical-topics — Index the examples first. Commit the reading moves, class reference and topic registry together. Moving focused readings would break the topic file check, and class and topic rendering share the lookup links.
- **publish-guide** #bug-reporting #guide-assembly #command #entry-pointers #retire-chat-kit — Commit the checklist, assembly and dispatch together. The installed wheel checks the checklist and emitted commands, and dispatch completes the class metadata narrative. Add the README instructions, then remove the superseded kit.
