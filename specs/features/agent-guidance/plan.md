# Agent guidance — plan

The pieces below retain the previous planning context. Follow the
[resumption instructions](resume.md) to revise them before approval, tasking or implementation.

Ship installed-version guidance assembled from canonical documentation and executable sources. The
construction narrative is approved; this plan changes no modeling behavior yet. Read the
[guide preview](guide-preview.md) alongside the pieces. The new command has no existing run order:
its shells are reviewed in the order below.

## #canonical-topics

Package canonical topics for both the installed command and documentation website.

Keep website filenames and the existing topic registry. Include hardware composition and attribution
alongside the other topics. Named Python snippets expand as text; lookups never execute documentation.
Example corrections and shared executable sources belong to #executable-doc-examples.

## #executable-doc-examples

Kind: refactoring

Replace handwritten how-to blocks with named regions from executable packaged examples, correcting API mismatches and supplying setup while preserving modeling assumptions.

Keep examples runnable and maintained once. Correct database and server-to-server constructors and
storage units; supply imports and shared setup without changing modeling assumptions. Use existing
example modules and PyMdown Snippets' named regions. The guide can ship without this cleanup; its
required full example remains #canonical-example.

## #class-reference

Read class metadata in both consumers, preserving website rendering and formatting command references without constructing example objects.

Both consumers already have class metadata; sharing a rendered page would unnecessarily replace
the website template contract. Keep obj_dict, obj_template.md and the layout unchanged. Reuse
metadata-reading helpers only where useful. Missing concrete-class examples remain an error;
an existing example's empty calculated attribute still needs its docstring. Command lookups
construct no examples and need no Jinja2.

## #canonical-example

Share one deterministic, core-only mixed web/edge script between the guide and website, completing its results and export flow.

Port docs_case rather than maintain another model. Replace Boavizta-backed hardware with plain
server inputs in this script; optional Boavizta graph examples stay in website tooling. Retain
core EcoLogits and video examples. Link the group and workload component into the actual model.
The existing example registry adds the reference JSON and its standard authoring wrapper.

## #python-guidance

Make public Python-modeling documentation own builders, shared input conventions and the reactive context needed to model without reading the engine.

Values carry units and meaningful assumption sources; defaults are starting hypotheses. Country
selection controls user-side electricity and timezone, not server electricity. Explain hourly
volumes and weekly recurrent demand before showing the model. Timeseries input descriptions live
in param_descriptions. Public reads compute lazily, edits invalidate dependencies, and ordinary
assignments validate transactionally; no engine implementation guide is added.

## #modeling-workflow

Document collaboration with an AI modeler, editable-timeseries choices and the files delivered for the interface as ordinary library documentation.

Agree on boundaries, scale, consequential assumptions and an overview before coding; ask which AI
model and hosting arrangement apply. Prefer form-input hourly, constant and weekly-profile builders.
Explain custom-array editability before choosing them. Deliver one System file or one comparison
file, reference first; duplication preserves corresponding ids. Materialize explicitly when saved
values are required, not merely for interface import.

## #support-results

Put bug reporting and result interpretation in their canonical documentation homes, with executable result-inspection snippets.

Report the installed version, minimal reproduction, expected and actual behavior, and only
explanations supported by evidence. The user submits any report. Extend methodology with totals,
dominant contributors, uncertainty and absolute savings; avoid presenting illustrative emissions
thresholds as universal cutoffs. Server sizing diagnostics remain in server metadata.

## #guide-assembly

Assemble the default guide and its website page from the same selected sections, example source and registry-generated lookup catalogues.

The preview fixes reading order and marks missing canonical text. Select sections by heading.
Use PyMdown Snippets' named Python-comment regions for website includes and expand the same
regions for command output. Assembly owns transitions, selection and link presentation. Compare
text after normalizing links, without separately maintained snapshots.

## #example-discovery

List every packaged model using the two existing example registries, with descriptions and absolute paths to its JSON and source script.

Add the missing fields to those records rather than introduce another example type. Existing
how-to titles remain with their guide registry. The new reference example joins the introductory
registry. Authoring scripts are for reading: their regeneration entry points overwrite packaged
JSON; the reference demonstration writes its requested output to the working directory.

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
result interpretation through #support-results and exports through #canonical-example. The old
comparison instructions become the current ordered-file recipe rather than being copied literally.
Delete all tracked kit assets, including the spreadsheet; Git history remains their record.

## The canonical sources and reading order

#canonical-topics, #python-guidance, #modeling-workflow, #support-results and #guide-assembly use the
source map in the preview. Its GAP blocks are implementation obligations in those owning pages,
not proposed agent-only prose. Use documentation voice rather than role instructions. Ship all eight specialized topics plus why_efootprint,
efootprint_scope, methodology, modeling_from_python, modeling_with_ai and reporting_bugs. Keep
get_started, the notebook tutorial and team pages outside the command's topic registry.

## One reference for every emitted name

#canonical-topics, #class-reference and #guide-assembly use a documentation lookup set initialized
from ALL_EFOOTPRINT_CLASSES_DICT, supplemented with Source, source-value wrappers and documented
timeseries builders. Modeling registries remain unchanged; supplemental lookup types require no
website page or example instance. Their references describe public constructors, metadata and class docstrings.
Class and member links become the class lookup command, keeping member labels. Convert interface
template links to absolute URLs.

## Examples by class

#class-reference and #example-discovery share one reading of the packaged model files: the
top-level keys of a system JSON are the names of the classes it builds, `Sources` and the version
keys aside. Reading them is reading data, not constructing an example, and takes about a
millisecond for the whole catalogue, so lookups compute it on each call. No index is generated:
it would be a copy of the model files, themselves regenerated from their authoring scripts and
held to them by their tests, and a newly registered example appears without a build step.

An example explains a class when its reading names it in prose, outside code. Common classes
(Country, Network, Device, System, UsagePattern) are built by every example and would otherwise
point everywhere. Guides that share a scenario each answer for themselves: the scenario's classes,
explained only where the guide's own reading names them, so the database guide does not claim
every class of e-commerce. A class lookup prints the examples that explain it, then those that only
build it, each with its reading command; the website reference keeps its single example context.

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

## Executable sources and package boundaries

#canonical-example, #canonical-topics, #executable-doc-examples and #guide-assembly include source text without importing
it. The reference script has a pure builder and a demonstration entry point writing to a supplied
directory. Register its reproducible input JSON and standard authoring wrapper using existing
example conventions. Named-region extraction uses the standard library; PyMdown and website-only
plots remain in documentation tooling.

## Documentation example completeness

#class-reference compares the exact classes of unwrapped documentation-example objects against
ALL_EFOOTPRINT_CLASSES before writing any reference pages. Missing classes raise an error listing
all their names; a subclass instance does not substitute for an instance of a registered concrete
parent. Abstract canonical classes and supplemental value-class lookups do not require instances.

#canonical-example supplies the core-only model, supplemented by explicit documentation-only
examples such as BoaviztaCloudServer. The completeness check covers that full documentation set.
Installed command lookups still render metadata without constructing examples.

## Reference-script coverage

#canonical-example relies on the existing serialization and comparison tests for JSON semantics,
system ordering and identity preservation. Its smoke test checks that the published example is
usable, without adding separate cases for each demonstrated API operation.

## Narratives to introduce

#command and #class-reference use “An agent consults class metadata”, with the existing class-reference
parity case as its reference. Intended step order lives on the reference test; step sentences and
linked change places live beside the code. Architecture pages retain structuring decisions; this
narrative explains the class-lookup execution flow.

## Documentation generation coverage

#canonical-topics, #class-reference and #guide-assembly use fresh documentation generation followed
by `poetry run mkdocs build --strict` as the overall documentation success gate. Keep the focused
class, topic and guide parity tests for content agreement. The missing-concrete-example failure
remains an ordinary test of #class-reference. No separate documentation success test or generation
narrative is planned.

## Command and lookup coverage

#command has one installed-wheel smoke test for successful dispatch: no argument, examples,
one class and one topic, outside the checkout on a core install. It replaces a separate
successful-dispatch test. Unknown-name behavior is checked in-process.

#class-reference and #canonical-topics render every registered modeling class and topic
in-process, retaining class completeness and website–command text checks. #guide-assembly
checks emitted lookup targets against the registries across the guide, references and topics;
it does not recursively execute every emitted command.

## README link coverage

#entry-pointers checks absolute URLs and maps repository link and image destinations to tracked
files without network requests in the routine test. External destinations are verified once
during implementation; remote availability is not a recurring CI dependency. The requirement
that README links resolve from PyPI is unchanged.

## Project contracts

#trial-errors changes constructor diagnostics, without reactive-slot calls, unit policy or
lifecycle changes. #class-reference preserves doc-as-code and upward-only imports. #canonical-example
uses current save/load and duplication APIs; neither JSON shape nor cached-state policy changes.
No registry of modeling classes changes and no migration is needed. Interface behavior is
documented, not changed; the packaged scenario sources own the shared examples, and
start-from-ai-agent remains independent. Reconcile these boundaries when resuming this plan.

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
