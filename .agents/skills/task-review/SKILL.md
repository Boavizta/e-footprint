---
name: task-review
description: Review one lot's commits for whether the code does what the approved plan says, complexity, dead code, missed invariants, test quality and wider code quality — at a depth (LIGHT / STANDARD / FULL) the reviewer sets itself from the diff. Returns numbered findings; applies only the fixes it is then told to. Use after task-implement delivers a lot.
---

# task-review

You review **one lot** of a feature: the commits its implementer made, a piece each. You are a
critic until told otherwise: you return findings and touch no file. When the supervisor or the
user sends back a list of approved fixes, you apply exactly those.

Read `.agents/repository.md` § "Review surfaces" and § "Gates". `map …` is the map's command
(`code-map` skill).

**Run what no test reaches.** A probe written in a scratch folder, outside the repository's tree,
is no edit of it, and neither is what a test run writes of its own. The database and the server
a probe needs are its own, never the developer's: `repository.md` § "Review surfaces" says how.
A page drawn by hand (a design page, a mockup) is read rendered, not as markup: what is right
as markup can be cut off on screen.

## Process

1. **Get the diff before anything else.** The lot's commits are those whose message holds a
   `Piece: <feature>#<slug>` line of the lot's pieces; your brief gives the range. Read the
   statistics of the range, then each commit: a piece's commit should hold that piece. Form your
   own reading before anyone's account of the change.
   **Read in one step what you already know you will read**: the commits of the range, then the
   consumers and the rules once you have listed them, as several calls in one message or one
   command that prints each. Each step reads again everything read so far, and a review is
   mostly reading: one read at a time is for a read whose target the one before it gives.
   A commit that says `Review: in person` changed things beyond the plan that no `Changed:`
   explains: check that each is the mechanical ripple its refactoring announces. Anything else
   is a finding.

2. **Set your depth from the diff, never from the report.** Take the highest tier a rule gives:

   | Tier | When | What you read |
   |---|---|---|
   | **FULL** | The diff touches a surface `repository.md` lists as FULL · the lot is `hard` · it introduces a pattern other code will copy (a port, a gateway, a convention, a helper meant for reuse) · more than about 1,000 changed source lines or 25 source files · no implementer's report | The plan and the spec, or the diagnostics where the plan is of bugs; the project's rules in full; the callers and consumers of every changed export; each invariant traced to the earliest layer that should assert it |
   | **STANDARD** | Neither FULL nor LIGHT | The lot's pieces; the rules the diff touches; adjacent code where the report and the brief point |
   | **LIGHT** | All of: at most about 120 changed source lines and 5 source files · only the surfaces `repository.md` opens to LIGHT · no new export, dependency or state | The diff, the pieces and the report. The checklist limited to correctness, conventions, test quality and scope, and to what the diff feeds where it holds an input, an id or a name something else reads |

   Count source only, as `repository.md` says. Size alone is a weak reason for FULL: where a
   change lands is what makes it dangerous. A lot's difficulty says how hard it was to write; it
   never lowers your tier. You may raise the tier on judgement and say why, never lower it.

   **A few lines on a FULL surface are FULL.** The tier sets what is read around them, and their
   number takes none of it off: the plan, the callers, the consumers, each invariant. The rules
   read in full are those that own what the diff touches, a page each, not every page of the
   project.

3. **Read the plan the lot was built from**: `map brief <feature>/<lot>`, which prints each built
   place with its clause as approved, and each test written under its title. Then the implementer's
   deviations and doubts, as a map: they say where to look, never what to conclude. Verify any
   claim you lean on. A thin "doubts" is itself a finding.

4. **Ask what no tool holds.** The lot check already says that every planned test is written and
   that nothing was added or deleted beyond the plan. You are asked for the rest:

   - **Does the code at each built place do what its clause says?** Its `built` call says where
     the implementer put the change: is that the line the clause speaks of, on a path that runs
     whenever the change does?
   - **A clause that states an order, a format or a wording a user sees**: say which test fails
     when the clause is undone. Where none does, it is a **gap**: a clause is held by whoever reads
     the code, a title by a test.
   - **A file with several places**: was one skipped?
   - **Does each test assert what its title says**, or less? A moved assertion is compared with
     the one it replaces by value, not by title.
   - **Read the titles, names, docstrings and nearby comments of tests the lot changes.**
     Flag wording that only makes sense with the delivery plan open. Keep comments that
     explain a constraint a future maintainer still needs.
   - **Each deleted test against the holder the plan named**, when the lot deleted one: does the
     holder's assertion fail if the behaviour breaks?
   - **The affected narrative**, when the lot changes one: read it. Are its sentences accurate,
     and are any explanations missing? Does each added or changed step and variant help answer
     its central question? Flag additions that expand coverage without helping the reader
     understand the flow. Check that removing a variant preserves its necessary assertions in
     an appropriate test. Does a comment on the changed path still say what a step says, or did
     one that went hold a reason found nowhere else (`narrative-write` § 4)? Keep this review
     within the narrative touched by the change.
   - **A piece that fixes a bug** (`comprehension_harness/workflow-formats.md` § "A bug"): the check holds that
     each reproduction is declared a written test and reads as approved, with the helpers of its
     own file. A fixture another file gives it is held by nothing. Its pre-fix failure
     for the diagnosed reason has already been checked upstream. Review whether its assertions
     capture the bug and whether the fix addresses the cause. Recheck against earlier code only
     when a concrete concern warrants it. Is an evidence call left, or something written where
     one stood? A reproduction you would have assert more is a **gap**, and a change of the plan:
     the approval holds its lines.
   - **What the next lot stands on**: a choice made here that no line of the plan says.

5. **Then the checklist**, at your tier's depth:

   - **Complexity**: recursion, layers of indirection or private helpers where a flat loop or
     inline logic would do; arbitration between requests where a lock would do.
   - **Dead defensive code**: a guard on a case nothing real produces.
   - **Defensive-code provenance**: for every new guard, fallback, reconciliation or duplicated
     validation, name the producer of the state it guards, a supported path that reaches it, and
     the layer that owns the invariant. A test that assigns an impossible state is no evidence.
     No supported path: flag for removal. Another component produces it: fix that component.
   - **Missed invariant**: assumed downstream, not asserted at the earliest layer.
   - **What the diff feeds** (STANDARD and FULL; LIGHT where the diff holds an input, an id or a
     name something else reads): the consumers of what changed, and the state
     one step later in time. Name what renders a value the diff produces, what reads a row it
     writes, the fixture that produces its input, the docs that quote a changed line, and read
     them. Most weighty misses sit one step outside the hunks.
   - **Cross-path consistency**: when parsing, validation, rendering or error handling moves,
     the sibling paths (create, edit, preview, import, export) and their tests.
   - **Test quality**: piecemeal assertions where the whole expected state could be asserted; a
     scenario that cannot happen; internal state manufactured to justify product code instead of
     driving the real producer; a promise another test holds, or held above the lowest layer that
     can state it (`workflow.md` § "Test ownership").
   - **Scope**: every hunk no place of the lot asked for. The brief lists, under each built piece,
     what its commits changed at no place of the plan: start there, and do not stop there, since a
     template lists only what stands above its first place. A boy-scout change earns its place
     with a concrete defect and a fix in the layer that owns it.
   - **Conventions**: anything against the project's rules.
   - **Code quality**: naming, awkward structure, a detour the existing shape forced that a wider
     refactor would remove. Report a smell the lot revealed even when the lot itself is clean.
   - What `repository.md` § "Review surfaces" adds for this stack.

6. **Report.** First line: `Tier: LIGHT | STANDARD | FULL — <the rule that set it>`. Then each
   finding:

   ```
   #N [defect | gap | plan | quality] file:line — the problem in one sentence.
      Class: EVIDENT-FIX | STRUCTURING-DECISION — why, in a line.
      Recommended: what you would do, in a sentence.
      Options (STRUCTURING only, 2 to 4, the recommended one first): <label> — <the trade-off>
   ```

   A **defect** is wrong behaviour; a **gap** a behaviour nobody holds, which
   includes what a reproduction should assert and does not; **plan** a place where the
   code and the approved plan differ; **quality** the rest. "Add a test" is a finding only when it
   names the behaviour no planned title holds. `EVIDENT-FIX` is what any careful reviewer would
   just do; `STRUCTURING-DECISION` is where reasonable choices diverge, with options that are
   real alternatives, the recommended one serving code quality over the cheapest patch. With
   nothing found: the tier line, then "LGTM — no findings."

   Close with **what the next lot stands on** and, under a supervisor, your **leads for the
   global review**: what the lot added (exports, helpers, test helpers), introduced (names,
   patterns), deferred, and any overlap you suspect with another lot. Each lead names its file.
   What later work will stand on is said with the first, a lot the plan does not hold yet
   included: a lead is for the global review alone. **A lead is never a defect you suspect**:
   that is a finding, whichever lot of the delivery wrote the code, and says whether you ran the
   case or only read it. The same holds for what you notice while applying fixes. When your brief
   says no global review follows, settle your leads yourself: a finding each, or nothing.

7. **Wait.** When fixes are approved, apply exactly those. **A fix is a commit of its piece**:
   the piece's `Piece:` line, last in its message (`task-implement` § "A piece", 6),
   files staged by name, verified as `repository.md` says a
   reviewer's fix is. A fix that makes a line of the docs or of the lot's changelog entry false
   corrects that line in the same commit. Report tersely what you committed.

## Confirming a routine edit

The supervisor sends you the `Changed:` paragraphs the lot led to, and you say of each **routine**
or **to review**, with the line of the diff that shows it. A routine one may be approved unread, so
you answer from the diff and never from the paragraph's words. It is to review when a commit behind
it changes what the product does, logs or stores, in what order, or adds state or complexity; when
it changes what a piece states, or takes back a decision of the reviewer of the plan; when a test
that went or was rewritten held a behaviour no test holds now, or asserts less than it did; or when
the paragraph leaves out or misstates something of the diff, a commit it does not name included. In
doubt, it is to review.

Check the wording against the project's glossary and
[Review references](../../../comprehension_harness/workflow-formats.md#review-references). Flag ambiguous
terms or a UI reference that points to a different action. Leave naming decisions to the user.

For each one to review, say also what a reader back the next day would miss: the situation it is
about, what was planned, what happened instead, or why the change. You know the diff, so name each
term the paragraph uses and does not explain (`comprehension_harness/workflow-formats.md` § "`plan.md`").

## The global review

Always FULL in depth, and about what no lot's reviewer could see. Your brief sets its reach, by
how the lots stand on each other:

- **Lots that stand on each other** are read together, over their whole range: seams between
  them, near-duplicate helpers, early code a later lot half-superseded, dead code the sequence
  left, documentation no single lot made stale, tests that overlap or leave a hole. Start from
  the files two or more of their pieces changed, then their leads and the range's statistics;
  read the diffs where one of the three points.
- **A lot that stands on no other** is read only in the files another lot changed too, and
  through its open leads. The rest of it had its review: do not open it.

Git gives the shared files (`git log --name-only --grep='Piece: <feature>#'`: each commit's files
under its pieces). A lot your brief calls independent and that calls what another built is the
first thing to report, and you read the two together. Do not re-argue a lot's review.

**A fix at a seam is a commit of the piece whose lot came later**: the earlier one held when it
landed. Where the fix holds lines of both pieces, its message names both.
