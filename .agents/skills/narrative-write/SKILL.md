---
name: narrative-write
description: Write or rework a narrative of what the code does, or clean up the comments a narrative makes redundant. Triggers — "tell this flow as a narrative", a narrative chosen as context for a plan, one a reader could not follow, "clean up the comments of this narrative", and the steps or cases a lot adds or changes. Reading a narrative is `code-map`.
---

# narrative-write

A narrative is for a person who is discovering this code. Reading the page once, from top to
bottom, they understand what happens, in what order and why, without opening the code or asking its
author.

It replaces explanations, it does not add one: it is done when that person can follow it, and when
what it tells is told nowhere else.

This skill is the method. Whether a flow deserves a narrative is `comprehension_harness/workflow.md`
§ "Narratives"; how a sentence is written, `comprehension_harness/workflow-formats.md`
§ "A `narrate` sentence"; how this repository spells the calls and the tests, its commands and
its traps, `.agents/repository.md` (§ "The stack", § "Narratives"). Read them first.

**Within a lot**, the approved plan stands: no new approval, and steps 1 and 5's stop do not
apply. Take what the lot's change needs from the rest. Clean up the comments on the piece's path
in the piece's commit, and report anything wider.

## 1. Agree on what it tells

Say these to the user before you write, unless they have settled them: the one question it
answers, what triggers it and where it ends, the reference case, and the few variants that
change how the answer is understood. Name what is left to ordinary tests.

## 2. Trace it, then write it

- **Start where the trigger enters the code**, not at the first interesting function. For each
  step, ask who calls this function and whether the reader has seen it. If not, a step is
  missing or a sentence must say so. Where a framework makes the call, say which one, and why.
  Where the stack tells entries, the map prints under the step where its function is handed on
  (`↪ entered from outside the code`): check the sentence against it, and have the sentence say
  what the line cannot, which is who makes the call, and when.
- **Trace what runs.** A comment or a document is no evidence. A sentence never guesses at a
  cause that is still being measured.
- **Tell the order the run records**, not the one that explains best. Where work is concurrent,
  say so: tell what is started together in one step, then follow one path.
- **Look at who else crosses the line.** A step in shared code joins every narrative that crosses
  it, and each of their rows then names the others ("also in"). Where this flow goes through one
  another narrative tells, declare the ride, by that narrative's title (`.agents/repository.md`
  § "The stack"): its steps fold into one row here. Otherwise tell the step at this flow's call,
  unless it belongs to all of them.
- **A flow a user lives through is told by its journey**, where the project has one that walks it, and
  by an integration test otherwise (`workflow.md` § "Narratives"). A journey's narrative declares no
  ride: they are read off its run.
- **The test runs the real code of the flow**, on a small fixture, and asserts outcomes. Stand in
  only for what is not the flow, and say why.
- **Each cause the test marks is answered by a step**, or the check refuses it as a dead action.
  A cause that sets nothing off in the code yet (a row that waits on the server) is told in the
  sentence of the next cause that does. One whose right answer is silence ends with "nothing
  follows".
- **How fast the test runs never changes its result.** If a real timer could change which steps
  run, the test controls it. A wait for real work allows for a slow run. If steps depend on
  concurrent work, run the test a few times to see that their order holds. If it does not, fix
  the test, or do not present that order as guaranteed. Find why a test fails now and then:
  never rerun it until it passes.

## 3. Read it without the code

While you word it, ask the map for the narrative's own check, `map check-narrative <slug>`
(`code-map` skill): it runs the test file and answers in seconds, where the whole check runs
every plan's reproductions first. Render its page **only once its tests pass**: a failed case can
leave a story cut short, which the check does not refuse. Then run the whole check once, and see
whether other narratives changed.

Then read the page as text from its top: the introduction, then the steps in order with the values
they recorded, then the other cases. Each step must stand without the code. If a plan's place is
drawn at a step that misleads, report it: do not move it.

Prefer the project's agreed terms where a glossary exists. See
[Review references](../../../comprehension_harness/workflow-formats.md#review-references).

**Every term is explained where the page first needs it**, and only explained terms are used after.
The author does not notice the words they coined, so look for them:

- List each word the project coined or uses in a sense of its own, the introduction's included, and
  beside it the sentence that explains it. One explained later, or only by the code, fails.
- For a word that fails, write what it means in plain words instead. Keep the term only where later
  steps need it, and explain it at its first use. One the whole flow rests on belongs in the
  introduction.
- A thing has one name on the page: two words for it read as two things.
- Planned sentences are a reading of their own: a page that shows the planned sequence shows it
  first, and it must hold without the sentences it replaces.

**Last, answer the narrative's one question from the page alone**, in two or three plain sentences.
Where you need something the page does not say, or had to read a step twice, rewrite that step.

## 4. Take off what it replaces

**Prose** in the documents that tells its steps becomes a link to its page. What no step says
stays: a decision, a constraint, what the flow does not do.

**Comments**, by the project's own rules for them. In scope:

- each function that holds a step: its docblock, the comments in it, and those on the
  declarations its steps explain;
- each declaration a step links to. For a function that holds no step, its docblock alone. For a
  small declaration, such as a constant or a route, the comments inside it too.
- where the stack records arrivals, each function that marks one a step names, and the function
  it is written in when it is an inner one: their docblocks and the comments in them. An arrival
  is no step, but a reader who follows a step's link lands there. What the narrative does not
  tell stays, by the table below.

Out of scope: the rest of those files, and what belongs to a narrative this one rides on. Clean
a whole file only when it is mainly about this flow, or the user agrees. Ask before a function
so large that its cleanup is nearly its file's.

| The comment holds | Then |
|---|---|
| What a step, the code or a name says | It goes |
| History, its callers, or what other code does | It goes. A reason in it that still matters stays, in the present tense |
| A contract, a trap, or why a choice that looks wrong is right | It stays beside the code, shorter |
| A reason the reader needs to follow the flow | It goes into the step if it fits there; otherwise it stays |

- **Before you remove a reason, read it where else it is held.** One that still matters and is
  held nowhere else stays.
- **Check a claim before you shorten it.** Remove or correct a false one. Leave one you cannot
  check as it is. Report both.
- **Keep what others point at**: a numbered part, a `Fence:`, a name another comment cites.
- **Never change a comment that a tool reads, a plan's calls and comments, or, in a cleanup
  alone, a step's sentence.** Report a sentence that is wrong.
- **Run the repository's comments-only check, then read every new comment beside its code.** The
  check shows that the code has not changed, not that a comment is true.

Outside a lot, the cleanup is its own commit, after the narrative's.

## 5. Report, and stop

- The narrative: its question, its cases, where it differs from what was agreed, and what its
  recording does not show.
- The cleanup: comment lines before and after, what the checks said, and what was left out.
- **Each reason removed and held nowhere else**, with why it no longer matters. Each false claim,
  corrected or removed. Each claim that could not be checked, and each wrong sentence. This is
  the list the reviewer reads, in place of the deleted lines.

Then stop: the user reads the narrative before a plan relies on it.
