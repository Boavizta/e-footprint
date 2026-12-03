# Agent guidance — plan

The [guide preview](guide-preview.md) shows the default reading order using the shipped e-commerce
tutorial. The installed command is a new flow. Its class lookup has a planned narrative, and the
scenario readings build on the [existing publication flow](../../comprehension_harness/narratives/a-modeling-scenario-becomes-published-examples.html).

## #scenario-readings

Package each focused guide's output-free reading and preserve the prerequisites for running all example sequences.

Use the existing presentation converter and section selections for the database and server-to-server
guides. The scenario sources own any missing API prerequisites. Printed readings are passive package
data. The website continues publishing executed notebooks, with their plots and outputs.

## #canonical-topics

Serve the installed command and the website's explanation pages from shared documentation sources.

Move hand-written topic pages into the package. Combine their IDs and website paths with the existing
tutorial and how-to registries. The scenario registry supplies the readings and preserves the
published URLs. This keeps future guide registration in the example catalogue.

## #example-discovery

List the packaged scenarios and the modeling classes they build from their existing catalogue entries and input JSON.

The registries already supply titles, descriptions, source and model paths. Reading the JSON class
blocks supports both catalogue directions without hydrating a model. The printed paths identify the
installed artifacts. The tutorial's export cells show where user-created files go.

## #class-reference

Render installed class metadata and ranked example links while sharing authoritative descriptions with the website.

Keep the website template, the packaged-example selection and its existing concrete-class coverage
test. Example objects supply website context and graphs. Command output reads class metadata without
constructing those objects. Both use the same descriptions, defaults and choices, including
computed docstrings for empty example results.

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

Use the preview's reading order and canonical sources. One assembly controls selection and
transitions. The two presentations adapt links for their readers. Keep analysis, comparison and
export where the tutorial teaches them.

## #command

Provide the module command, installed resources and helpful lookup dispatch on the bare core installation.

No argument prints the guide; one argument is tried as examples, then an exact class, then an
exact topic. Unknown names return a nonzero status and all names, with close matches first.
Use argparse, difflib and package-resource access. Do not import documentation tooling, construct
examples, contact external services or require optional groups to print guidance.

## #entry-pointers

Point agents and users at the command from the package and README, and make README destinations work on PyPI.

The pasteable two lines install efootprint and instruct an agent to run the guide before modeling.
Convert every repository-relative link and image destination, including root-relative paths, to
its GitHub source or raw-image URL. Preserve external and mail links. Check resolution during
implementation; the plan itself does not need a network link check.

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

## The canonical sources and reading order

#canonical-topics packages why_efootprint, efootprint_scope, methodology, web_vs_edge,
attributing_footprint, hardware_edge_index, usage_edge_index and serverless_modeling, plus the
the new pages owned by #python-guidance and #modeling-workflow. Tutorial and how-to IDs
come from their registries, including `ecommerce`, `iot_industrial` and `smart_building`.
The getting-started page and team documentation stay on the website. The preview names the
complete readings and the sections #guide-assembly selects.

## One reference for every emitted name

#canonical-topics, #class-reference and #guide-assembly use the modeling class registry plus
Source, source-value wrappers and the documented timeseries builders. These supplemental types
supply installed constructor references. Website class links still use the published pages.

Resolve relative Markdown links and URLs on the e-footprint documentation site through the same
class and topic lookup names, preserving their labels and section context. For example, both
`smart_building.md` and the public Smart building page point to the `smart_building` lookup in
command output. Website-only links use their public addresses. External links such as the interface
scenario link keep their destinations. Leave Python blocks untouched. Use existing placeholder
resolution for class metadata.

## Examples by class

#class-reference and #example-discovery read class names from the top-level class blocks of each
packaged model JSON, excluding serialization metadata such as `Sources` and `efootprint_version`.
Read on demand so registering a scenario suffices to include it in both views.

A class reference groups readings that name the class in prose ahead of readings that only
build it. Inline class references count as prose. Code blocks and imports do not. Focused guides
share their scenario's model classes but each uses its own reading to determine whether it explains
a class. Use catalogue order within each group. The website keeps its existing example context.

## Timeseries input metadata

#python-guidance gives the hourly, constant and weekly-profile builders param_descriptions covering
their constructor parameters. The form_inputs entry must be a nonempty dictionary of field
descriptions, with nested dictionaries and nonempty string leaves; every other parameter description
is a nonempty string. Document list containers, item fields and constraints explicitly. These
dictionaries describe inputs; they do not drive validation or forms.

Move input explanations out of constructor docstrings; class docstrings retain overall behavior
and preservation of editable inputs. Correct the constant builder's inaccurate lazy-computation
claim. The hourly metadata omits the ignored initial_volume_unit key; #trial-errors removes it
from the existing test fixtures. Record the format in the architecture's existing metadata contract.

#class-reference renders these fields as a nested tree, resolving lookup links in each text leaf.
Extend the existing metadata completeness and placeholder checks to the three builders, and cover
nested field output in a focused lookup case. The guide points to builder lookups for exact inputs;
interface consumers and modeling registries remain unchanged.

## Executable readings and package boundaries

#scenario-readings, #canonical-topics and #guide-assembly consume the output-free Markdown that the
existing converter generates from the scenario sources. The database and server-to-server readings
retain their framing and selected cells. Development tooling writes those readings to
`efootprint/modeling_examples/how_to/` alongside the other how-to readings. The command needs neither the converter nor visualization machinery.

Resolve navigation and read the complete code sequence as shipped. The examples can call the
Boavizta API when run. Document the offline extra in the e-commerce, AI chatbot and GenAI
marketing video's authoring sources. Industrial IoT and the focused guides already explain it.
The registry entries carry the source annotations so conversion stays reproducible.
Keep the existing scenario runs and documentation build as execution coverage. Verify that topic
lookups and the default guide print the same Python blocks in the same order. Existing tutorial
export tests hold file ordering, identity and snapshot behavior.

## Narratives to introduce

#command and #class-reference use “An agent consults class metadata”, with the existing class-reference
parity case as its reference. Intended step order lives on the reference test; step sentences and
linked change places live beside the code. Architecture pages retain structuring decisions; this
narrative explains the class-lookup execution flow.

## Documentation generation coverage

#canonical-topics, #class-reference and #guide-assembly use fresh documentation generation followed
by `poetry run mkdocs build --strict`. Keep the existing packaged-scenario completeness and
class-reference origin checks. Parity checks compare scenario lookups with the website's output-free
view from the publication pipeline and explanation topics with their published sources.

## Command and lookup coverage

#command extends the existing wheel test. Build one wheel and keep the passive catalogue check in
its own subprocess. A separate core-only subprocess runs the default guide, examples, a class and
a focused guide outside the checkout with network access blocked. #class-reference and
#canonical-topics render every registered modeling class and topic in-process. #guide-assembly
checks the Smart building links from Industrial IoT and Edge hardware, including the website link.

## Rules no test holds

- **examples-run** The existing scenario suite runs the packaged examples and the documentation build
  runs the focused guides. Topic and guide parity checks protect the Python blocks and their order
  when the command prints them.
- **one-guide** The command and website call the same guide renderer. The canonical-section test
  checks the assembled content and the strict documentation build checks publication of the page.

## README link coverage

#entry-pointers checks absolute URLs and maps repository link and image destinations to tracked
files without network requests in the routine test. External destinations are verified once
during implementation; remote availability is not a recurring CI dependency. The requirement
that README links resolve from PyPI is unchanged.

## Project contracts

#class-reference keeps class metadata authoritative and maintains the existing dependency direction.
#trial-errors changes diagnostics at construction and live-input boundaries. It uses the existing
validation and cleanup paths. #guide-assembly reads the tutorial's existing export sequence, so
the serialization and interface contracts continue to be covered by their existing tests.

## Acceptance beyond deterministic checks

#guide-assembly is reviewed for missing context, repetition and website-only navigation using the
preview's approximate size. Re-run the three briefs below against the installed wheel and guide,
without repository access. Record concrete modeling mistakes and additional exploration; the
original one-run-per-brief results establish no statistical performance threshold. The user
confirms consequential assumptions; no agent submits a bug report automatically.

Web: a French sports-booking platform, 400,000 bookings yearly growing 15% yearly, smartphones on
mobile networks, an autoscaling Python API and dedicated Postgres server; three years, editable
volumes, interface output, dominant emissions and oversizing.

GenAI: 50,000 monthly support conversations on laptops over wifi in France and Germany, six calls
of 800 output tokens to a mid-size hosted model; compare without and with the assistant over two
years, ready for the interface.

Edge: 500 building kits deployed yearly for three years in France, each with a four-core/eight-GB
gateway and 40 wired sensors using a few watts, eight years in service and hourly cloud uploads;
compare the sensors, gateway and cloud contributions.


## Trial baseline and its limits

#guide-assembly compares against three isolated trials on published 27.1.0: all models ran after
12–23 source files and roughly 2,000 lines were read, about 20 tool calls and 127k–136k tokens
per run. Their five output files imported into the interface on 27.1.0. One unchanged model's
export grew from 162 kB to 294 kB after values were read; passive serialization explains this,
and #modeling-workflow documents explicit materialization instead of changing it.

Each trial used one strong agent allowed to inspect the installed package, closer to a ceiling
than an average agent. No web chat with a Python sandbox and no shell was evaluated; that use
case is outside this feature. Retain these limits when interpreting the repeat trials.
