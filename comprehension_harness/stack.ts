/**
 * stack.ts — what a stack gives the tools, as types. The tools (the renderers, the plan model, the map) are
 * written once; a project's stack — its language, its test runner, its browser runner — gives them four things:
 *
 *  1. stories: what each test crossed (`Story`), one JSON array per test file, written by the test run;
 *  2. the source index: what the source says without running (`SourceReader`), asked at each render;
 *  3. test titles: planned and written (`TitleReader`), asked for one file's text;
 *  4. a journey run: screens, captures, planned cases (`JourneyCase`), written by the browser run.
 *
 * 1 and 4 are files in every stack. 2 and 3 are read from the source: a stack that runs in Node answers them
 * with a module; any other stack with a command that prints a JSON document, which a reader of the tools turns
 * into the same interface.
 *
 * Rules the four share:
 *  - a path is relative to the repository root, with `/`; lines and columns start at 1;
 *  - a site is a file and a line: one call per line, whichever it is. A hit whose line the stack
 *    could not map (`StoryFrame.mapped`) is placed on the one call of its file that says what it said;
 *  - a function has one name, the one the stack's own frames print: a story's frame and an indexed function are
 *    matched by `file` and `fn`;
 *  - a test has one title: a story's `test`, a narrative's `firstTest` and a `TestTitle.title` are the same
 *    string for the same test.
 */

export interface Location {
  file: string;
  line: number;
  column: number;
}

// ── 1. Stories ─────────────────────────────────────────────────────────────────

/** A label on a narrative, for what it is about: the inner workings other flows stand on, or the generation and
 *  authoring of documentation. It changes neither its steps nor what rides on what. */
export type NarrativeTag = 'mechanism' | 'doc';
export const NARRATIVE_TAGS: readonly NarrativeTag[] = ['mechanism', 'doc'];

/** The narrative a test is declared in. What it declares beside its title is read from the source (`Declaration`). */
export interface NarrativeDeclaration {
  title: string;
}

export interface StoryFrame extends Location {
  /** The function's name, as the stack's frames print it; null for a function with no name. */
  fn: string | null;
  /** The TypeScript stack only: the name the source-mapped frame prints, read where `fn` is null. */
  mappedFn?: string | null;
  /** Written by a stack that maps the running code back to the source, for a frame it could not map: `line` and
   *  `column` are then where the running code was, which no line of `file` holds. A hit's site so marked is placed
   *  by what its call says (`SourceIndex.realign`); a frame above it is drawn with no line. Omitted otherwise. */
  mapped?: false;
}

/** What a call is: a narrative step (`narrate`), the cause the steps that follow answer (`event`), the headline
 *  the steps that follow stand under (`section`), data that has come and that later steps name as needed
 *  (`arrival`), a site of a plan (`planned`, `built`). */
export type SiteKind = 'step' | 'event' | 'section' | 'arrival' | 'planned';
export const SITE_KINDS: readonly SiteKind[] = ['step', 'event', 'section', 'arrival', 'planned'];

export type TestPhase = 'setup' | 'call' | 'teardown';

export interface StoryHit {
  /** Stable identity of an explicitly named narrative step. */
  step?: string;
  kind: SiteKind;
  sentence: string;
  /** For a `planned` hit: its tag as the call wrote it, and its change; a `built` call's change is `built`. */
  planned?: Pick<PlannedSite, 'feature' | 'slug' | 'place' | 'change'>;
  /** The watch's value, made plain; `{ error }` when computing it threw. */
  watch: unknown;
  /** The call site: the first frame outside the calls' own file. */
  site: StoryFrame;
  /** The frames above it, nearest first, of the repository's own files. */
  stack: StoryFrame[];
  /** Omitted by collectors that record the test body alone. */
  phase?: TestPhase;
  /** Milliseconds since the phase began, or the test began when no phase is given. */
  atMs: number;
  /** For a planned hit whose site says what it should see: that, at this crossing, a key of the watch each. */
  expect?: unknown;
  /** The case of the test the hit was made in, by its name (`Story.cases`); omitted outside one. */
  case?: string;
}

/** One case a reproduction observed: what it saw, and what it should have seen, a key each. */
export interface ObservedCase {
  name: string;
  watch: unknown;
  expect: unknown;
}

/** A site that fired more often in one test than a story keeps. */
export interface CappedSite {
  file: string;
  line: number;
  phase?: TestPhase;
  /** Hits of the site recorded in `hits`. */
  kept: number;
  /** Hits counted and not recorded. */
  omitted: number;
}

/** A function of the source a test ran. */
export interface EnteredFunction {
  file: string;
  /** Its name, unique in its file. */
  fn: string;
  line: number;
  /** Its cognitive complexity, an inline callback's counted in the function it stands in. */
  complexity: number;
  /** One of the story's calls, a `planned` one and a `section` aside, stands in it. */
  tells?: true;
}

/** What one test crossed. A test that crosses no site has no story. */
export interface Story {
  file: string;
  test: string;
  narrative: NarrativeDeclaration | null;
  /** The test marked itself its narrative's reference case. */
  canonical: boolean;
  /** Grows with the run: a narrative's variants are told in this order. */
  order: number;
  /** Shown, never judged. `xfailed` for a failure the run expected. */
  state: string | undefined;
  durationMs: number | null;
  hits: StoryHit[];
  capped?: CappedSite[];
  /** The functions the test's body entered between its first call and its last, in the order it entered them, and
   *  those its calls stand in; one whose complexity is 0 is left out, and so is, in a journey, one that ran for the
   *  app's start alone. A stack that gives none has no page say what
   *  runs untold. */
  entered?: EnteredFunction[];
  /** The test is declared to fail today, for a bug its piece fixes: it has a story whatever it crossed. */
  reproduction?: boolean;
  /** How the test failed, of a failure the run expected too: the message, and where. */
  failure?: StoryFailure;
  /** The cases a reproduction named, in run order: those the bug shows in, and those that hold today. */
  cases?: ObservedCase[];
}

export interface StoryFailure {
  message: string;
  /** Null for a failure raised outside the repository's files. */
  file: string | null;
  line: number;
}

// ── 2. The source index ────────────────────────────────────────────────────────

/** What a planned site says of its place: `changed` (a `planned` on existing code), `removed`
 *  (`planned.remove`), `added` (the only body of a shell), `evidence` (a place a bug shows, which marks no
 *  change and goes with the fix), `built` (a `built` call: the place is code, and the call stands for it until
 *  the feature is archived). */
export type PlannedChange = 'changed' | 'removed' | 'added' | 'evidence' | 'built';
export const PLANNED_CHANGES: readonly PlannedChange[] = ['changed', 'removed', 'added', 'evidence', 'built'];

/** A `planned` site, as the source states it: its piece (`<feature>#<slug>`) and what kind of change it announces
 *  (`PlannedChange`). `signature` is a shell's declaration text up to its body. */
export interface PlannedSite {
  feature: string;
  slug: string;
  /** What changes at this place, in one clause, as written at the site; for evidence, what is seen there today. */
  sentence: string;
  change: PlannedChange;
  /** The place of the piece the site is, `<feature>#<slug>:<place>`: the id a `planned` site on code that stays
   *  gives itself, and the one a `built` site stands for. */
  place?: string;
  signature: string | null;
  /** What the place should see, as the site writes it: a literal, or an expression computed at each crossing.
   *  Its value at a crossing is the story's (`StoryHit.expect`). */
  expect?: string;
  /** The keys of the watch each crossing should see a value of its own for: the bug shows where two crossings
   *  of a test saw the same. */
  distinct?: string[];
  /** On a `changed` site alone: what the place does now, where the change replaces, removes or moves something
   *  its clause does not say. */
  today?: string;
}

/** The arrivals a step needs, by name, and how they lead to it, in one sentence: what no run records. */
export interface After {
  arrivals: string[];
  via: string;
}

/** A `narrate`, `event`, `section`, `arrival` or `planned` call, as the source holds it. */
export interface RawSite extends Location {
  /** Intended steps are source declarations only; promoted steps keep the same id. `removes` marks the
   *  declaration that takes a step off its narrative: it has no sentence. A change is a place of a plan
   *  (`<feature>#<piece>:<place>`) or a piece of one (`<feature>#<piece>`). */
  narration?: { id: string; planned: boolean; changes: string[]; removes?: true };
  /** Only on a step that names the arrivals it needs. */
  after?: After;
  /** Only on an arrival, and always there: its name, which one site of the source holds. */
  arrival?: string;
  kind: SiteKind;
  /** The function the call sits in, named as a frame of it would be. */
  fn: string;
  /** The call's sentence when it is a literal, else null. */
  sentence: string | null;
  /** True when the call declares a watch, even if it returns null or an empty value. Omitted otherwise. */
  hasWatch?: boolean;
  planned?: PlannedSite;
}

/** The source context for a symbol in a narrative sentence or a test description. */
export type SymbolContext = Location & { fn: string };

export type Resolution =
  | { linked: true; rule: 1 | '1b' | 2 | 3; at: Location }
  | { linked: false; reason: string };

/** What a test file says about a narrative it declares: the first paragraph of the comment above it, its first test. */
export interface Declaration {
  tags?: NarrativeTag[];
  /** The titles of the narratives it declares it rides on: their steps, where it crosses them, are told on their
   *  pages and folded on its own. */
  ridesOn?: string[];
  /** The journey whose cases tell it. They run the whole app: what it rides on is read off what they crossed
   *  (`deriveNarratives`), and it declares no ride. */
  journey?: { name: string; slug: string };
  /** The order its reference test declares; `plannedSteps`, on a written test, the whole order a plan leaves. */
  intended?: { steps: string[]; planned: boolean; test: string; plannedSteps?: string[] };
  summary: string;
  firstTest: string | null;
  line: number;
}

/** A function a site's function is referred to by, or calls. */
export interface Neighbour {
  file: string;
  line: number;
  fn: string;
  /** Whether that function holds a `narrate` call of its own. */
  narrated: boolean;
  /** How it is related when not by a direct reference: "via X" (it refers to X, which refers to the site's
   *  function), "handed as onChange by X" (X renders the site's component and passes it this function). */
  how?: string;
}

/** A place the source hands a function on for other code to call: a listener registered, a callback given to a
 *  timer, a handler set as a property. Read from the source, as a neighbour is: where a function is handed on at
 *  several places, no run says which of them led to a crossing. */
export interface Handing {
  /** The function's name; null for an inline callback that has none. An inline callback is handed on where it is written. */
  fn: string | null;
  /** How, in the stack's words, to read after the name: "handed to document.addEventListener('visibilitychange')",
   *  "handed as onClick to <button>", "set as beforeLoad in createRoute". */
  how: string;
  /** Where it is handed on. */
  file: string;
  line: number;
  /** The named function that hands it on; none at the top level of a file. */
  by?: Neighbour;
  /** The functions that refer to that one, where the handing is set up from, each with the lines it does so at,
   *  where the stack can tell them. */
  from: Array<Neighbour & { uses?: number[] }>;
}

/** The nearest named function a site sits in, and the code next to it. Candidates, not what a run observed. */
export interface Around {
  /** First and last line of the function. */
  range: [number, number];
  callers: Neighbour[];
  callees: Neighbour[];
}

/** Everything the tools ask the source. Each answer is read from the source as it stands. */
export interface SourceReader {
  /** The shape of a name this language declares, in whichever of its styles: a backticked token of that shape
   *  that resolves to nothing is what `--check` holds a sentence and a page of rules to. It is the stack's to
   *  say: words joined by an underscore are a function in Python and a database column in TypeScript. One
   *  lowercase word is shaped like any word, and is in no stack's shape. */
  looksDeclared: RegExp;
  /** The sites of a file, in source order. Throws for a file the stack does not read; refuses, with the file and
   *  the line, a `planned` call whose tag or sentence is no literal and a shell that throws anything but its tag. */
  sites(file: string): RawSite[];
  /** The product source files: where a `planned` call can stand and where a name is looked for. */
  sourceFiles(): string[];
  /** The source files that hold a site. */
  siteFiles(): string[];
  /** The test files that declare a narrative, found in the source: a cold start knows what to run. */
  narrativeTestFiles(): string[];
  /** Source declarations, including narratives whose reference test has not run yet. */
  narrativeDeclarations(): Array<Declaration & { file: string; title: string }>;
  /** The narrative `file` declares under `title`. Throws when it declares none. */
  declaration(file: string, title: string): Declaration;
  /** Where a name of a sentence is declared, seen from a site: an import of its file (rule 1), a local of the
   *  functions around the call, nearest first (1b), a top-level declaration of the file (2), one unique across
   *  the source (3). Otherwise the reason. */
  resolve(site: SymbolContext, name: string): Resolution;
  /** Rules 2 and 3 with no site: a top-level declaration in one of `files`, else one unique across the source. */
  resolveUnscoped(name: string, files: readonly string[]): Location | null;
  /** A declaration that is no top-level one (a local, a method, a field), in the files of `places`, nearest to one of them. */
  resolveNear(name: string, places: ReadonlyArray<{ file: string; line: number }>): Location | null;
  /** The first line where the site's own function uses the symbol declared at `at`, the call itself left out. */
  useSite(site: SymbolContext, name: string, at: Location): Location | null;
  /** The same for the function `fn` of `file`; null when the file holds no single function of that name. */
  useIn(file: string, fn: string, name: string, at: Location): Location | null;
  /** The source file a path names, or a basename when exactly one source file has it. */
  sourceFile(token: string): string | null;
  /** The function around a site; null when the site sits in no named function. */
  around(site: RawSite): Around | null;
  /** Optional. Where the source hands on the function that runs at a place, the innermost one that holds it, an
   *  inline callback included: what the tools ask of a frame no code of the source stands above, to say how
   *  the code was entered there (§ "The entry of a step" of `stack.md`). None for a function that is only ever
   *  called, and none where the place comes after a suspension of a named function (an `await`): it was then
   *  resumed, and who called it first no frame says. A stack that gives none has no entry told. */
  handed?(at: Location): Handing[];
  /** Optional, beside `handed`. Whether it says nothing of a place for that last reason: the function that runs
   *  there is one other code can name, and it waited before the place. The tools then look for what started it in
   *  the run. */
  resumed?(at: Location): boolean;
  /** Optional, beside `handed`. Whether code of the source calls the function that runs at a place: by its name,
   *  or by rendering it. A trace that ends at a function nothing calls cannot have been cut under a caller of it, so
   *  its entry can be told at the head of a longer chain. A stack that gives none has an entry told only for a
   *  function that stood alone. */
  called?(at: Location): boolean;
  /** Optional. The named functions of `file`, each with the line its name is on and its last line; none for a
   *  file the stack does not read. What a place of a plan is once it is code, and what a change is in: a stack
   *  that gives none has its places and its changes read by their file. With `text`, the functions of that
   *  text and not of the file as it stands: the file as the commit of an approval held it, which is where the
   *  lines a lot took off are read. */
  functions?(file: string, text?: string): Array<{ fn: string; line: number; endLine: number }>;
  /** A reader of the source as it is now, reusing what it can of this one (a live page re-renders at each save). */
  fresh(): SourceReader;
}

/**
 * The source index as a document: what a stack that does not run in Node prints, and `json-source.ts` answers
 * `SourceReader` from. Tables, by file; the stack fills them as far as its parser can tell, by name where it
 * has no identities.
 */
export interface SourceIndexDocument {
  /** The shape of a name the language declares (`SourceReader.looksDeclared`), as the source of a regular
   *  expression both the stack's language and JavaScript read the same. */
  looksDeclared: string;
  /** Every narrative a test file declares. */
  narratives: Array<Declaration & { file: string; title: string }>;
  /** Every file of the source folders, and every test file that declares a narrative or holds a site. */
  files: Record<string, SourceFileIndex>;
}

export interface SourceFileIndex {
  /** The `narrate`, `event`, `section`, `arrival` and `planned` calls, in source order. A `planned` one says its piece and
   *  its change, an `arrival` its name. */
  sites: Array<{
    narration?: RawSite['narration'];
    after?: After;
    arrival?: string;
    kind: SiteKind;
    line: number;
    column: number;
    fn: string;
    sentence: string | null;
    hasWatch?: boolean;
    planned?: { feature: string; slug: string; place?: string; change: PlannedChange; signature: string | null; expect?: string; distinct?: string[]; today?: string };
  }>;
  /** Every named function, with the line its name is on and its last line. A site, a local or a use belongs to
   *  the functions whose lines hold it, the innermost first. */
  functions: Array<{ fn: string; line: number; column: number; endLine: number }>;
  /** The top-level declarations. */
  declarations: Array<{ name: string; line: number; column: number }>;
  /** A name the file imports, with where it is declared. */
  imports: Array<{ name: string; at: Location }>;
  /** Every declaration that is no top-level one: a parameter, a variable, an inner function, a method, a field. */
  locals: Array<{ name: string; line: number; column: number }>;
  /** A reference to a name declared in the source, with that declaration. What stands inside a `narrate`,
   *  `event`, `arrival` or `planned` call is left out (a watch is documentation, not use), and so is a reference the stack
   *  cannot place. Callers and callees are read from these. */
  uses: Array<{ name: string; line: number; column: number; at: Location }>;
}

/** What a stack's module exports under `stack` (`comprehension.config.json` names the module). */
export interface Stack {
  /** A reader of the source as it stands. */
  openSource(): SourceReader;
  titles: TitleReader;
  /** Optional. One file's text with what the archive of `feature` takes off it: each `built` call of the
   *  feature with the import it leaves unused, the tag and the `[rule]` of each test titled
   *  `<feature>#<slug>: <title> [<rule>]`, and each planned screen of a journey that names the feature, a changed one or a new one. A file
   *  the stack does not read comes back as it is. It refuses, with the file and the line, a `built` call that
   *  cannot go without changing the code around it. A stack that gives none has them taken off by hand. */
  strip?(file: string, text: string, feature: string): Stripped;
  /** Optional. The elements of a screen's source that carry an address a plan can name (`review.controls` of the
   *  configuration); null for a file that is not the stack's to read, which is then read as HTML. */
  controls?(file: string, text: string): ScreenControl[] | null;
}

/** An element of a screen, as its source writes it. */
export interface ScreenControl {
  /** What `ui:<id>` can name it by. */
  ids: string[];
  /** What `action:<name>` can name it by. */
  action?: string;
  /** The one label it always shows; null when it shows none, or one the source does not settle. */
  label: string | null;
  /** Every text the source writes in it, for a label that varies: the configuration's `name` picks one. */
  texts: string[];
  /** Where its opening tag starts, from 1. */
  line: number;
  column: number;
}

/** A file as the archive leaves it, and what was taken off, by the line it stood at. */
export interface Stripped {
  text: string;
  taken: Array<{ line: number; kind: 'built' | 'title' | 'screen'; was: string }>;
}

// ── 3. Test titles ─────────────────────────────────────────────────────────────

/** A slug, as the source of a pattern: kebab-case. */
export const KEBAB = '[a-z0-9]+(?:-[a-z0-9]+)*';

/** The rule a test of a plan claims, at the end of its title: ` [<rule-slug>]`. Who reads a title (`parseTodoTitle`
 *  of plan.ts) and who takes its marks off at the archive (a stack's strip) read it with this one pattern. A
 *  bracket that holds anything else is the title's own words for both, so the strip would leave it: the check
 *  refuses a title of a plan that ends with one (`findings` of plan.ts). */
export const RULE_SUFFIX = new RegExp(`\\s*\\[(${KEBAB})\\]$`);

export interface TestTitle {
  title: string;
  line: number;
  column: number;
  /** Declared with no body: a test to write. */
  planned: boolean;
  /** The journey a written, titled case belongs to. */
  journey?: string;
  /** Written, and declared to fail today for a bug its piece fixes. */
  reproduction?: boolean;
  /** A short hash of a written test's own lines, its declaration left out: the same once a reproduction is
   *  declared a test like another. What an approval holds of a reproduction (`PlanTodo.body`). */
  body?: string;
  /** What such a test rests on in its own file, each by its name and a short hash of its lines: a fixture it
   *  asks for, a function it calls, a constant it reads. An approval holds them beside `body`. */
  helpers?: Array<{ name: string; hash: string }>;
}

/** A case a feature will add to a journey, declared in a journey test. */
export interface JourneyCaseDeclaration extends Location {
  feature: string;
  journey: string;
  screen: string;
  title: string;
}

/** A screen a journey test declares: one its cases reach, or one a feature will add. */
export interface JourneyScreen {
  id: string;
  /** Where the first case that reaches it says so, or where the feature declares it. */
  line: number;
  /** How many cases' calls name it; 0 for a screen still planned. */
  visits: number;
  /** The feature that will add it, while no case reaches it. */
  plannedBy?: string;
}

/** A journey as its test declares it, whether or not it has run. */
export interface JourneyDeclaration extends Location {
  name: string;
  /** The name of its folder and of its page: a screen's address is `<slug>#<id>`. */
  slug: string;
  who?: string;
  wants?: string;
  /** In the order the file first names them. */
  screens: JourneyScreen[];
}

/** What a declaration opens: a test, a group of tests or another declaration. */
export interface Stand {
  line: number;
  /** The declaration line when decorators precede it; comments may occur anywhere in that header. */
  definitionLine?: number;
  /** What the pages print: `it "<title>"`, a declared name. */
  label: string;
  /** The test's title, when the line opens one test. */
  test: string | null;
}

/** One file's text, read for its tests. */
export interface TestFile {
  /** Every test, in file order. */
  tests: TestTitle[];
  stands: Stand[];
  journeyCases: JourneyCaseDeclaration[];
  /** The journeys the file declares, with their screens. Optional: without it `map journeys` lists none, and a plan
   *  cannot link a screen. */
  journeys?: JourneyDeclaration[];
}

/** Asked for a file's text, not for the checkout: the lot check reads a test file on both sides of a commit. */
export interface TitleReader {
  read(file: string, text: string): TestFile;
  /** Optional. The files about to be read, at once: a reader that costs a process answers them in one. */
  prime?(files: ReadonlyArray<{ file: string; text: string }>): void;
}

// ── 4. A journey run ───────────────────────────────────────────────────────────

/** A control of a screen, as the page and the accessibility tree have it. */
export interface Control {
  /** Its index among the screen's controls. */
  i: number;
  tag: string;
  /** The element's own text, trimmed. */
  text: string;
  title: string | null;
  ariaLabel: string | null;
  /** A field's placeholder: a name that is this alone is gone once the field is filled. */
  placeholder?: string | null;
  testId: string | null;
  disabled: boolean;
  /** Inside an open dialog. */
  inDialog: boolean;
  /** Not a control for the accessibility tree: an element that only looks clickable. */
  pointerOnly: boolean;
  /** As the accessibility tree has it; null when the element is no control there. */
  role: string | null;
  name: string | null;
}

/** A call a server step answered during a journey. */
export interface ServerCall {
  name: string;
  does: string;
  method: string;
  /** Path and query, as the app asked. */
  path: string;
  /** The request's JSON body, when it had one. */
  sent: unknown;
  status: number;
  /** The answer's body, when the step gave one. */
  answered: unknown;
  /** The test that owns what the real server does here. */
  truth: string;
  /** What the call is part of whatever screen the user is on, "the app's start": a page counts such calls apart from what the action asked for. */
  partOf?: string;
}

export interface StorySite { file: string; line: number; fn: string | null }

/** What led to a screen. */
export interface Cause {
  /** `open`: the case opened the app at a URL. `action`: the learner did something. `time`: the case let a paused clock run.
   *  `page`: the page went on by itself after the screen before, on an answer it had been waiting for, say. */
  kind: 'open' | 'action' | 'time' | 'page';
  url: string;
  /** For `time`: how long, and what that wait is to the learner. */
  elapsed?: { ms: number; why: string };
  /** DOM event type, for an action. */
  type?: string;
  key?: string | null;
  /** The control it landed on, as the previous screen listed it (index into that screen's controls); null when the element was not there at that screen. */
  control?: number | null;
  /** Fallback naming, read off the element at the moment of the action. */
  on?: { tag: string; text: string; title: string | null; ariaLabel: string | null };
  /** `event(…)` calls the action fired, in order. */
  events: Array<{ sentence: string; site: StorySite; watch: unknown }>;
  /** `narrate(…)` sites crossed after it, distinct, in first-hit order. */
  steps: Array<{ sentence: string; site: StorySite; count: number }>;
  /** URLs the frame navigated to after it (same-document included). */
  navigations: string[];
  /** The named server steps it reached, in the order the stubs answered them. */
  server: ServerCall[];
}

export interface ScreenRecord {
  id: string;
  why: string;
  /** The line of the case's `screen(…)` call. */
  line: number;
  url: string;
  /** A planned change of this screen: the feature and its mockup fragment (repo-relative), which carries the screen's address. */
  planned?: { feature: string; mockup: string; what: string };
  /** Relative to the journey folder. Absent on a return whose DOM is the first visit's. */
  capture: string | null;
  css: string;
  sha: string;
  bytes: number;
  counts: Record<string, number>;
  /** Index of the earlier screen of this case with the same id, when this is a return. */
  returnsTo: number | null;
  /** The DOM is the first visit's, focus and scroll offsets apart. */
  identicalToFirstVisit: boolean | null;
  movedSinceFirstVisit: { focus: boolean; scroll: boolean } | null;
  controls: Control[];
  /** What happened between the previous screen (or the seed) and this one. */
  before: Cause[];
}

/** A case a feature will add to the journey. */
export interface PlannedCase { feature: string; screen: string; title: string; line: number }

/** A screen a feature will add to the journey, which no case reaches yet: the screen it is reached `from`, what the
 *  user does there (`by`, as the rest of "The user …"), what the new screen is and its mockup fragment (repo-relative). */
export interface NewScreen { feature: string; screen: string; from: string; by: string; what: string; mockup: string; line: number }

/** One case of a journey, as its run wrote it. */
export interface JourneyCase {
  journey: { name: string; slug: string; who: string; wants: string; now: string; file: string; todos: PlannedCase[]; /** Left out by a run older than the declaration. */ newScreens?: NewScreen[]; viewport?: { width: number; height: number } };
  title: string;
  slug: string;
  line: number;
  status: string | undefined;
  narrate: string;
  screens: ScreenRecord[];
  /** Actions after the last screen. */
  after: Cause[];
}

// ── Beside the stack: a project's own hook ─────────────────────────────────────

/** What a proposed migration does to the database, drawn for a plan page. A project that has a way to show it
 *  names a module exporting this (`planDiff` of the configuration); the pages do without otherwise. */
export interface PlanDiff {
  /** The diff for one change's SQL, as a fragment of the page at `page` with its stylesheet: what it adds to the
   *  state `earlier` leave, the SQL of the feature's files before it, in order. `infidelity` lists where the copy
   *  it was drawn on reads differently from the real database. Throws when any of the SQL fails. */
  draw(sql: string, page: string, earlier: readonly string[]): Promise<{ html: string; css: string; infidelity: string[] }>;
  /** Whether an error of `draw` says the database could not be reached, and not that the SQL is wrong. */
  isUnreachable(error: unknown): boolean;
  /** What to run when the database could not be reached. */
  remedy: string;
}
