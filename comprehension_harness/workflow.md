# Spec-driven development workflow

Five stages for a feature that ships: specify, plan, tasks, implement, archive. A person reviews
and approves between them. What is particular to this project (its rules, its commands, its
gates, how its stack spells the method's calls) is `.agents/repository.md`; the forms of every
file a stage writes are [`workflow-formats.md`](workflow-formats.md). This page says what each
stage is for, who approves what, and what never happens without a person.

## The idea

**The plan is not a page someone keeps: it is written into the code, and the pages are generated.**

- A selected flow through the product is a **narrative**: the code tells it, one `narrate` call
  per step, and a test crosses the steps in order. Its page is rendered from the run, so it cannot drift.
- A feature's plan is its **pieces**, each tagged at the places it changes: a `planned` call
  where a change lands, a test title with no body, a comment where no line runs. The plan page
  draws the narratives the plan adds, then a card a piece, which holds the steps the piece changes
  in the narratives that run. **A change of a narrative is declared, never inferred from where a place runs**: a step
  that is new, restated or removed is linked to the place or the piece that makes it, and a place
  no step is linked to changes no narrative's telling. A piece's card says which narrative's
  reference case crosses its places and near which step: where to read today's flow, and no more.
- **A spec and a plan are local to the changes of their repository.** A feature that changes two
  has a spec and a plan in each: the driving spec links the other's, and the plan that relies on
  a piece of the other points at it
  (`workflow-formats.md` § "A feature that changes two repositories").
- **The reviewer reads everything that is generated for them.** So each fact has one home, under
  a budget of words, and what is not worth reading is not written.
- **No edit of an approved plan is silent.** The approval is a committed file; whatever differs
  from it afterwards carries its reason, and the reviewer answers it.

## Narratives

Narratives help developers navigate the code through a small, carefully curated set of meaningful
flows. Each answers one coherent question through a representative reference case. Keep only
variants that materially change the reader's understanding of that answer. Add a narrative only
when its value as a guide justifies another page to maintain and read. A feature requirement or
an additional code path alone does not justify a narrative, a step or a variant.

Use a narrative case when it helps explain the flow; otherwise use an ordinary test, at the layer
["Test ownership"](#test-ownership) gives. Narrative tests remain real, asserted examples. A
narrative crossing a branch does not oblige it to own every assertion about that branch. Preserve
necessary coverage when moving a case out of a narrative.

Read the existing narratives a feature lands in before planning, and correct misleading steps
before relying on them. Assess whether an untold flow would benefit from a narrative; planning
can proceed with direct code links and ordinary tests when it would not. When a new narrative of
existing behaviour is chosen as planning context, tell it and have it read before relying on it.
A narrative takes the place of the prose that told its steps: that prose goes, and a link to the
narrative's page stands where it was. Prose about what no step tells stays.

**A narrative that stands on another says so.** It declares the narratives it rides on, and its
page folds their steps where it crosses them, with a link to the page that tells them. Declare a
ride when the flow goes through one already told, and write no step twice. With no ride, a step
two narratives cross is told by both and each row names the other: read that as a ride to
declare, a step that belongs to a narrative of its own, or two flows that only meet there.

**A flow a user lives through is told by the journey that walks it**, where the project has
journeys. The case that walks the whole path is its reference case, so no integration test walks it
again to tell it. An integration test tells the rest: work no user sets off, a path no browser
crosses, the shared machinery other narratives ride on. A journey runs the whole app, so what it
rides on is read off its run and never declared. An integration narrative never rides on a
journey's.

**A long chain can be cut into sections**: a few headlines, written by hand beside the step each one
heads. A headline says where the flow has got to, and is no cause and no step. A narrative that
reads well without one has none.

A useful new flow can be declared as an intended narrative during planning, with its ordered steps
and change links visible before a reference run exists ([the declarations](workflow-formats.md#a-site)).
A plan that changes a narrative that runs declares that the same way: the steps it adds, restates
or removes, and the whole order it leaves.

## Test ownership

This section is the one rule on which test holds what; the skills link to it. What the layers of a
project are, and what runs each, is its testing page.

**Each promise is held once, at the lowest layer that can state it.** A promise is a behaviour the
user observes, a contract between layers, an invariant, or a rule whose edge cases are not obvious.
Two tests that go red on the same break are one too many.

- **A function's own rule** is held by that function's test, its edge cases as rows of one table. It
  is not replayed through a hook, a page or a browser.
- **A larger surface holds its own wiring**, once: that the value it shows or sends is the right
  one. The assertion must fail when the wiring is wrong; one that passes whichever source the value
  comes from crosses the wiring and does not hold it.
- **A browser holds only what needs one**: a screen is reachable, visible and laid out, what is
  stored survives a reload. What a component or a function does that only a browser computes (a
  measure, a frame, an image re-encoded) is a **browser check**, in a folder of its own: it is no
  end-to-end test, which is a story a user lives through.

**Extend before adding.** Name the regression a new test would catch. If a test that exists can
catch it clearly, it is extended; if one already does, nothing is written. A change can add no test.

**A journey shows; it proves only what needs a browser.** Its cases say what a screen reads, and
the logic behind the screen is asserted lower. A state worth seeing stays walked even when no case
is left on it. Where a screen goes:

- **An existing journey is extended** when the same user pursues the same goal: a state, a branch
  or a screen on the way.
- **A new journey** is for another goal, or for a user who comes from elsewhere with a reason of
  their own.
- **Neither** when the screen reads the same to the user: a lower test holds what changed.

**A test goes only when another holds what it asserts.** Compare the assertions by value, not the
titles or the paths crossed, and name the holder. Two can hold it together: a function's table and
the one case that holds the wiring. A journey case is no holder for a lower test, with one exception:
where a journey tells a narrative, its reference case holds that path, and what a lower test
asserted of the path alone goes. What no screen shows (a stored row, a value another part of the app
is served, an edge of a range) stays in a lower test.

**Pruning is part of each delivery**, a feature's or a bug batch's: around what it changes when its
lots are planned, and once more when it is archived. Bringing a whole suite down is a pass of its own.

The spec's optional **Behavioral requirements** section records agreed feature outcomes that the
explanation leaves ambiguous and that hold independently of implementation choices. Possible
regression risks, unchanged existing guarantees and another component's responsibilities are not
new feature requirements; `workflow-formats.md` § "`spec.md`" gives the selection criteria. Each
rule has an appropriate existing or new test owner, or an explicit justified waiver; it does not
demand a new test by itself.

## Documentation ownership

This section is the one rule on documentation; the skills and a project's own files link to it.
Which documents a project has is `.agents/repository.md` § "Documents".

### Where a fact goes

Each fact has one authoritative home; other surfaces link to it.

- **What runs, step by step**, and a recurring implementation pattern: a narrative, told through a
  representative, tested example.
- **What the user sees and does**, screen by screen: the cases of a screen journey, where journeys
  are configured, in one that exists or a new one ([which](#test-ownership)); a design page kept by
  hand otherwise.
  Why one screen is as it is goes with that screen, in its journey.
- **The system seen from above** (its parts, what each is responsible for, the boundaries between
  them) and its **structuring decisions**: an architecture page, as below. A design decision that
  spans several screens is one too, and stands in the design hub.
- **Local semantics and their reason**: beside the code they describe.
- **A rule every contributor follows**: the project's conventions. Its reason is also made clear at
  the steps it shapes.

**These two hubs are the only explanation of the product and its code kept by hand, so they hold
little.** A decision is structuring, and has its place in one, when all of this is true:

- it shapes several parts of the system, or several screens, and no single file or journey owns it;
- someone reading the code cold could plausibly undo it, because the opposite looks simpler;
- nothing would stop them: no test, no type, no check. A test that can hold it is written instead.

It is written in the present tense, in about 80 words: what holds, why, and what was refused. It
has no date, status or history, and it is rewritten or deleted when the decision changes. Most
features add none. A rule one file owns is a comment there; an inventory (a file tree, a list of
callers) is generated, or not kept.

Keep content lean: a feature does not automatically require another explanation or documentation
section. When a recurring kind of change needs a pattern to follow, consider a narrative and its
linked example. A narrative's tag describes its subject, `doc` for documentation generation and
authoring flows, `mechanism` for the inner workings other flows stand on: it introduces no other
kind of narrative and no contributor category.

### When a change makes a document stale

A change that alters nothing a document says, as most bug fixes and local refactors, edits none.
Otherwise, by what the stale text is:

- **A narrative, a test or the code already says it**: the text goes, and a link stands in its place.
- **It tells a flow by hand**: it is not extended. Its port is proposed, as below.
- **It is a decision, a rule or a fact with no other home**: it is rewritten in the commit that
  makes it stale, without asking first, and the user is told what was updated and why.

Rewrite the text that exists rather than add a section, and state what holds now, not what it
replaced.

### Text the change did not make stale

It is never mixed into the change. When what you read for the work repeats a narrative, the code
or another document, or is wrong, propose the cleanup without waiting to be asked: a commit of its
own, or in a plan a piece marked `Kind: refactoring`. No wholesale rewrite of the documentation is
required. Archiving a feature is the exception: checking the documents that describe it is part of
that stage.

In a brownfield project, retain useful handwritten explanations until a narrative replaces them.
Then remove the overlapping prose and leave a link; retain structuring decisions the flow does not
express.

### The port of a flow told by hand

**A change that would make a hand-maintained telling of a flow stale proposes its port.** Where a
plan would edit by hand a page that tells a flow (a drawn screen of a journey, the steps of a flow
written out on an architecture page), it proposes the generated form in its place: the journey's
cases where screen journeys are configured, a narrative otherwise.

- The port is a piece of its own, marked `Kind: refactoring`, put to the reviewer as a
  `To confirm:` whose alternative is the hand edit. When it is more work than the change that
  prompted it, it has a lot of its own, after the lot that changes what the page shows.
- It carries the whole page, or says what stays written by hand and why: a screen no test can
  reach, a structuring decision the flow does not express.
- A port is a chance to say less. What carries over is what a reader could not get back from the
  code or the tests: a decision and its reason. The rest goes with the page, which the port
  replaces.

## Scope

Features go through the five stages. A user's clear request to implement an already agreed change
is authorisation; no stage manufactures another approval.

These go directly to work: a bug fix that introduces no pattern and touches no security boundary,
a local refactor with no change to an external interface, an investigation. A **bug batch** uses
`bug-fixes`, then `bug-fixes-plan`: its diagnostics stand where the spec does, its plan is written
in pieces with a section a bug and its delivery, it has no tasks stage, and stages 4 and 5 apply.

Nothing here authorises a deployment, a publication, a destructive operation or a paid external
action beyond what the user granted.

## Several features for one aim

**A feature is what one approval covers: one spec, one plan, one delivery, one archive, in one
folder.** Work that asks an approval of its own is a feature of its own, in a folder beside the
others. No folder holds a second spec or plan, and none stands inside another.

A feature comes from another in two ways:

- **A spec that has grown is cut**, at the specify stage, into features that each ship alone.
- **A prerequisite or a refactoring is spawned** when planning finds one. It is a feature when it
  ships alone, or when the plan has to be written against its result. Otherwise it stays a piece
  of the plan, marked `Kind: refactoring`, with a lot of its own.

Either way it is named after the one it came from, then by a short name of its own. The name
says where it comes from and never its place in the order: it is written at every site, in the
approval and in the commits, and the order moves.

**An origin that keeps no scope of its own is an umbrella.** Its folder holds a brief: what its
features share, and what is not cut yet. It has no spec and no plan, and it goes when the last
of its features is archived.

**The order is `specs/current.md`, and nowhere else**
([its form](workflow-formats.md#currentmd-and-a-feature-that-comes-from-another)): a line a
feature in flight, those of one origin, or of one lane of work, under one heading, each with a
number. A feature that comes from no other, that none came from and that stands in no lane has
a line and no number.

- **A feature starts once every smaller whole number is merged.** Those that share one (`2.1`,
  `2.2`) can be built side by side.
- **A number says whose result a plan is written against**, for a need or for shared ground: two
  plans that land in the same function or the same step. Shared ground shows at the plan stage,
  when the later plan meets the other's sites; which of the two goes first is then a choice.
- **Only what is cut and committed to has a line**: six under a heading at most. A later idea
  stays in the brief, unnumbered. More than six is an umbrella to cut in two.
- **No stage, no status, no date.** A feature's stage is read from its folder and its plan page.
  The file changes when a feature starts, is cut, spawned, reordered or archived.
- **Work in another repository is a line like another**, the repository named. The list is
  written once, in the repository that drives the aim; the other one points at it.

**Features of one number are built in checkouts of their own.** A plan reaches the integration
branch at each of its approvals, before its implementation starts anywhere: a later plan can only
see the sites that are in its checkout. The feature merged second is rebased on the first, and
whatever that moves under its approved plan is a `Changed:`.

## 1. Specify — `spec-specify`

Writes `spec.md`: the problem, the change, any additional behavioral requirements, what is left
out. Screen journeys are optional, enabled by the repository's `commands.journeys` configuration,
not by an assumption that every product has a UI. Where configured, criteria best demonstrated
visually are declared in journey tests: changed and new screens with a mockup, and cases to
write. Those criteria are not repeated in the spec. Without journeys, the spec stands alone, including any
visible changes in its prose; no browser run or captures are required. Local commands and
verification surfaces belong in repository settings. The scope is shaped against the project's
priorities first, and cut into several features when it has grown
(§ "Several features for one aim"). No product code.

**Gate:** the user approves the spec. Planning starts in a fresh session, from the committed spec.

## 2. Plan — `spec-plan`

Reads the map, then writes the pieces: the sites in the code, the test titles that own the rules
in any appropriate tier, the narrative and server cases the change needs, and `plan.md` (a
statement and a reason a piece, the decisions across pieces, the rules no test holds). Nothing
the product does changes.

How a plan is reviewed:

- The reviewer reads the plan page top down: the overview of pieces outside narratives, the
  narratives, then the detailed cards in `plan.md` section order. That order introduces concepts
  before pieces rely on them; a brief overview can establish context first. They ask in the
  session that holds the plan; each answer is an edit in place and a commit.
- A simplification of the underlying code found on the way is made in another session, and the
  plan is then rewritten against it. One that asks an approval of its own is spawned as a
  feature, numbered before this one.
- **The plan is approved when no question is left and the reviewer says so.** The session then
  runs the approval command, and the file it writes is committed as the approval. An agent never
  runs it on its own judgement.

**Gate:** the approval.

## 3. Tasks — `spec-tasks`

Prepares the delivery, in a fresh session. It cuts the pieces into **lots** (what one implementer
delivers and one reviewer reads, a commit a piece), each of which compiles and stays green alone.
It chooses implementation order in the delivery's lots and pieces; the piece sections retain
their authored review order. It marks `parallel` a lot that waits for nothing the lot above it
builds: the supervisor builds such lots at the same time.
It plans the additional unit coverage of each lot: the titles to write, and the existing tests
that change or go, each removal naming what holds the behaviour instead. Rule owners are already
chosen during planning. Where grounding the plan shows a gap it edits the plan in place, each
edit under a `Changed:` paragraph.

There is no task list and no hand-written brief: the map prints a lot's brief from the plan.

**Gate:** the reviewer reads what moved on the plan page, whose cards now stand by lot, answers each
edit there or in the session, and approves again.

## 4. Implement and review — `feature-implement`

A supervisor delivers the lots one after another, in one run, and those the delivery marks
`parallel` at the same time, a checkout each, merged back before the next lot starts. It stops
after one lot, for the reviewer, only when the user asks for that. For each lot:

1. An implementer builds the lot (`task-implement`): each planned place becomes code, with a
   `built` call left where it stood, each planned test a test under its title, a commit a piece
   whose message names it.
2. The lot check reads the commits against the approved plan: a test nobody planned, a planned
   one not written, a deletion or a file the plan does not name. Each is settled.
3. A reviewer reads the lot's commits (`task-review`), setting its own depth from the diff, and
   is asked for what no tool holds: whether the code at each place does what its clause says.
   The supervisor triages its findings and the reviewer applies the approved fixes.
4. **A decision is written into the plan and nowhere else**: a `Changed:` for what changes a line
   of it (`Changed (routine):` when the lot's reviewer confirms that nothing the product does
   moved), a `Note:` for a choice the next lot stands on. No callout, no judgement file, no list
   of routine fixes.
5. The reviewer of the plan answers the decisions first, then reads the code, both on the
   plan page, which lists each built piece with its places and its commits; the commits of a
   piece open as the one diff they come to. The approval that follows is theirs.

A lot that cannot land is parked and the independent lots go on. What only the user can do (a
check on a device, a production operation, a reading that decides later work) goes to the
feature's **gates file**, never into a pause; what a later agent needs of the run goes to its
**run notes**. Once the last lot is reviewed, a **global review** reads what stands between lots:
those that stand on each other together, an independent one only where it shares a file or left a
doubt open. A delivery of one lot has none. Then the end-of-run gate runs, and the
run's cost is measured.

The quality gates (what a piece's commit, a lot and a run must pass) are the project's:
`.agents/repository.md` § "Gates". A review's depth never waives one. If an unrelated bug is
found, it is fixed in a commit of its own or reported; never papered over.

## 5. Archive — `feature-archive`

Invoked explicitly, once the feature is final. The project's tests are run whole first, where its
runs end on the tests they touched. The archive gate holds while anything planned
remains or a rule has no owner.

**Most of a plan goes with its folder.** A fact is kept in the first home that can hold it: a
test or the code itself; a narrative's sentence, for what happens in order; the reason of one
object, beside its declaration; and a reference doc only for what none of those can hold: a
decision across several flows, a constraint no step executes, a rejected alternative. That last
kind is written only when it is load-bearing: someone reading the code would be tempted to undo
it, and nothing would stop them. Reference prose that tells the steps of a narrative the feature
landed in goes, a link to the narrative standing in its place.

Unfinished work is parked where it will be picked up, and the feature's line leaves
`specs/current.md`. Last, one command strips the feature's
marks off the code (the `built` calls, the tags of the test titles, the planned screens), the
feature's tests are folded into the tests of what they test (a copy goes, a rule held through a
larger surface moves to its unit, a file made for the feature is merged), and the feature folder
is deleted: until then the plan page still shows the delivery. Git history is the
archive: no per-feature summary is ever written.

**Gate:** the user confirms the deletion.

## Sessions and roles

- **A fresh session for each of specify, plan, tasks, and for each implementation run.** A
  decision that exists only in a conversation is a gap to resolve, not something to infer.
- The roles are `implementer`, `implementer-easy`, `implementer-hard`, `reviewer`,
  `reviewer-global` and `light`, with `diagnostician` for a bug batch.
  A role's text is `.agents/roles/<role>.md`. Its model and effort are pinned in the runtime's
  agent definition and named nowhere else: skills and documents name roles.
- Stateful test suites and mutable application databases are never shared between parallel
  agents.

## Maintenance

The skills are under `.agents/skills/` and the roles under `.agents/roles/`; a runtime's own
folder holds adapters that point at them. They, this page and the format reference are written
for any project and name none: a project's specifics go to its `.agents/repository.md`. A change
to the constitution uses `update-constitution`, in a commit of its own.
