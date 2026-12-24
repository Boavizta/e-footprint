# What a stack gives the tools

The model, the pages, the approval, the lot check and the map are the same in every project and
run under Node. What differs with a language and a test runner is a **stack**: the code that
gives the tools four things. This page is the contract a stack is written to. As types it is
[`stack.ts`](stack.ts), which the tools and a Node stack both import.

| What | Written or answered by |
|---|---|
| **Stories**: what each test crossed, in order, with the call stack | A hook of the test runner, one JSON file per test file |
| **The source index**: every `narrate`, `event`, `section`, `arrival` and `planned` call with its function, where a named symbol is declared, each narrative's declaration, who calls what | A reader of the source: a compiler's API, or a script on the language's own parser |
| **Test titles**: planned and written, with the piece and the rule each names | A reader of a test file's text |
| **A journey run**: screens, captures, planned cases. Optional | A helper over the browser tests |

Two of the four are written by a test run: they are files in every stack. The other two are read
from the source at each render. A stack that runs in Node answers them with a module; any other
stack with a command that prints a JSON document, which a reader of this folder turns into the
same interface. Where each one lives is the project's configuration (`config.ts`).

`plan.md`, the `@planned` comments, the approval, the answers and the commits need nothing from a
stack: the comment scanner reads each file's own comment syntax, `#` included. A comment that
announces code names its place as a `planned` call's tag does, `@planned <feature>#<slug>:<place>`.
The `built` call that stands for it once it is code is the stack's, read as any other: the function
it stands in is the place's. In a file the stack reads no call in (a script of another language, a
stylesheet), a comment stands for the built place instead, `@built <feature>#<slug>:<place>`: the
tools read it and take it off themselves, and refuse it in a file the stack does read.

A parser without a type checker gives names, not identities. A link from a symbol of a sentence
to its declaration, and "Open call", are then found by name through the file's imports; two
methods of the same name on two classes can be taken for each other, and the remedy is the
qualified name in the sentence. A call found in a recorded stack needs no parser and is exact in
every stack.

## Rules the four share

- A path is relative to the repository root, with `/`. Lines and columns start at 1.
- **A site is a file and a line.** One `narrate`, `event`, `section`, `arrival`, `planned` or `built` call per line. A template makes the
  calls too, where the stack reads them: there a site is a tag, in no function.
- **A function has one name**: the one the stack's own frames print (V8's in JavaScript,
  `__qualname__` in Python). A story's frame and an indexed function are matched by `file` and
  `fn`.
- **A test has one title.** A story's `test`, a narrative's `firstTest` and the title reader's
  `title` are the same string for the same test.
- A document that does not have the shape below fails the render, naming the file. Nothing is
  skipped.

## 1. Stories: what each test crossed

One JSON array per test file, at `<stories>/<the test file, "/" written "__">.json`, `<stories>`
being `<cache>/stories` of the configuration. A file's run deletes its story file when it starts
and writes it when it ends, so a stale story is never read. Two runs of one file at the same time
each write it whole: the last to write leaves its stories, and none holds the other's. A test that crosses no site has no
story, but for a reproduction; a file with no story writes no file. Every test is recorded, in a declared narrative or
not: the tests reaching a site are counted over all of them.

Collectors that observe fixtures mark each hit with its execution phase. Narratives are derived from
`call` hits alone, before steps, variants, rides and statistics are derived. Setup and
teardown stay in the recorded story for coverage and plan evidence; a planned hit in setup is not a place
crossed by the narrative. A collector that records the test body alone omits the phase.

| Field | Holds |
|---|---|
| `file`, `test` | The test file and the test's title |
| `narrative` | `{ title }` of the narrative the test is declared in; `null` outside one. What the narrative declares beside its title is read from the source (§ 2) |
| `canonical` | The test marked itself the narrative's reference case |
| `order` | A number growing with the run: variants are told in that order |
| `state`, `durationMs` | Shown on the page, never judged. `xfailed` for a failure the run expected |
| `hits` | The calls crossed, in order |
| `reproduction` | Optional. The test is declared to fail today, for a bug its piece fixes: it has a story whatever it crossed |
| `failure` | Optional. How the test failed, of a failure the run expected too: `{ message, file, line }`. The message is text for a page: none of the colours a run gives its terminal |
| `cases` | Optional, for a reproduction that names the cases it reads: `[{ name, watch, expect }]` in run order, what each saw and what it should have, a key each. A case whose body threw is not there |
| `capped` | Optional. `[{ file, line, phase?, kept, omitted }]`: a site keeps its first hits per phase, up to a cap the stack sets, and counts the rest. A `built` call keeps its first hit per phase and counts nothing: one crossing tells where the place lands. Without phases, the limits apply to the test |
| `entered` | Optional, for a test of a declared narrative. `[{ file, fn, line, complexity, tells? }]`: the functions its body entered between its first call and its last, and those its calls stand in (`tells: true`; a `planned` call and a `section` do not count). `fn` is unique in its file. `complexity` is the cognitive complexity of the function, an inline callback's points counted in the function it stands in; one of 0 is left out, and so is what a watch alone enters. A case of a journey also leaves out what the page ran before its seed was done, unless it runs again once the user has acted or time has passed: that is the app starting, the same in every journey. A narrative's page lists under "Runs untold" what its reference case entered and no step stands in; a stack that gives none has no such list |

A hit:

| Field | Holds |
|---|---|
| `kind` | `step`, `event`, `section`, `arrival` or `planned`. An `arrival` hit holds no name: its site does |
| `phase` | Optional. `setup`, `call` (the test body), or `teardown`; omitted when the collector records the test body alone |
| `planned` | For a `planned` hit: `{ feature, slug, change }`, with `place` where the call's tag names one. A `built` call is a `planned` hit whose change is `built` |
| `expect` | Optional, for a `planned` hit whose site says what it should see: that, at this crossing, a key of the watch each. `{ "error": "…" }` when computing it threw |
| `case` | Optional. The name of the case of its story the hit was made in |
| `sentence` | As passed to the call |
| `watch` | The watch's value as plain JSON, or `null`. `{ "error": "…" }` when computing it threw, which never fails the test |
| `site` | The frame of the call: `{ file, line, column, fn }`, `fn` `null` for a function with no name. `mapped: false` on a frame a stack that maps the running code back to the source could not map: its line and column are then where the running code was, no line of the file |
| `stack` | The frames above it, nearest first, of the repository's own files only |
| `atMs` | Milliseconds since the phase began, or since the test began when no phase is given |

A collector may write fields of its own beside these. The tools read one of them when it is
there: `mappedFn`, a source-mapped name, where `fn` is `null`.

**A frame that was not mapped is said so, never passed off as a line of the source.** The tools put
a hit whose site is marked `mapped: false` on the one call of its file that says what it said: of
its kind, with its tag, change and sentence for a `planned` hit, its `step` for a step that names
one, its sentence otherwise. A hit that no call or several calls of the file say is left out of its
story, and `--check` fails on it with its file, the line it ran at and what it said; it does not
make its story older than the source. Two calls of a file that say the same fail `--check` too. A
frame above a site that is so marked is drawn with no line.

**A run started for a person writes no story and deletes none.** A debug run of one test would
leave its file's stories with that test alone, worded for a terminal. With
`COMPREHENSION_STORIES=off` in its environment a collector records as ever and leaves the story
files as the last whole run wrote them; the editor extension starts its debug runs so. The tools
run the files that hold a plan's reproductions themselves, whole, before they draw or check a
plan: by `commands.tests`, or by the command `commands.testsUnder` gives the folder a file is
under, so a runner configured apart from the unit tests installs the collector too. A browser's
are left out, and so are those of a folder `testsUnder` gives null.

The calls are inert in production: none does anything unless a collector is installed,
which only a test run does. The watch is passed as a function the collector calls, so nothing
is computed for it outside a test. A call crossed while a watch or an expectation is computed is no
hit: the collector made it, and the app does not.

### Sections

Optional. A **section** (`section(headline)`) opens a chapter of a chain: the steps that follow stand
under its headline, until the next section or the next cause. It is no step and answers no cause; it
takes no ordinal, so adding one changes no step's identity. A page leaves out a headline no step of
its narrative follows. The check fails on one over eight words, or with a bold or a symbol in it.

### A narrative a journey tells

Optional, for a stack with a journey helper. The helper writes the story of each case the journey
declares under a narrative, in the same form and the same folder as the test collector's, and the
source index names the journey (`"journey": { "name", "slug" }`) in place of `ridesOn`: the tools
read what it rides on off the run, which is every narrative no journey tells whose steps its cases
cross. No gate starts a browser, so `--check` says when a checkout has no run of it and then does not
judge it. The runs of the unit tests leave its story alone.

### Arrivals

Optional: a stack that records none and names none loses nothing else. An **arrival** marks data
that has come (`arrival(name, sentence, watch)`), one call a name in the source. It says the data
is there, not that anything ran because of it, so it opens no segment and is no step. A step names
the arrivals it needs and how they lead to it: the source site of an arrival holds
`"arrival": "<name>"`, and a step's `"after": { "arrivals": ["<name>", …], "via": "…" }`. Neither
is in a hit.

The tools link each name to its last crossing before the step's first, in each case. **A run
holds that order, and the author alone says it is a cause**: a link inferred from what came last
would be false wherever reads overlap. Every crossing of an arrival some step needs is drawn where it
came, the ones no step is linked to fainter: an earlier answer can set off a render of its own. An answer the
code drops, such as a read whose key changed while it was out, still crosses its call: a case that
does that can be linked to it, and is read with that in mind. The check fails:

- when the reference case crosses no such arrival before the step, or another case crosses it only
  after. Another case may cross none: the read may not apply to it;
- on a name no call carries or two calls do, and on an arrival no step needs;
- on an arrival's sentence over 25 words, a `via` over 40, or a bold in either.

When to mark one is the stack's to say, in its own folder: no shared skill or format asks for an
arrival, so a project whose stack has none reads nothing about writing them.

A named arrival takes no ordinal: adding one changes no step's identity.

### The entry of a step

Optional: a stack whose reader does not say where a function is handed on has no entry told. A
run records the functions that were running at a hit (`stack`), so it shows when no code of the
source stood above a step's or an arrival's code: a browser called a listener, a framework a
handler, a timer its callback, a runtime a function whose data came. The run cannot say who that was. The source can say where the function was handed on for
it to be called: § 2, "Where a function is handed on".

The tools read the first hit of each row, a step's or an arrival's, and tell an entry:

- when the row's function is the only function of the source in the chain: the entry is where
  that function is handed on;
- when one inline callback stands above it and nothing else: the entry is where that callback is
  written;
- when the chain is longer, and nothing in the source calls its outermost function (`called`): the
  entry is where that one is handed on. The chain tells the row's callers itself, and the limit of
  the stack's trace may have cut it. A function the source calls may have lost its caller there, and
  tells no entry; one that is only ever handed on has none to lose.

A test that calls the function by its name stands in for whoever calls it in production, and the
entry is told all the same, unless code of the source calls the function too: the test is then one
caller among others. **The run says the code was entered from outside, and the source alone says
where it is handed on**: where it is at several places, every one is listed, and none is said to
be the one this run took.

**Who called the function that hands it on, the run can often say.** That function returned before
the row, but an earlier hit may have it on its stack: a step told while a component rendered. The
callers recorded by then are kept, and the others the source names are left out. Two recorded by
then are both kept: no run says which of them the crossing came from. With none recorded, every
function the source says refers to it is told.

**A function that waited before the row, and that other code can name, is told by what started it**,
where the stack says it waited (`resumed`). The earlier hits have it on their stack from before: the
function seen calling it, at the line it called from, or where it is handed on when nothing stood
above it then either. Where the run saw it started several times, each is told.

The page tells an entry at the head of the call chain of each row that has one, a planned row's too,
and folds it, with the calls repeated after it, into "N calls as above" where the row above was
entered the same way. A fold stops short of a function the row below comes back to, so that both rows
show it. `map narrative` tells it as a `↪` line, once, at the first row that shows it, and `map step` for the step it is asked.

### Intended narrative sequences

A stack can declare a narrative before its reference case runs. The source declaration adds
`intended: { steps: ["<flow>:<step>", …], test: "<reference test title>", planned: true }`.
`SourceReader.narrativeDeclarations()` returns these declarations, including those with no recording.
The ordered IDs come from the reference test, not from source order or a guessed call graph.

A named step adds `narration: { id, planned, changes: ["<feature>#<piece>:<place>", …] }` to its
source site. Its `kind` remains `step`, but a planned declaration never writes a story hit. A
promoted step keeps the ID with `planned: false`; a recorded hit may carry `step: "<flow>:<step>"`.
Planned steps do not establish coverage, step ownership or observed landings. Their change links
are explicit and optional, so a narrative can also describe existing behaviour. A change is a place
of a plan, or `<feature>#<piece>` where the piece has no place for it.

A plan changes a narrative that already runs with the same declarations. Beside `steps`, the order
the run crosses, the source declaration of a written reference test adds `plannedSteps`, the whole
order the plan leaves; a reference test to write has none. A planned declaration under a new ID is a
step the plan adds; under the ID of a step that runs, what that step will say and where it will stand,
so one promoted site and one planned site may share an ID. A step the planned order leaves out has a
planned site with `removes: true` and an empty sentence. The tools hold the two orders to the
declarations, and each declaration of such a narrative to at least one change.

The Python forms are `narrate.planned(id, sentence, changes=(…))`,
`narrate.planned.remove(id, changes=(…))`, and `@canonical(steps=(…), planned=(…))`
on the reference test under `@narrative`; the TypeScript ones `narrate.planned(id, sentence, { changes })`,
`narrate.planned.remove(id, { changes })`, and `steps` and `planned` in the options of `narrative(…)`. A skipped `@planned_test` is intended; a written `@titled`
reference is checked against the first occurrences of its named `narrate(sentence, step=id)` calls
in the test body. Shell detection ignores the planned step declarations. A step ID is two kebab-case
names parted by `:`, independent of the feature whose change places it may link.

### What a narrative declares beside its title

A source declaration adds `ridesOn: ["<title>", …]`, the titles of the narratives it rides on, and
`tags`, a list among `mechanism` and `doc`. Each is a literal in the test file, omitted when it has
none, and is in no story: an edit of either is read without a run.

- A narrative that rides on another folds the steps of that one where its own cases cross them. The
  tools hold the rest: a ride on no narrative, both ways, or that no case exercises fails the check.
- A tag is a label for what the narrative is about. Steps, rides and intended or observed status
  are the same with or without it.

The Python form is `@narrative("<title>", rides_on=("<title>", …), tags=("doc",))`, the TypeScript
one `narrative('<title>', { ridesOn: ['<title>', …], tags: ['doc'] }, () => { … })`.

## 2. The source index: what the source says without running

What the tools ask (`SourceReader`). The identity of a step (`<file>#<function>#<ordinal>`),
finding again by its sentence a site whose line moved, and placing a hit that was not mapped, are
derived by the tools from the first row.

| Asked | Answered with | How sure |
|---|---|---|
| The sites of a file | Each call: `kind`, `line`, `column`, `fn`, its sentence when it is a literal, and `hasWatch: true` when it declares a watch (omitted otherwise); for a `planned` call its tag, the place it names in it, whether it changes, removes or adds, and a shell's signature; a `built` call is a `planned` site whose change is `built`, with its tag, its place and an empty sentence; a `section` call its headline; an `arrival` call its name; a step the arrivals it needs, and how they lead to it | Exact |
| A narrative's declaration | In its test file: the line, the first paragraph of the comment above it, the title of its first test, the journey it stands in if it does. Also: which test files declare one | Exact |
| Where a name of a sentence is declared, seen from a site | In order: an import of the file, a local of the functions around the call (nearest first), a top-level declaration of the file, one unique across the source. Otherwise the reason, for `--check` | Identities with a type checker, names without |
| The same with no site | For a name `plan.md`, a test title or a page of rules gives: in the files named beside it, else unique across the source, else nearest to the piece's places | Same |
| Where a function uses a symbol | The first line of a function (by `file` and `fn`) referring to the symbol declared at a place: "Open call" | Same |
| What a declared name is shaped like | A pattern: a token of a sentence, or of a page of rules, that has that shape and resolves to nothing is flagged | The language's own styles |
| The functions of a file | Each with the line its name is on and its last line. Optional: without it a place of a plan, and a change a lot made, are read by their file, not by their function. Asked too of a text that is not the checkout's, the file as the commit of an approval held it: a line a lot took off is read into the function that held it then | From `functions` |
| The function around a site | The nearest named function, its first and last line, who refers to it and what it calls, each marked as holding a `narrate` or not (`map step`, `map around`) | Candidates in both |
| Where a function is handed on | For the innermost function that holds a place, an inline callback included: each place the source hands it on and does not call it, with how (an argument of which call, which property, which attribute), the function that does, and who refers to that one, with the lines it does so at where the stack can tell them. Nothing for a function only ever called, for a call that takes a function back, and past a suspension of a named function, which was resumed there, unless it is written inline where it is handed on. Beside it, whether a place is past such a suspension, and whether the source calls the function. Optional: without it no entry of a step is told (§ 1, "The entry of a step") | Candidates: every place, not the one a run took |

Symbol resolution and the static "Open call" lookup accept a source context (`SymbolContext`:
`file`, `line`, `column`, `fn`). Test descriptions use the test's declaration as that context, sharing the
sentence renderer's links and resolving names through the test's imports and local scope.

The stack's reader refuses, with the file and the line: a `planned` call whose tag or sentence is
not a literal, a tag that is not `<feature>#<slug>` or `<feature>#<slug>:<place>`, a place named
on a removing or an evidence call, a `built` call that is not one literal naming its place, an
arrival whose name is not one kebab-case literal or whose sentence is no literal, a section whose
headline is no literal, a step that says
`after` or `via` alone or not as literals, a shell that throws anything but `planned: <feature>#<slug>`.

The JSON form, for a stack that does not run in Node. The command prints it; it is asked for at
each render. [`json-source.ts`](json-source.ts) answers the interface from it, and
[`tests/fixtures/shop/`](tests/fixtures/shop/README.md) is an index written by hand for three
Python files: the example a stack's own index conforms to, checked line and column against its
source by the test.

```json
{
  "looksDeclared": "^(?:[A-Z][A-Za-z0-9]{2,}|_*[a-z][a-z0-9]*(?:_[a-z0-9]+)+|[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)$",
  "narratives": [{ "file": "tests/…", "title": "…", "line": 12, "summary": "…", "firstTest": "…", "ridesOn": ["…"], "tags": ["doc"] }],
  "files": {
    "app/importer.py": {
      "sites": [{ "kind": "step", "line": 41, "column": 9, "fn": "Importer.run", "sentence": "…" }],
      "functions": [{ "fn": "Importer.run", "line": 30, "column": 5, "endLine": 58 }],
      "declarations": [{ "name": "Importer", "line": 12, "column": 7 }],
      "imports": [{ "name": "parse_rows", "at": { "file": "app/parse.py", "line": 8, "column": 5 } }],
      "locals": [{ "name": "rows", "line": 33, "column": 9 }],
      "uses": [{ "name": "parse_rows", "line": 40, "column": 16, "at": { "file": "app/parse.py", "line": 8, "column": 5 } }]
    }
  }
}
```

- `looksDeclared` is the shape of a name the language declares, as the source of a regular
  expression its own engine and JavaScript read the same. A backticked token of that shape that
  resolves to nothing fails the check. It is the stack's to say, since the shape is the
  language's: words joined by an underscore are a function in Python, and in TypeScript a
  database column no sentence should be held to. A stack that runs in Node gives it as a
  `RegExp` (`SourceReader.looksDeclared`).
- `files` holds every file of the source folders and every test file that declares a narrative.
- A `planned` site adds `"planned": { "feature", "slug", "change", "signature" }`, `change` being
  `changed`, `removed`, `added`, `evidence` or `built`, and `"place"` where its tag names one. A
  `built` call is such a site, with its place and `"sentence": ""`. Evidence is a place a bug
  shows: it marks no change and goes with the fix. A changed or an evidence site may add `"expect"`: what the place
  should see, a key of its watch each, as the source writes it. It is a literal, or an expression
  computed at each crossing as a watch is, so the same rule keeps it inert; its value is the
  story's, a crossing at a time. Either may add `"distinct"`: the keys of its watch each crossing
  should see a value of its own for, a list of names. It is the source's alone: a bug shows there
  where two crossings of a test saw the same values for them, which the tools tell from the
  watches, and no story holds it. A changed site alone may add `"today"`, a string: what the place
  does now, where its clause does not say what goes. It is the source's alone too.
  A pending place's identity is its feature, piece and place id. Moving it to another file or
  enclosing function leaves it pending. No approval holds or compares `today`. When its change kind, sentence, expectations and distinct
  keys are unchanged, the tools show a relocation without asking for a plan-change explanation.
  The next approval records its current location; the existing approval is never rewritten.
- An `arrival` site adds `"arrival"`, its name, and its sentence is a literal. A `step` site may
  add `"after": { "arrivals": ["<name>", …], "via": "…" }` (§ 1, "Arrivals").
- A site of a template has `"fn": "(template)"`, in a story too, and its file lists nothing but
  its sites.
- `functions`: every named function, with the line its name is on. A site or a local belongs to
  the functions whose lines hold it. Given `--functions <file>` and a text on its input, the
  command prints this table alone, for that text: an older commit's file, held to no rule of
  the calls.
- `declarations` are the top-level ones; `locals` every other one (a parameter, a variable, an
  inner function, a method, a field).
- `imports` and `uses` give the declaration a name refers to, as far as the stack can tell; a
  reference it cannot place is left out, and so is what stands inside a `narrate`, `event`,
  `section`, `arrival` or `planned` call. Callers and callees are read from `uses`.
- The project's configuration names the two commands in place of a module
  (`"stack": { "module": "<its path>" }`), and optionally a third, `strip` ("The strip of an
  archive" below): `"stack": { "sourceIndex": ["python3", "…"], "titles": ["python3", "…"] }`.

## 3. Test titles: planned and written

Asked for one file's text, not for the checkout: the lot check reads a test file on both sides of
a commit. The answer:

| Field | Holds |
|---|---|
| `tests` | Every test in file order: `{ title, line, column, planned }`. `planned` is a test declared with no body: `it.todo` in vitest, a function under a marker that carries the title in pytest. `reproduction: true` is added for a written test declared to fail today, for a bug to fix. `body` is optional: a short hash of a written test's own lines, its declaration left out, so that it is the same once a reproduction is declared a test like another. An approval holds it for each reproduction, and the check lists one edited since. `helpers` is optional too: what such a test rests on in its own file, `[{ name, hash }]`, a fixture it asks for, a function it calls or a constant it reads, each with a short hash of its lines. The approval holds them beside `body`, and the check lists a helper edited under a test whose own lines did not move |
| `stands` | For each declaration that opens a test, a group of tests or another declaration: `{ line, label, test }`. `line` is its opening line; optional `definitionLine` ends its decorator header. A `@planned` comment binds across blank/comment lines and from within that header, stopping at intervening statements. `label` is what the pages print; `test` is the title when the declaration opens one test |
| `journeyCases` | The cases a feature will add to a journey, declared in a journey test: `{ feature, journey, screen, title, line, column }` |
| `journeys` | Optional. The journeys the file declares, whether or not they have run: `{ name, slug, who, wants, screens, file, line, column }`, `slug` being the name of its folder and page. A screen is `{ id, line, visits }`, `line` where a case first reaches it and `visits` how many calls name it, with `plannedBy`, the feature, for one no case reaches yet. `map journeys` lists them, and `[[screen:<journey>#<screen>]]` in a plan is checked against them |

A test of a plan carries its piece in its title, planned or written:
`<feature>#<slug>: <title> [<rule-slug>]`, the rule optional. The tools take the title apart
(`KEBAB` and `RULE_SUFFIX` of `stack.ts`, which a stack's strip reads too). A bracket that ends a
title and holds anything but a slug is the title's own words: it claims no rule, a strip leaves
it, and the check fails on it.
Where a stack keeps such a title when a function name cannot hold it is the stack's own choice,
under the rule above: a test has one title, the same in its story.

A written journey case keeps its unprefixed title and carries optional `journey` metadata in the
test record. The lot check matches it to a planned case of the same feature, journey and title
that left the same file.

The JSON form: the command reads `[{ file, text }]` on its input and prints
`[{ file, tests, stands, journeyCases }]`, with `journeys` where it reads them, in the same order,
one process for the whole batch
([`json-titles.ts`](json-titles.ts): a render says at once which files it will ask for).

Which files are test files, and which tier a test file is (narrative, server, unit), is
configuration, not the stack's.

## 4. A journey run: screens, captures, planned cases

Optional: without it a feature's spec is `spec.md` and the journey pages are not drawn. One
folder per journey, `<journeys>/<journey-slug>/`, `<journeys>` being
`<docs>/design/journeys-generated` of the configuration. A run rewrites its `cases/` and
`captures/` from nothing, unless it says that it runs some of its cases only:

| File | Holds |
|---|---|
| `journey.json` | `{ name, slug, who, wants, now, viewport, file, todos, newScreens }`, `todos` being the planned cases `{ feature, screen, title, line }`, `newScreens` the screens a feature adds `{ feature, screen, from, by, what, mockup, line }` (`from` the screen it is reached from, `by` what the user does there; left out when a helper declares none) and `viewport` the `{ width, height }` the captures were taken at, left out for a phone's 400 × 800 |
| `cases/<line, 4 digits>-<case-slug>.json` | One case: `{ journey, title, slug, line, status, screens, after }`. The first case of the file is the reference run |
| `ran/<case id>.json` | Optional, and read by no tool of the method: what a case that passed ran, for the project's command that runs the cases a change touches (`RanRecord` of `typescript/story.ts`) |
| `captures/<case-slug>/<nn>-<screen-id>.html` | The screen as a complete HTML document that opens with no server, `data-journey-screen="<journey-slug>#<id>"` on its root, its stylesheet linked under `css/` |

A screen of a case: `{ id, why, line, url, capture, css, sha, bytes, counts, returnsTo,
identicalToFirstVisit, movedSinceFirstVisit, controls, before, planned }`. `before` is what led
to it, a list of causes: `{ kind, url, type, key, control, on, elapsed, events, steps,
navigations, server }`, `kind` being `open`, `action`, `time`, or `page` for
what the page did by itself after the screen before. `events` and `steps` are the
`event` and `narrate` calls crossed between two screens, each with its sentence and its site
`{ file, line, fn }`, wherever that code ran: in the browser for an app that runs there, in the
server process for a page the server renders. `server` lists the server steps a stub answered and
is empty when the journey runs against the real server; one with a `partOf` ("the app's start") is
counted on the page apart from what the action asked for. For a page the server renders, the run
has to see what the server crossed and which action it answers: the helper says how (the Python
stack serves the app from the test process, and each request carries the number of the action
before it). The types are `JourneyCase`,
`ScreenRecord` and `Cause` of `stack.ts`.

## Beside the four: a second stack

Optional, for a project written in two languages: a server-rendered application with scripts of
its own and their tests. `"otherStack": { "files": "<pattern>", "module": "<path>" }` in the
configuration names the files a second stack reads and that stack's module, a Node stack's
(`typescript/index.ts` for JavaScript and TypeScript). Two things are asked of it, each for a file
of the pattern alone:

- **the test titles**: a test of that language is planned and written under a tagged title as any
  other, once the pattern of the test files (`tests.files`) holds its file, and a comment on one
  of its tests says which test it stands on;
- **the strip**: the archive takes the tags off those titles.

The source index stays the first stack's, and `openSource` of the second is never called. No call
is read in those files: none of their code is narrated or drawn on a flow, their tests write no
story, and none is a reproduction. A place of a plan there is a comment that names its place, and
a `@built` comment stands for it once it is code.

## Beside the four: the strip of an archive

Optional. `strip(file, text, feature)` of a Node stack gives one file's text with what the archive
of a feature takes off it, and the list of what went, each with its line:

- each `built` call of the feature, with the line it stands on and the import the file no longer
  uses;
- the tag and the rule of each test titled `<feature>#<slug>: <title> [<rule-slug>]`, which
  leaves `<title>`, the title's own escapes kept;
- each planned screen of a journey that names the feature, a changed one or a new one.

A file the stack does not read comes back as it is. A `built` call that cannot go without
changing the code around it (an expression's operand, the only body of a branch, a line shared
with other code) is refused, with the file and the line. The strip reads the code and never a
pattern over the text: another feature's marks, and a tag written in a comment or a string that
is no title, stay. The tools choose the files, hold the strip to the archive gate, write the
result and read what still names the feature (`render.ts --strip`). The type is `Stripped` of
`stack.ts`. A stack that gives no strip has its marks listed, to take off by hand. The `@built`
comments are not the stack's: the tools take them off themselves, in any file, before the stack is
asked (`stripFile` of `plan.ts`).

A stack that does not run in Node gives its strip as a command, `"strip": [command…]` beside
`sourceIndex` and `titles` in the configuration ([`json-strip.ts`](json-strip.ts)). It reads
`{ "file", "text", "feature" }` on its input and prints
`{ "text", "taken": [{ "line", "kind", "was" }] }`, `kind` being `built`, `title` or `screen`:
one process a file. It refuses by failing, the file and the line on its error output, which
the tools say as it is.

## Beside the four: the controls of a screen

Optional. `controls(file, text)` of a Node stack gives the elements of a screen's source that a plan
can name (`review.controls` of the configuration), each with its ids, its action, its label, the
texts the source writes in it, and where its opening tag starts. The type is `ScreenControl` of
`stack.ts`. The label is null when the source does not settle one. It answers null for a file it
does not read, which the tools then read as HTML, as they do every file of a stack that gives none.

## Beside the four: the tests the local app runs

The local app (`dev.ts`) keeps no test running, and a stack brings no watch mode. A page shows
what the last run of each test file recorded, whoever made that run: the collector writes the
stories of any run, and the app renders them when they land. A change under way saves every few
seconds, and a run at each save would be work nobody reads, beside the runs of whoever makes the
change. What a save does without a run is show: a plan's text, a test's title, a planned place.

The app runs test files in three cases, each file once with the command that runs it
(`commands.tests`, or its folder's in `commands.testsUnder`), one batch at a time:

- **At its start**, the files that declare a narrative or hold a plan's reproduction and have no
  story file: nothing ran them on this checkout. Only those `commands.tests` runs.
- **When the list of pages asks**, the same files, all of them: the reader's way to see now what
  a change did to a watch's value or to a reproduction, which moves no call and makes no story
  stale.
- **When a story is older than the source**: it crossed a call that is gone, moved by a save or
  built by a delivery. Its file is run once until the next save, and only after ten seconds with
  no save.

A run the app makes can overlap one somebody else started on the same files. Both write the same
story files whole, so the last to end is what the pages show; the two must not need the same
database.
