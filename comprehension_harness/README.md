# comprehension_harness

A project's comprehension harness is the layer between a reader and its code: the narratives the
code tells itself, the plan of a feature read at the places it changes, the pages generated from
both. This package builds and maintains that layer. It is copied into a project and stays editable
there; nothing is installed from a registry.

The method it serves is [`workflow.md`](workflow.md); the forms it holds a feature's files to are
[`workflow-formats.md`](workflow-formats.md). The skills and the roles that apply the method are part
of the package too, and stay under `.agents/`, where the agents look for them. What a stack must give
it is [`stack.md`](stack.md), and as types `stack.ts`.

Narratives are a small, curated set of guides through meaningful code flows. Their selection
follows [`workflow.md` § "Narratives"](workflow.md#narratives), and which test holds what is its
§ ["Test ownership"](workflow.md#test-ownership).
Ordinary tests can own behaviour without adding a page or a variant.

A narrative says which narratives it stands on, and may carry a tag:

- **A ride is declared.** `@narrative("Hardware is kept in a library", rides_on=("A system is saved to a
  file and loaded back",))`, or `ridesOn: ['…']` in TypeScript, names by their titles the narratives
  it rides on. Where one of its cases crosses a step a ridden narrative tells, its page folds the
  crossing into one "rides on" row that links that step, and the ridden page lists it under
  "Ridden by". What is folded is every `narrate` call any case of the ridden narrative reaches, a
  variant's included. A ride goes one way and carries through: riding on a narrative is riding on
  what it rides on.
- **With no ride, a shared step is told twice and says so.** Two narratives that cross the same
  `narrate` call each tell it as a step of their own, and each row names the other ("also in"). A
  ride somebody forgot is seen there, in an informative line of the check, and in `map narrative`
  ("Shares step 3 with …"). No ride is derived: which of two narratives stands on the other is
  what its author knows, and a count of steps would hand one to any small narrative that crosses a
  larger one.
- **The check fails** on a ride that names no narrative, on two narratives that ride on each
  other, and on a ride none of the narrative's cases exercises. A narrative with no run yet says
  what it will ride on, and its page and `map narrative` show it.
- **A tag is a label.** `tags=("mechanism",)` is for the inner workings other flows stand on,
  `tags=("doc",)` for documentation generation and authoring. It shows on the pages, the index and
  the map (`npm run map -- narrative --tag doc`), and a plan tells a change under a `mechanism`
  narrative last. It changes neither the narrative's steps nor what rides on what.

Detailed plan cards follow the authored piece-section order in `plan.md`; narrative diagrams retain
execution order. Authors introduce concepts before pieces rely on them. The tasks stage chooses
implementation order separately in the delivery's lots and pieces.

On a plan's page, resolved references to declarations introduced by the feature carry a
small **NEW** button, derived from its added places (including those already built). Clicking it briefly
highlights the declaration row, scrolling it into view only when needed; the symbol still opens its source.

A piece marked `Kind: refactoring` before its statement in `plan.md` carries a **Refactoring** badge
on its card and a label in the map and implementation briefs. Its reason explains why
it belongs in the delivery and whether the feature depends on it; classification alone does not mean
optional work. Approval holds the marker too. The syntax is in `comprehension_harness/workflow-formats.md`.

## Planning a narrative before its first run

Keep the intended sequence on a narrative's reference test, and its sentences beside the code:

```python
# In the product's code (import narrate from the project's own copy).
narrate.planned("class-lookup:read", "The class supplies its **metadata**.",
                changes=("agent-guidance#class-reference:reference-text",))

# In a test file, using narrative, canonical and planned_test from the stack's declare module.
@narrative("An agent consults class metadata")
class TestClassMetadata:
    """A class lookup prints the installed metadata without constructing an example."""

    @canonical(steps=("class-lookup:read",))
    @planned_test("agent-guidance#class-reference: A lookup prints the class metadata")
    def test_class_metadata(self):
        pass
```

Step IDs are `<flow>:<step>`, two kebab-case names independent of a feature. `changes` is an optional
literal tuple of existing `<feature>#<piece>:<place>` IDs, or `<feature>#<piece>` where the piece has no
place for the change (a comment, a test); an existing-behaviour step can omit it.
Several steps may link to one change, and one step to several changes. A Python shell may contain
these declarations alongside its `planned` calls and raise. Its first `planned` call introduces the
function and names the piece in the `NotImplementedError` message. Later calls mark changes within it.

The pages and `map narrative` label this sequence **intended, not observed**, even with no story file.
It contributes no recorded steps, coverage or ownership. The feature plan shows the linked sequences,
and its approval holds their IDs, sentences and order. The check rejects missing or duplicate step IDs,
orphan planned steps and unknown change places or pieces.

When building the narrative, replace each declaration with `narrate("…", step="class-lookup:read")`
at the actual operation, and write the test under `@titled` instead of `@planned_test`. Keep
`@canonical(steps=…)`: the collector checks the first crossings of those steps in the test body
against that order. Setup and teardown do not satisfy it. The render check also rejects a written
reference that still names a planned step or has no matching recorded sequence. Planned declarations
are always inert, even with a collector installed; promoted steps retain their stable identities.
Once the run follows the declared order, the narrative's page and `map narrative` say so in one line.
They list the order again where the run leaves it, or where a plan changes it.

## Planning a change of a narrative that runs

A plan that adds a step to a narrative, changes what one says or where it stands, or takes one off
declares it: the plan page infers no change of a narrative from where a place runs.

```python
# In the product's code. A step the plan touches carries an id: give it one first when it has none.
narrate("The library is written beside the models.", step="hardware-library:beside-models")
narrate.planned.remove("hardware-library:beside-models", changes=("library-picking#workspace:every-model",))

narrate.planned("hardware-library:in-model", "The library is written into the model's document.",
                changes=("library-picking#model-document:write",))

# Under the id of a step that runs: what it will say, where it will stand.
narrate.planned("hardware-library:load", "The library is read from the model's document.",
                changes=("library-picking#library-load",))

# On the written reference test: the order that runs, and the whole order the plan leaves.
@canonical(steps=("hardware-library:add", "hardware-library:beside-models", "hardware-library:load"),
           planned=("hardware-library:add", "hardware-library:in-model", "hardware-library:load"))
@titled("a server is reused in another model through a library")
def test_a_server_is_reused(self):
    ...
```

`steps` stays what the run crosses, and the collector holds the run to it. `planned` is read from the
source alone. A step it adds has its `narrate.planned` declaration, a step it leaves out its
`narrate.planned.remove`, and each such declaration links at least one place or piece: that link puts
the change on a feature's plan. A step that only moves in the order is declared as a restated one is,
under its ID at its new place, so that the move has its link. The check rejects an order the
declarations do not account for, and a planned order that changes nothing.

The plan page draws each changed step (new, reworded, moved or removed) on the card of the piece that makes
the change, right under the line of its place. The card then lists the changed steps in their order, between
the steps on either side: there a step drawn under its place is a line that points to it, and one linked to
the whole piece is told. A step is drawn once, under the first of its places and on the first of its pieces'
cards, and the others point there. The card links the narrative's own page, in a new tab,
which draws the whole sequence, unchanged steps away from a change folded. Only a narrative the plan adds
is drawn on top. Each change carries the chip of its place or piece, and a place carries the chip of a step it
changes that is drawn elsewhere. A place no step is linked to carries none. The approval holds the sequence as it does a new
narrative's, and the narrative as it ran then. A narrative that runs otherwise than approved is
drawn where it differs: its steps are compared by their sentences, not by their order.

Built, each `narrate.planned` becomes the `narrate(…, step=…)` call it names, a removed step's `narrate`
call goes with its mark, and `steps` takes the planned order as `planned` is taken off.

## Review references

The optional `review` section in `comprehension.config.json` supplies the plans' pages.
All paths are relative to the project root.

- `glossary` names a Markdown file. Under `## Language`, write one `**Term**: definition` per line.
  Definitions may name other terms in bold. Context and separate `_Avoid_` lines stay in the file.
  An `_Also_: shelves, book shelf` line under a definition lists the other words linked to it, such
  as a plural: nothing else is matched but the term as written. A `_Code_: <file>` or
  `_Code_: <file>#<name>` line links the definition to the part of the code the term names, at the
  line that defines the name; the checks flag one that is not there.
  Matching uses whole terms, longest first, once per paragraph, list item or change stated at a place (its "Today" and its "Proposed change" each count). For an ambiguous term,
  `after` maps its lowercase name to the preceding words that identify the intended sense; it does not hold the words of `_Also_`. No term is
  linked in the harness's own words (legends, notes, the approval bar).
- `[[ui:<id>]]` in plan prose shows a control by its label, linked to its source. It needs no
  configuration: the element with that id is looked for in the HTML and JSX files of `source.app`.
  In a JSX file, which the TypeScript stack reads, the id is an `id` or a `data-testid`, and an
  icon's label is its `aria-label`. Nested text is read without executing templates or evaluating CSS.
- `controls` holds only what the source does not settle. `"ui:<id>": { "name": "Send" }` names a
  control whose label varies (`Send`, then `Sending…`), by one of the texts its source writes, or
  one whose source writes none. `"templates": { "<surface>": "<path>" }` picks the file of an id that
  stands in several. The check asks for either when a plan names a control that needs it.
- `action:<data-action>` maps to one `name` and its `templates`, each surface's name with its path,
  for an action several controls share. `[[action:…]]` lists each one's label.
- `[[screen:<journey>#<screen>]]` links a screen to its place on its journey's page. It needs no
  configuration beyond the journeys: `map journeys` lists the addresses, read from the journey
  tests. The page shows the screen's id in plain words ("review band"), so a screen is named by
  itself and is no glossary term. Where no run on this checkout has drawn it, the page says so in
  place of the link, and the local app links it once the journeys are drawn.
- Both the map and render checks flag a reference that is unknown, ambiguous or without a label,
  and any configured template that no longer resolves.
- Click a term or action, or focus it and press Enter or Space. Escape closes the panel. Control
  labels open the template in VS Code. Restart the local app after changing the configuration.

## What is copied

| Files | What |
|---|---|
| `comprehension_harness/` | The tools (the renderers, the plan model, the map, the local app) and their tests, with the method and its forms (`workflow.md`, `workflow-formats.md`) |
| `comprehension_harness/package.json`, its lockfile, `tsconfig.json` | What the tools need of Node, and the program their typecheck reads. Their own list, `node`: a project with a Node toolchain of its own leaves it |
| `comprehension_harness/python/` | The stack of a Python project and its tests. Its own list, `python`: a project in another language leaves it |
| `comprehension_harness/typescript/` | The stack of a TypeScript project and its tests. Its own list, `typescript`, and `typescript-journeys` for its journey helper: a project in another language leaves both |
| `specs/comprehension_harness/comprehension_harness.css` | The pages' stylesheet |
| `specs/review-links.js` | The script the pages load: it points each source link at this checkout and adds the right-click menu |
| `.agents/skills/` | `code-map`, `spec-specify`, `spec-plan`, `spec-tasks`, `feature-implement`, `task-implement`, `task-review`, `feature-archive`, `update-constitution` |
| `.agents/roles/` | `implementer`, `implementer-easy`, `implementer-hard`, `reviewer`, `reviewer-global`, `light` |
| `tools/vscode-plan-review-links/` | The editor extension behind the pages' right-click menu and their debug links |
| `scripts/sync_agent_tooling.py`, its test | What keeps a project's copies in step with the reference's: "Keeping the copies in step" below |

They are written for any project. What a project is to them is the three things it writes itself:
`comprehension.config.json`, its stack, and `.agents/repository.md`.

## Installing it in a project

1. **Node.** The tools are TypeScript and run under Node whatever the project's language. What
   they need of it is installed one of two ways:

   - **A project whose own code needs none of it takes the list `node`**, and its own
     `package.json` names no package of the tools. `npm --prefix comprehension_harness ci
     --omit=dev` installs what runs them (`tsx` and `parse5`); without `--omit=dev`, what changes them too
     (`vitest`, `typescript`, the Node types). Their tests are then `npm --prefix
     comprehension_harness test`, and their typecheck `npm --prefix comprehension_harness run
     typecheck`, which reads every file of the folder but `typescript/journey.ts`: that one
     imports a browser test runner only a TypeScript project has.
   - **A TypeScript project that tests with vitest leaves that list.** The files of its stack
     import `vitest` and `@playwright/test`, and those must be the copies its own tests run with:
     a second install under the folder would stand in front of them. It has `tsx`, `parse5`, `typescript`
     and `vitest` among its own development dependencies, runs the tools' tests with the folder
     (`npx vitest run comprehension_harness`), and includes the folder in its own typecheck.

   The tools need no `"type"` in the project's `package.json`.

2. **`comprehension.config.json` at the repository root.** `config.ts` says what each key means
   and stops, naming the key, when one is missing or of the wrong shape: the project's name, its
   stack, the cache folder, the documents' folder, the name of the page the product narratives
   are drawn on, what a file is by its path, the pages whose entries mark a step, the commands
   that run a tool, the narrative tests and the journeys. One of the commands is held to more
   than its shape: `tests` is typed with test paths after it, and ends. No command keeps the
   tests running: the local app runs none at a save ([`stack.md`](stack.md) § "Beside the four:
   the tests the local app runs"). Optional keys include `review` (see [Review references](#review-references)), `repositories`, the checkout of another repository by
   its name, for a plan that points at a piece planned there; `commands.testsUnder`, the
   test folders `tests` does not run, each with the command that runs a plan's reproduction
   there, or null for a folder left to a run by hand; and `otherStack`, the files of a second
   language with the module of the stack that reads their test titles
   ([`stack.md`](stack.md) § "Beside the four: a second stack"). A project that names the
   TypeScript stack there installs the folder's packages without `--omit=dev`: that stack's
   readers run on the `typescript` package.

   **Screen journeys are optional.** `commands.journeys: []` disables that integration;
   `map spec <feature>` reads the feature's `spec.md` directly, without captures, a narrative
   snapshot or a browser run. With a journey command configured, it also reads planned screens,
   cases and their recorded narrative crossings. This declares a verification capability, not
   whether the product has a UI. Keep local paths, commands and available test tiers in this
   configuration, with guidance in `.agents/repository.md`; shared tools and skills use those
   settings without project-specific branches.

   Specs use the optional **Behavioral requirements** section for additional observable rules;
   planning links each to an existing or new test, or a justified waiver. When syncing an older
   checkout, rename `Rules no screen shows` to `Behavioral requirements` in its specs. The plan
   reader rejects the former heading so that requirements cannot silently disappear.

3. **The stack**, which gives the tools four things ([`stack.md`](stack.md) is its contract):
   - the calls (`narrate`, `event`, `planned`, and `built` where a planned place became code) in
     the product's code, inert in production, and its own: a project's code imports nothing of
     this folder;
   - a collector that writes what each test crossed as a story file under `<cache>/stories/`;
   - the source index and the test titles: a module for a stack that runs in Node, or two
     commands that print them as JSON (`json-source.ts`, `json-titles.ts`;
     `tests/fixtures/shop/` is an index written by hand to conform to), with optionally a third
     that strips an archived feature's marks off a file (`json-strip.ts`);
   - optionally, a journey helper that writes screens, captures and cases under
     `<docs>/design/journeys-generated/`. Without it a feature's spec is its `spec.md` alone.

   **A stack lives beside the tools, in `comprehension_harness/<language>/`**, with its own tests:
   the collector, the declarations a test makes, the source index and the title reader. Only the
   calls are elsewhere, in the product's own package. A Python project that tests with
   pytest takes `python/` and writes none of the four: "The Python stack" below, its journey
   helper included, for a project whose browser tests run on Playwright. A TypeScript project
   that tests with vitest takes `typescript/` the same way: "The TypeScript stack" below. A stack
   no other project uses yet is its project's own, in the same place, and is in no shared list
   until a second project takes it.

   Everything else of this list can be done before the stack exists. The tools then stop and
   name what is missing: the command of the configuration that failed, the narrative tests that
   do not pass, or the stories no run has written.

4. **Four scripts in `package.json`**, under these names: the tools print them in their hints.
   With the list `node`, `tsx` is the folder's:

   ```json
   "map": "node comprehension_harness/map.mjs",
   "comprehension": "npx --prefix comprehension_harness tsx comprehension_harness/dev.ts",
   "comprehension:render": "npx --prefix comprehension_harness tsx comprehension_harness/render.ts",
   "journey:render": "npx --prefix comprehension_harness tsx comprehension_harness/journey-render.ts"
   ```

   and `commands.tool` of `comprehension.config.json` is `["npx", "--prefix",
   "comprehension_harness", "tsx"]`. A project with `tsx` of its own writes `tsx
   comprehension_harness/…` and `["npx", "tsx"]`.

5. **What git ignores.** The pages are generated and never committed, the index that lists them
   included: nothing on them is hand-written. With `specs` as the documents' folder:

   ```gitignore
   specs/comprehension_harness/index.html
   specs/comprehension_harness/narratives/*.html
   specs/comprehension_harness/plans/
   specs/comprehension_harness/analyses/
   specs/design/journeys-generated/
   specs/features/*/plan-feedback.json
   ai-usage/.state/
   ```

   Also the cache folder the configuration names, when it is not already under an ignored one,
   and the generated `spec.html` of a feature whose spec is a `spec.md`. `ai-usage/.state/` is
   where the map logs each call, on this machine only.

6. **`.agents/repository.md`**, which the skills and the roles read. They point at these
   sections by name: "Feature shaping", "Branches and checkouts", "The stack" (how this stack
   spells a `planned` call, a shell, a planned test, a narrative, a journey; a test's tier; the
   product's folders), "Commands", "Gates", "Planning checks", "Lots", "Review surfaces",
   "Autonomy", "Sub-agents and the ledger", "Archive". Where the project's documents are is its
   entry file's to say, not this one's.

7. **The runtime's adapters.** For Claude Code: `.claude/skills` is a link to `../.agents/skills`,
   and each role has a `.claude/agents/<role>.md` holding its description, its model and its
   effort, and one line: "Read `.agents/roles/<role>.md` and `.agents/repository.md` in the
   working repository and follow that role." A role's model is named there and nowhere else.
   Another runtime takes the same facts in its own format. The adapters and the runtime's
   settings are each project's own: they are in no shared list.

8. **Optional: the edit hook.** A `PreToolUse` hook on `Edit|Write` running
   `node comprehension_harness/map-hook.mjs` tells an agent, the first time it edits a file that
   carries a step or sits next to one, which steps and which test tell them. It reads a snapshot,
   speaks once per file per session, and can never fail an edit.

9. **Optional: the editor extension**, once per machine and not per project: package and
   install `tools/vscode-plan-review-links/` as its README says. A plain click on a source link
   of a page opened as a file works without it; the diffs against the main branch and against
   the commit a plan was written on, the debug entries (a vitest case, a pytest test) and a page
   served over HTTP need it.

## Analysis pages

A project whose product is an analysis has a second kind of run beside its tests: the analysis itself,
on real data that is often out of git. Its pages are written by the project, not rendered here: one
static HTML file a page under `<docs>/comprehension_harness/analyses/`, which the index lists under
**Analyses** and the local app serves with the rest.

- **A narrative tells the code on a small curated sample; an analysis page shows the result on the real
  data.** Both runs cross the same `narrate` calls, so an analysis page names the steps its figures
  crossed and links each to its anchor on the narrative's page (`<slug>-step-<n>`), which the map's
  snapshot gives by call site.
- **No render draws, checks or removes an analysis page**, and no save regenerates one: a run on real data
  is the project's to start. A page therefore says when it was generated, from which commit and on which
  inputs.
- The page's `<title>` is `<project> comprehension — <its title> (generated)`, as every generated page's:
  the index reads it.

## The Python stack

`python/` is the stack of a project in Python tested with pytest, standard library only but for the
plugin and the declarations, which are pytest's.

| File | Gives |
|---|---|
| `narrate.py` | The calls (`narrate`, `event`, `section`, `planned`, `built`), as the reference a project copies into its own package. It has no `arrival`, which is optional ([`stack.md`](stack.md) § "Arrivals") |
| `declare.py` | What a test declares: `@narrative`, `@canonical`, `@titled`, `@planned_test`, `@reproduces`, and the cases a reproduction reads, each named, with `observed_cases` |
| `collector.py` | The pytest plugin that writes the stories |
| `entered.py`, `complexity.py` | Which functions of the app a narrative's test ran, and how complex each is: its page then lists what runs untold. The collector uses them by itself, on the interpreter's own monitoring (Python 3.12), while such a test runs |
| `source_index.py`, `titles.py` | The two commands of the configuration |
| `strip.py` | The strip of an archive, a fourth command: a feature's `built` calls and tags, its tests' title tags and its planned screens, taken off one file |
| `journey.py`, `journey_page.js` | The journey helper, a pytest plugin over Playwright's browser tests, and what it runs in the page: `@journey`, `screen`, `@planned_case`, `@planned_screen`, `seeded`, `pause_clock`, `elapse`. `@narrative` of `declare.py` on the journey's class, or on a class inside it, has its cases tell a narrative ([`stack.md`](stack.md) § "A narrative a journey tells") |

What the project writes to use it, the same in every project:

- **Its own copy of the calls**: `cp comprehension_harness/python/narrate.py <its package>/narrate.py`.
  Its code imports `narrate`, `event`, `section`, `planned` and `built` from that module, by name.
- `pytest_plugins = ["comprehension_harness.python.collector"]` in the conftest of its tests.
- In `comprehension.config.json`, `"stack": { "calls": "<its package>.narrate", "sourceIndex":
  ["python3", "-m", "comprehension_harness.python.source_index"], "titles": ["python3", "-m",
  "comprehension_harness.python.titles"], "strip": ["python3", "-m",
  "comprehension_harness.python.strip"] }`.
- Where its templates hold logic, a tag library of its web framework that hands each tag to
  `template_call` of its copy of the calls, with the template's file and the tag's line. The source
  index reads the tags `narrate`, `event`, `section`, `planned`, `evidence` and `built` in the `.html` files of the
  source folders. For Django it is some forty lines: `model_builder/templatetags/narrate.py` of the reference.
- Its pytest run leaves `comprehension_harness/python/tests` out (`testpaths`): the stack's tests run
  apart, when it changes. A run of `comprehension_harness` leaves the tools' fixtures alone.

What a project writes to draw journeys, on top of that:

- `"comprehension_harness.python.journey"` after the collector in `pytest_plugins`.
- **A server of the test process.** The helper keeps the `narrate` and `event` calls a request
  crosses, so the app is served by a thread of the pytest process, not by a server started apart.
- **When a request starts**, from the web framework's own hook and in the thread that answers it:
  `request_answers(<the request's Cookie header>)`. The page numbers the user's actions in a
  cookie; this is how a call is filed under the action that caused it. A project that forgets it
  fails its first case, which says so.
- **A `page` fixture** whose context is opened with `CONTEXT`, the time zone, the locale and what
  else a capture must not vary with, and with **the project's viewport**: the one size its
  journeys are captured at, a phone's or a desktop's. A run writes down the viewport its page has,
  and the pages are drawn at it. The clock is the helper's, pinned at the journey's `now`.
- **What the server draws at random, pinned** for the journey tests: generated ids, a token
  written on the page. Two runs of an unchanged app then write the same captures, and a variant
  differs from the reference run by what it shows alone.
- `commands.journeys` in the configuration: the command that runs the journey tests in one
  process. A journey's folder is rewritten by the process that runs its cases, so under several
  pytest-xdist workers they are skipped, naming that command.

**A project's code imports nothing of this folder.** The calls are the one thing that runs in
production, and each project holds them in its own package, for two reasons. A published package
then needs nothing beside itself. And two projects compose: a project that depends on another
finds no shared module to clash on, and its test run collects its own calls alone, since each
copy has its own collector and a dependency's stays empty. A narrative never crosses a project.

Four tests hold that the calls cost production nothing. Where no collector is installed a call
returns at once and no watch is called. Their module imports the standard library alone. The
project's copy is the reference, word for word: the reference is edited, then copied. And since
Python computes a call's arguments before the call, the source index refuses a sentence that is
not a literal string and a watch that is not a lambda, in the project's own source at each
pytest run.

## The TypeScript stack

`typescript/` is the stack of a project in TypeScript tested with vitest. It runs in Node: the
tools load it as a module, and its source index is the TypeScript compiler's program of the
project's `tsconfig.json`.

| File | Gives |
|---|---|
| `narrate.ts` | The calls (`narrate`, `event`, `section`, `arrival`, `planned`, `built`, `canonical`), as the reference a project copies into its own code |
| `declare.ts` | What a test declares: `narrative`, with what it rides on and its tags, and `reproduction` |
| `collector.ts`, `story.ts` | The setup file of the integration tests that writes the stories, and what it holds a story to |
| `entered.ts`, `complexity.ts` | The plugin of that same run, and of the dev server journeys walk, that marks the app's functions, as they are compiled and never on disk, so that a story says which ones its test entered; and how complex each is |
| `source.ts`, `titles.ts`, `strip.ts`, `controls.ts` | The source index, the title reader, the strip of an archive and the controls of a JSX screen; `index.ts` hands them to the tools |
| `project.ts` | What the stack reads of the project, in one place: where its calls are, the folders a call can stand in, the viewport of its journeys |
| `server-steps.ts`, `server-fetch.ts` | A step the server takes in a flow, declared once with the test that pins the real server, and answered from a fixture in a test that stops at the network: here to a narrative test's `fetch`, in a journey to the browser's request |
| `arrivals.md` | When a narrative on this stack marks an arrival, and how |
| `journey.ts`, `journey-page.ts` | The journey helper over Playwright's tests, and what it runs in the page: `journey`, `narrative`, `screen`, `todo`, `seeded`, `serverStep`, `pauseClock`, `elapse` |

What the project writes to use it, the same in every project:

- **Its own copy of the calls**: `cp comprehension_harness/typescript/narrate.ts <its code>/narrate.ts`.
  Its code imports the calls from that file, and every import leads to it: a second copy would be a
  second module, which a collector installed in the first hears nothing of. Where a bundler builds
  the product, a call is written `/* @__PURE__ */ narrate(…)` so that the build drops it with its
  sentence and its watch.
- In `comprehension.config.json`, `"stack": { "module": "comprehension_harness/typescript/index.ts",
  "calls": "<its code>/narrate.ts" }`, and the command of its unit and integration tests under `commands.tests`.
- `comprehension_harness/typescript/collector.ts` among the `setupFiles` of that same test run.
- Optionally `enteredFunctions()`, of `comprehension_harness/typescript/entered.ts`, among the `plugins` of
  that run (of the project, where vitest runs several): each narrative's page then lists what runs untold.
  It costs a run about two seconds for five hundred files when vitest has compiled none of them, and nothing
  one could measure when it kept them (`fsModuleCache`).
- A test file that declares a narrative imports `narrative` from `declare.ts` by a relative path.
  That import is how the source index finds the file, named `*.test.ts` or `*.test.tsx`, under
  the folders of `source.app` and `tests.roots`.
- `tsconfig.json` at the root is the program the index reads: a call stands in a file it includes,
  or in one a narrative's test imports.

What a project writes to draw journeys, on top of that:

- `"viewport": { "width": …, "height": … }` beside `calls` under `stack`: the one size its
  journeys are captured at, a phone's or a desktop's. A run writes it down, and the pages are
  drawn at it.
- Its journeys as Playwright tests that import the helper, the pattern of their files under
  `tests.journeys` and the command that runs them under `commands.journeys`.
- **The app served where the page can read it**: by a dev server that serves each module at its own
  URL, its source map inlined, as Vite's does, or as a bundle made for the run, which loads faster
  when several browsers do at once. Either way the page installs its collector by importing the calls'
  file by its URL, which has to be the instance the app's own imports get, and a call's site is read
  through its script's source map. So the bundle keeps the calls (`treeshake: { annotations: false }`),
  has the calls' file as an entry served at its own path with its own names
  (`preserveEntrySignatures: 'strict'`), and its source maps name each file from the root of the
  project: `/src/basket.ts`. `tests/journey.test.ts` makes one.
  The app mounts in `#root`: a collector that went in after its first child is refused.
- The cases of a journey run beside each other, in as many workers as Playwright is given: none may
  count on what another did.
- Optionally `enteredFunctions()` among the `plugins` of that server or bundle, and of no product build: the page of a
  narrative a journey tells then lists what runs untold. The marks do nothing in a page no journey records.
- Optionally, with those marks, **the print of the app** (`Print`, `story.ts`) served at `PRINT_URL`: a short text for each
  function, for each journey file and for what every page loads, which changes when it does. Each case that passes then
  leaves the print of what it ran, under `ran/` in its journey's folder, and a command of the project can run the cases
  whose record the source no longer matches. It names the files it runs in part in the environment (`IN_PART`), so that
  the recordings of their other cases stay. How the print is made is the project's. A dev server gives none: its
  sources move during a run.
- Where a case's page reaches the server, a declared step for each call it makes, in a folder
  `tests.server.namedIn` names; a step names as its truth a test under `tests.server.roots`.

**A project's code imports nothing of this folder**, for the reasons the Python stack gives. The
project's copy of the calls is the reference, word for word: the reference is edited, then copied,
and a test of the stack holds the two the same where this stack is the project's. The stack's
other tests read no project: a reader takes its project as an argument, and the collector runs
in a small project of its own (`tests/collector-run/`).

The journey helper's test (`tests/journey.test.ts`) writes a small project to a temporary folder, serves
it and walks it with Playwright, then reads its journey folder back. It runs where `@playwright/test`
is installed and is skipped elsewhere: an edit of `journey.ts` made in a project without it is checked
only once a sync has brought it to a project that has it.

## Checking the install

```bash
npm --prefix comprehension_harness test           # the tools' own tests, which read no project's file
npm --prefix comprehension_harness run typecheck  # with the list `node`; else the project's own typecheck
node comprehension_harness/map.mjs                # the narratives, one line each
npm run comprehension:render -- --check           # every narrative, every plan, what does not hold
```

The first needs Node alone. The other two need the stack and a first narrative: the map runs
the narrative tests when its snapshot is older than the source, and the check reads their
stories.

The first narrative to tell is the project's own choice: one `narrate` call per step and a test that
crosses them. Each narrative gets a page of its own, `narratives/<slug>.html`, named from its title; its lede is the
comment above its declaration. `specs/comprehension_harness/index.html` lists every generated page,
and is what the project's documents link to. Why a part of the product is shaped as it is goes in
the document that owns it, which links the narrative's page: a page holds nothing hand-written.

## Keeping the copies in step

The reference repository lists the shared files in `.agent-tooling-sync.json`, in named lists;
`core` is this package but for the stacks and for its Node packages, the list `node`. `python/` is the list `python`, with the one test of `tests/` that
runs that stack (`python-annotations.test.ts`), and its journey helper the list `python-journeys`, which a
project with no browser test leaves. `typescript/` is the lists `typescript` and `typescript-journeys`, cut
the same way. A project records what it took in `.agent-tooling-lock.json`: the lists,
the hash of each file at the last sync, and the reference's address, commit and licence. The
script is copied by hand once, and its first run brings the rest:

```bash
python3 scripts/sync_agent_tooling.py --upstream <the reference checkout> --lists core   # the first time
python3 scripts/sync_agent_tooling.py --upstream <the reference checkout> --check        # what a sync would do
python3 scripts/sync_agent_tooling.py --upstream <the reference checkout>
```

- A file changed on one side goes to the other, whole. A file changed on both is a conflict:
  the script shows both changes against the last synced version and overwrites neither. A
  person settles it by editing one side; nothing is merged.
- A push refuses a file that holds one of the lock's `private_words`, which is where a project
  writes the names it does not publish.
- After a push, the reference checkout is committed and the sync run again: the lock then names
  the commit that holds what was pushed.
- A file the reference no longer lists stays in the project until `--retire` drops it from the
  lock. No directory is swept and no file is deleted.

`python3 scripts/test_sync_agent_tooling.py` runs the script's tests, on checkouts built in a
temporary folder.
