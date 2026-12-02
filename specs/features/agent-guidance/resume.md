# Resuming agent guidance

The [modeling tutorials and examples](../../architecture/layers-and-modeling.html#core) are
delivered and the spec is revised around them. Revise the current plan and preview before approval
or delivery. The existing source annotations and planned tests remain review context.

## Start from the revised spec

The [spec](spec.md) is revised around the delivered scenario sources. In a fresh session, read
it, then the delivered scenario sources, example registries, documentation, generation
conventions and tests, then this feature's plan and preview. Use the map to re-ground the work in
the current code. Do not assume the delivered feature kept any proposed path, tag spelling or
generation mechanism from the earlier discussion.

What the spec now settles, for the plan to follow:

- The default guide prints the e-commerce tutorial whole. The Industrial IoT tutorial, the how-to
  guides and the explanation pages are lookups, tutorials included.
- No model is written for the guide: the reference-system shells and their planned sites go.
- A lookup prints a scenario's output-free reading, and never sends its reader to the
  documentation site for what the command can print.

What grounding the revision found, for the same plan:

- The packaged readings link to the public documentation site for classes, topics and the other
  tutorial; conversion writes those links for every reading outside the website build.
- The database and server-to-server guides are composed from sections of the e-commerce source
  with their own framing prose, and their readings stand outside the package.
- Conversion carries this feature's `@planned` comments over onto regenerated readings.
- The website class reference already reuses the packaged scenarios, with minimal supplements for
  the classes none of them builds: the EcoLogits APIs and the custom edge hardware.
- No packaged scenario builds a call to a hosted generative-AI model yet.
  [Library-owned examples](../library-owned-examples/spec.md) packages two, and is delivered
  before this plan is revised: read its scenarios with the others.

## Reconcile the existing pieces

- `#canonical-example` and `#executable-doc-examples`: reuse delivered scenario code, runnable
  selections and documentation excerpts. Remove or replace the obsolete reference-system shells,
  source annotations and planned tests when the plan is revised. Do not port `docs_case` into
  another broad model or exclude Boavizta-backed examples to avoid their modeling requests.
- `#python-guidance` and `#modeling-workflow`: inventory what the tutorials now teach about units,
  sources, builders, countries, volumes, editability, public reads/updates and exports. Reuse that
  content; author only remaining explanations in their canonical homes. Keep class/input semantics
  in metadata, and retain the AI collaboration workflow where it is specific to that workflow.
- `#support-results`: keep interpretation prose in methodology and link to the delivered Python
  result-inspection sections. Do not put executable Python recipes in methodology merely to feed
  the guide. Bug-reporting guidance remains in its own canonical documentation.
- `#guide-assembly` and `#canonical-topics`: replace the old source map, heading/region assumptions
  and tutorial exclusion with the delivered selection contract. Regenerate the preview from
  canonical content, check reading order and repetition, and reassess its size after selecting
  complete runnable sequences. Printed lookups must resolve in the installed version.
- `#example-discovery`: consume the delivered catalogue and its actual source, JSON and
  documentation paths, including IoT. Do not register a second reference example or introduce
  another catalogue for the same scenarios. Describe regeneration and user exports accurately.
- `#class-reference`: reuse the delivered example set and supplements for website completeness.
  Retain metadata-only command lookups; neither lookup printing nor class completeness requires
  every tutorial to contain every concrete class. Once [edge hardware guide](../edge-hardware-guide/spec.md) is
  delivered, the packaged scenarios build every concrete class and the supplements go; read its
  scenario with the others. Class lookups and `examples` read the model files' class names
  (plan § "Examples by class"): plan their source annotations and tests at the revision.
- `#command`: retain the bare-core, installed-version lookup contract. Printing guidance must not
  import notebook tooling, execute examples or contact external services. Running an example may
  make documented API requests and use documented extras; these are separate operations.
- `#trial-pitfalls`, `#trial-errors`, `#entry-pointers` and `#retire-chat-kit`: re-check their sites
  against the delivered code, keeping still-needed fixes and coverage. Retire the old chat kit
  only when the installed guide provides its useful guidance.

## Return to review

Use `spec-plan` in a fresh planning session once the revised spec is approved. Reconcile every
existing planned site and test with its new owner; remove superseded declarations as part of that
plan revision rather than delivering them accidentally. Preserve the trial briefs and their
stated limitations for the guide's eventual evaluation.

Update `plan.md`, its cross-cutting decisions, the preview and the roadmap together. Render the
pages, run the map/check and obtain approval of the revised plan before `spec-tasks` and delivery.
This hold is not approval of either the old plan or a replacement delivery.
