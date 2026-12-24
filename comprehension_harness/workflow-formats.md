# The formats of a feature's working set

What is written where while a feature goes from a spec to shipped code, and what the tools hold
each form to. The stages are in [`workflow.md`](workflow.md); the skills say what to do at each
and point here for the form. How a stack spells a call or a test, and the commands, are the
repository's (`.agents/repository.md`).

## The words

- A **narrative** guides a developer through one meaningful flow, told by the code itself:
  one `narrate` call per **step**, and a test that crosses the steps in order. Its purpose and
  selection are in [`workflow.md` § "Narratives"](workflow.md#narratives).
  A narrative chosen as useful but not told yet is **missing**; untold code alone is no gap.
  An `event` call is a **cause**: something done to the system.
- A **piece** is one statement about a feature, with its reason, its changes and its tests. It is
  atomic to read and to approve, not to ship. Its name is `<feature>#<slug>`, both kebab-case.
- A **site** is one place tagged with a piece. Several sites share a piece; nothing is numbered.
- A **rule** is an observable requirement in the spec's optional **Behavioral requirements**
  section. One existing or new test in an appropriate tier owns it, or a **waiver** says why
  none does. Screen criteria declared in configured journeys are not repeated as rules.
- A **lot** is what one implementer delivers and one reviewer reads: a few pieces, a commit each.
- A **bug** is what is wrong for whoever meets it, with the pieces that fix it: one, or several
  when the fix is several decisions.
- A **reproduction** is a written test that fails today, for the bug its piece fixes. **Evidence**
  is a place the bug shows, with the values a reproduction saw there.
- A **unit** is one thing the reviewer approves: a piece, a decision across pieces, the waivers,
  the delivery, the journey cases, a narrative's steps.

"Step" is never a part of a plan, and "run" is a session of `feature-implement`.

## What the folder holds

`specs/features/<feature>/`, deleted at the archive:

| File | Written by | Holds |
|---|---|---|
| `spec.md` | specify | The intent, and any additional behavioral requirements |
| Mockup fragments | specify | One per decision on screen, where the repository draws journeys |
| `plan-draft.md` | specify, when the discussion held any | The technical decisions already made, a line each. The plan stage turns them into pieces and deletes the file |
| `plan.md` | plan, then every later stage, in place | A section a piece, the decisions across pieces, the waivers, the delivery |
| `plan.approved.json` | the approval command, on the reviewer's word | The plan as it was approved |
| A proposed change of the database | plan | Where the stack has one: `.sql` files that state what the database becomes, a piece each, the piece's tag in a comment. They hold what changes the state and nothing else: no header, no change a reviewer has to see through. Read in name order, each is diffed against the state the earlier ones leave, and its card draws that diff, which is what the reviewer reads. They are no migrations: the implementer writes those around them. A file two pieces change carries a tag each, and both cards draw its whole diff |
| `plan-feedback.json` | the served pages | The reviewer's answers. Ignored by git |
| `gates.md`, or `run-<x>-gates.md` | implement | What only the user can do or decide after a run |
| `run-notes.md` | implement | What the agents did and read of the runs: the checks they made, the standing calls, the leads for the global review, the end-of-run gate, the spend |

The rest of a feature is in the code and the tests: the sites, the planned tests, the planned
screens and their cases. The pages (the spec, the plan, the delivery) are generated from all of
it and never committed.

## `spec.md`

A title, a lead, then sections of paragraphs and `- ` lists, nothing else. It states the feature
as it is agreed now and is edited in place: no dated note, no record of a decision.

- **Problem**, then **The change**, in the user's terms. No file, no function, no type.
- **Behavioral requirements**, optional: one item a rule, opening with its bold slug.
  `- **free-by-default** An order is not wrapped unless the buyer asks.`
  Record consequential, observable requirements of the agreed feature that **The change** leaves
  ambiguous. A rule must belong to this feature's scope and responsibility and remain necessary
  under any valid implementation. Being testable, or describing a possible failure, is not enough.
  Risks introduced by a possible implementation or migration belong with that choice in the
  plan. Unchanged guarantees of existing code and responsibilities of other components do not
  become new feature requirements. Keep architectural decisions and editorial instructions in
  their owning explanation or plan; remove paraphrases rather than turning them into test
  obligations. Omit the section when it adds nothing. Planning assigns an existing or new test,
  or an explicit justified waiver; a rule does not demand a new test of its own.
- **Not doing**: what was considered and left out.
- **Other repositories**, for a feature that also changes another repository: its spec there,
  linked (§ "A feature that changes two repositories").

Screen journeys are an optional verification capability, enabled by a nonempty
`commands.journeys` in `comprehension.config.json`, independently of whether the product has a UI.
Where configured, criteria best demonstrated visually are declared in the journey tests: a
**planned screen** names the feature and a mockup fragment, and each criterion is a **case to
write**, a title tagged with the feature and screen. A planned screen is one of two: a screen that
exists and **changes**, its mockup held against today's capture, what differs outlined and what
is gone pointed at by name; or a **new** one an action leads
to, declared with the screen it is reached from and what the user does there, and held against
nothing until a case reaches it. A feature often does both: the box it adds changes one screen,
and typing there leads to a new one. Plan the change too, and the page starts from it. Do not repeat that criterion in the spec.
Other behavior uses appropriate tests regardless of UI presence. Without configured journeys,
the spec stands alone; describe any relevant visible changes in its prose without requiring
captures or a browser run. Local conventions and test tiers belong in `.agents/repository.md`.

## A site

A narrative can be planned before it has a recording. Its reference test declares the intended
step IDs in order; planned narration at the code declares each sentence and links to the change
places it explains. These are separate from the change sites below: a step can describe existing
behaviour, and several steps can explain one change. The stack spells the declarations
([Python example](README.md#planning-a-narrative-before-its-first-run)).
The plan page labels the sequence as intended, without claiming observed crossings. Once built,
the reference run must reach its declared steps in order.

A plan that changes a narrative that already runs declares the change, with the same narration
([Python example](README.md#planning-a-change-of-a-narrative-that-runs)):

- **A step the plan adds** is planned narration under a new ID, where the step will stand.
- **A step it restates** is planned narration under the ID of the step that runs: what it will
  say, written where it will stand. A step that only moves in the order is declared the same way, its
  sentence unchanged. A step the plan touches is given an ID first when it has none.
- **A step it takes off** carries the removing form of planned narration, beside the call that goes.
- **The reference test keeps the order that runs and names beside it the whole order the plan
  leaves.** The run is held to the first, the reviewer approves the second.
- **Each of these declarations links at least one change**: a place, or a piece where the piece has
  no place for it. The link is what puts the change on a feature's plan, and what the piece's card
  shows on the place's line.

The plan page draws nothing of a narrative that is not declared this way. Built, a planned step is
promoted to recorded narration, a removed step's call goes with its mark, and the reference test
takes the planned order as the one that runs.

One of three, each carrying `<feature>#<slug>`:

- **A `planned` call** marks a change on code that runs. Its removing form marks a function
  that goes. A **shell** is a new function with its real signature. After an optional docstring,
  its body consists of one or more `planned` calls followed by
  `raise NotImplementedError("planned: <feature>#<slug>")`. It can also contain
  `narrate.planned` declarations. The first `planned` call introduces the function and names
  the piece in the exception message. Later calls mark changes within the function.
  State the change at each place in one clause. Where the change replaces, removes or moves
  something the clause does not name, the call adds `today`, what the place does now: the page
  draws the two one above the other, "Today" then "Proposed change". It is context, so the approval neither holds nor compares it, and it
  goes with the call once the place is code. **A place that becomes code names itself**: its tag is
  `<feature>#<slug>:<place>`, the place a short kebab-case name of its own within the piece, for
  what changes there (`first-cut`, not `site-2`). A function that goes and a place a bug shows
  take none: nothing stands for them once the piece is built. The id is no line of the plan: the
  approval keeps it beside the place's line and never compares it, so naming a place asks no
  `Changed:`, but an id written or changed after an approval is approved again before its place
  is built.
- **A planned test**: a test declared with no body, titled `<feature>#<slug>: <title>`. The title
  ends with `[<rule-slug>]` when the test owns a rule, and with no bracket otherwise: a bracket
  that holds anything but a slug claims no rule, the archive would leave it on the title, and the
  check fails on it. Its tier is where its file stands.
- **A comment opening `@planned <feature>#<slug>`**, where no line runs: a type, a schema, a
  migration, a doc made stale. `@planned.remove <feature>#<slug>` says that what stands under the
  comment goes, and names what holds it instead. The comment is in the file's own syntax. Its text
  runs over the comment lines directly under it, and all of it counts in the clause's budget: leave
  a blank line before any comment that was there already, the one the tag is about included.
  **A comment that announces code names its place, as a call does**:
  `@planned <feature>#<slug>:<place>`, and what is said of a call's id holds for its own. Its
  `built` call then stands in the code written, and the check holds the place to it as it holds
  a call's. A comment that names no place announces no code: a line of a doc, a note on a test,
  a type. One that says what goes names none.
  **In a file the stack reads no call in**, a script of another language or a stylesheet, code
  is announced the same way, and what stands for the place once built is a comment too,
  `@built <feature>#<slug>:<place>`, on the line above the change.

On code that runs, a site is a call, never a comment: no test crosses a comment. A new function
is named, in backticks, by the clause of the site that will call it, so the check can connect it
to its caller. An entry point that nothing in the repository calls is named by the title of a
planned test that calls it, as the test stands for its caller. A shell named by neither fails
the check; its caller need not be in a narrative.

Two exceptions. New code that cannot be a shell, because the product would reach the shell and
fail: a hook found by its name is one, an override of a method that exists another. And code in a
file the stack reads no call in, where a call would be read by nothing. Each is a comment that
names its place, where the code will stand.

**A piece with tests to write shows the code they are for**: at least one place where code changes,
a new file's shell included. Lines of a doc and comments on tests show none, and evidence shows
where a bug is seen, not where it is fixed. The check fails a piece of `plan.md` that shows none,
but for a refactoring, whose tests can be all it moves.

An existing test that changes carries an `@planned` comment. One a planned case now holds carries
an `@planned.remove` comment naming the holder, and says "planned" when the holder is not written
yet. A rule the removed test owned is the holder's from then on. An existing case extended is a planned test beside it, under a comment saying which case it
is and that no case is added.

## A bug

A bug is a section of `plan.md`, `## Bug: <what is wrong>`: its title and its paragraphs say what
whoever meets it sees, and where it was diagnosed. The pieces whose sections stand under it, up to
the next bug, fix it. The page is then read a bug at a time: what is wrong, then its pieces, in
the order of the file. The cause is no part of the section: it is its pieces', and their chains'.

A plan of bugs has no tasks stage. Its reproductions are its unit tests, written and failing,
and its diagnosis is its grounding: what is left of that stage is the lots, which the plan stage
writes itself, as `## Delivery`. One approval holds the plan and its delivery.

A piece that fixes a bug says, beside what changes, what is wrong today. Two forms carry it, and
the plan page draws them under the piece as "The bug today": each reproduction, the evidence it
crossed in run order with the values it saw at each, then how it failed. Nothing of the fix is
there.

- **A reproduction** is declared in place of a planned test, under the same kind of title, which
  in a plan of bugs ends with no bracket: there is no `spec.md` whose rule it could claim. It is
  written, it asserts what should be, and a run expects its failure, strictly. It observes
  everything it has to and asserts once, at its end: a story stops where its test fails. It is
  one test, which reads its cases itself: one run a case at a time is refused. **Several cases are
  each named**, with what the case should see, in the form the stack gives. The page then opens on
  the cases that went wrong, "0, should be 1", folds those that hold today, and says at each place
  the case it was crossed in. A case that holds today is there to stop the fix from going too far:
  unnamed, it reads as the bug. A bug whose chain
  crosses a process has one reproduction per process, joined by the piece.
  **The approval holds it as written, with what it rests on in its own file**: its **helpers**,
  each fixture it asks for and each function, class or constant of the file it names, then what
  those name in turn. The fix makes it pass and changes its declaration, not its lines nor
  theirs: a reproduction or a helper edited since, to pass or to assert more, is a line of the
  piece's difference, the helper under its name, and takes a `Changed:`
  (`→ test "<its title>"`, `→ test <the helper>`) that names the commit which edited it
  (§ "`plan.md`"). What another file gives the test is not held: an import, a fixture of a
  shared file. An approval written before helpers were held says nothing of them: they are
  compared once the plan is approved again.
- **Evidence** is a call on a line the bug shows at, with a watch: what is seen there today. It
  marks no change, so it stands where the cause is even when the fix is elsewhere.
- **`expect`**, on evidence or on a `planned` call, gives the value a key of the watch should
  have where the piece's reproductions cross the place: it says nothing of the other tests that
  cross the line. The page sets it against what the reproduction saw, in red where it differs. It
  is said once for the place, or computed at each crossing where the right value depends on it: a
  line the reproduction crosses for every row, each with its own.
- **`distinct`**, on the same calls, names keys of the watch that each crossing should see a value
  of its own for. It is for a bug no crossing shows alone: one value written at several, as an id
  three rows share. The page draws those crossings together, the shared value once and in red,
  then what else each saw; the others are counted, and folded.
- **Watch what is wrong, not what led to it.** "Should be" reads as a claim about the watched
  value: a value that is right and only reaches the wrong branch is context, with no `expect`. The
  page marks evidence "context" when it gives neither `expect` nor `distinct`. What is wrong is then
  said by the reproduction's cases, or by its failure alone.

The render and the check run the plans' reproductions first, whole files, so the page shows what
they see now and not what the last run happened to leave: the served pages rerun them at each
save, those the unit command runs. A reproduction a browser runs is left out, and so is one under
a folder the configuration gives no command (`commands.testsUnder`); its page says why it has no
run. A run under the debugger writes no story.

Under it, "The fix" lists every change of the piece by file, then its narratives and the tests
that are no reproduction. A place a reproduction crosses says so on its line. A `planned` place
shows what was seen there in the bug's block too, without its clause, when it carries `expect` or
`distinct`, or when its reproduction crosses no evidence.

**The chain outlives the fix.** Built, a piece has no evidence left and its reproductions pass:
no run tells the bug again. So the approval freezes each reproduction's chain as it stands, and
the pages draw it under the built piece, beside the test that now passes: what was approved as
wrong, then the code that fixed it. A bug reads "fixed" once every piece under it is built.

The check fails on evidence in a piece with no reproduction, on a place whose reproductions saw
only what it expects, or a value of its own at each crossing where it names distinct keys (the
bug does not show there), and when the reproductions do not run as expected: one that passes
fails its run. The piece is built when its evidence is gone and its
reproductions are declared as written tests; until then its lot is not delivered and the archive
gate holds.

## Review references

Before writing or reviewing feature prose, consult the project's glossary if it has one.
Use the path in `comprehension.config.json` under `review.glossary`, or look for `GLOSSARY.md`
at the project root. Reuse agreed terms first. A project can work without a glossary.

Before sharing a spec or plan for review, preview only new or ambiguous recurring domain
concepts in the discussion. Suggest a name and a short meaning in plain language. Explain
what it distinguishes if helpful. Let the user agree or revise the wording. Until then,
describe the case plainly. Skip the preview when there is nothing to propose. This is part
of the conversation and adds no approval step or document section.

When glossary edits are authorized, record only concepts agreed with the user. If the file
is missing, create it with the first agreed term. Give the context briefly, then put each
`**Preferred term**: short definition` on its own line under `## Language`. Refer to related
terms where useful. An optional `_Avoid_` line can distinguish a confusing synonym. When you add a
term, foresee the other forms prose will use, its plural first, and list them on an `_Also_: a, b`
line: only the words written there are linked. Leave out a form with another meaning ("pulls" is
a verb too), and the line when there is none. When the term names one part of the code, link it with
a `_Code_: <file>` or `_Code_: <file>#<name>` line.
Keep UI labels in templates.

Prefer a term nobody would write by accident ("object library" over "library"). Where the right
word is an everyday one ("done"), list under `review.after` the words that precede it in its agreed
sense. A missed link costs little; a wrong one casts doubt on the others.

Automatic definitions on plan pages are opt-in. Set `review.glossary` to the
project-relative path to enable them. The file alone does not enable matching. Keep each
explanation clear without opening a definition or following a link.

In `plan.md` prose, when you name a control of a screen, look up its id in the source and write
`[[ui:<id>]]`: the page shows its label, linked to its source. Write `[[action:<data-action>]]` for a
shared action of `review.controls` and its labels on different screens. A control with no id is
described plainly. Write `[[screen:<journey>#<screen>]]` for a screen a journey declares: the page
links it to its picture on the journey's page, and `map journeys` lists the addresses. A screen is
no glossary term. Use backticks for literal examples.
Run the project's `map check <feature>` to check references. The
[harness guide](README.md#review-references) covers configuration.

## `plan.md`

A piece's section order is its authored review order, preserved by the detailed cards on the plan
page. Introduce concepts before pieces rely on them; a brief overview can establish context first.
Narrative diagrams retain execution order. Implementation order is chosen during tasks and written
in the delivery's ordered lots and pieces, without rearranging the review sections.

A title, a lead, then:

- **One `## #slug` section per piece**: optionally a standalone `Kind: refactoring` paragraph
  immediately after the heading, then its statement in the first prose paragraph, its reason
  and what was refused.
- **A `## Bug: <what is wrong>` section**, in a plan that fixes bugs: the sections of the pieces
  that fix it follow it. A piece of no bug stands above the first. A bug with no piece under it
  fails the check. It is approved as a unit, as a decision is.
- **Any other title** is a decision across pieces, which names the pieces it concerns as `#slug`.
- **`## Rules no test holds`**: the waivers, `- **the-rule** why no test holds it`, for a rule
  that is true by the shape of the code.
- **`## Planned elsewhere`**: the pointers, `- **the-repository** #the-piece — what this plan
  relies on`, for a feature that changes two repositories. Below.
- **`## Delivery`**: the lots, below.

`Kind: refactoring` marks a piece that reorganizes existing code or documentation while preserving
its behavior or meaning. The marker is metadata, excluded from prose and word budgets, shown as a
Refactoring badge on its card and in map answers and implementation briefs, and held
by approval. No marker means no classification; no other kind is defined. Refactoring need not be
optional: its reason says why it belongs in the delivery and whether the feature depends on it.
Adding or removing the marker changes the approved piece. Behavior corrections remain separate
pieces.

Five paragraphs have a prefix:

| Prefix | Is | Written when |
|---|---|---|
| `To confirm: **the proposal.** the alternative → its commits` | A point to decide, one per piece at most: the proposal stated as the plan would state it | Only the reviewer can decide. Answered as proposed on the page, the approval command makes it a `Confirmed:` paragraph; another answer is the agent's to write in. Either way the paragraph goes |
| `Confirmed: **the proposal.**` | A point the reviewer decided, as it was put to them. A decision and no reason: it stands beside the piece's reason, outside its budget | The approval command writes it for a "Yes, as proposed"; the agent writes it for another answer that is a decision of the same kind |
| `Changed: **what moved.** why → its lines; its commits` | One edit of an approved plan | A unit no longer reads as approved |
| `Changed (routine): **what moved.** why → its lines; its commits` | The same, where nothing the product does and nothing a piece promises moved: a test added or rewritten, a doc, the wording of a reason | Once the lot's reviewer confirmed it. The approval of the plan covers it without an answer of its own |
| `Note: **the point.** what follows from it` | Something to know, asking no answer | A piece was built with a choice no line of the plan says and a later lot stands on |

**Write each `Changed:`, and each `To confirm:`, for a reviewer who has not read the code and has
forgotten part of the plan**: the review comes days after the approval, and the paragraph is read
on its own. In this order:

1. the change, in bold, as what the user or the code now does;
2. **the situation, recalled**: which screen or mechanism this is about, and what the piece is for.
   A name the plan gave (a hook, a moment, a window) is said again in plain words;
3. what the approved plan said, or left unspecified;
4. what happened instead, as a concrete case in the order it happens;
5. what is proposed, and what it costs or leaves as it was: what there is to judge.

Name concrete actions, functions or tests rather than workflow terms such as "expanding one
owner". Up to 150 words, with no minimum: the room is for points 2 and 4, and a simple edit stays
short. One paragraph still explains one edit. A routine edit has 80 words: it says what moved and
why nothing the product does did.

Reread it as someone back the next day: every name in it is either explained there or something a
user sees. "The cursor is now called after `useAudioElement`, as it asks" fails that. "Two hooks
share a player: one loads the clip, one listens to it. As first built the loading came first, so a
clip could load before anything listened. Both players now listen first" passes it.

**To review is the default, and routine is proved.** The reviewer may approve without reading a
routine edit, so one marked wrongly is the costly mistake: in doubt, it opens `Changed:`. An edit
that changes what the product does, logs or stores, adds state or complexity, takes back a decision
or leaves a behaviour with no test is never routine. The check refuses the mark on an edit that
holds a line of the plan other than a test, a doc or a reason, that changes planned work of the
product, extracts work or takes a built place back, or that names a commit which changed the
product's code after its piece was built. It reads what the paragraph names and not what it leaves
out: that is the lot's reviewer's to confirm, from the diff. The page folds the routine edits under
those to review; each can still be opened and refused, and a refused one blocks the approval.

**What differs from the approval is shown once, where it stands on the card.** A line the approval
does not hold carries a badge, "new", "reworded" or "moved since approval", which opens the
`Changed:` that answers for it: a sentence of the statement or the reason, a place, a test, a
reproduction. Reworded, it has the approved words above it, under "Was", and a reason that was
reworded stands open. An approved line the plan no longer holds stays on the card, a place in its
file and a test under "No longer planned". It is marked "undone" when a commit of the piece had
changed its file, else "dropped". The whole piece as approved is folded under its statement, "As
approved on" its date. The decisions come last: each `Changed:`, the list of the rows it covers, its
commits, the answer. Under it stands only a line the card has no row for, and the work of another
piece. A piece that is new since the approval is new whole, and marks nothing.

After ` → `, a `Changed:` names the lines of the difference it comes to, parted by `;`: a kind
(`code`, `test`, `statement`, `reason`, `kind`, `text`, `unbuilt`) and a fragment the line holds, in double quotes
when it has a space. `Changed: **Its narrative case leaves for #wrap-row.** It reads the row the
other piece adds → test "a wrapped order"`. A classification change can use `→ kind "refactoring"`.
A section with one such paragraph needs no claim.

**Identify an extraction from an approved piece with `split-from #source`.** Put the relation
after the arrow in the receiving piece's Changed paragraph, alongside ordinary claims and
`affects` references. One paragraph names one source. The source must exist in the approval and
remain in the proposed plan; the receiving piece must be new, different and have its own statement.
A cross-piece decision or a question cannot declare this relation.
An existing recipient has its own approved scope, so it is edited as any other piece.

The decision then links the source, whose card shows its approved statement and reason above what
remains of them. Narrow the source's statement and reason when its responsibilities change, and do not
copy the old wording into the paragraph. Changes to either proposed scope invalidate the split's review
answer.

**Link a change to its concrete planned work with `affects`.** After the same arrow, write
`affects #piece:place` for an existing planned-call id. For a test, a removal or a comment, with an id
or without, write `affects #piece "unique fragment"`, choosing a fragment of its annotation, function, test title
or file that identifies one annotation. References stay within the feature, can name either the
approved or current piece, and are separated by semicolons alongside ordinary claims and commits.

The map shows each referenced annotation as approved and proposed, with its piece, delivery lot and
source link: moved, changed, added, removed, or unchanged context. So does the page, but for a change
within the piece itself, which its card shows. An id keeps
multiple annotations in one function distinct. A quoted fragment that matches both versions can
compare a reworded test or comment. Missing and ambiguous references fail the check; use a more
specific fragment or the call's id. Claims and references do not spend the paragraph's word budget.
The page shows actual changes first and keeps unchanged references under a closed-by-default
"Unchanged context" disclosure. Those references explain the decision's surroundings; they are
not presented as changes to approve.
When an annotation's planned behavior is unchanged, approved and proposed rows show placement
only. Show the behavior once beneath them, introduced by "Planned behavior unchanged:", or, once the
place is built, by "As approved; the decision says what differs:": the line of a built place is read
from the approval, and says nothing of what the code does now. Changed
behavior keeps its approved and proposed descriptions. This applies to moved work and collapsed
unchanged context alike.

Update the planned annotation itself when its behavior changes; the approval supplies the old
wording. Keep the reason and any consequence the descriptions do not explain in the Changed
paragraph. Do not duplicate the approved description there. `affects` neither changes an annotation
nor takes back built work: the existing `unbuilt` claim does that. With several Changed paragraphs,
references assign their corresponding local code or test changes; ordinary claims still identify
statement and reason edits. A moved annotation can have an explanation even when its clause is
unchanged. Unchanged context alone does not justify a Changed paragraph.

**A journey case added or removed is named by its screen.** The journey cases are the spec's
criteria and have no section of `plan.md`: `affects @screen "unique fragment"`, the fragment taken
from the case's title, names one in the `Changed:` of the piece that answers for it. The case is
drawn under that paragraph, as added or removed, with its screen and the lot that writes the
screen's cases; the journey cases' own block says where it is answered. The approval keeps a case by
its words alone, so one that went opens its journey's test, and nothing once the journey holds no
case.

**A plan has one page, from its first draft to its archive.** Its heading says the step the plan is
at, read from the approval, the lots and what they owe: draft, approved, delivery to approve, in
delivery, delivered. The cards stand in the order of `plan.md`, a bug at a time, until there are
lots, then a lot a section, in the order they are built. A piece's card is the same in both: it
gains its commits as they come, and folds the piece's reason once the delivery is approved.

The page opens with the plan's introduction: a
reviewer back days later has the context where the decisions are. The introduction is no unit of the
approval, so a worked example or a word explained there adds nothing to answer.

A paragraph's `code`, `test`, `unbuilt` and `affects` references determine
which rows link to it. Only a paragraph without those references can gain a link from commit
history alone. Both directions say “inferred” when the history identifies a single decision.
Ambiguous matches stay unlinked. These links leave the diff and highlight scopes unchanged.

**A paragraph names the commits that did what it says**: `commit` and seven digits of the hash
or more, after the same ` → `: `→ test "a wrapped order"; commit 1a2b3c4d`. A `To confirm:`
names commits the same way for work built as proposed. On a piece's card, read the code
and tests first. Follow a row's link to its decision and return to the same row. Each decision
opens its own diff and can highlight its commits in the piece's chronological history. The
whole-piece diff covers only that piece's commits, even when a decision names another piece's
commit. When intervening changes to the same file prevent a single diff, open each part
separately. A commit hash opens its full diff and a filename opens just that file.
Name the commit even if it belongs to another piece. The check rejects a hash that matches
no commit of the feature or matches more than one.

**A reproduction's edit is answered for a commit at a time.** Each commit of the feature made
since the approval that changed a reproduction's lines, or those of a helper the approval holds,
is named by a `Changed:` of the piece's section, and the check fails on one that none names. So
an edit made after a paragraph was written does not ride under it, whatever the paragraph is
about, and a section with one paragraph still names the commits of this one difference. The
check asks while the difference stands: an edit a later commit undid owes nothing.

**A claim takes back a built place.** Once a place is code, nothing in the source marks it: the plan
alone can say that the code does not do what its clause said, because a review undid it or because
it was never written beside places that were. An `unbuilt` claim names such a place by a fragment of
its line: `→ unbuilt get_calculus_graph`. The place is then a line the piece lost, drawn "undone" on
the card, or "dropped" when no commit of the piece came to its file, linked to its edit, and the
next approval no longer holds it. A claim that names no built place fails the check. The check asks
for the paragraph where nothing was written at the place (§ "Commits, and the lot check"); where
something was, and does not do what the clause says, only a reading of the code tells that one is
owed.

Each fact has one home, and each home a budget in words, which the check enforces:

| Fact | Home | Words |
|---|---|---|
| What changes at a place | The site's clause | 25 |
| What the place does now, when the clause does not say what goes | The site's `today` | 25 |
| The behaviour, and its case | The test title | 20 |
| What a piece changes, as a whole | The first paragraph of its section | 30 |
| Why, and what was refused | The rest of the section | 100 |
| A waiver | Its item | 60 |
| What is wrong, for whoever meets a bug | The bug's section | 60 |
| A point to confirm, a point confirmed, an edit | Its `To confirm:`, `Confirmed:` or `Changed:` paragraph | 150 |
| A routine edit | Its `Changed (routine):` paragraph | 80 |
| A note, a lot's reason | Its paragraph, its item | 40 |

A word is a run of characters between spaces. The tag, the `[rule]` suffix, the prefixes and a
paragraph's claims are not counted.

**A reason has room to be understood, and no minimum.** Its words go to saying what each name means and
to one concrete case, for a reader who has not read the code. What changes at one place stays in that
place's clause.

**The three paragraphs a reviewer answers share one budget**: a point to confirm, the point once
confirmed, an edit. A proposal is no part of its piece's reason, asked or confirmed: the reason
keeps its own words, and a "Yes, as proposed" leaves the proposal as read, in a paragraph of its
own, so no one rewords an approved line afterwards. The approval holds a confirmed point as a line
of the reason: taking one back asks a `Changed:`, as taking back a reason does.

## `current.md`, and a feature that comes from another

`specs/current.md` is the order of what is in flight in a repository
([`workflow.md` § "Several features for one aim"](workflow.md#several-features-for-one-aim)). It
is written by hand, on the integration branch, and no tool reads it.

```markdown
# In flight

## gift-cards — brief: features/gift-cards/brief.md

- 1 [gift-cards-balance](features/gift-cards-balance/)
- 2.1 [gift-cards-checkout](features/gift-cards-checkout/)
- 2.2 gift-cards-refunds — waits for 1 alone
- 3 **the-other-repository** gift-cards-export

## Alone

- [order-search](features/order-search/)
```

- **A heading an origin**: the feature the others were cut or spawned from. An umbrella's heading
  names its brief. An origin that is a feature itself has a line under its own heading, where it
  stands in the order.
- **Or a heading a lane**: a line of work kept going beside the others, such as the bug batches
  or the refactorings, whose features share no origin. Under any heading the lines stand in the
  order they are worked, and the first not merged is the one in hand. A number keeps its meaning:
  the features of a lane that do not wait for each other share a whole number.
- **A line a feature**: its number, its name, then twenty words at most where the number does not
  say enough, such as what it waits for when that is less than every smaller number. The name is
  a link once its folder exists.
- **A number** is a whole number, with a second one after a dot for the features that can be
  built side by side. A feature starts once every smaller whole number is merged. Reordering
  renumbers the lines, and touches nothing else.
- **`## Alone`**, last: the features that come from no other, that none came from and that stand
  in no lane. They have no number.
- **A line of another repository** opens with that repository in bold, as a pointer of
  `## Planned elsewhere` does. In that repository's own file the feature is a line of `## Alone`
  that ends with `— part of **<repository>** <origin>`: the order is not copied there.
- **A line that is no feature** is a step in plain words: one in a repository with no checkout
  here, or one only a person does. It is rare, and a release that the repository's own process
  already orders is never one.
- **Nothing else**: no stage, no status, no date. A line is added when its feature is cut or
  spawned and leaves with the archive's first commit.

**A feature that comes from another is named `<origin>-<name>`**, kebab-case, and its folder
stands beside the origin's. Its number is in `current.md` only.

**An umbrella's folder** is `specs/features/<origin>/`, and holds `brief.md`: the aim its
features share, the decisions that span them, a line each, and the ideas not cut yet. It holds no
`spec.md` and no `plan.md`, which the tools would read as a feature's. When its last feature is
archived, what is not cut is parked and the folder goes.

## A feature that changes two repositories

**A spec and a plan are local to the changes of their repository.** Each repository holds a spec
and a plan of the feature, under the same feature name, for what changes there: its pieces have
their places, their tests, their commits and their approval where the code is.

- **The spec of the repository that drives the feature** holds the aim and what its user sees. Its
  `## Other repositories` lists the other's spec: the repository in bold, a link, and what changes
  there, in a line.
- **The other repository's spec** says only what changes there and why, in that repository's
  terms, with the rules of its own part. Its lead links the driving spec; no rule of it is
  restated. It is written by the session that finds the need, approved where it lies, and planned
  there by a session run in that repository.

Where one plan relies on a piece of the other, it says so with a pointer, an item of
`## Planned elsewhere`: the repository in bold, the piece's tag, then what this plan relies on and
which of its pieces stand on it, in 40 words at most.

- A pointer is no piece: it has no place, no test and no commit here, and no lot delivers it. A
  section names it as `#slug`; a lot says in its reason what it waits for.
- A pointer links a piece to a piece. The order of whole features across the two repositories is
  `current.md`'s.
- The plan page puts the pointers first, each with the statement its own plan gives the piece
  and whether that plan is approved. They are read from the other checkout's files, where the
  configuration names it (`repositories`); nothing of the other repository is run.
- The check fails on a pointer whose repository holds no such piece, and on a tag that is both
  a pointer and a piece. Where no checkout is known it says so and checks nothing.
- The approval holds the pointers: one that moves since is listed, and carries its own reason.
- Once the other repository archives its part, its pieces are shipped code: the pointers to them
  are taken off, and the plan relies on that code as on any other.

A narrative never crosses a repository: each project's calls are its own, and a test run
collects its own alone (`comprehension_harness/README.md` § "The Python stack").

## The approval, and what moved since

`plan.approved.json` is written by the approval command and by nothing else. It is committed: it
is the approval. It holds the plan a unit at a time, with no line number, and for a piece that
fixes a bug what each reproduction told that day (§ "A bug"), which is kept and never compared.
It keeps the same way the step of each narrative a place runs near, by its sentence: once the place
is code no story crosses a `planned` call there, and the piece's card goes on saying which
narrative crosses its places and near which step. Building a piece often gives its function one
more step: the step kept is found again by its sentence, and where that was reworded among several
the closest is taken. A place the approval froze nowhere (a function the plan added, a
place built before the approval kept this) is placed where its own function tells a step, or where
a step's sentence names that function.
It holds the sequence of each narrative the plan declares or changes: the steps' IDs, what each
will say and their order, a removed step by its ID.
The command approves a plan that passes the check, read before it writes anything: refused, it
leaves `plan.md` as the reviewer read it. It refuses while a `To confirm:` stands that the page did
not answer "Yes, as proposed", saying what the page answered. It then writes each accepted
proposal in, word for word, as a `Confirmed:` paragraph where the question stood, and takes the
`Changed:` paragraphs off `plan.md`.

From then on the check lists every unit that is not as approved, and fails:

- a piece that gained a line, or lost one of its statement, its reason or its tests, and a
  decision that is new or reads differently, while its section holds no `Changed:`;
- a reproduction whose lines, or a helper's, are not those approved, the same way (§ "A bug");
- a commit that edited one, and that no `Changed:` of the piece's section names (§ "`plan.md`");
- a journey case added or removed that no `Changed:` names (`affects @screen "fragment"`,
  § "`plan.md`"). A case reworded is one removed and one added. Once the approval holds a delivery,
  a case is written when a test of its journey holds its title: a case deleted, or written under
  other words, is one the plan lost;
- a `Changed:` that stands on no difference.

What asks nothing:

- **A new piece under a new bug.** The bug's `Changed:` says why both are there. A piece that
  joins a bug the approval holds takes its own.
- **A line that moved word for word** from one piece to another. A line reworded on the way is a
  loss and a gain, each with its reason: so a line that moves keeps its words.
- **The tasks stage's own output**, until a delivery is approved: the delivery, the unit-tier
  titles and the comments on unit tests.
- **A test rewritten as its comment planned**: the `@planned` comment on it said it changes, and the
  commit that took the comment off gave it a title under the piece's tag. Where more tagged tests
  came than such tests went, which one is the rewrite cannot be told: it takes a `Changed:`.
- **A place a comment announced and a `planned` call announces now**, under the same id, in the same
  file and in the same words.
- **A site that became code**, once the approval holds a delivery: the piece keeps its line, as
  approved, and reads as built, until a `Changed:` takes it back (§ "`plan.md`").
- **A lot edited once the approval holds the delivery**: its reason, its pieces, its place in the
  order. It is listed, and drawn as it was and as it is: its own reason says why.
- **A narrative**. Built in the words approved, it is as approved, and is not listed. Told in other
  words, or with a step more or less, the steps that differ are drawn on the
  card of the piece that answers for them, or on top when no piece does alone. One still to build
  that is planned otherwise than approved is a line that links the cards of its pieces.

The reviewer answers on the served pages: under each edit and each question, approve, or say what
should change. A routine edit needs no answer, and can be given one. A question is answered where it is stated,
from the first draft on: it needs no approval to have moved from. A plan never approved is approved
from its page too. The answers are read with the map's `feedback` verb.

## The delivery

`## Delivery` is a list and nothing else. An item is a lot:

`- **the-lot** (hard, parallel) #piece #piece @screen — why these together, and why here`

The slug; the difficulty when it is not `standard`; the pieces in commit order; the screens whose
journey cases the lot writes last; the reason. Every piece, and every screen with a case to
write, is in one lot. A lot's state is not written: it is delivered when its pieces hold no site
and no planned test, and its screens no case.

**`parallel` says the lot may be built at the same time as the lot above it**: it stands on
nothing that lot builds, and changes no file it changes. A lot so marked joins the group of the
lot above; a lot with no mark opens a group, and the groups are built in order. The first lot
takes no mark. With a difficulty the two share the bracket, the difficulty first. The planner
says it and the reviewer approves it with the delivery; the check holds the half a tool can:
two lots of one group name no file in common, among their places, their planned tests and their
journey cases.

**The fix of a bug is one lot**, so that whoever reads it reads the whole fix. The one reason for a
second lot is a reading: what waits on it is built later, and a fix planned again after one is a lot
of its own. The check gives a notice, and no failure, for a bug still to fix in several lots.

There is no task list and no hand-written brief. The map's `brief <feature>/<lot>` prints what an
implementer is handed.

## Commits, and the lot check

A commit delivers a piece when its message holds the line `Piece: <feature>#<slug>`: a piece's
commit and a fix of it name one; a commit that needs two pieces to hold names both; a lot's
closing commit names every piece whose steps it tells. A commit of the branch that names none is
other work.

The check reads the commits made since the approval against the approved plan, and fails until
each of these is settled:

- a test added under no planned title. It takes the piece's tag and a `Changed:`, or it goes;
- a test deleted with no `@planned.remove` on it, and a file of the product's code no place of
  the plan names;
- a place the approval held, taken off with nothing written: its function holds no line it did
  not hold when the plan was approved, what stands directly on the function counted with it. A
  place in no function, as a template's, is read by its file. Skipped beside places that were
  built, or undone by a later commit, it is taken back with an `unbuilt` claim (§ "`plan.md`");
  built by taking lines off, which reads the same, its `Changed:` says so;
- a delivered lot one of whose pieces no commit names.

Each is a decision: a `Changed:` in the piece's section, in words the reviewer can read without
the code.

**A commit of a refactoring is reviewed in person when its message says so.** A piece marked
`Kind: refactoring` whose clause announces a mechanical ripple (callers, tests, examples and docs
following a rename or a move) is not marked file by file. Its commit holds the line `Review: in
person` beside its `Piece:` line, and what it changed beyond the plan (a file no place names, a
test title taken out or brought in) is listed under the commit, asking no `Changed:`. The page asks
one answer for the commit, "Glanced, fine" or what should change, with its diff a click away. The
line on a commit of any other piece fails the check.

**What a lot changed at no place of the plan, in a file the plan names, is listed and asks
nothing.** A ripple and a small extraction are common and sound: the reviewer is shown them, with
the piece, and an edit names one (`→ code <fragment>`) only when it is a decision. In code it is a
function that no place names, and that changed, is new or was removed. A line written is read
into the function that holds it, a line taken off into the one that held it when the plan was
approved: a function that goes, as one a `planned.remove` names, takes its own lines, and the
function under it lost nothing. What is nested in a place's function is that place's, and the
function a comment's `built` call stands in is one its place names; a line in no function, as an
import, and a new function that a line written elsewhere names are left out. A file with no
function, as a template, lists only what is certain: a change above its first place, since a tag
stands above what it changes and nothing says how far down that goes.

Each is listed with the piece its commits name: those that changed the function, or where git
cannot tell which (a function that went, a file edited since its last commit, a template's
lines), those that changed the file. Where they name several pieces, as a lot's closing commit
does, it goes to the one that has a place in the file. Where several have one, or none has, it
is listed once, under the first, and its line says which pieces its commits name: it is claimed
for none. A function that no commit naming a piece changed is other work's, and is not listed.

## Implementing a piece

- Each `planned` call becomes code, and each comment goes. **Where a place became code, a `built`
  call stands for it**: `built('<feature>#<slug>:<place>')`, the tag of the `planned` call it
  replaces and nothing else, on the line where the change is, written by the commit that takes
  the `planned` call off. A new function holds it as its first line. It is inert, as the other
  calls are, and stays until the archive. A story that crosses it tells which step the built
  place runs near, and its line on the piece's card holds the clause approved, linked to that
  line, with the commits of the piece that changed its function.
  A comment that named its place leaves its `built` call the same way, in the code it announced:
  its line of the piece opens there. In a file the stack reads no
  call in, it leaves the comment `@built <feature>#<slug>:<place>` instead, which the check holds
  the place to as it does a call, and refuses in a file the stack reads.
- **The check holds a built place to its call.** A place the approval holds with an id, whose
  `planned` call or comment is gone and that no `built` call names, fails; so do a call that names no place
  of the approval, a second call of one place, and a call left at a place a `Changed:` took back:
  taking a place back is taking its call off.
- Each planned test becomes a test under the same title, tag and `[rule]` kept until the archive.
- Each evidence call goes, with nothing written in its place, and each reproduction passes and is
  declared as a written test, under the same title.
- **A `planned` call does not become a `narrate` by rule.** A sentence the code makes false is
  corrected in the piece's commit. New and removed steps are written in one pass, the lot's last
  commit.

The archive gate holds while a site, a planned test or a case to write remains, and while a rule
has neither one owner nor a confirmed waiver. It passes with what is built still marked. The
archive then strips those marks with one command: each `built` call and `@built` comment of the
feature, the tag and the `[rule]` of each of its test titles, each planned screen of a journey
that names it. The
command refuses while the gate fails, and ends with every line outside the feature's folder that
still names a tag of it or a path into the folder: one in the code fails it.

## A `narrate` sentence

1. **A step tells its own line**: what happens at the call, not what ran before it or what
   another step says.
2. **Say what the code cannot**: the rule, and in a clause the reason a reader needs so as not to
   simplify it back into a bug.
3. **Never quote an expression.** Backticks name a declared symbol, which the page links; values
   are the watch's.
4. **A branch belongs to the test that crosses it.** The sentence tells the path its site is on.
5. **Sixty words, one bold at most, an opening clause that stands alone.** The bold is the rule
   the step enacts. The opening clause is what the plan page prints for the step.

A step lives in a named function, one call a line. **It stands in the function it tells**, as its
first statement, unless that function runs more than once per action or the step is a decision
of its caller: then it stands in the caller. The function's docstring keeps its contract and does
not repeat the step. Nor does a comment on the path: it keeps only what neither the code nor the
step says, such as a trap at the line. Which comments go when a narrative is written is in the
`narrative-write` skill. **A call stands above the code it tells, as a comment would**, and its
watch shows what that code starts from or decides. It stands after only when what the code
produced is the point of the step, and its watch then shows that result.

A user's action calls `event` at its handler; a cause a test simulates calls it in the test. No
prose names a step by its number: it moves.

A **section** (`section('<headline>')`, where the stack has the call) stands above the first step it
heads: eight plain words at most, no bold and no symbol. The steps that follow stand under it until
the next section or the next cause. In code several flows cross, its headline is true of each.

## The earlier form

A feature planned before pieces keeps its `tasks.md` and its `plan.html`, with its callouts, until
it is ported or finished by hand. No skill writes that form any more: a bug batch is diagnosed
and planned in pieces (`bug-fixes`, `bug-fixes-plan`, § "A bug").
