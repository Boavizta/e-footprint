/**
 * plan.ts — a feature's plan as data: the model `comprehension_harness/render.ts` draws as
 * `specs/comprehension_harness/plans/<feature>.html`, and the pure parts that build it (no source reader, no disk, no story file:
 * `comprehension_harness/tests/plan.test.ts` builds its inputs by hand).
 *
 * A plan is never written as a list. A piece is a slug, `<feature>#<slug>`, and every site tagged with it:
 *
 *  - a `planned('<feature>#<slug>', '<sentence>')` call on existing code, a
 *    `planned.remove(…)`, or the only body of an empty shell — read from the source by the stack's reader; `render.ts`
 *    reads from the stories which canonical story crosses each call, and when (`PlanSite`);
 *  - a test to write titled `<feature>#<slug>: <title> [rule-slug]` (a test declared with no body) in a test file of
 *    any tier (`scanTodos`). The tier is where the file stands: `narrative` in a folder of narrative tests,
 *    `server` for a test of the real server a server step names as its truth, `unit` otherwise (`Layout.tierOf`);
 *  - a comment that opens with the word `@planned` and the tag, where there is no runtime line — a type, the
 *    database's schema, a SQL file, a doc made stale (`scanPlannedComments`). The comment syntax is the file's own:
 *    `//` and block comments in TypeScript and CSS, `--` in SQL, an HTML comment in markdown and HTML, `#`
 *    elsewhere. A mention of the word in prose or in a string is not a comment and is not a site. A comment
 *    that announces code no shell can (a hook found by its name, an override, code in a file the stack reads
 *    no call in) names its place as a call does, `@planned <feature>#<slug>:<place>`, and is then held to its
 *    `built` call as a call's place is. In a file the stack reads no call in, a script of another language or
 *    a stylesheet, what stands for the built place is a comment, `@built <feature>#<slug>:<place>`
 *    (`scanBuiltComments`).
 *
 * Each fact has one home. A site says what changes at its place, in one clause. A test title says the behaviour
 * and its case. `specs/features/<feature>/plan.md` holds the rest: a title, a lead, then one `## #slug` section
 * per piece — its statement (the first paragraph), its reason (what follows), at most one paragraph opening
 * `To confirm:` for a point the reviewer must answer, its proposal in bold, a paragraph opening `Confirmed:` for
 * each proposal the reviewer accepted, which is no part of the reason, and any paragraph opening `Note:`
 * for something the piece was built with that no line of the plan says and what follows stands on, its
 * point in bold: it is read, kept, and asks no answer. A section with any other title is a
 * decision across pieces; it names the pieces it concerns as `#slug`, and each piece lists the sections naming it.
 * `BUDGET` caps each piece in words, and `findings` fails what is over.
 *
 * The pieces are told in run order (`assemblePlans`): grouped by narrative, product narratives first, each piece
 * under the first narrative whose canonical story crosses one of its `planned` calls, in the order that story
 * first crosses them. Then the pieces whose calls no canonical story crosses (a shell is one), then the pieces
 * with no runtime line, both in file order.
 *
 * Ownership: each rule of `spec.md` § "Behavioral requirements" opens with a slug, and the one test that owns it
 * ends its title with `[slug]`, unless an `@planned.remove` comment stands on it: the planned case that holds it
 * instead owns the rule. `findings` fails a `[slug]` that names no rule and a rule with two owners; a
 * rule with no owner is listed. A rule the plan gives no test is waived in `plan.md` § "Rules no test holds",
 * with the reason; it then has no owner, and a rule with both fails.
 */
import { sluggedItems, type Intent, type MdBlock, type MdSection } from './intent-md';
import type { Layout, Tier } from './layout';
import { KEBAB, RULE_SUFFIX, type NarrativeTag, type PlannedChange, type Stand, type ObservedCase, type StoryFailure, type Stripped, type TestFile, type TestTitle, type TitleReader } from './stack';

/** The piece of a plan a site belongs to: `<feature>#<slug>`, both kebab-case. */
export interface PlannedTag {
  /** The folder under `specs/features/`. */
  feature: string;
  /** The piece's name, unique per feature; every site tagged with it is one piece. */
  slug: string;
}

interface At {
  /** Relative to the repository root. */
  file: string;
  line: number;
  column: number;
}

/** A `planned` call, as the source states it and as the run saw it. */
export interface PlanSite extends PlannedTag, At {
  /** Unique per call: `planned:<feature>#<slug>@<file>:<line>`. */
  id: string;
  /** The function the call sits in. */
  fn: string;
  /** `changed`: on existing code. `removed`: `planned.remove`. `added`: the only body of a shell. `evidence`:
   *  `planned.evidence`, a place the bug the piece fixes shows today, which marks no change and goes with the fix. */
  change: PlannedChange;
  /** The place's id within its piece: written in a `planned` call's tag, kept by the approval beside the
   *  place's line (`PlanPiece.ids`), and carried by the `built` call that stands for it once it is code. */
  place?: string;
  /** What changes at this place, in one clause (`BUDGET.clause`). The reason is `plan.md`'s, the cases the
   *  test titles'; the `narrate` sentence is written when the piece is implemented. For evidence, what is seen
   *  at this place today. */
  sentence: string;
  /** What the place should see, as the site writes it: a literal, or an expression computed at each crossing;
   *  null when it states none. */
  expect: string | null;
  /** The keys of the watch each crossing should see a value of its own for; empty when the site names none. */
  distinct: string[];
  /** What a changed place does now, where the change replaces, removes or moves something its clause does not
   *  say (`BUDGET.today`). Context for the reader and no promise: no line of the approval holds it. */
  today?: string;
  /** What each reproduction that crosses the call saw there: the watch of each crossing, in run order, beside
   *  what that crossing should have seen, and `at`, the position of the first among the story's hits. */
  seenBy: Array<{ file: string; test: string; at: number; crossings: Crossing[] }>;
  /** A shell's declaration text up to its body; null otherwise. */
  signature: string | null;
  /** The narratives whose canonical story crosses the call. `at` is the position of the first crossing among
   *  the story's hits; `step` the canonical step the change lands in (its number and label), null when none
   *  could be told. `how` says how it was told: `in`, the call sits in the step's own function; `via`, in a
   *  helper the step's sentence names or that the step's function called; `after`, in code that ran right after
   *  the step with no call between them the run could see (a child component, an awaited helper). */
  crossedBy: Array<{ narrative: string; at: number; step: { n: number; label: string; how: 'in' | 'via' | 'after' } | null }>;
  /** Every test that reaches the call, by file, with the titles: what the tasks stage reads before it plans a
   *  unit test, so that no case is written twice and a case a narrative now holds is deleted. */
  reachedBy: Array<{ file: string; tests: number; titles: string[] }>;
}

/** One crossing of a site by a reproduction: what its watch gave, and what the site says it should have. */
export interface Crossing {
  watch: unknown;
  /** A key of the watch each; null when the site states nothing, or nothing a run could compute. */
  expect: unknown;
  /** The case of the reproduction it was crossed in, by its name (`ObservedCase`); omitted outside one. */
  case?: string;
}

/** A `@planned` comment: a site with no runtime line. */
export interface StaticSite extends PlannedTag, At {
  /** The place's id within its piece, where the comment announces code and its tag names one
   *  (`<feature>#<slug>:<place>`): kept by the approval and carried by the `built` call, as a call's is
   *  (`PlanSite.place`). A comment with none announces nothing a `built` call stands for. */
  place?: string;
  /** What follows the tag, with the comment lines that continue it. */
  text: string;
  /** `@planned.remove`: what stands under the comment goes — an existing test a planned case now holds, a type.
   *  The text says what holds it instead. */
  removes: boolean;
  /** What the comment stands on, read off the first line of code under it: the name a declaration gives
   *  (`ruleBounds`), or the title of a test (`it "a tap moves the figure"`). Null when that line is
   *  neither, when a blank line parts them, and in a file the stack's title reader does not read. So a reader finds
   *  a comment site by the name of what it changes, and a removal says which test goes. */
  on: string | null;
}

export type { Tier };
export const TIERS: readonly Tier[] = ['narrative', 'server', 'unit'];

/** A test titled `<feature>#<slug>: <title> [rule]`: to write, or written with its tag kept. */
export interface PlanTodo extends PlannedTag, At {
  /** The title with the tag and the rule suffix taken off. */
  title: string;
  /** The rule of `spec.md` the test owns, as its title's `[slug]` suffix claims; null when it claims none. */
  rule: string | null;
  tier: Tier;
  /** False for a test to write, declared with no body. True for a test that exists and kept its tag — an implemented
   *  piece's test keeps `<feature>#<slug>: … [rule]` in its title until the feature is archived, so a rule's
   *  owner can still be read once nothing is planned any more. */
  written: boolean;
  /** Written, and declared to fail today for the bug its piece fixes (`TestTitle.reproduction`). The piece is
   *  not built while one stands: the fix turns it into a test like another, under the same title. */
  reproduction: boolean;
  /** What a reproduction's last run said: its state, how it failed, and the cases it named. Null for any other test, and for a
   *  reproduction no run has told yet. */
  run: { state: string | undefined; failure: StoryFailure | null; cases?: ObservedCase[] } | null;
  /** The test as written, hashed by the stack (`TestTitle.body`); null for a test to write, and where the stack
   *  gives none. What the approval holds of a reproduction: the fix makes it pass, and does not edit it. */
  body: string | null;
  /** What the test rests on in its own file, each hashed by the stack (`TestTitle.helpers`): held by the
   *  approval beside `body`, since a fixture changed under a reproduction changes what it runs on. */
  helpers?: Array<{ name: string; hash: string }>;
}

/** A test of a plan that is still owed: one to write, or a reproduction that still fails. */
export const isOpenTest = (t: Pick<PlanTodo, 'written' | 'reproduction'>) => !t.written || t.reproduction;

/** Whether a story is that of a tagged test: the same file, and its title, with the case pytest or vitest adds
 *  to a parametrized test after it. */
export const isStoryOf = (t: PlanTodo, story: { file: string; test: string }) => story.file === t.file && story.test.startsWith(`${t.feature}#${t.slug}: ${t.title}`);

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const record = (x: unknown): Record<string, unknown> | null => (x !== null && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : null);

/** The keys of a crossing whose watched value is not the one it should have; every expected key for a watch
 *  that is no object, none where nothing is expected. */
export function unexpected({ watch, expect }: Pick<Crossing, 'watch' | 'expect'>): string[] {
  const should = record(expect);
  const seen = record(watch) ?? {};
  return should === null ? [] : Object.keys(should).filter((key) => !(key in seen) || !same(seen[key], should[key]));
}

/** The crossings of one test that saw the same values for the keys a site says are each crossing's own, by
 *  group of two or more. A crossing whose watch lacks one of the keys is in no group. */
export function shared(distinct: string[], crossings: Crossing[]): Crossing[][] {
  const groups = new Map<string, Crossing[]>();
  for (const crossing of distinct.length ? crossings : []) {
    const seen = record(crossing.watch);
    if (seen === null || distinct.some((key) => !(key in seen))) continue;
    const flat = JSON.stringify(distinct.map((key) => seen[key]));
    groups.set(flat, [...(groups.get(flat) ?? []), crossing]);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

/** Whether a reproduction saw at a site a value the site does not expect, or one value at two crossings that
 *  should each have their own: the bug shows there. */
export const showsTheBug = (site: Pick<PlanSite, 'seenBy' | 'distinct'>) => site.seenBy.some((s) => s.crossings.some((c) => unexpected(c).length > 0) || shared(site.distinct, s.crossings).length > 0);

/**
 * What one reproduction told of a bug when the plan was approved, kept in the approval: once the piece is built
 * its evidence is gone from the source and the test passes, so no run can tell it again. The places of the
 * piece the test crossed, in run order, with what it saw at each, then how it failed.
 */
export interface FrozenChain {
  /** The test, by what its fix does not move: its file and its title (`reproductionKeyOf`). */
  file: string;
  title: string;
  failure: StoryFailure | null;
  /** The cases the test named; omitted when it named none. */
  cases?: ObservedCase[];
  crossed: Array<Pick<PlanSite, 'change' | 'file' | 'fn' | 'sentence' | 'expect' | 'distinct'> & { crossings: Crossing[] }>;
}

/** The places of a piece one of its reproductions crossed, in run order, with what it saw at each. */
export function placesCrossed(piece: Pick<PlanPiece, 'sites'>, t: PlanTodo): Array<{ site: PlanSite; seen: PlanSite['seenBy'][number] }> {
  return piece.sites.flatMap((site) => site.seenBy.filter((s) => isStoryOf(t, s)).map((seen) => ({ site, seen }))).sort((a, b) => a.seen.at - b.seen.at);
}

/**
 * Of the places a reproduction crossed, those that show the bug: the evidence, and a place the fix changes where
 * what was seen is what tells the bug, because it says what it should see or because the reproduction crossed no
 * evidence. The others are the fix's alone: the test runs through them and shows nothing wrong there.
 */
export function placesOfTheBug<T>(crossed: T[], of: (x: T) => Pick<PlanSite, 'change' | 'expect' | 'distinct'> & { crossings: Crossing[] }): T[] {
  const told = crossed.some((x) => of(x).change === 'evidence');
  return crossed.filter((x) => {
    const { change, expect, distinct, crossings } = of(x);
    return change === 'evidence' || expect !== null || distinct.length > 0 || (!told && crossings.some((c) => (c.watch ?? null) !== null));
  });
}

/** Whether a frozen chain is that of a test. */
export const isChainOf = (chain: Pick<FrozenChain, 'file' | 'title'>, t: Pick<PlanTodo, 'file' | 'title'>) => chain.file === t.file && chain.title === t.title;

/**
 * What an approval keeps of a piece's bug: the chain of each reproduction a run has told, as it stands, then
 * the chains an earlier approval froze for the tests that are no reproduction any more — a piece built between
 * two approvals keeps what it was approved on. A reproduction no run has told freezes nothing.
 */
export function chainsToFreeze(piece: Pick<PlanPiece, 'sites' | 'todos' | 'frozen'>): FrozenChain[] {
  const failing = piece.todos.filter((t) => t.reproduction);
  const told = failing.filter((t) => t.run !== null).map((t): FrozenChain => ({
    file: t.file, title: t.title, failure: t.run!.failure, ...(t.run!.cases ? { cases: t.run!.cases } : {}),
    crossed: placesCrossed(piece, t).map(({ site, seen }) => ({ change: site.change, file: site.file, fn: site.fn, sentence: site.sentence, expect: site.expect, distinct: site.distinct, crossings: seen.crossings })),
  }));
  return [...told, ...piece.frozen.filter((chain) => !failing.some((t) => isChainOf(chain, t)))];
}

/** The chains of a piece's bug that only the approval can still tell: those of tests that are no reproduction
 *  any more. */
export const fixedChains = (piece: Pick<PlanPiece, 'todos' | 'frozen'>) => piece.frozen.filter((chain) => !piece.todos.some((t) => t.reproduction && isChainOf(chain, t)));

/** A terminal's control sequence, and one the cap of a failure's message cut short. */
const TERMINAL_SEQUENCE = /\x1b(?:\[[0-?]*[ -/]*[@-~]?)?/g;
/** A chain as an approval holds it, its failure as text. A story's failure holds no colour of its run
 *  (`stack.md` § 1), and an approval given on one that did is never rewritten: it is read without them. */
const chainAsText = (chain: FrozenChain): FrozenChain => (chain.failure ? { ...chain, failure: { ...chain.failure, message: chain.failure.message.replace(TERMINAL_SEQUENCE, '') } } : chain);

/** Evidence that went was no place to build: it is not counted as one, and never taken back. */
export const isBuiltPlace = (line: string) => !line.startsWith('evidence ');

/**
 * Where one place of a piece landed when the plan was approved, kept in the approval: once the place is code no
 * story crosses a `planned` call there, so no run can tell it again. The place by its line as approved
 * (`siteLineOf`), then each narrative whose reference case crossed it, with the step the change landed in;
 * null where no step could be told. The step is kept by its label and its sentence: building the piece often
 * gives its function one more step, which moves the ordinal of a label, and the sentence finds the step again.
 */
export interface FrozenLanding {
  line: string;
  crossedBy: Array<{ narrative: string; step: { label: string; sentence: string; how: 'in' | 'via' | 'after' } | null }>;
}

/** A narrative's steps as a plan reads them: the lines (`<label> — <sentence>`), and the function each stands in. */
type NarrativeSteps = { title: string; steps?: string[]; stepPlaces?: Array<{ file: string; fn: string }> };

const STEP_SEP = ' — ';
const labelOfStep = (line: string) => line.slice(0, line.indexOf(STEP_SEP));
const sentenceOfStep = (line: string) => line.slice(line.indexOf(STEP_SEP) + STEP_SEP.length);

/**
 * What an approval keeps of where a piece lands: each place a narrative crosses, as it stands, then what an
 * earlier approval froze for the places that are code now — a piece built between two approvals keeps where
 * it was approved to land.
 */
export function landingsToFreeze(piece: Pick<PlanPiece, 'slug' | 'sites' | 'built' | 'landed'>, narratives: NarrativeSteps[]): FrozenLanding[] {
  const sentenceOf = (narrative: string, label: string) => {
    const line = narratives.find((n) => n.title === narrative)?.steps?.find((step) => labelOfStep(step) === label);
    if (line === undefined) throw new Error(`landingsToFreeze: #${piece.slug} lands in the step "${label}" of "${narrative}", and the narratives read hold no such step`);
    return sentenceOfStep(line);
  };
  const live = piece.sites.filter((site) => site.crossedBy.length > 0).map((site): FrozenLanding => ({
    line: siteLineOf(site),
    crossedBy: site.crossedBy.map((c) => ({ narrative: c.narrative, step: c.step ? { label: c.step.label, sentence: sentenceOf(c.narrative, c.step.label), how: c.step.how } : null })),
  }));
  return [...live, ...piece.landed.filter((l) => piece.built.sites.includes(l.line) && !live.some((x) => x.line === l.line))];
}

/** The `built` call that stands for a built place of a piece, the place by its line as approved; undefined
 *  when the place has no id, or no call names it. */
export function markOf(piece: Pick<PlanPiece, 'marks' | 'ids'>, line: string): PlanSite | undefined {
  const id = Object.keys(piece.ids).find((place) => piece.ids[place] === line);
  return id === undefined ? undefined : piece.marks.find((mark) => mark.place === id);
}

/** A planned place as the line the approval holds of it: a call's, or a comment's. */
const placeLineOf = (x: PlanSite | StaticSite) => ('sentence' in x ? siteLineOf(x) : commentLineOf(x));

/** The file of a comment, read off its line as approved: `changes <file> — <text>`. */
const fileOfComment = (line: string) => /^\S+ (\S+) — /.exec(line)?.[1] ?? '';

/** Whether a line the approval holds is code now: a call's, or a comment's. */
/** The line the approval holds of a place it announced in a comment and that a `planned` call announces now, under
 *  the same id, in the same file and in the same words; null for any other place. Nothing planned moved. */
const commentMadeACall = (site: PlanSite, ids: Record<string, string>): string | null => {
  const line = `changes ${site.file} — ${site.sentence}`;
  return site.change === 'changed' && site.place !== undefined && ids[site.place] === line && siteLineOf(site) === `changed ${site.file} in ${site.fn} — ${site.sentence}` ? line : null;
};
const isBuilt = (piece: Pick<PlanPiece, 'built'>, line: string) => piece.built.sites.includes(line) || piece.built.comments.includes(line);

/** What an approval keeps of a piece's place ids: those the planned places give themselves, calls and comments,
 *  as they stand, and those an earlier approval kept for the places that are code now. */
export function idsToKeep(piece: Pick<PlanPiece, 'sites' | 'statics' | 'built' | 'ids'>): Record<string, string> {
  const built = Object.entries(piece.ids).filter(([, line]) => isBuilt(piece, line));
  const planned = [...piece.sites, ...piece.statics].flatMap((x) => (x.place === undefined ? [] : [[x.place, placeLineOf(x)] as const]));
  return Object.fromEntries([...built, ...planned]);
}

/** Whether a site is a place that becomes code, so one that names itself: a change on code that stays, or a
 *  new function. A function that goes and a place a bug shows keep no call. */
export const takesAnId = (site: Pick<PlanSite, 'change'>) => site.change === 'changed' || site.change === 'added';

/** A built place, read off its line as approved: `<change> <file> in <function> — <clause>`. Null for a line
 *  of another form. What the line holds after the clause (`siteLineOf`) is no part of the place: its `planned`
 *  call expected it of a watch that went with the call, and the frozen chain tells it against what was seen. */
export function builtPlaceOf(line: string): { change: 'changed' | 'added' | 'removed'; file: string; fn: string; clause: string } | null {
  const m = /^(changed|added|removed) (\S+) in (\S+) — (.*?)(?: ⇒ .*)?$/.exec(line);
  return m ? { change: m[1] as 'changed' | 'added' | 'removed', file: m[2], fn: m[3], clause: m[4] } : null;
}

/** The function a step's label names: the label with the ordinal a function of several steps adds taken off. */
const fnOfLabel = (label: string) => label.replace(/#\d+$/, '');

const wordsOf = (text: string) => new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
/** How much two sentences share: the words of both over the words of either. */
function likeness(a: string, b: string): number {
  const [x, y] = [wordsOf(a), wordsOf(b)];
  const both = [...x].filter((w) => y.has(w)).length;
  return both / (x.size + y.size - both || 1);
}

/**
 * The step a frozen one is today, among a narrative's steps: the step of its function that tells the same
 * sentence, whatever its ordinal became; else the function's only step; else, the sentence reworded in a
 * function of several steps, the one whose sentence is closest, with `among` the number it was chosen from.
 * Null when the function tells no step any more.
 */
function stepNow(steps: string[], frozen: { label: string; sentence: string }): { step: number; among: number } | null {
  const ofFn = steps.flatMap((line, at) => (fnOfLabel(labelOfStep(line)) === fnOfLabel(frozen.label) ? [at] : []));
  if (ofFn.length === 0) return null;
  const same = ofFn.find((at) => sentenceOfStep(steps[at]) === frozen.sentence);
  if (same !== undefined) return { step: same, among: 1 };
  if (ofFn.length === 1) return { step: ofFn[0], among: 1 };
  const closest = ofFn.reduce((best, at) => (likeness(sentenceOfStep(steps[at]), frozen.sentence) > likeness(sentenceOfStep(steps[best]), frozen.sentence) ? at : best));
  return { step: closest, among: ofFn.length };
}

/**
 * Where a piece's built places land in the narratives today, so that a place that is code is still drawn on its
 * flow. The first of these that tells:
 *  - a story crossed its `built` call: the step it lands in, as for a `planned` call, and for certain;
 *  - the approval froze it: the step that one is today (`stepNow`);
 *  - its own function tells a step now, the first of them: an implemented piece holds a `narrate` where it held
 *    a `planned`;
 *  - a step's sentence names its function in backticks.
 * A place none tells is in no flow.
 */
export function builtLandings(piece: Pick<PlanPiece, 'built' | 'landed' | 'marks' | 'ids'>, narratives: NarrativeSteps[]): BuiltLanding[] {
  const out: BuiltLanding[] = [];
  for (const line of piece.built.sites.filter(isBuiltPlace)) {
    const place = builtPlaceOf(line);
    if (!place) continue;
    const before = out.length;
    for (const c of markOf(piece, line)?.crossedBy ?? []) {
      const step = c.step ? (narratives.find((n) => n.title === c.narrative)?.steps ?? []).findIndex((text) => labelOfStep(text) === c.step!.label) : -1;
      if (step >= 0) out.push({ line, narrative: c.narrative, step, how: c.step!.how, by: 'call', among: 1 });
    }
    if (out.length > before) continue;
    for (const c of piece.landed.find((l) => l.line === line)?.crossedBy ?? []) {
      const now = c.step ? stepNow(narratives.find((n) => n.title === c.narrative)?.steps ?? [], c.step) : null;
      if (now) out.push({ line, narrative: c.narrative, step: now.step, how: c.step!.how, by: 'approved', among: now.among });
    }
    if (out.length > before) continue;
    for (const n of narratives) {
      const own = (n.stepPlaces ?? []).flatMap((p, at) => (p.file === place.file && p.fn === place.fn ? [at] : []));
      if (own.length) out.push({ line, narrative: n.title, step: own[0], how: 'in', by: 'function', among: own.length });
    }
    if (out.length > before) continue;
    for (const n of narratives) {
      const step = (n.steps ?? []).findIndex((text) => names(sentenceOfStep(text), place.fn));
      if (step >= 0) out.push({ line, narrative: n.title, step, how: 'via', by: 'function', among: 1 });
    }
  }
  return out;
}

/** A case the spec declared in a journey test and nobody has written yet: `todo(<feature>, <screen>, <title>)`
 *  inside `journey('<name>', …)`. It is a criterion of the spec, tagged with the feature and with no piece: a
 *  journey case usually needs several pieces, and is written once they are in. */
export interface JourneyCase extends At {
  feature: string;
  journey: string;
  screen: string;
  title: string;
}

/** A written case of a journey: a titled test of its class. */
export interface JourneyTest {
  journey: string;
  title: string;
}

/** A `plan.md` section: a piece's own (`## #slug`), a bug's (`## Bug: <what is wrong>`), or a decision across
 *  pieces. */
export interface PlanSection extends MdSection {
  /** The section's anchor on the plan page. */
  anchor: string;
  /** The piece the section is titled after, `## #slug`; null for a bug and for a decision across pieces. */
  piece: string | null;
  /** The section states a bug, what is wrong for whoever meets it: the pieces whose sections stand under it,
   *  up to the next bug, fix it. Its `title` is the bug's, the prefix taken off. */
  bug: boolean;
  /** For a piece's section, the anchor of the bug it stands under; null when it stands under none. */
  under: string | null;
  /** The `#slug`s its text names, in order, each once. */
  slugs: string[];
  /** Its paragraphs opening `Changed:`, the prefix taken off, one an edit: `what` moved since the approval
   *  (`PlanBaseline`), the paragraph's bold opening, and `why`, the rest. `text` is both, for the budget. A
   *  reason with no `what` leaves the reader asking which change it speaks of. */
  changed: PlanChange[];
}

/** One `Changed:` paragraph: `Changed: **what moved.** why → code "fragment"; test "fragment"; commit 1a2b3c4d`.
 *  The claims after the arrow name the lines of the delta the edit comes to, a kind and a fragment the line
 *  holds; a section with one paragraph needs none, every line is its. A `commit` claim names no line: it names
 *  a commit that made the edit, whose changes the pages list under the paragraph. `affects` references concrete
 *  annotations across pieces and shows their approved/proposed behavior and delivery with the explanation.
 *  `Changed (routine):` says that nothing the product does, and nothing a piece promises, moved: the approval of
 *  the plan covers it without an answer of its own. `routineRefusals` holds what of that can be read. */
export interface PlanChange {
  routine: boolean;
  what: string | null;
  why: string;
  /** What and why, the claims left out: what the budget counts. */
  text: string;
  claims: Array<{ kind: string; fragment: string }>;
  /** Explicit planned-work references shown under the explanation, including work in other pieces. */
  affects: string[];
  /** Approved piece whose responsibilities this piece extracts; valid only on a piece's Changed paragraph. */
  splitFrom: string | null;
  /** The commits it names, each by the start of its hash, as written (`commitsNamed`). */
  commits: string[];
  line: number;
}

/** The kinds a claim names a line by: a place in the code, a test (to write, changing or going), the piece's
 *  statement, its reason, its classification, a decision's text — and `unbuilt`, a place that reads as built and is not
 *  (`takeBack`). */
export const CLAIM_KINDS = ['code', 'test', 'statement', 'reason', 'kind', 'text', 'unbuilt'] as const;
/** The claim that takes a built place back. It is a kind of its own: a `code` claim names a line of the
 *  difference, and must never drop a built place whose line happens to hold its fragment. */
export const UNBUILT = 'unbuilt';
/** The claim that names a commit, `commit <hash>`: seven hex digits of the hash or more. A paragraph names the
 *  commits that did what it says, whatever piece their message names: a fix is often a commit of another piece. */
export const COMMIT = 'commit';

export type Difficulty = 'easy' | 'standard' | 'hard';

/** One item of `plan.md` § "Delivery": the pieces one implementer delivers and one reviewer reads, a commit a
 *  piece. `- **the-slug** (hard, parallel) #piece #piece @screen — why these together, and why here`. */
export interface PlanLot {
  slug: string;
  /** What is left for the implementer, which picks its model; `standard` when the item says nothing. */
  difficulty: Difficulty;
  /** The lot waits for nothing the lot above it builds, and may be built at the same time (`lotWaves`): the
   *  item says `(parallel)`. The planner says it, since two lots that share no file can still depend on each
   *  other; the check holds what a tool can, that they share none (`findings`). */
  parallel: boolean;
  /** The pieces, in the order they are committed. */
  pieces: string[];
  /** The screens whose journey cases the lot writes last, `@screen`: the lot completes the pieces behind them. */
  screens: string[];
  reason: string;
  line: number;
}

/** What `plan.md` says of one piece, read off its `## #slug` section. */
export interface PlanPieceDoc {
  section: PlanSection;
  /** Optional piece-level classification, declared before its statement by `Kind: refactoring`. */
  kind: 'refactoring' | null;
  /** The statement: the first paragraph after the optional classification. */
  what: string;
  /** The reason, and what was refused: the blocks after the statement. */
  why: MdBlock[];
  /** A point the reviewer must answer: the paragraph opening `To confirm:`, its bold part the proposal, which the
   *  approval writes in when the page answered "Yes, as proposed". `commits` are those it names after ` → `, as
   *  a `Changed:` does (`PlanChange.commits`): what was built the proposed way, for the reviewer to read. */
  ask: { question: string; detail: string; commits: string[]; line: number } | null;
  /** What the reviewer confirmed: the paragraphs opening `Confirmed:`, each a proposal accepted as it was put,
   *  its bold marks off. A decision and no reason: the reason's budget does not count it, and the approval
   *  holds it as a line of the reason, so taking one back asks a `Changed:` as a reason's line does. */
  confirmed: Array<{ text: string; line: number }>;
  /** What the piece was built with that no line of the plan says, and that a later lot or the reader of the
   *  code stands on: the paragraphs opening `Note:`, the bold part the point. A note asks no answer and no
   *  `Changed:`; it stays in the plan, and the approval holds it. */
  notes: PlanNote[];
}

export interface PlanNote {
  what: string | null;
  detail: string;
  /** What and detail, as written: the line the approval holds, and what the budget counts. */
  text: string;
  line: number;
}

/** What a paragraph the reviewer answers may hold, in words: a point to confirm, the point once confirmed, an
 *  edit of an approved plan. One number, so that the three move together. It leaves room to recall the
 *  situation: the answer comes well after the plan was read. A routine edit is not answered, and stays short. */
const ANSWERED = 150;

/** Words at most. A piece over its budget fails `--check`: the page is read, so it stays short. */
export const BUDGET = { clause: 25, today: 25, title: 20, what: 30, why: 100, waiver: 60, ask: ANSWERED, bug: 60, changed: ANSWERED, routine: 80, lot: 40, note: 40, pointer: 40 } as const;

export const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** A `narrate` sentence: words at most, and bolds at most */
export const SENTENCE_BUDGET = { words: 60, bolds: 1 } as const;

/** What a `narrate` sentence is over, one line per budget; empty when it is within both. The `**` marks are
 *  not words. */
export function overSentenceBudget(sentence: string): string[] {
  const over: string[] = [];
  const n = words(sentence.replace(/\*\*/g, ''));
  const bolds = (sentence.match(/\*\*[^*]+\*\*/g) ?? []).length;
  if (n > SENTENCE_BUDGET.words) over.push(`tells its step in ${n} words, and the budget is ${SENTENCE_BUDGET.words} — a step tells its own line, and a branch is its test's`);
  if (bolds > SENTENCE_BUDGET.bolds) over.push(`holds ${bolds} bolds, and a sentence has ${SENTENCE_BUDGET.bolds} at most — the bold is the rule the step enacts`);
  return over;
}

/** An arrival's sentence, and a step's `via`: words at most. Neither holds a bold, which is the step's rule. */
export const ARRIVAL_BUDGET = { sentence: 25, via: 40 } as const;

/** What one of them is over, one line per budget; empty when it is within both. */
export function overArrivalBudget(kind: keyof typeof ARRIVAL_BUDGET, text: string): string[] {
  const over: string[] = [];
  const n = words(text);
  if (n > ARRIVAL_BUDGET[kind]) over.push(`takes ${n} words, and the budget is ${ARRIVAL_BUDGET[kind]}`);
  if (/\*\*/.test(text)) over.push('holds a bold, and the bold is the step\'s rule');
  return over;
}

export interface PlanDoc {
  file: string;
  title: string;
  lead: MdBlock[];
  /** The pieces' sections and the decisions across pieces; the waivers' section is not one of them. */
  sections: PlanSection[];
  /** The items of "## Rules no test holds". */
  waivers: PlanWaiver[];
  /** The items of "## Delivery", in delivery order; empty until the tasks stage has written the section. */
  lots: PlanLot[];
  /** The items of "## Planned elsewhere". */
  pointers: PlanPointer[];
}

/** A piece this plan relies on and does not hold: it is planned, built and approved in the plan of the same
 *  feature in another repository. `- **the-repository** #the-slug — what this plan relies on`. A plan is local
 *  to the changes of its repository; a pointer is how one that spans two says so. */
export interface PlanPointer {
  repository: string;
  slug: string;
  reason: string;
  line: number;
}

/** What the repository a pointer names says of the piece, read from its checkout. */
export interface PointerTarget {
  /** The piece's statement there; null when that plan holds no such piece. */
  statement: string | null;
  /** The day that plan was approved with the piece in it; null while it was not. */
  approvedOn: string | null;
  /** Its `plan.md`, as an absolute path, and the line of the piece's section. */
  source: string;
  line: number;
}

/** A rule of the spec the plan gives no test, with the reason: `- **the-rule** why no test`. The reviewer
 *  validates it. One whose reason opens `To confirm:` still waits for that. */
export interface PlanWaiver {
  rule: string;
  reason: string;
  toConfirm: boolean;
  line: number;
}

export interface PlanPiece {
  slug: string;
  /** The `planned` calls, in file order. */
  sites: PlanSite[];
  /** The `@planned` comments, in file order. */
  statics: StaticSite[];
  /** The planned tests of every tier, in file order (`todosByTier` groups them). */
  todos: PlanTodo[];
  /** The proposed migrations: the `.sql` files of the feature folder tagged for this piece. */
  sql: string[];
  /** The piece's own section of `plan.md`; null when the file has none for it. */
  doc: PlanPieceDoc | null;
  /** The bug the piece fixes, with the other pieces under the same section of `plan.md`; null for a piece
   *  that stands under none. */
  bug: PlanSection | null;
  /** The decisions across pieces that name this one. */
  decidedIn: PlanSection[];
  /** What the approved plan held of the piece and is now code: the lines of its sites and of its comments, as
   *  approved, whose place holds no planned line any more. Empty until a delivery is approved: before that, a
   *  line that went was taken off the plan. A built line stays in the plan, so the approval is still read once
   *  the place is code. */
  built: { sites: string[]; comments: string[] };
  /** What was built of the piece and is taken back: the lines the approval holds, whose place holds no planned
   *  line any more, and that a `Changed:` of the piece's section names with an `unbuilt` claim (`takeBack`).
   *  The code does not do what such a clause says — a review undid it, or it was never written beside places
   *  that were. Nothing in the source marks that, so the plan does: the line leaves `built`, is a `−` of the
   *  delta the edit that names it answers for, and the next approval no longer holds it. */
  takenBack: { sites: string[]; comments: string[] };
  /** The tests the approval holds as reproductions of the piece, by file and title (`reproductionKeyOf`): each
   *  goes on being compared with the body approved once it passes and is declared a test like another. */
  reproduced: string[];
  /** The piece as the approval holds it, whole: what its card shows beside what differs. Absent for a piece the
   *  approval does not hold. */
  asApproved?: SnapshotUnit;
  /** The chains the approval froze for the piece (`FrozenChain`): what its reproductions told before the fix. */
  frozen: FrozenChain[];
  /** Where the approval froze the piece's places (`FrozenLanding`): the steps they landed in when planned. */
  landed: FrozenLanding[];
  /** Where the piece's built places land in the narratives today (`builtLandings`). */
  lands: BuiltLanding[];
  /** The `built` calls of the piece, in file order: each stands where a place of the plan became code, and
   *  names it by its id. They are no place left to build, and the archive takes them off. */
  marks: PlanSite[];
  /** The ids of the piece's places, each with the place's line as approved (`PlanBaseline.ids`). */
  ids: Record<string, string>;
  /** The planned places whose line the approval holds and whose id it does not: an id written or changed
   *  since. Built before the next approval, such a place could not be told from its `built` call. */
  unkept: Array<PlanSite | StaticSite>;
  /** The commits that deliver the piece, oldest first: those whose message names it (`PieceCommit`). */
  commits: PieceCommit[];
}

/** A built place on a narrative's flow: the place by its line as approved, the step by its position among the
 *  narrative's steps, from 0. `by` says what told it: `call`, a story crossed the place's `built` call there, in
 *  this run; `approved`, the approval froze the planned call there;
 *  `function`, the approval froze nothing and the place's function tells the step, or is named by it. `among`
 *  is 1 when the step is told for certain, and else the number of steps of the function it was chosen from: the
 *  closest to the sentence frozen, or the first where nothing was frozen. It may belong to another of them. */
export interface BuiltLanding {
  line: string;
  narrative: string;
  step: number;
  how: 'in' | 'via' | 'after';
  by: 'call' | 'approved' | 'function';
  among: number;
}

/**
 * A commit that delivers a piece: its message holds the line `Piece: <feature>#<slug>`, once per piece it
 * delivers — one for a piece's own commit and for a fix of it, several for a lot's closing commit, which tells
 * the steps of each piece it names. Read from git by `comprehension_harness/commits.ts`.
 */
export interface PieceCommit {
  sha: string;
  subject: string;
  /** The pieces of the feature it names, in the order of the message. */
  pieces: string[];
  /** Made after the approval on file: what the lot check reads. An earlier one is covered by that approval. */
  sinceApproval: boolean;
  /** What it touched: the lines added and removed, and the first line it changed, null for a file it deleted. */
  files: Array<{ file: string; added: number; removed: number; line: number | null }>;
  /** Tests the lot added under no planned title — read from the approved code to the file as it stands
   *  (`testChanges`), so against the comments the approval held — and that this commit brought in. Empty for a
   *  commit the approval covers. */
  untagged: Array<{ file: string; title: string }>;
  /** Tests the lot deleted with no comment of the plan standing on them, read the same way, and that this
   *  commit took out. Empty for a commit the approval covers. */
  deleted: Array<{ file: string; title: string }>;
  /** Unique written titles introduced by this commit, including subsequently tagged tests. */
  introducedTests?: Array<{ file: string; title: string }>;
  /** Exact test titles lost in this commit, with their declaration and diff coordinates when unique. */
  removals?: Array<{ file: string; title: string; oldLine?: number; line?: number }>;
  /** Tests it deleted or changed as a comment of the plan said: the test, and the comment's words. */
  planned: Array<{ file: string; title: string; removes: boolean; text: string }>;
  /** Tests it retitled under a piece's tag where a comment of the plan said the test changes, each by its key
   *  (`reproductionKeyOf`): the approved comment announced them (`REWRITTEN`). */
  rewritten?: string[];
  /** The written tests of the feature it edited (`testsEdited`), a line a thing it changed: the test by its
   *  piece and its key (`reproductionKeyOf`), and the helper whose lines moved, null for the test's own. What a
   *  `Changed:` answers for, a commit at a time, where the approval holds the test as a reproduction. */
  edited?: Array<{ slug: string; key: string; helper: string | null }>;
  /** Its message holds the line `Review: in person`: what it changed beyond the plan is listed for the reviewer
   *  to glance at, and asks no `Changed:` (`reviewedInPerson`). */
  inPerson?: boolean;
}

/** A commit whose message says `Review: in person`, and every piece of which is a refactoring: what it changed
 *  beyond the plan (a file no place names, a test it retitled) is a mechanical ripple of the rename or the move
 *  its piece's clause announces. It is listed as `IN_PERSON` and answered once on the page, a glance at its
 *  diff, rather than marked in advance or explained by a `Changed:`. */
export const reviewedInPerson = (c: PieceCommit, pieces: ReadonlyArray<Pick<PlanPiece, 'slug' | 'doc'>>) =>
  c.inPerson === true && c.pieces.length > 0 && c.pieces.every((slug) => pieces.find((p) => p.slug === slug)?.doc?.kind === 'refactoring');

/** The commits of a feature whose hash opens with `hash`: one, when a paragraph names a commit rightly. */
export const commitsNamed = (commits: PieceCommit[], hash: string) => commits.filter((c) => c.sha.startsWith(hash));

/** A commit of the branch and the files it changed, whatever its message names. */
export interface CommitTouch { sha: string; files: string[] }

/**
 * Commits of a piece that read as one diff: each file from before the first of them that changed it to what the
 * last that changed it left is the sum of what they did to it and nothing more, because no other commit changed
 * that file between two of them. A commit that changed another file between them parts nothing.
 */
export interface CommitBlock {
  commits: PieceCommit[];
  /** What parts the block from the one before it: the commits outside the piece's that changed, since the
   *  earlier block changed it, a file this block's first commit changes. Empty for the first block. */
  after: CommitTouch[];
}

/**
 * A piece's commits in blocks (`CommitBlock`), oldest first: one block, unless a commit that is not the piece's
 * changed one of the piece's files between two of them. `history` is every commit of the branch from the oldest
 * of `commits` on, oldest first; a commit it does not hold cannot be placed, and that throws.
 */
export function commitBlocks(commits: PieceCommit[], history: CommitTouch[]): CommitBlock[] {
  const own = new Map(commits.map((c) => [c.sha, c]));
  const blocks: CommitBlock[] = [];
  // The files the open block changed, and for each the other commits that changed it since.
  let files = new Set<string>();
  let since = new Map<string, string[]>();
  for (const touch of history) {
    const commit = own.get(touch.sha);
    if (!commit) {
      for (const file of touch.files) if (files.has(file)) since.set(file, [...(since.get(file) ?? []), touch.sha]);
      continue;
    }
    own.delete(touch.sha);
    const parted = new Map<string, string[]>();
    for (const { file } of commit.files) for (const sha of since.get(file) ?? []) parted.set(sha, [...(parted.get(sha) ?? []), file]);
    if (blocks.length === 0 || parted.size > 0) {
      blocks.push({ commits: [], after: [...parted].map(([sha, changed]) => ({ sha, files: changed })) });
      files = new Set();
      since = new Map();
    }
    blocks[blocks.length - 1].commits.push(commit);
    for (const { file } of commit.files) files.add(file);
  }
  if (own.size > 0) throw new Error(`commitBlocks: the history read holds no commit ${[...own.keys()].join(', ')}, which a piece's commits name`);
  return blocks;
}

/** `narrative`: crossed by that narrative's canonical story, in run order, then the pieces with no `planned` call
 *  left whose built places land in it, in the order of its steps. `uncrossed`: has a `planned` call no canonical
 *  story crosses. `static`: has no `planned` call, and no built place in a narrative. */
export interface PlanGroup {
  kind: 'narrative' | 'uncrossed' | 'static';
  narrative: string | null;
  pieces: PlanPiece[];
}

/** A rule of `spec.md` § "Behavioral requirements" and the tests that claim it. One owner is the rule, or a
 *  waiver of `plan.md` and no test. */
export interface PlanRule {
  slug: string;
  text: string;
  line: number;
  owners: PlanTodo[];
  waiver: PlanWaiver | null;
}

export interface Plan {
  referenceIssues?: string[];
  /** The sources those answers were read from, beside the files the configuration names. */
  referenceFiles?: string[];
  feature: string;
  /** `specs/features/<feature>/` exists. */
  folderExists: boolean;
  /** `plan.md`, when the feature folder holds one. */
  doc: PlanDoc | null;
  /** The pieces as they are told. */
  groups: PlanGroup[];
  /** The same pieces, flat, in the order of `groups`. */
  pieces: PlanPiece[];
  /** `spec.md`, when the feature folder holds one: where `rules` were read. */
  rulesFile: string | null;
  rules: PlanRule[];
  /** A test whose `[slug]` names no rule of `spec.md`. */
  unknownRules: PlanTodo[];
  /** The spec's journey cases still to write, by file then line. */
  journeyCases: JourneyCase[];
  /** The journey cases the approved plan held and that are written: their lines as approved. Empty until a
   *  delivery is approved. */
  builtCases: string[];
  /** The approved plan holds a delivery: the plan is being implemented, and a place that went is code. */
  implementing: boolean;
  /** The commits that name a piece of the feature, oldest first. */
  commits: PieceCommit[];
  /** Every commit of the branch from the oldest of `commits` on, oldest first: what tells which of a piece's
   *  commits read as one diff (`commitBlocks`). */
  history: CommitTouch[];
  /** A commit names a piece the plan does not hold. */
  unknownCommitPieces: Array<{ sha: string; slug: string }>;
  /** False when the commit of the approval is not in this branch's history: no commit can be told to come
   *  after it, and the lot check reads none. */
  baseKnown: boolean;
  /** The commit the plan was written on (`commitBeforePlan`): what its pages offer a file's difference from. */
  beforePlan: string | null;
  /** A waiver of `plan.md` that names no rule of `spec.md`. */
  unknownWaivers: PlanWaiver[];
  /** The pieces with tests to write that show no code (`showsNoCode`). */
  codeless: string[];
  /** A `#slug` of `plan.md` that names no piece. */
  unknownRefs: Array<{ slug: string; section: string; line: number }>;
  /** A `#slug` of a lot that names no piece, planned or approved. */
  unknownLotPieces: Array<{ slug: string; lot: string; line: number }>;
  /** The pieces planned elsewhere, each with what its repository says of it; `target` is null when the
   *  configuration names no checkout of that repository, or none is there. */
  pointers: Array<PlanPointer & { target: PointerTarget | null }>;
  /** The plan as it stands, in the form it is approved in. */
  snapshot: PlanSnapshot;
  /** The approval on file, `plan.approved.json`; null while the plan was never approved. */
  approved: { file: string; base: string; approvedOn: string } | null;
  /** What differs from the approved plan, a unit at a time; null while there is no approval to differ from. */
  delta: UnitDelta[] | null;
  /** What one piece lost and another gained, word for word, since the approval: the same thing is planned, by
   *  another piece and maybe in another lot. It asks no reason and no answer. */
  moves: PlanMove[];
  /** Pending places with unchanged ids and behavior, now at different source locations. No approval is needed. */
  relocations: PlanRelocation[];
  /** The reviewer's answers on file, by item key (`reviewItems`); an answer whose key names no item is of an
   *  earlier wording. */
  feedback: PlanFeedback;
}

// ── The approved plan and what differs from it ─────────────────────────────────

export type UnitKind = 'piece' | 'decision' | 'waivers' | 'elsewhere' | 'delivery' | 'journey' | 'story';

/** One thing a reviewer approves, as lines by facet. No line holds a line number: moving code changes nothing. */
export interface SnapshotUnit {
  kind: UnitKind;
  /** `#slug` for a piece, the section's title for a decision, the narrative's title for a story. */
  name: string;
  facets: Record<string, string[]>;
}

export interface PlanSnapshot {
  units: SnapshotUnit[];
}

/** `specs/features/<feature>/plan.approved.json`: the plan as the reviewer approved it. Written by
 *  `comprehension-render --approve <feature>` on the reviewer's word and by nothing else. */
export interface PlanBaseline extends PlanSnapshot {
  feature: string;
  /** The commit the approval was given on: what the code and the tests were, for whoever compares them later. */
  base: string;
  approvedOn: string;
  /** By piece, what each of its reproductions told when the plan was approved (`chainsToFreeze`). Read by the
   *  pages once the piece is built; never compared, so it is no unit and no line of a delta. */
  chains?: Record<string, FrozenChain[]>;
  /** By piece, where each of its places landed when the plan was approved (`landingsToFreeze`). Read by the
   *  pages once a place is code; never compared either. */
  landings?: Record<string, FrozenLanding[]>;
  /** By piece, the id of each of its places and the place's line as approved: what a `built` call names once
   *  the place is code (`PlanPiece.marks`). */
  ids?: Record<string, Record<string, string>>;
}

/** A unit that is not as approved. `reason`: `needed`, the change is one the reviewer must be told of and the
 *  unit's section says no `Changed:`; `given`, it does; `none`, the change asks for no reason. */
export interface UnitDelta {
  kind: UnitKind;
  name: string;
  state: 'new' | 'gone' | 'changed';
  facets: Array<{ facet: string; added: string[]; removed: string[] }>;
  reason: 'needed' | 'given' | 'none';
  /** The unit's `Changed:` paragraphs, each with the lines it comes to; empty until `groupEdits` has run. */
  edits: UnitEdit[];
  /** The lines no edit names: all of them when the unit says no `Changed:`, a raised question always. */
  unclaimed: DeltaLine[];
  /** For the journey cases, which have no section: the units whose `Changed:` name a case added or removed,
   *  and the cases none names, which the check fails on. */
  explainedIn?: string[];
  unexplained?: string[];
  /** For a story (`storyDeltas`): whether it is a sequence still planned or one that is told, and the pieces that
   *  answer for its lines — those its planned steps link, or those whose built places land in its steps. */
  story?: { planned: boolean; pieces: string[] };
}

/** A line that moved from a piece to another, unchanged: `from` and `to` are `#slug`s. */
export interface PlanMove {
  facet: string;
  text: string;
  from: string;
  to: string;
}

export interface PlanRelocation {
  piece: string;
  place: string;
  before: string;
  after: string;
}

/** One line of a delta: `+` in the plan now and not approved, `−` approved and no longer in the plan. */
export interface DeltaLine {
  facet: string;
  sign: '+' | '−';
  text: string;
}

export interface UnitEdit {
  change: PlanChange;
  lines: DeltaLine[];
  /** Its claims that name no line of the delta. */
  unmatched: string[];
  affected: AffectedWork[];
  invalidAffects: string[];
  split: PlanSplit | null;
  invalidSplit: string | null;
  /** Why an edit marked routine is none (`routineRefusals`): it is then reviewed as any other. */
  notRoutine: string[];
}

/** An edit the approval covers without an answer of its own: marked routine, and nothing read says otherwise. */
export const isRoutine = (e: Pick<UnitEdit, 'change' | 'notRoutine'>) => e.change.routine && e.notRoutine.length === 0;

export interface SplitScope {
  piece: string;
  statement: string;
  reason: string[];
}

export interface PlanSplit {
  approved: SplitScope;
  extracted: SplitScope;
  remaining: SplitScope;
}

/** An affected annotation as approved or proposed. Source positions are current and never approval identity.
 *  A journey case of the spec is one too: `piece` is then its screen, `@screen`, and `file` its journey test,
 *  empty for a case that went with the last case of its journey. */
export interface AffectedWorkVersion {
  piece: string;
  facet: 'sites' | 'comments' | 'tests' | 'cases';
  text: string;
  file: string;
  fn: string | null;
  places: string[];
  lot: string | null;
  line?: number;
  column?: number;
  on?: string | null;
}

export interface AffectedWork {
  reference: string;
  before: AffectedWorkVersion | null;
  after: AffectedWorkVersion | null;
  status: 'added' | 'removed' | 'changed' | 'moved' | 'unchanged';
}

/** Compare the promised behavior independently of the annotation's file, function and piece. */
export const affectedBehavior = (v: AffectedWorkVersion): string => `${/^(?:removed|removes) /.test(v.text) ? 'Remove: ' : ''}${v.text
  .replace(/^(?:changed|added|removed|evidence) \S+ in \S+ — /, '')
  .replace(/^(?:changes|removes|unit|server|narrative) \S+ — /, '')}`;

/** One thing the reviewer answers on the pages: an edit of a unit, or a question that stands in `plan.md` — a
 *  piece's `To confirm:`, or a waiver that opens with it. `key` is its unit, its words and its lines hashed: an
 *  answer stands for the item as it was read, and an item reworded since is to read again. */
export interface ReviewItem {
  key: string;
  unit: string;
  /** A glance is a commit reviewed in person (`reviewedInPerson`): its diff, read once. */
  kind: 'edit' | 'question' | 'glance';
  what: string;
  why: string;
  /** A routine edit (`isRoutine`): the approval covers it, unless the reviewer refuses it. */
  routine?: true;
}

/** Whether an item keeps the plan from being approved on its page: one not approved yet, a routine one refused. */
export const isOpenItem = (item: ReviewItem, feedback: PlanFeedback) => (item.routine ? feedback[item.key]?.verdict === 'refused' : feedback[item.key]?.verdict !== 'approved');

/** `specs/features/<feature>/plan-feedback.json`: the reviewer's answers, by item key, written from the pages by
 *  the local app and read by the agent (`npm run map -- feedback <feature>`). An approval empties it. */
export type PlanFeedback = Record<string, { unit: string; what: string; verdict: 'approved' | 'refused'; note: string; at: string }>;

/** FNV-1a, in hex: short, stable, with no dependency. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** The edits of one unit that is not as approved, in the order its section says them. A unit that says no
 *  `Changed:` holds nothing to answer yet — `--check` fails on it. Whether an edit is routine is no part of its
 *  key, nor is it that a test is a planned rewrite: an answer is to the words and the lines. */
export const editItems = (d: UnitDelta): ReviewItem[] => d.edits.map((e) => ({
  key: hash([d.name, e.change.text, ...e.lines.map((l) => `${l.sign} ${l.facet === REWRITTEN ? 'tests' : l.facet} ${l.text}`),
    ...e.affected.map((a) => JSON.stringify([a.reference, ...[a.before, a.after].map((v) => v && [v.piece, v.facet, v.text, v.lot])])),
    ...e.invalidAffects,
    ...(e.split ? [JSON.stringify(e.split)] : []),
    ...(e.invalidSplit ? [e.invalidSplit] : []),
  ].join('\n')),
  unit: d.name, kind: 'edit', what: e.change.what ?? e.change.why, why: e.change.what ? e.change.why : '', ...(isRoutine(e) ? { routine: true as const } : {}),
}));

/** Each commit made since the approval that is reviewed in person, as an item to answer under its first piece. */
export const glanceItems = (plan: Pick<Plan, 'pieces'> & Partial<Pick<Plan, 'commits'>>): ReviewItem[] => (plan.commits ?? [])
  .filter((c) => c.sinceApproval && reviewedInPerson(c, plan.pieces))
  .map((c) => ({ key: hash(`${c.sha}\nin person`), unit: `#${c.pieces[0]}`, kind: 'glance', what: `The refactoring this piece announced, as built in commit ${c.sha.slice(0, 8)}: glance at its diff`, why: c.subject }));

const questionItem = (unit: string, what: string): ReviewItem => ({ key: hash(`${unit}\nquestion\n${what}`), unit, kind: 'question', what, why: '' });

/** A piece's question, in one line: what it asks, then the alternative. */
export const askLine = (ask: NonNullable<PlanPieceDoc['ask']>) => `${ask.question}${ask.detail ? ` ${ask.detail}` : ''}`;

/** The proposal a "Yes, as proposed" confirms, ended as a sentence. */
export const proposalLine = (ask: NonNullable<PlanPieceDoc['ask']>) => {
  const proposal = ask.question.trim();
  return /[.!?]$/.test(proposal) ? proposal : `${proposal}.`;
};

/** The paragraph a "Yes, as proposed" leaves where the question stood: the proposal, word for word, confirmed. */
export const confirmedLine = (ask: NonNullable<PlanPieceDoc['ask']>) => `Confirmed: **${proposalLine(ask)}**`;

/** The question a piece asks, as an item to answer; null when it asks none. */
export const pieceQuestion = (piece: PlanPiece): ReviewItem | null => (piece.doc?.ask ? questionItem(`#${piece.slug}`, askLine(piece.doc.ask)) : null);

/** A waiver that is to confirm, as an item to answer. */
export const waiverQuestion = (waiver: PlanWaiver): ReviewItem => questionItem(`no test for ${waiver.rule}`, waiver.reason);

/** What the reviewer has to answer: each edit, in the order of the delta, then each question that stands in
 *  `plan.md`, a piece's then a waiver's. A question is one from the first draft on: it needs no approval to
 *  have moved from. */
export function reviewItems(plan: Pick<Plan, 'delta' | 'pieces' | 'doc'> & Partial<Pick<Plan, 'commits'>>): ReviewItem[] {
  return [
    ...(plan.delta ?? []).flatMap(editItems),
    ...glanceItems(plan),
    ...plan.pieces.flatMap((piece) => pieceQuestion(piece) ?? []),
    ...(plan.doc?.waivers ?? []).filter((w) => w.toConfirm).map(waiverQuestion),
  ];
}

/** `plan.md`, given as `text`, with each point the reviewer answered "Yes, as proposed" on the page written in as
 *  its proposal: a piece's `To confirm:` paragraph becomes a `Confirmed:` one holding its bold part, a waiver
 *  loses the prefix. Any other
 *  answer is the agent's to write in. `applied` names the units written in. */
export function writeAcceptedAnswers(text: string, plan: Pick<Plan, 'pieces' | 'doc' | 'feedback'>): { text: string; applied: string[] } {
  const accepted = (item: ReviewItem) => plan.feedback[item.key]?.verdict === 'approved';
  const lines = text.split('\n');
  const edits: Array<{ start: number; end: number; lines: string[]; unit: string }> = [];
  for (const piece of plan.pieces) {
    const item = pieceQuestion(piece);
    const ask = piece.doc?.ask;
    if (!item || !ask || !accepted(item)) continue;
    let end = ask.line - 1;
    while (end + 1 < lines.length && lines[end + 1].trim() !== '') end += 1;
    edits.push({ start: ask.line - 1, end, lines: [confirmedLine(ask)], unit: item.unit });
  }
  for (const waiver of plan.doc?.waivers ?? []) {
    const item = waiverQuestion(waiver);
    if (!waiver.toConfirm || !accepted(item)) continue;
    const at = waiver.line - 1;
    edits.push({ start: at, end: at, lines: [lines[at].replace(/To confirm:\s*/, '')], unit: item.unit });
  }
  for (const e of [...edits].sort((a, b) => b.start - a.start)) lines.splice(e.start, e.end - e.start + 1, ...e.lines);
  return { text: lines.join('\n'), applied: edits.map((e) => e.unit) };
}

/**
 * Why a plan is not approved as it stands, or null when it is: a point the page did not answer "Yes, as
 * proposed", then a failure of the check. Read before the approval writes anything, the accepted answers
 * included: the reviewer said yes to the plan they read, and a proposal has one budget asked or confirmed
 * (`findings`), so the paragraph a yes writes breaks none. Read after, against the approval it replaces, that
 * paragraph would be an edit no `Changed:` names.
 */
export function approvalRefusal(plan: Plan): string | null {
  const said = (item: ReviewItem) => {
    const answer = plan.feedback[item.key];
    return answer?.verdict === 'refused' ? `answered on the page: "${answer.note}" — write the answer in as a statement` : 'not answered on the page — answer it';
  };
  const questions = [...plan.pieces.flatMap((piece) => pieceQuestion(piece) ?? []), ...(plan.doc?.waivers ?? []).filter((w) => w.toConfirm).map(waiverQuestion)];
  const open = questions.filter((item) => plan.feedback[item.key]?.verdict !== 'approved');
  if (open.length) return `a "To confirm:" stands — ${open.map((i) => `${i.unit}, ${said(i)}`).join('; ')}; then approve`;
  const { failures } = findings(plan);
  return failures.length ? `the plan does not pass, and nothing is written — ${failures.join('; ')}` : null;
}

// ── The tag ────────────────────────────────────────────────────────────────────

const PLANNED_TAG = new RegExp(`^(${KEBAB})#(${KEBAB})$`);
/** A tag that names the place of its piece its site is: `<feature>#<slug>:<place>`. */
const PLACE_TAG = new RegExp(`^(${KEBAB}#${KEBAB}):(${KEBAB})$`);

/** `<feature>#<slug>` or a loud error naming where it was written. */
export function parseTag(tag: string, where: string): PlannedTag {
  const m = PLANNED_TAG.exec(tag);
  const parsed = m ? { feature: m[1], slug: m[2] } : null;
  if (parsed === null) throw new Error(`comprehension-plan: ${where} — "${tag}" is not <feature>#<slug>, two kebab-case names around one #`);
  return parsed;
}

const byPlace = (a: At, b: At) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column;

// ── `@planned` comments ────────────────────────────────────────────────────────

type Marker = '//' | '--' | '#' | '<!--' | '/*' | '*';

/** The comment syntaxes a file has, by its extension; a file with no comment syntax (JSON) has no site. */
function markersOf(file: string): readonly Marker[] {
  const ext = /\.([a-z0-9]+)$/i.exec(file)?.[1]?.toLowerCase() ?? '';
  if (['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'css', 'scss'].includes(ext)) return ['//', '/*', '*'];
  if (ext === 'sql') return ['--', '/*', '*'];
  if (['md', 'html', 'htm', 'svg', 'xml'].includes(ext)) return ['<!--'];
  if (['json', 'snap'].includes(ext)) return [];
  return ['#'];
}

/** A comment opener at the start of the line or after a space, then the word: `@planned`, its removing form, or
 *  `@built`. In a docblock the opener is the line's leading `*`. A backtick or a quote before the opener (prose,
 *  a string) is no comment. */
const TAGGED_COMMENT = /(^|\s)(\/\/|--|#|<!--|\/\*+|\*)\s*@(planned(?:\.remove)?|built)\b(.*)$/;
const CLOSER: Partial<Record<Marker, string>> = { '<!--': '-->', '/*': '*/' };
/** Comment lines a tag's text may run over. */
const MAX_TEXT_LINES = 6;

/** A comment of a line that opens with one of the words, in a syntax its file has. */
interface TaggedComment {
  word: 'planned' | 'planned.remove' | 'built';
  marker: Marker;
  /** Where the comment's opener is in the line. */
  start: number;
  /** What follows the word, as written. */
  tail: string;
  /** What closes the comment, for a syntax that closes one. */
  closer: string | undefined;
  /** A text of the comment with its closer and what follows it left out. */
  cut: (s: string) => string;
}

function taggedComment(raw: string, allowed: readonly Marker[]): TaggedComment | null {
  const m = TAGGED_COMMENT.exec(raw);
  if (!m) return null;
  const marker = (m[2].startsWith('/*') ? '/*' : m[2]) as Marker;
  if (!allowed.includes(marker)) return null;
  // A `*` is a comment only as a docblock's leading star.
  if (marker === '*' && raw.slice(0, m.index + m[1].length).trim() !== '') return null;
  const closer = CLOSER[marker];
  const cut = (s: string) => (closer && s.includes(closer) ? s.slice(0, s.indexOf(closer)) : s).trim();
  return { word: m[3] as TaggedComment['word'], marker, start: m.index + m[1].length, tail: m[4], closer, cut };
}

/** Bind through blank/comment lines to a declaration, including inside its decorator header.
 *  An intervening statement still stops the binding. */
function standUnder(markers: readonly Marker[], lines: string[], from: number, stands: Stand[]): Stand | null {
  let k = from;
  while (k < lines.length && (lines[k].trim() === '' || markers.some((m) => lines[k].trimStart().startsWith(m)))) k += 1;
  return stands.find((s) => s.line <= k + 1 && k + 1 <= (s.definitionLine ?? s.line)) ?? null;
}

/** Every `@planned <feature>#<slug> <text>` comment of one file, and every `@planned.remove` one. A tag may name
 *  its place, `<feature>#<slug>:<place>`; a removal's may not. A malformed tag throws with the file and line. */
export function scanPlannedComments(file: string, text: string, titles: TitleReader): StaticSite[] {
  return plannedComments(file, text, titles).map((c) => c.site);
}

/** The comments of `scanPlannedComments`, each with what it stands on. */
function plannedComments(file: string, text: string, titles: TitleReader): Array<{ site: StaticSite; stand: Stand | null }> {
  if (!text.includes('@planned')) return [];
  const allowed = markersOf(file);
  const lines = text.split('\n');
  const read = titles.read(file, text);
  const out: Array<{ site: StaticSite; stand: Stand | null }> = [];
  lines.forEach((raw, i) => {
    const c = taggedComment(raw, allowed);
    if (!c || c.word === 'built') return;
    const { marker, closer, cut } = c;
    const removes = c.word === 'planned.remove';
    const rest = cut(c.tail);
    const token = /^\S*/.exec(rest)![0].replace(/[:.,;]+$/, '');
    const placed = PLACE_TAG.exec(token);
    const tag = parseTag(placed ? placed[1] : token, `${file}:${i + 1}`);
    if (placed && removes) throw new Error(`comprehension-plan: ${file}:${i + 1} — "${token}" names a place, and what goes has none: a removal is tagged "${placed[1]}"`);
    const words = [rest.slice(/^\S*/.exec(rest)![0].length).replace(/^\s*[—–-]\s*/, '').trim()];
    // The comment lines that continue it: the same line comment, the rest of a block.
    const closedHere = closer !== undefined && c.tail.includes(closer);
    if (!closedHere) {
      for (let k = i + 1; k < lines.length && k <= i + MAX_TEXT_LINES; k += 1) {
        const next = lines[k];
        if (next.includes('@planned')) break;
        if (closer) {
          words.push(cut(next).replace(/^\*\s?/, ''));
          if (next.includes(closer)) break;
        } else if (marker === '*') {
          const star = /^\s*\*(?!\/)\s?(.*)$/.exec(next);
          if (!star || star[1].trim() === '' || star[1].trimStart().startsWith('@')) break;
          words.push(star[1].trim());
        } else {
          const same = next.trimStart();
          if (!same.startsWith(marker)) break;
          words.push(same.slice(marker.length).trim());
        }
      }
    }
    const stand = standUnder(allowed, lines, i + 1, read.stands);
    out.push({ site: { ...tag, ...(placed ? { place: placed[2] } : {}), file, line: i + 1, column: raw.indexOf('@planned') + 1, text: words.filter(Boolean).join(' '), removes, on: stand?.label ?? null }, stand });
  });
  return out;
}

// ── `@built` comments ──────────────────────────────────────────────────────────

/** What a `@built` comment is told to stand in: no function, as a template's tag. */
export const COMMENT_FN = '(comment)';

/** A `@built <feature>#<slug>:<place>` comment: what stands for a built place where the stack reads no call, a
 *  script of another language or a stylesheet, as a `built` call does elsewhere. */
export interface BuiltComment extends PlannedTag, At {
  place: string;
}

/** Every `@built` comment of one file. One that does not name a place throws with the file and line. */
export function scanBuiltComments(file: string, text: string): BuiltComment[] {
  if (!text.includes('@built')) return [];
  const allowed = markersOf(file);
  return text.split('\n').flatMap((raw, i) => {
    const c = taggedComment(raw, allowed);
    if (c?.word !== 'built') return [];
    const token = /^\S*/.exec(c.cut(c.tail))![0];
    const placed = PLACE_TAG.exec(token);
    if (!placed) throw new Error(`comprehension-plan: ${file}:${i + 1} — "${token}" is not <feature>#<slug>:<place>: a \`@built\` comment names the place it stands for`);
    return [{ ...parseTag(placed[1], `${file}:${i + 1}`), place: placed[2], file, line: i + 1, column: raw.indexOf('@built') + 1 }];
  });
}

/** A `@built` comment as the mark of its place: the site a `built` call is, in no function and crossed by no test. */
export const markOfComment = (c: BuiltComment): PlanSite => ({
  ...c, id: `built:${c.feature}#${c.slug}:${c.place}@${c.file}:${c.line}`, fn: COMMENT_FN, change: 'built', sentence: '', expect: null, distinct: [],
  seenBy: [], signature: null, crossedBy: [], reachedBy: [],
});

/**
 * What the archive of `feature` takes off one file, each by the line it stood at: its `@built` comments, which
 * the tools read themselves, then what the stack's strip takes off what is left (`Stack.strip`; null from a
 * stack that gives none). A comment goes with its line when it has the line to itself, and alone otherwise. One
 * a block comment opens and does not close on its line is refused: the lines under it are not the tools' to take.
 */
export function stripFile(file: string, text: string, feature: string, stackStrip: (file: string, text: string, feature: string) => Stripped | null): Stripped & { stripped: boolean } {
  const allowed = markersOf(file);
  const taken: Stripped['taken'] = [];
  const dropped: number[] = [];
  const kept: string[] = [];
  const lines = text.includes('@built') ? text.split('\n') : [];
  lines.forEach((raw, i) => {
    const c = taggedComment(raw, allowed);
    const tag = c?.word === 'built' ? PLACE_TAG.exec(/^\S*/.exec(c.cut(c.tail))![0]) : null;
    if (!c || tag?.[1].split('#')[0] !== feature) {
      kept.push(raw);
      return;
    }
    const closed = c.closer === undefined ? raw.length : raw.indexOf(c.closer, c.start);
    if (closed < 0) throw new Error(`comprehension-strip: ${file}:${i + 1} — the \`@built\` comment does not close on its line, and cannot go alone`);
    const left = `${raw.slice(0, c.start)}${raw.slice(closed + (c.closer?.length ?? 0)).trimStart()}`.trimEnd();
    taken.push({ line: i + 1, kind: 'built', was: raw.trim() });
    if (left === '') dropped.push(i + 1);
    else kept.push(left);
  });
  const own = taken.length ? kept.join('\n') : text;
  const stack = stackStrip(file, own, feature);
  // A line the stack names is one of the file without the lines taken above: it is given back its own number.
  const original = (line: number) => dropped.reduce((at, d) => (d <= at ? at + 1 : at), line);
  return {
    text: stack?.text ?? own,
    taken: [...taken, ...(stack?.taken ?? []).map((t) => ({ ...t, line: original(t.line) }))].sort((x, y) => x.line - y.line),
    stripped: stack !== null,
  };
}

// ── Planned tests ──────────────────────────────────────────────────────────────

const TODO_TAG = new RegExp(`^(${KEBAB}#${KEBAB}):\\s*`);
/** A title that opens like a tag and is not one: `Feature#3:`, `a#b#c:`. */
const TODO_TAG_LIKE = /^(\S+#\S*):(\s|$)/;
/** A bracket that ends a title and is no rule (`RULE_SUFFIX` has taken a rule off before this is read). */
const BRACKET_END = /\s*(\[[^[\]]*\])$/;

/** A todo's title taken apart: the tag, the title, the rule it claims. Null when the title carries no tag. */
export function parseTodoTitle(title: string, where: string): (PlannedTag & { title: string; rule: string | null }) | null {
  const m = TODO_TAG.exec(title);
  if (!m) {
    const like = TODO_TAG_LIKE.exec(title);
    if (like) parseTag(like[1], where);
    return null;
  }
  const rest = title.slice(m[0].length);
  const rule = RULE_SUFFIX.exec(rest);
  return { ...parseTag(m[1], where), title: rule ? rest.slice(0, rule.index) : rest, rule: rule ? rule[1] : null };
}

/** The tagged cases of one test file, without their tier: a test to write whose title is
 *  `<feature>#<slug>: …`, and a test written, its tag kept until the archive. A test to
 *  write whose title opens like a tag and is not one throws; a written test is only read when its title is
 *  exactly a tag — many titles of a repository open `name#part:` for other reasons, and the caller keeps those
 *  of real features. */
export function scanTodos(file: string, text: string, titles: TitleReader): Array<Omit<PlanTodo, 'tier'>> {
  if (!text.includes('#')) return [];
  const out: Array<Omit<PlanTodo, 'tier'>> = [];
  for (const t of titles.read(file, text).tests) {
    if (!t.planned && !TODO_TAG.test(t.title)) continue;
    const parsed = parseTodoTitle(t.title, `${file}:${t.line}`);
    if (parsed) out.push({ ...parsed, file, line: t.line, column: t.column, written: !t.planned, reproduction: t.reproduction === true, run: null, body: t.planned ? null : t.body ?? null, helpers: t.helpers });
  }
  return out;
}

/** The cases a feature will add to a journey, declared in one journey test and written by nobody yet. */
export function scanJourneyCases(file: string, text: string, titles: TitleReader): JourneyCase[] {
  return titles.read(file, text).journeyCases;
}

/** The cases of a journey test that are written, each titled under its journey. */
export function scanJourneyTests(file: string, text: string, titles: TitleReader): JourneyTest[] {
  return titles.read(file, text).tests.flatMap((t) => (t.journey !== undefined && !t.planned ? [{ journey: t.journey, title: t.title }] : []));
}

export function todosByTier(piece: PlanPiece): Record<Tier, PlanTodo[]> {
  return { narrative: piece.todos.filter((t) => t.tier === 'narrative'), server: piece.todos.filter((t) => t.tier === 'server'), unit: piece.todos.filter((t) => t.tier === 'unit') };
}

// ── The tests a commit added and deleted ───────────────────────────────────────

/** Planned cases replaced by written tests of the same journey and title. */
function completedJourneyTitles(feature: string, before: TestFile, after: TestFile): string[] {
  const key = (c: { journey?: string; title: string }) => JSON.stringify([c.journey, c.title]);
  const planned = (file: TestFile) => file.journeyCases.filter((c) => c.feature === feature);
  const cases = planned(before);
  const removed = linesOver(cases.map(key), planned(after).map(key));
  const written = (file: TestFile) => file.tests.filter((t) => t.journey !== undefined).map(key);
  const added = linesOver(written(after), written(before));
  const titles = new Map(cases.map((c) => [key(c), c.title]));
  return removed.flatMap((id) => {
    const index = added.indexOf(id);
    if (index < 0) return [];
    added.splice(index, 1);
    return [titles.get(id)!];
  });
}

/**
 * What one commit did to the tests of one file, read against the plan the file carried before it. `before` and
 * `after` are the file's text on each side of the commit, empty when it did not exist.
 *
 *  - `planned`: a test a `@planned` comment of the feature stood on, and that comment is gone — the test was
 *    deleted (`@planned.remove`) or changed as planned;
 *  - `deleted`: a title that is gone with no such comment on it. A title also goes when its test is extended
 *    and retitled to a planned one, which the plan says in a note on that title ("no case is added"): as many
 *    deletions as such titles were written are not counted;
 *  - `untagged`: a title that came in with no `<feature>#<piece>:` tag. A test a comment planned to change may
 *    be retitled: as many arrivals as such tests lost their title are not counted. A tagged title is the plan's:
 *    planned, it was a todo; not planned, it is a line of the piece's delta. A written journey case keeps
 *    its approved title without a piece tag.
 *
 * `rewritten` is the tagged titles that took the place of a test a comment planned to change: the one the comment
 * words, else those of a piece that came in as many as such tests lost their title. Where more came than went,
 * which of them is the rewrite cannot be told, and none is said to be.
 *
 * `came` and `gone` are every title that arrived and left, with no judgement: which commit moved a title.
 * `edited` is every written test of the feature it left under its title and edited (`testsEdited`).
 */
export function testChanges(feature: string, file: string, before: string, after: string, titles: TitleReader): { untagged: string[]; deleted: string[]; planned: Array<{ title: string; removes: boolean; text: string }>; rewritten: string[]; came: string[]; gone: string[]; edited: NonNullable<PieceCommit['edited']> } {
  const beforeFile = titles.read(file, before);
  const afterFile = titles.read(file, after);
  const writtenTitles = (read: TestFile) => read.tests.filter((t) => !t.planned).map((t) => t.title);
  const was = writtenTitles(beforeFile);
  const now = writtenTitles(afterFile);
  const gone = linesOver(was, now);
  const came = linesOver(now, was);
  const key = (c: StaticSite) => `${c.removes} ${c.slug} ${c.on} ${c.text}`;
  const still = scanPlannedComments(file, after, titles).filter((c) => c.feature === feature).map(key);
  const done = plannedComments(file, before, titles).filter((c) => c.site.feature === feature && !still.includes(key(c.site)));
  const onTest = done.flatMap(({ site, stand }) => {
    const title = stand?.test ?? null;
    return title !== null && was.includes(title) ? [{ title, removes: site.removes, text: site.text, slug: site.slug }] : [];
  });
  // A planned title an existing test was extended into, and that is written now.
  const extended = done.filter(({ site, stand }) => !site.removes && /\bno case is added\b/.test(site.text) && came.includes(stand?.test ?? '')).length;
  const retitled = onTest.filter((c) => !c.removes && gone.includes(c.title)).length;
  const deleted = linesOver(gone, onTest.map((c) => c.title));
  const todos = beforeFile.tests.filter((t) => t.planned).map((t) => t.title);
  const arrived = came.filter((title) => TODO_TAG.test(title) && !todos.includes(title)).map((title) => parseTodoTitle(title, file)!).filter((t) => t.feature === feature);
  const rewritten = [...new Set(arrived.map((t) => t.slug))].flatMap((slug) => {
    const of = arrived.filter((t) => t.slug === slug);
    const changed = onTest.filter((c) => c.slug === slug && !c.removes && gone.includes(c.title)).map((c) => c.text.replace(/^rewritten:\s*/, ''));
    const worded = of.filter((t) => changed.includes(t.title));
    const rest = of.filter((t) => !worded.includes(t));
    return [...worded, ...(rest.length === changed.length - worded.length ? rest : [])];
  }).map((t) => reproductionKeyOf({ file, ...t }));
  const untagged = linesOver(came, completedJourneyTitles(feature, beforeFile, afterFile))
    .filter((title) => !TODO_TAG.test(title));
  return { planned: onTest.map(({ slug: _slug, ...c }) => c), rewritten, deleted: deleted.length <= extended ? [] : deleted, untagged: untagged.length <= retitled ? [] : untagged, came, gone, edited: testsEdited(feature, file, before, after, titles) };
}

/**
 * The written tests of `feature` that one commit edited in one file, a line a thing it changed: a test titled
 * the same on both sides of it whose own lines moved (`helper` null), or the lines of a helper it rests on, or
 * whether it rests on it (`TestTitle.helpers`). A test the commit only declares otherwise, as a reproduction
 * made a written test, is not edited: its declaration is no line of it. None where the stack hashes no test.
 */
function testsEdited(feature: string, file: string, before: string, after: string, titles: TitleReader): NonNullable<PieceCommit['edited']> {
  const written = (text: string) => titles.read(file, text).tests.filter((t) => t.body !== undefined && TODO_TAG.test(t.title));
  const hashes = (t: TestTitle) => new Map<string | null, string>([[null, t.body!], ...(t.helpers ?? []).map((h) => [h.name, h.hash] as [string, string])]);
  const was = new Map(written(before).map((t) => [t.title, hashes(t)]));
  return written(after).flatMap((t) => {
    const [then, now, tag] = [was.get(t.title), hashes(t), parseTodoTitle(t.title, file)!];
    if (!then || tag.feature !== feature) return [];
    return [...new Set([...then.keys(), ...now.keys()])].filter((name) => then.get(name) !== now.get(name)).map((helper) => ({ slug: tag.slug, key: reproductionKeyOf({ file, ...tag }), helper }));
  });
}

// ── `plan.md` and the rules of `spec.md` ───────────────────────────────────────

const SLUG_REF = new RegExp(`(^|[\\s(\`])#(${KEBAB})(?![a-z0-9-])`, 'g');

/** The `#slug`s a text names, in order, each once. */
export function slugRefs(text: string): string[] {
  return [...new Set([...text.matchAll(SLUG_REF)].map((m) => m[2]))];
}

/** A text's `#slug`s replaced through `link`, the rest left as it is. */
export function replaceSlugRefs(text: string, link: (slug: string) => string): string {
  return text.replace(SLUG_REF, (_m, before: string, slug: string) => `${before}${link(slug)}`);
}

const ASK = /^To confirm:\s*/;
const CONFIRMED = /^Confirmed:\s*/;
const CHANGED = /^Changed(?: (\(routine\)))?:\s*/;
/** Whether a paragraph of `plan.md`, or its first line, is a `Changed:` one, routine or not. */
export const opensAChange = (text: string) => CHANGED.test(text);
const NOTE = /^Note:\s*/;
const PIECE_KIND = /^Kind:/;

/** The facet of a piece that holds its notes. */
export const NOTES = 'notes';
/** The facets whose lines are their own notice: listed, drawn as what they are, named by no edit. */
export const isOwnNotice = (facet: string) => facet === 'question' || facet === NOTES;
/** The facets an edit may name and need not: a line of one that no edit names is listed, and no failure. */
export const asksNoEdit = (facet: string) => isOwnNotice(facet) || facet === BESIDE || facet === IN_PERSON || facet === REWRITTEN;

/** A clause names a function when it holds it in backticks, alone or opening a call. */
export const names = (sentence: string, fn: string) => sentence.includes(`\`${fn}\``) || sentence.includes(`\`${fn}(`);

const anchorOf = (title: string) => `decision-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

/** A section as a unit the reviewer approves: a piece by its tag, a bug and a decision by their title. */
export const unitNameOf = (section: Pick<PlanSection, 'piece' | 'bug' | 'title'>) => (section.piece !== null ? `#${section.piece}` : section.bug ? `Bug: ${section.title}` : section.title);

const PIECE_TITLE = new RegExp(`^#(${KEBAB})$`);
/** A bug's section: what is wrong, as its title. */
const BUG_TITLE = /^Bug:\s*(.*)$/;

export const WAIVERS_SECTION = 'Rules no test holds';

/** The items of "## Rules no test holds": a list and nothing else, each item opening with the rule's slug. */
function waiversOf(section: MdSection | undefined, file: string): PlanWaiver[] {
  if (!section) return [];
  const stray = section.blocks.find((b) => b.kind === 'p');
  if (stray) throw new Error(`comprehension-plan: ${file}:${stray.line} — "## ${WAIVERS_SECTION}" holds a list and nothing else: "- **the-rule** why no test holds it"`);
  const items = section.blocks.flatMap((b) => (b.kind === 'ul' ? b.items : []));
  const bare = items.find((i) => i.slug === null || i.text.replace(ASK, '').trim() === '');
  if (bare) throw new Error(`comprehension-plan: ${file}:${bare.line} — a waiver names its rule in bold, then says why no test holds it: "- **the-rule** the reason"`);
  const twice = items.find((r, i) => items.findIndex((o) => o.slug === r.slug) !== i);
  if (twice) throw new Error(`comprehension-plan: ${file}:${twice.line} — two waivers name [${twice.slug}]`);
  return items.map((i) => ({ rule: i.slug!, reason: i.text.replace(ASK, ''), toConfirm: ASK.test(i.text), line: i.line }));
}

export const DELIVERY_SECTION = 'Delivery';

/** The lots in the groups they are built in: a lot marked `parallel` joins the group of the lot above it, any
 *  other opens one. The groups are built in order, and the lots of one at the same time. */
export function lotWaves<L extends Pick<PlanLot, 'parallel'>>(lots: readonly L[]): L[][] {
  const waves: L[][] = [];
  for (const lot of lots) {
    if (lot.parallel && waves.length) waves[waves.length - 1].push(lot);
    else waves.push([lot]);
  }
  return waves;
}

/** What stands in brackets after a lot's slug, wherever a lot is printed: nothing for a `standard` lot built
 *  in its turn, which is what an item with no bracket says. */
export function lotMarks(lot: Pick<PlanLot, 'difficulty' | 'parallel'>): string {
  const marks = [...(lot.difficulty === 'standard' ? [] : [lot.difficulty]), ...(lot.parallel ? ['parallel'] : [])];
  return marks.length ? ` (${marks.join(', ')})` : '';
}

/** What stands in brackets after a lot's slug: its difficulty, `parallel`, or both in that order. */
const LOT_MARKS = /^\((?:(easy|standard|hard)(?:,\s*(parallel))?|(parallel))\)\s*/;
const LOT_MEMBER = new RegExp(`^([#@])(${KEBAB})(?![a-z0-9-])[\\s,]*`);

/** The items of "## Delivery": a list and nothing else. An item opens with the lot's slug in bold, then its
 *  difficulty when it is not `standard` and `parallel` when it may be built beside the lot above, then its
 *  pieces and screens, then the reason. A `#slug` in the reason is a mention, not a member. */
function lotsOf(section: MdSection | undefined, file: string): PlanLot[] {
  if (!section) return [];
  const form = '"- **the-lot** (hard, parallel) #piece #piece @screen — why these together, and why here"';
  const stray = section.blocks.find((b) => b.kind === 'p');
  if (stray) throw new Error(`comprehension-plan: ${file}:${stray.line} — "## ${DELIVERY_SECTION}" holds a list and nothing else: ${form}`);
  const lots = section.blocks.flatMap((b) => (b.kind === 'ul' ? b.items : [])).map((item): PlanLot => {
    if (item.slug === null) throw new Error(`comprehension-plan: ${file}:${item.line} — a lot opens with its bold kebab-case slug: ${form}`);
    let rest = item.text;
    const marks = LOT_MARKS.exec(rest);
    const difficulty = (marks?.[1] ?? 'standard') as Difficulty;
    const parallel = Boolean(marks?.[2] ?? marks?.[3]);
    rest = rest.replace(LOT_MARKS, '');
    const pieces: string[] = [];
    const screens: string[] = [];
    for (let m = LOT_MEMBER.exec(rest); m; m = LOT_MEMBER.exec(rest)) {
      (m[1] === '#' ? pieces : screens).push(m[2]);
      rest = rest.slice(m[0].length);
    }
    const reason = rest.replace(/^[—–:-]\s*/, '').trim();
    if (pieces.length + screens.length === 0 || reason === '') throw new Error(`comprehension-plan: ${file}:${item.line} — lot "${item.slug}" names what it delivers, then says why: ${form}`);
    return { slug: item.slug, difficulty, parallel, pieces, screens, reason, line: item.line };
  });
  const twice = lots.find((l, i) => lots.findIndex((o) => o.slug === l.slug) !== i);
  if (twice) throw new Error(`comprehension-plan: ${file}:${twice.line} — two lots are named "${twice.slug}"`);
  if (lots[0]?.parallel) throw new Error(`comprehension-plan: ${file}:${lots[0].line} — lot "${lots[0].slug}" is the first, and "parallel" says a lot may be built beside the one above it`);
  return lots;
}

export const ELSEWHERE_SECTION = 'Planned elsewhere';

const POINTER = new RegExp(`^#(${KEBAB})(?![a-z0-9-])\\s*[—–:-]\\s*`);

/** The items of "## Planned elsewhere": a list and nothing else. An item opens with the repository in bold,
 *  then the piece's tag, then what this plan relies on. */
function pointersOf(section: MdSection | undefined, file: string): PlanPointer[] {
  if (!section) return [];
  const form = '"- **the-repository** #the-piece — what this plan relies on, and which pieces here stand on it"';
  const stray = section.blocks.find((b) => b.kind === 'p');
  if (stray) throw new Error(`comprehension-plan: ${file}:${stray.line} — "## ${ELSEWHERE_SECTION}" holds a list and nothing else: ${form}`);
  const pointers = section.blocks.flatMap((b) => (b.kind === 'ul' ? b.items : [])).map((item): PlanPointer => {
    const named = POINTER.exec(item.text);
    const reason = named ? item.text.slice(named[0].length).trim() : '';
    if (item.slug === null || !named || reason === '') throw new Error(`comprehension-plan: ${file}:${item.line} — a piece planned elsewhere names its repository in bold, then its tag, then says what this plan relies on: ${form}`);
    return { repository: item.slug, slug: named[1], reason, line: item.line };
  });
  const twice = pointers.find((p, i) => pointers.findIndex((o) => o.slug === p.slug) !== i);
  if (twice) throw new Error(`comprehension-plan: ${file}:${twice.line} — two pieces planned elsewhere are tagged #${twice.slug}`);
  return pointers;
}

const RESERVED_SECTIONS = [WAIVERS_SECTION, DELIVERY_SECTION, ELSEWHERE_SECTION];

const LINE_CLAIM = new RegExp(`^(${CLAIM_KINDS.join('|')})\\s+(?:"([^"]+)"|(\\S+))$`);
const COMMIT_CLAIM = new RegExp(`^${COMMIT}\\s+([0-9a-f]{7,40})$`);
const AFFECTS_CLAIM = new RegExp(`^affects\\s+(#${KEBAB}(?::${KEBAB}|\\s+"[^"]+")|@${KEBAB}\\s+"[^"]+")$`);
const SPLIT_FROM_CLAIM = new RegExp(`^split-from\\s+(#${KEBAB})$`);
const OPENS_A_CLAIM = new RegExp(`^(${[...CLAIM_KINDS, COMMIT, 'affects', 'split-from'].join('|')})\\s`);

/**
 * A paragraph's words, and what it names after its last ` → `: the lines of the difference, a kind and a
 * fragment each, and the commits, parted by `;`. A `Changed:` names both. A question names commits only
 * (`linesToo` false), and its own words may hold an arrow: what follows one is read as claims when it opens as
 * a claim does.
 */
function claimsOf(whole: string, file: string, line: number, linesToo = true): { text: string; claims: PlanChange['claims']; commits: string[]; affects: string[]; splitFrom: string | null } {
  const arrow = whole.lastIndexOf(' → ');
  const tail = arrow < 0 ? '' : whole.slice(arrow + 3);
  if (arrow < 0 || (!linesToo && !OPENS_A_CLAIM.test(tail))) return { text: whole, claims: [], commits: [], affects: [], splitFrom: null };
  const claims: PlanChange['claims'] = [];
  const commits: string[] = [];
  const affects: string[] = [];
  let splitFrom: string | null = null;
  for (const c of tail.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((x) => x.trim()).filter(Boolean)) {
    const commit = COMMIT_CLAIM.exec(c);
    const named = commit ? null : LINE_CLAIM.exec(c);
    const affected = AFFECTS_CLAIM.exec(c);
    const split = SPLIT_FROM_CLAIM.exec(c);
    if (commit) commits.push(commit[1]);
    else if (split && linesToo) {
      if (splitFrom !== null) throw new Error(`comprehension-plan: ${file}:${line} — a Changed paragraph names one split-from source`);
      splitFrom = split[1];
    }
    else if (split) throw new Error(`comprehension-plan: ${file}:${line} — split-from belongs to Changed:, not To confirm:`);
    else if (affected && linesToo) {
      if (affects.includes(affected[1])) throw new Error(`comprehension-plan: ${file}:${line} — affects ${affected[1]} is named twice`);
      affects.push(affected[1]);
    }
    else if (affected) throw new Error(`comprehension-plan: ${file}:${line} — affects belongs to Changed:, not To confirm:`);
    else if (named && linesToo) claims.push({ kind: named[1], fragment: named[2] ?? named[3] });
    else if (named) throw new Error(`comprehension-plan: ${file}:${line} — "${c}" names a line of a difference, and a "To confirm:" has none: after " → " it names commits, "${COMMIT} <hash>", parted by ";"`);
    else throw new Error(`comprehension-plan: ${file}:${line} — "${c}" is no claim: after " → ", a kind (${CLAIM_KINDS.join(', ')}) and a fragment of the line, affects #piece:place, affects #piece "fragment" or affects @screen "fragment" for a journey case, split-from #piece, or "${COMMIT}" and seven digits of its hash or more, claims parted by ";"`);
  }
  return { text: whole.slice(0, arrow), claims, commits, affects, splitFrom };
}

export function planDocOf(intent: Intent, file: string): PlanDoc {
  const waivers = waiversOf(intent.sections.find((s) => s.title === WAIVERS_SECTION), file);
  const lots = lotsOf(intent.sections.find((s) => s.title === DELIVERY_SECTION), file);
  const pointers = pointersOf(intent.sections.find((s) => s.title === ELSEWHERE_SECTION), file);
  // A piece's section stands under the bug whose section is the last one above it.
  let under: string | null = null;
  const sections = intent.sections.filter((s) => !RESERVED_SECTIONS.includes(s.title)).map((s): PlanSection => {
    const texts = s.blocks.flatMap((b) => (b.kind === 'p' ? [b.text] : b.items.map((i) => i.text)));
    const piece = PIECE_TITLE.exec(s.title)?.[1] ?? null;
    if (piece === null) {
      const marker = s.blocks.find((b) => b.kind === 'p' && PIECE_KIND.test(b.text));
      if (marker && marker.kind === 'p') throw new Error(`comprehension-plan: ${file}:${marker.line} — "Kind:" belongs to a piece's section, "## #the-slug"`);
    }
    const bug = BUG_TITLE.exec(s.title);
    if (bug && bug[1] === '') throw new Error(`comprehension-plan: ${file}:${s.line} — "## ${s.title}": a bug's section is titled with what is wrong, "## Bug: <what whoever meets it sees>"`);
    const title = bug ? bug[1] : s.title;
    const anchor = piece !== null ? `piece-${piece}` : bug ? anchorOf(title).replace(/^decision-/, 'bug-') : anchorOf(title);
    if (bug) under = anchor;
    if (piece === null && s.title.startsWith('#')) throw new Error(`comprehension-plan: ${file}:${s.line} — "## ${s.title}": a piece's section is titled with its tag alone, "## #the-slug"`);
    const changed = s.blocks.flatMap((b) => {
      if (b.kind !== 'p') return [];
      const opening = CHANGED.exec(b.text);
      if (!opening) {
        // Read as prose, a misspelt mark would leave the edit out of the review.
        if (/^Changed\s*\(/i.test(b.text)) throw new Error(`comprehension-plan: ${file}:${b.line} — a paragraph that says what moved opens "Changed:", or "Changed (routine):" when nothing the product does and nothing a piece promises moved`);
        return [];
      }
      const { text, claims, commits, affects, splitFrom } = claimsOf(b.text.replace(CHANGED, ''), file, b.line);
      const bold = /^\*\*(.+?)\*\*\s*/.exec(text);
      return [{ routine: opening[1] !== undefined, what: bold ? bold[1].replace(/\.$/, '') : null, why: bold ? text.slice(bold[0].length) : text, text, claims, commits, affects, splitFrom, line: b.line }];
    });
    return { ...s, title, anchor, piece, bug: bug !== null, under: piece === null ? null : under, slugs: slugRefs(texts.join('\n')), changed };
  });
  const twice = sections.find((s, i) => sections.findIndex((o) => o.anchor === s.anchor) !== i);
  if (twice) throw new Error(`comprehension-plan: ${file}:${twice.line} — two sections are titled "${twice.title}"`);
  return { file, title: intent.title, lead: intent.lead, sections, waivers, lots, pointers };
}

/** A piece's section taken apart. After optional metadata it opens with its statement; at most one paragraph opens
 *  `To confirm:`. A paragraph opening `Changed:` is the section's (`PlanSection.changed`), not the reason's. */
export function pieceDocOf(section: PlanSection, file: string): PlanPieceDoc {
  const markers = section.blocks.filter((b): b is Extract<MdBlock, { kind: 'p' }> => b.kind === 'p' && PIECE_KIND.test(b.text));
  for (const marker of markers) {
    if (marker.text !== 'Kind: refactoring') throw new Error(`comprehension-plan: ${file}:${marker.line} — the piece kind is "Kind: refactoring", a paragraph of its own`);
    if (marker !== section.blocks[0]) throw new Error(`comprehension-plan: ${file}:${marker.line} — "Kind: refactoring" stands once, immediately after "## ${section.title}", before its statement`);
  }
  const kind = markers.length ? 'refactoring' : null;
  const [first, ...rest] = kind ? section.blocks.slice(1) : section.blocks;
  if (!first || first.kind !== 'p' || ASK.test(first.text) || CONFIRMED.test(first.text) || CHANGED.test(first.text) || NOTE.test(first.text)) throw new Error(`comprehension-plan: ${file}:${section.line} — "## ${section.title}" opens with its statement, one paragraph saying what the piece changes`);
  const asks = rest.filter((b): b is Extract<MdBlock, { kind: 'p' }> => b.kind === 'p' && ASK.test(b.text));
  if (asks.length > 1) throw new Error(`comprehension-plan: ${file}:${asks[1].line} — "## ${section.title}" holds ${asks.length} "To confirm:" paragraphs, and a piece asks one thing`);
  let ask: PlanPieceDoc['ask'] = null;
  if (asks[0]) {
    const { text, commits } = claimsOf(asks[0].text.replace(ASK, ''), file, asks[0].line, false);
    const bold = /^\*\*(.+?)\*\*\s*/.exec(text);
    ask = { question: bold ? bold[1] : text, detail: bold ? text.slice(bold[0].length) : '', commits, line: asks[0].line };
  }
  const notes = rest.flatMap((b): PlanNote[] => {
    if (b.kind !== 'p' || !NOTE.test(b.text)) return [];
    const text = b.text.replace(NOTE, '');
    const bold = /^\*\*(.+?)\*\*\s*/.exec(text);
    return [{ what: bold ? bold[1].replace(/\.$/, '') : null, detail: bold ? text.slice(bold[0].length) : text, text, line: b.line }];
  });
  const confirmed = rest.flatMap((b) => (b.kind === 'p' && CONFIRMED.test(b.text) ? [{ text: b.text.replace(CONFIRMED, '').replace(/^\*\*(.+?)\*\*/, '$1'), line: b.line }] : []));
  return { section, kind, what: first.text, why: rest.filter((b) => b !== asks[0] && !(b.kind === 'p' && (CHANGED.test(b.text) || NOTE.test(b.text) || CONFIRMED.test(b.text)))), ask, confirmed, notes };
}

/** The lines the approval holds as a piece's reason: its reason, then what the reviewer confirmed. */
const reasonLinesOf = (doc: PlanPieceDoc) => [...blockTexts(doc.why), ...doc.confirmed.map((c) => c.text)];

export const RULES_SECTION = 'Behavioral requirements';

/** The rules of a `spec.md`: every item of its "Behavioral requirements" section, each opening with its slug. */
export function rulesOf(intent: Intent, file: string): Array<Omit<PlanRule, 'owners' | 'waiver'>> {
  const obsolete = intent.sections.find((s) => s.title === 'Rules no screen shows');
  if (obsolete) throw new Error(`comprehension-plan: ${file}:${obsolete.line} — rename "${obsolete.title}" to "${RULES_SECTION}"`);
  const section = intent.sections.find((s) => s.title === RULES_SECTION);
  if (!section) return [];
  for (const b of section.blocks) {
    if (b.kind !== 'ul') continue;
    const bare = b.items.find((i) => i.slug === null);
    if (bare) throw new Error(`comprehension-plan: ${file}:${bare.line} — a rule of "${RULES_SECTION}" opens with its bold kebab-case slug: "- **the-slug** ${bare.text.slice(0, 30)}…"`);
  }
  const rules = sluggedItems(intent, RULES_SECTION).map((i) => ({ slug: i.slug!, text: i.text, line: i.line }));
  const twice = rules.find((r, i) => rules.findIndex((o) => o.slug === r.slug) !== i);
  if (twice) throw new Error(`comprehension-plan: ${file}:${twice.line} — two rules are named "${twice.slug}"`);
  return rules;
}

// ── The snapshot and the delta ─────────────────────────────────────────────────

/** A site, a comment and a test as a line of the snapshot: what the approval holds of each. */
/** A site as a line of the plan. What it expects is part of what is approved: a diagnosis is its values. */
export const siteLineOf = (x: Pick<PlanSite, 'change' | 'file' | 'fn' | 'sentence' | 'expect' | 'distinct'>) => `${x.change} ${x.file} in ${x.fn} — ${x.sentence}${x.expect ? ` ⇒ ${x.expect}` : ''}${x.distinct.length ? ` ⇒ distinct ${x.distinct.join(' ')}` : ''}`;
export const commentLineOf = (x: StaticSite) => `${x.removes ? 'removes' : 'changes'} ${x.file} — ${x.text}`;
export const testLineOf = (t: PlanTodo) => `${t.tier} ${t.file} — ${t.title}${t.rule ? ` [${t.rule}]` : ''}`;
const caseLineOf = (c: JourneyCase) => `${c.journey} · ${c.screen} — ${c.title}`;

/** The facet of a piece's delta that holds the tests the plan had changed and that were retitled on the way, under
 *  the piece's tag (`PieceCommit.rewritten`). The approved comment said it: an edit may name one and need not,
 *  and a piece that moved in nothing else is as approved. No snapshot holds the facet. */
export const REWRITTEN = 'rewritten';

/** The facet of a piece that holds its reproductions as written: a line a test, its body's hash last. */
export const REPRODUCTIONS = 'reproductions';
/** A reproduction by what does not move when it is fixed: its file and its title. */
export const reproductionKeyOf = (t: Pick<PlanTodo, 'file' | 'title' | 'rule'>) => `${t.file} — ${t.title}${t.rule ? ` [${t.rule}]` : ''}`;
const BODY = ' ⇒ ';
export const reproductionLineOf = (t: PlanTodo) => `${reproductionKeyOf(t)}${BODY}${t.body}`;
/** The key of a line of the facet: the line without its hash. */
const reproductionOfLine = (line: string) => line.slice(0, line.lastIndexOf(BODY));
/** The facet of a piece that holds what its reproductions rest on in their own file (`PlanTodo.helpers`): a line
 *  a helper, after its test's key, its lines' hash last. An approval that holds no such facet for a piece says
 *  nothing of its helpers (`diffSnapshots`). */
export const HELPERS = 'helpers';
export const helperLinesOf = (t: PlanTodo) => (t.helpers ?? []).map((h) => `${reproductionKeyOf(t)}${BODY}${h.name}${BODY}${h.hash}`);
/** The tests a piece's approval holds as written: its reproductions, and those it held as such, now fixed. */
const heldAsWritten = (piece: Pick<PlanPiece, 'todos' | 'reproduced'>) => piece.todos.filter((t) => t.body !== null && (t.reproduction || piece.reproduced.includes(reproductionKeyOf(t))));

const blockTexts = (blocks: MdBlock[]) => blocks.flatMap((b) => (b.kind === 'p' ? [b.text] : b.items.map((i) => `- ${i.slug ? `**${i.slug}** ` : ''}${i.text}`)));

/** The plan as lines. A piece is its statement, its reason, its sites and its comments — those still planned,
 *  then those that are code (`PlanPiece.built`) — and its tests, written or not; a piece whose every site was
 *  implemented and that has no tagged test is still its section. A decision is its text, `Changed:` paragraphs
 *  left out. A story is the steps of a narrative the plan lands in. */
export function snapshotOf(plan: Pick<Plan, 'pieces' | 'doc' | 'journeyCases'> & Partial<Pick<Plan, 'builtCases'>>, stories: Array<{ title: string; steps: string[] }>): PlanSnapshot {
  const units: SnapshotUnit[] = plan.pieces.map((piece) => ({
    kind: 'piece',
    name: `#${piece.slug}`,
    facets: {
      ...(piece.doc?.kind ? { kind: [piece.doc.kind] } : {}),
      statement: piece.doc ? [piece.doc.what] : [],
      reason: piece.doc ? reasonLinesOf(piece.doc) : [],
      sites: [...piece.sites.map(siteLineOf), ...piece.built.sites],
      comments: [...piece.statics.map(commentLineOf), ...piece.built.comments],
      tests: piece.todos.map(testLineOf),
      // A reproduction as written, and still as written once it passes: a body edited since the approval is a
      // line of the delta. A test the approval did not hold as one is no line, written or not.
      [REPRODUCTIONS]: heldAsWritten(piece).map(reproductionLineOf),
      // What each rests on in its own file: a fixture edited under a test whose lines did not move is a line too.
      [HELPERS]: heldAsWritten(piece).flatMap(helperLinesOf),
      // An approved plan holds none: a question a later stage raises is a line of the delta.
      question: piece.doc?.ask ? [askLine(piece.doc.ask)] : [],
      // What it was built with, told for whoever builds on it: listed when new, and asks nothing.
      [NOTES]: (piece.doc?.notes ?? []).map((n) => n.text),
    },
  }));
  const doc = plan.doc;
  if (doc) {
    for (const section of doc.sections) {
      if (section.piece !== null) {
        if (plan.pieces.some((x) => x.slug === section.piece)) continue;
        const own = pieceDocOf(section, doc.file);
        units.push({ kind: 'piece', name: `#${section.piece}`, facets: { ...(own.kind ? { kind: [own.kind] } : {}), statement: [own.what], reason: reasonLinesOf(own), sites: [], comments: [], tests: [] } });
      } else units.push({ kind: 'decision', name: unitNameOf(section), facets: { text: blockTexts(section.blocks.filter((b) => !(b.kind === 'p' && CHANGED.test(b.text)))) } });
    }
    if (doc.waivers.length) units.push({ kind: 'waivers', name: WAIVERS_SECTION, facets: { waivers: doc.waivers.map((w) => `${w.rule} — ${w.toConfirm ? 'To confirm: ' : ''}${w.reason}`) } });
    // A pointer carries its reason, as a waiver and a lot do: one that moves is listed, and asks nothing more.
    if (doc.pointers.length) units.push({ kind: 'elsewhere', name: ELSEWHERE_SECTION, facets: { pointers: doc.pointers.map((p) => `${p.repository} #${p.slug} — ${p.reason}`) } });
    if (doc.lots.length) units.push({ kind: 'delivery', name: DELIVERY_SECTION, facets: { lots: doc.lots.map((l) => `${l.slug}${lotMarks(l)} ${[...l.pieces.map((x) => `#${x}`), ...l.screens.map((x) => `@${x}`)].join(' ')} — ${l.reason}`) } });
  }
  const cases = [...plan.journeyCases.map(caseLineOf), ...(plan.builtCases ?? [])];
  if (cases.length) units.push({ kind: 'journey', name: 'Journey cases', facets: { cases } });
  for (const story of stories) units.push({ kind: 'story', name: story.title, facets: { steps: story.steps } });
  return { units };
}

/** What a snapshot names the sequence a plan declares for a narrative, beside the narrative as it runs. */
const INTENDED = 'Intended narrative — ';
const intendedName = (title: string) => `${INTENDED}${title}`;
/** The title of the narrative a story unit is of, whether it holds the planned sequence or the one that runs. */
export const narrativeOfStory = (name: string) => (name.startsWith(INTENDED) ? name.slice(INTENDED.length) : name);

/** The facets of a piece whose lost line is a change of the plan. A site or a comment that went was
 *  implemented, or dropped: the delta lists it and asks nothing. */
const LOSS_IS_A_CHANGE = ['statement', 'reason', 'kind', 'tests'];
/** A question is its own notice: it is listed, and answered, and asks for no `Changed:` beside it. So is a
 *  note: it is listed, and read. */
const ASKS_NOTHING = ['question', NOTES, REWRITTEN];

/** A line of the unit tier: a unit title to write, or a comment on a test file that is neither a narrative's nor
 *  a journey's. It touches neither the product's code nor what a narrative tells. */
export const isUnitTestLine = (facet: string, line: string, layout: Layout) => (facet === 'tests' ? line.startsWith('unit ')
  : facet === REPRODUCTIONS || facet === HELPERS ? layout.isUnitTest(/^(\S*)/.exec(line)?.[1] ?? '')
    : facet === 'comments' && layout.isUnitTest(/^\S+ (\S*)/.exec(line)?.[1] ?? ''));

/** The lines of `now` that `was` does not hold, each as many times as it is over. */
const linesOver = (now: string[], was: string[]) => {
  const left = [...was];
  return now.filter((line) => {
    const at = left.indexOf(line);
    if (at >= 0) left.splice(at, 1);
    return at < 0;
  });
};

/**
 * What differs from the approved plan, a unit at a time, in the order of the plan as it stands, then what is
 * gone. A reason is needed for a piece that gained a line of any facet or lost one of its statement, its reason
 * or its tests, and for a decision that is new or reads differently. A new piece under a new bug (`bugOf`, the
 * name of the bug's unit) asks nothing of its own: the bug's paragraph says why both are there. The waivers, the lots, the journey cases
 * and the stories are listed and ask nothing: a waiver and a lot carry their reason, and a story is listed only
 * where it is not told as approved, or is planned otherwise (`storyDeltas`). A `To confirm:` a later stage adds is listed too, and is its own notice. While no
 * delivery is approved, the delivery and the unit tier (`isUnitTestLine`) are the tasks stage's output: they are
 * read on the page lot by lot, and are no line of the delta. A line one piece lost and another gained,
 * word for word, is a move: it leaves both deltas and is returned apart, of second order. `rewritten` names the
 * planned rewrites, each by its test's key. `explained` says whether the unit's section holds a `Changed:`.
 */
export function diffSnapshots(approved: PlanSnapshot, now: PlanSnapshot, explained: (kind: UnitKind, name: string) => boolean, bugOf: (piece: string) => string | null, layout: Layout, rewritten: ReadonlySet<string> = new Set()): { delta: UnitDelta[]; moves: PlanMove[] } {
  const key = (u: SnapshotUnit) => `${u.kind} ${u.name}`;
  const was = new Map(approved.units.map((u) => [key(u), u]));
  // Until a delivery is approved, what the tasks stage writes is its output and no change of the plan: the
  // delivery itself, the unit titles, the comments on unit tests. Once one is approved, a test nobody planned is
  // a change like another.
  const tasksOpen = !approved.units.some((u) => u.kind === 'delivery');
  const still = new Set(now.units.map(key));
  const raw = [
    ...now.units.filter((u) => u.kind !== 'story').map((u) => ({ kind: u.kind, name: u.name, state: (was.has(key(u)) ? 'changed' : 'new') as UnitDelta['state'], before: was.get(key(u)), after: u as SnapshotUnit | undefined })),
    ...approved.units.filter((u) => u.kind !== 'story' && !still.has(key(u))).map((u) => ({ kind: u.kind, name: u.name, state: 'gone' as UnitDelta['state'], before: u as SnapshotUnit | undefined, after: undefined as SnapshotUnit | undefined })),
  ].filter((u) => !(tasksOpen && u.kind === 'delivery')).map((u) => ({
    ...u,
    facets: [...new Set([...Object.keys(u.after?.facets ?? {}), ...Object.keys(u.before?.facets ?? {})])]
      // An approval that holds no helper of the piece says nothing of them: they are compared once it is given again.
      .filter((facet) => !(facet === HELPERS && u.before && u.before.facets[HELPERS] === undefined))
      .map((facet) => ({ facet, added: linesOver(u.after?.facets[facet] ?? [], u.before?.facets[facet] ?? []), removed: linesOver(u.before?.facets[facet] ?? [], u.after?.facets[facet] ?? []) })),
  }));
  // A line one piece lost and another gained, word for word, moved: the same thing is planned, by another piece.
  const moves: PlanMove[] = [];
  const pieces = raw.filter((u) => u.kind === 'piece');
  for (const from of pieces) {
    for (const lost of from.facets) {
      // Classification belongs to each piece: moving a badge is two changes, not a moved clause.
      if (lost.facet === 'kind') continue;
      for (const text of [...lost.removed]) {
        const to = pieces.find((u) => u !== from && u.facets.some((f) => f.facet === lost.facet && f.added.includes(text)));
        if (!to) continue;
        const gained = to.facets.find((f) => f.facet === lost.facet)!;
        lost.removed.splice(lost.removed.indexOf(text), 1);
        gained.added.splice(gained.added.indexOf(text), 1);
        moves.push({ facet: lost.facet, text, from: from.name, to: to.name });
      }
    }
  }
  const delta: UnitDelta[] = [];
  for (const u of raw) {
    const facets = u.facets
      .map((f) => ({ ...f, added: f.added.filter((line) => !(tasksOpen && isUnitTestLine(f.facet, line, layout))) }))
      .flatMap((f) => {
        if (f.facet !== 'tests') return [f];
        const isRewrite = (line: string) => rewritten.has(line.slice(line.indexOf(' ') + 1));
        return [{ ...f, added: f.added.filter((line) => !isRewrite(line)) }, { facet: REWRITTEN, added: f.added.filter(isRewrite), removed: [] }];
      })
      .filter((f) => f.added.length + f.removed.length > 0);
    if (facets.length === 0 && u.state === 'changed') continue;
    const bug = u.kind === 'piece' && u.state === 'new' ? bugOf(u.name) : null;
    const joinsWithItsBug = bug !== null && !was.has(`decision ${bug}`);
    const asks = u.state !== 'gone' && !joinsWithItsBug && (u.kind === 'decision' || (u.kind === 'piece' && facets.some((f) => !ASKS_NOTHING.includes(f.facet) && (f.added.length > 0 || (f.removed.length > 0 && LOSS_IS_A_CHANGE.includes(f.facet))))));
    delta.push({ kind: u.kind, name: u.name, state: u.state, facets, reason: explained(u.kind, u.name) ? 'given' : asks ? 'needed' : 'none', edits: [], unclaimed: facets.flatMap(linesOf) });
  }
  return { delta: [...delta, ...storyDeltas(approved, now)], moves };
}

/**
 * The narratives that are not as approved. The approval holds a narrative twice when the plan changes it: as it
 * ran then, and as the plan leaves it. Building the plan turns the first into the second, which is no difference:
 *
 *  - the narrative that runs is listed for the sentences neither of the two holds, and for those it should still
 *    tell and does not. Once its planned sequence is gone, the plan as approved is all it may tell;
 *  - a planned sequence is listed for what is still to build and reads otherwise than approved;
 *  - a narrative the approval does not hold differs from nothing: it is listed only for its planned sequence.
 *
 * Steps are compared by their sentences: a step's label numbers the calls of its function, so it moves when
 * another step is added there, and a planned step is named by its id.
 */
function storyDeltas(approved: PlanSnapshot, now: PlanSnapshot): UnitDelta[] {
  const stepsOf = (snapshot: PlanSnapshot) => new Map(snapshot.units.filter((u) => u.kind === 'story').map((u) => [u.name, u.facets.steps]));
  const [was, is] = [stepsOf(approved), stepsOf(now)];
  // A step the plan removes is a line with no sentence: it tells nothing.
  const told = (lines: string[]) => lines.filter((line) => line.includes(STEP_SEP));
  const without = (lines: string[], others: string[]) => {
    const sentences = new Set(told(others).map(sentenceOfStep));
    return told(lines).filter((line) => !sentences.has(sentenceOfStep(line)));
  };
  const unit = (name: string, state: UnitDelta['state'], planned: boolean, added: string[], removed: string[]): UnitDelta[] => {
    if (added.length + removed.length === 0) return [];
    const facets = [{ facet: 'steps', added, removed }];
    return [{ kind: 'story', name, state, facets, reason: 'none', edits: [], unclaimed: facets.flatMap(linesOf), story: { planned, pieces: [] } }];
  };
  return [...new Set([...is.keys(), ...was.keys()].map(narrativeOfStory))].flatMap((title) => {
    const [ranThen, runs] = [was.get(title), is.get(title)];
    const [plannedThen, planned] = [was.get(intendedName(title)), is.get(intendedName(title))];
    const due = planned ? ranThen : plannedThen ?? ranThen;
    const departed = due === undefined ? [] : unit(title, runs ? 'changed' : 'gone', false,
      without(runs ?? [], [...due, ...(plannedThen ?? [])]),
      // While the plan is being built, a sentence it takes away may be told still, or be gone already.
      without(planned && plannedThen ? due.filter((line) => without([line], plannedThen).length === 0) : due, runs ?? []));
    const pending = planned === undefined ? [] : unit(intendedName(title), plannedThen ? 'changed' : 'new', true,
      without(without(planned, plannedThen ?? []), runs ?? []),
      without(without(plannedThen ?? [], planned), runs ?? []));
    return [...departed, ...pending];
  });
}

const linesOf = (f: UnitDelta['facets'][number]): DeltaLine[] => [...f.removed.map((text) => ({ facet: f.facet, sign: '−' as const, text })), ...f.added.map((text) => ({ facet: f.facet, sign: '+' as const, text }))];

/** Where a line of the delta stands: the function of a site, the file of a comment or of a test, else its facet.
 *  One line out and one line in at the same place are one rewording. */
export function placeOfLine(line: DeltaLine): string {
  // What a commit did beyond the plan is no rewording of anything: each line is its own place.
  if (line.facet === UNPLANNED || line.facet === BESIDE) return `${line.facet} ${line.text}`;
  const site = /^(?:changed|added|removed|evidence) (\S+) in (\S+) — /.exec(line.facet === 'sites' ? line.text : '');
  if (site) return `sites ${site[1]} ${site[2]}`;
  // A reproduction is its own place: its body as approved and its body now are one rewording. So is each helper.
  if (line.facet === REPRODUCTIONS || line.facet === HELPERS) return `${line.facet} ${reproductionOfLine(line.text)}`;
  const filed = /^\S+ (\S+) — /.exec(line.facet === 'comments' || line.facet === 'tests' ? line.text : '');
  return filed ? `${line.facet} ${filed[1]}` : line.facet;
}

/** The kind a claim names a line by. */
export function kindOfLine(line: DeltaLine): string {
  if (line.facet === 'sites') return 'code';
  if (line.facet === 'tests' || line.facet === REWRITTEN || line.facet === REPRODUCTIONS || line.facet === HELPERS) return 'test';
  if (line.facet === 'comments') return /^\S+ tests\//.test(line.text) ? 'test' : 'code';
  if (line.facet === UNPLANNED) return line.text.startsWith('test ') ? 'test' : 'code';
  if (line.facet === BESIDE) return 'code';
  if (line.facet === IN_PERSON) return line.text.startsWith('test ') ? 'test' : 'code';
  return line.facet;
}

// ── What a lot's commits did beyond the plan ───────────────────────────────────

/** The facet of a piece's delta that holds what its commits did and the plan did not say. Its lines are read
 *  from git, never from the plan: no snapshot holds them, and an approval covers the commits made before it. */
export const UNPLANNED = 'unplanned';

/** The facet of a piece's delta that holds what a lot changed at no place of the plan, in a file the plan names
 *  (`changedAway`). Read from git as `UNPLANNED` is, and unlike it listed, not asked about: a ripple and a small
 *  extraction are common and sound, so the reviewer is shown them, and an edit names one only when it is a
 *  decision. */
export const BESIDE = 'beside';

/** The facet of a piece's delta that holds what a commit reviewed in person changed beyond the plan
 *  (`reviewedInPerson`): read from git as `UNPLANNED` is, and like `BESIDE` listed, never a failure. The page
 *  asks one answer for the commit, not one for each line. */
export const IN_PERSON = 'in person';

/** One stretch of a file's difference since the approval. `was` is the old lines it took off and `now` the new
 *  lines it wrote, each null when there is none; `at` is where it stands in the old file and in the new: its
 *  first line, or the line it comes after when it holds none on that side. */
export interface Hunk {
  was: [number, number] | null;
  now: [number, number] | null;
  at: { old: number; now: number };
  removed: string[];
  added: string[];
}

/** A function as a change is read into it: its lines, and above them what stands directly on it. */
export interface FunctionLines {
  fn: string;
  /** The first line that stands on it: a decorator, a comment, else its own. */
  from: number;
  /** The line its name is on. */
  line: number;
  endLine: number;
}

/**
 * What a file's difference since the approval changed at no place of the plan, as lines of `BESIDE`.
 *
 * Where the stack gives the file's functions, a change is read by its function: one that changed and that no
 * place names is listed. A line written is read into the function that holds it as the code stands
 * (`functions`), a line taken off into the one that held it when the plan was approved (`was`): what a removed
 * function loses is its own, never the loss of the one under it. A function that no longer stands is listed
 * as removed, unless a place names it, as the place that removes it does. A function nested in one a place
 * names is that place's, and is not listed. Nor is a line in no function (an import, a constant: what a place
 * brings with it), nor the helper of a place: a new function that a line written in a function a place names,
 * or in another such helper, names. A function is new when the file held none of its name at the approval.
 *
 * Where it gives none (a template, a stylesheet), a place has no extent to read a change into: its tag stands
 * above what it changes, and nothing says how far down that goes. So only what is certain is listed: a change
 * above the first place of the file. A file that held no tag of the feature at the approval lists nothing.
 */
export function changedAway(file: string, hunks: Hunk[], feature: string, named: ReadonlySet<string>, functions: FunctionLines[], was: FunctionLines[]): string[] {
  if (functions.length === 0) {
    const tagged = hunks.flatMap((h) => h.removed.flatMap((text, i) => (text.includes(`${feature}#`) ? [h.was![0] + i] : [])));
    if (tagged.length === 0) return [];
    const first = Math.min(...tagged);
    const above = hunks.filter((h) => (h.was ? h.was[1] : h.at.old) < first);
    const said = (h: Hunk) => (h.now === null ? `${h.removed.length === 1 ? 'a line' : `${h.removed.length} lines`} taken off after line ${h.at.now}` : h.now[0] === h.now[1] ? `line ${h.now[0]}` : `lines ${h.now[0]}–${h.now[1]}`);
    return above.length ? [`lines ${file} — changed above the first place of the file: ${above.map(said).join(', ')}`] : [];
  }
  // The innermost function that holds a line: the one whose name comes last and, of two named on one line,
  // the one that ends first. Two with one name line and one last line no line tells apart (a function that
  // returns a function, `const stepper = (field) => function moveFigure() {…}`): the last listed is taken.
  const holder = (among: FunctionLines[], line: number) => {
    const holding = among.filter((f) => f.from <= line && line <= f.endLine);
    const innermost = holding.filter((f) => !holding.some((g) => g.line > f.line || (g.line === f.line && g.endLine < f.endLine)));
    return innermost[innermost.length - 1] ?? null;
  };
  const holders = (among: FunctionLines[], stretch: [number, number] | null) => (stretch ? Array.from({ length: stretch[1] - stretch[0] + 1 }, (_, i) => holder(among, stretch[0] + i)) : []).filter((f): f is FunctionLines => f !== null);
  // A place's function is the place's with what is nested in it, as it is when the place is read as built.
  const ofAPlace = (among: FunctionLines[], f: FunctionLines) => among.some((g) => named.has(g.fn) && g.from <= f.from && f.endLine <= g.endLine);
  // A function that lost lines changed if one of its name still stands, and went if none does.
  const touched = new Set(hunks.flatMap((h) => holders(functions, h.now)));
  const gone = new Set<FunctionLines>();
  for (const f of hunks.flatMap((h) => holders(was, h.was))) {
    const stands = functions.find((g) => g.fn === f.fn);
    if (stands) touched.add(stands);
    else gone.add(f);
  }
  const names = (f: FunctionLines) => new RegExp(`\\b${f.fn.split('.').pop()!.replace(/[^A-Za-z0-9_]/g, '\\$&')}\\b`);
  const isNew = (f: FunctionLines) => !was.some((g) => g.fn === f.fn);
  // The lines written, each with the function it was written in.
  const written = hunks.flatMap((h) => h.added.map((text, i) => ({ text, in: holder(functions, h.now![0] + i) })));
  // The helpers of the places: found from the functions the places name, then from the helpers found.
  const others = [...touched].filter((f) => !ofAPlace(functions, f));
  const helpers = new Set<FunctionLines>();
  for (let found = true; found;) {
    found = false;
    for (const f of others) {
      if (helpers.has(f) || !isNew(f)) continue;
      if (!written.some((w) => w.in !== null && w.in !== f && (ofAPlace(functions, w.in) || helpers.has(w.in)) && names(f).test(w.text))) continue;
      helpers.add(f);
      found = true;
    }
  }
  const told = (list: FunctionLines[], how: (f: FunctionLines) => string) => [...list].sort((a, b) => a.line - b.line).map((f) => `function ${file} in ${f.fn} — ${how(f)}, and no place of the plan names it`);
  return [...told(others.filter((f) => !helpers.has(f)), (f) => (isNew(f) ? 'new' : 'changed')), ...told([...gone].filter((f) => !ofAPlace(was, f)), () => 'removed')];
}

/** The functions the places of a plan name in each file: those still planned, those built, those taken back,
 *  and the one the `built` call of a comment's place stands in. */
export function functionsNamed(pieces: PlanPiece[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const piece of pieces) for (const line of [...piece.sites.map(siteLineOf), ...piece.built.sites, ...piece.takenBack.sites]) {
    const m = /^\S+ (\S+) in (\S+) — /.exec(line);
    if (m) out.set(m[1], (out.get(m[1]) ?? new Set<string>()).add(m[2].replace(/#\d+$/, '')));
  }
  // The place a comment named is in no function until it is code: its `built` call says which it names.
  for (const piece of pieces) for (const mark of piece.marks) {
    if (mark.place !== undefined && piece.built.comments.includes(piece.ids[mark.place])) out.set(mark.file, (out.get(mark.file) ?? new Set<string>()).add(mark.fn.replace(/#\d+$/, '')));
  }
  return out;
}

/**
 * What the commits made since the approval changed at no place of the plan, by piece: each file of the
 * product's code they touched and the plan names, read once (`away`, which `changedAway` answers from git).
 *
 * A line goes to the piece its commits name: the commits that changed the function it tells of (`changedBy`),
 * and where git cannot tell which (a function that went, a file edited since its last commit, lines of a
 * template), those that touched the file. Where they name several pieces, it goes to those of them that have a
 * place in the file. Where that leaves several, it is listed once, under the first, and says which pieces its
 * commits name: it is claimed for none of them. A function that no commit naming a piece changed is other
 * work's, and is not listed. A file no place names is `unplannedLines`': it fails.
 */
export function besideLines(commits: PieceCommit[], named: ReadonlySet<string>, layout: Layout, pieces: PlanPiece[], away: FeatureDocs['away'], changedBy: FeatureDocs['changedBy'] = undefined): Map<string, string[]> {
  const out = new Map<string, string[]>();
  if (!away) return out;
  const fns = functionsNamed(pieces);
  const since = commits.filter((c) => c.sinceApproval && c.pieces.length > 0);
  // The files each piece has a place in: a site or a comment, planned, built or taken back.
  const placed = new Map(pieces.map((piece) => [piece.slug, new Set([...piece.sites.map(siteLineOf), ...piece.built.sites, ...piece.takenBack.sites, ...piece.statics.map(commentLineOf), ...piece.built.comments, ...piece.takenBack.comments].map((line) => line.split(' ')[1]))]));
  for (const file of new Set(since.flatMap((c) => c.files.filter((f) => f.line !== null && layout.isProduct(f.file) && named.has(f.file)).map((f) => f.file)))) {
    const touched = since.filter((c) => c.files.some((f) => f.file === file));
    for (const line of away(file, fns.get(file) ?? new Set())) {
      const fn = /^function \S+ in (\S+) — /.exec(line)?.[1];
      const shas = fn === undefined ? null : changedBy?.(file, fn) ?? null;
      const of = [...new Set((shas === null ? touched : since.filter((c) => shas.includes(c.sha))).flatMap((c) => c.pieces))];
      const there = of.filter((slug) => placed.get(slug)?.has(file));
      const home = there.length ? there : of;
      if (home.length === 0) continue;
      const names = home.map((slug) => `#${slug}`);
      const several = home.length > 1 ? `; ${shas === null ? 'the commits of its file name' : 'its commits name'} ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : '';
      out.set(home[0], [...(out.get(home[0]) ?? []), `${line}${several}`]);
    }
  }
  return out;
}


/** The files a snapshot's pieces name: where a site, a comment or a test stands. */
export function filesNamed(snapshot: PlanSnapshot): Set<string> {
  const out = new Set<string>();
  for (const u of snapshot.units) {
    if (u.kind !== 'piece') continue;
    for (const line of u.facets.sites ?? []) out.add(/^\S+ (\S+) in /.exec(line)?.[1] ?? '');
    for (const line of [...(u.facets.comments ?? []), ...(u.facets.tests ?? [])]) out.add(/^\S+ (\S+) — /.exec(line)?.[1] ?? '');
  }
  out.delete('');
  return out;
}

/**
 * What the commits made since the approval did beyond the plan, or did not do, as lines by piece:
 *
 *  - a test deleted with nothing planned on it, and a file of the product's code that no place of the plan
 *    names (`named`: the approved plan's and the plan's as it stands) — under the first piece the commit names.
 *    A file is reported once, at its first commit, which its line names, so later refreshes do not ask another
 *    piece to explain it;
 *  - a place the approval held and the code no longer holds, in a file the piece's commits touched, where
 *    nothing was written: its planned line was taken off and that is all. The approval holds the clause, git
 *    what was written: neither alone tells a place built from a place dropped. A place in a function is read
 *    by that function (`gained`): it is built when the function holds a line it did not hold when the plan
 *    was approved. So a place skipped beside places that were built is told, and so is one a later commit
 *    undid. Where no function can be placed (a template, a comment, a stack that gives no lines) the place is
 *    read by its file: the piece's commits added no line to it. A removal is not read this way (it adds nothing
 *    by design), nor a proposed migration, which moves to another folder, nor a place in a file that a commit
 *    of the piece wrote in before the approval: the approval was given on it as built.
 *
 * Each is a line of the piece's delta, so the piece's section says why in a `Changed:` and the reviewer answers
 * it like any other edit: the place is taken back (`takeBack`), or the edit says that it was built by taking
 * lines off, which reads the same as nothing written. A test file a commit only edits is no line: a literal
 * that gains a field changes no test. What was written is not judged: a place built wrongly reads as built.
 */
export function unplannedLines(commits: PieceCommit[], named: ReadonlySet<string>, layout: Layout, pieces: PlanPiece[] = [], gained: FeatureDocs['gained'] = undefined): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const reportedFiles = new Set<string>();
  const add = (slug: string, line: string) => {
    const lines = out.get(slug) ?? [];
    if (!lines.includes(line)) out.set(slug, [...lines, line]);
  };
  for (const c of commits) {
    if (!c.sinceApproval || c.pieces.length === 0 || reviewedInPerson(c, pieces)) continue;
    for (const d of c.deleted) add(c.pieces[0], `test ${d.file} — deleted, and the plan removed no such test: ${d.title}`);
    for (const f of c.files) if (layout.isProduct(f.file) && !named.has(f.file) && !reportedFiles.has(f.file)) {
      reportedFiles.add(f.file);
      add(c.pieces[0], `file ${f.file} — ${f.line === null ? 'deleted' : 'changed'} by ${c.sha.slice(0, 8)}, and no place of the plan names it`);
    }
  }
  for (const piece of pieces) {
    const since = piece.commits.filter((c) => c.sinceApproval);
    const addedTo = (file: string) => piece.commits.reduce((n, c) => n + (c.files.find((f) => f.file === file)?.added ?? 0), 0);
    // A commit of the piece the approval covers wrote in the file: the approval was given on places already
    // built there, and a later commit of the piece edits what stands. Nothing since tells them built or not.
    const builtBefore = (file: string) => piece.commits.some((c) => !c.sinceApproval && c.files.some((f) => f.file === file));
    for (const line of [...piece.built.sites, ...piece.built.comments]) {
      const m = /^(changed|added|changes) (\S+) (?:in (\S+) )?— (.*)$/.exec(line);
      if (!m || (m[2].startsWith('specs/features/') && m[2].endsWith('.sql'))) continue;
      if (!since.some((c) => c.files.some((f) => f.file === m[2])) || builtBefore(m[2])) continue;
      // The second of two functions of one name in a file is `fn#2` on its line: it is read by its file.
      const inFunction = m[3] === undefined ? null : gained?.(m[2], m[3]) ?? null;
      if (inFunction === 0) add(piece.slug, `place ${m[2]} — planned in ${m[3]}, which gained no line since the approval: ${m[4]}`);
      else if (inFunction === null && addedTo(m[2]) === 0) add(piece.slug, `place ${m[2]} — planned there, and the piece's commits added no line to the file: ${m[4]}`);
    }
  }
  return out;
}

/**
 * What the commits reviewed in person changed beyond the plan, as lines of `IN_PERSON` by the first piece each
 * names: a file of the product's code no place names, and a test title the commit took out or brought in
 * untagged, as a retitle does. Each line says which commit, so the page sets it under that commit's answer.
 */
export function inPersonLines(commits: PieceCommit[], named: ReadonlySet<string>, layout: Layout, pieces: ReadonlyArray<Pick<PlanPiece, 'slug' | 'doc'>>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const c of commits) {
    if (!c.sinceApproval || !reviewedInPerson(c, pieces)) continue;
    const by = c.sha.slice(0, 8);
    const lines = [
      ...c.files.filter((f) => layout.isProduct(f.file) && !named.has(f.file)).map((f) => `file ${f.file} — ${f.line === null ? 'deleted' : 'changed'} by ${by}`),
      ...c.deleted.map((d) => `test ${d.file} — "${d.title}" taken out by ${by}`),
      ...c.untagged.map((t) => `test ${t.file} — "${t.title}" brought in by ${by}`),
    ];
    if (lines.length) out.set(c.pieces[0], [...(out.get(c.pieces[0]) ?? []), ...lines]);
  }
  return out;
}

/** What a claim's fragment is looked for in: the line's text, and for a comment the plan holds, the title of
 *  the test it stands on. */
const heldBy = (l: DeltaLine, piece: PlanPiece | undefined) => `${l.text}${l.facet === 'comments' && l.sign === '+' ? ` ${(piece?.statics ?? []).filter((x) => commentLineOf(x) === l.text).map((x) => x.on ?? '').join(' ')}` : ''}`;

/** Whether a claim names a line of a delta: by its kind and a fragment the line holds. An `unbuilt` claim names
 *  the line of a place it took back, and no other. */
const claims = (claim: PlanChange['claims'][number], l: DeltaLine, piece: PlanPiece | undefined) => (claim.kind === UNBUILT
  ? l.sign === '−' && (l.facet === 'sites' || l.facet === 'comments') && (piece?.takenBack[l.facet].includes(l.text) ?? false)
  : claim.kind === kindOfLine(l)) && heldBy(l, piece).includes(claim.fragment);

/** Whether a `Changed:` paragraph names a line itself, by one of its claims: what it says it did, not a line it
 *  holds only for being the unit's one paragraph. */
export const namesLine = (change: PlanChange, l: DeltaLine, piece: PlanPiece | undefined) => change.claims.some((claim) => claims(claim, l, piece));

/** Whether an approved line was built before the piece lost it: an `unbuilt` claim takes it back, and a commit of the
 *  piece changed its file. A place no commit of the piece came to was only planned. */
export const wasBuilt = (piece: Pick<PlanPiece, 'takenBack' | 'commits'>, line: string) => [...piece.takenBack.sites, ...piece.takenBack.comments].includes(line)
  && piece.commits.some((c) => c.files.some((f) => f.file === line.split(' ')[1]));

/**
 * Takes back the built places a piece's `Changed:` paragraphs name: each line of `built` that holds the fragment
 * of an `unbuilt` claim leaves it for `takenBack`. Run before the plan is read as a snapshot, so that the line
 * is one the piece lost.
 */
export function takeBack(piece: PlanPiece, changes: PlanChange[]): void {
  for (const claim of changes.flatMap((c) => c.claims)) {
    if (claim.kind !== UNBUILT) continue;
    for (const facet of ['sites', 'comments'] as const) {
      const named = piece.built[facet].filter((text) => isBuiltPlace(text) && text.includes(claim.fragment));
      piece.built[facet] = piece.built[facet].filter((text) => !named.includes(text));
      piece.takenBack[facet].push(...named);
    }
  }
}

/**
 * Gives each `Changed:` paragraph of a unit the lines it comes to, so the reviewer reads an edit, its reason
 * and its lines together. One paragraph: every line is its. Several: a line goes to the first paragraph a claim
 * of which has its kind and a fragment it holds — its text, or the title of the test a comment stands on — and
 * the other half of a rewording follows it. A raised question is no edit's, nor what a commit reviewed in person
 * changed beyond the plan: that is answered with the commit's glance.
 */
export function groupEdits(delta: UnitDelta, changes: PlanChange[], piece: PlanPiece | undefined, effects: Array<Pick<UnitEdit, 'affected' | 'invalidAffects'>> = []): void {
  const lines = delta.facets.flatMap(linesOf);
  const claimable = lines.filter((l) => !isOwnNotice(l.facet) && l.facet !== IN_PERSON);
  const owner = new Map<DeltaLine, PlanChange>();
  // One edit: every line is its, but one it need not name and does not (what changed at no place of the plan).
  if (changes.length === 1) for (const l of claimable) { if ((l.facet !== BESIDE && l.facet !== REWRITTEN) || changes[0].claims.some((claim) => claims(claim, l, piece))) owner.set(l, changes[0]); }
  else {
    for (const l of claimable) {
      const by = changes.find((c, i) => c.claims.some((claim) => claims(claim, l, piece)) || (effects[i]?.affected ?? []).some((a) =>
        [a.before, a.after].some((v) => v && v.piece === delta.name && v.facet === l.facet && v.text === l.text)));
      if (by) owner.set(l, by);
    }
    for (const l of claimable) {
      if (owner.has(l)) continue;
      const here = claimable.filter((o) => placeOfLine(o) === placeOfLine(l));
      const other = here.find((o) => o !== l);
      if (here.length === 2 && other && other.sign !== l.sign && owner.has(other)) owner.set(l, owner.get(other)!);
    }
  }
  delta.edits = changes.map((change, i) => ({
    change,
    lines: lines.filter((l) => owner.get(l) === change),
    unmatched: changes.length === 1 ? [] : change.claims.filter((claim) => !claimable.some((l) => claims(claim, l, piece))).map((claim) => `${claim.kind} "${claim.fragment}"`),
    affected: effects[i]?.affected ?? [],
    invalidAffects: effects[i]?.invalidAffects ?? [],
    split: null,
    invalidSplit: null,
    notRoutine: [],
  }));
  delta.unclaimed = lines.filter((l) => !owner.has(l));
}

/**
 * What says that an edit marked routine is none: a line that is no test, no doc and no reason of a piece, planned
 * work that changes what the product is to do, a built place taken back, an extraction, or a commit that fixes
 * the product's code after its piece was built. A commit that builds its piece is what was approved, and is no
 * such fix: it is the first, of one of the pieces it names, to touch the product's code.
 *
 * It reads what an edit names, and never its words: a paragraph that says nothing of a commit that changed the
 * code passes here. That is why the mark is written only once the lot's reviewer, who holds the diff, confirms it.
 */
function routineRefusals(e: UnitEdit, commits: PieceCommit[], layout: Layout): string[] {
  if (!e.change.routine) return [];
  const isWording = (file: string) => isWordingFile(file, layout);
  const commentedFile = (text: string) => /^\S+ (\S+) — /.exec(text)?.[1] ?? '';
  const isMinor = (l: DeltaLine) => l.facet === 'tests' || l.facet === REWRITTEN || l.facet === 'reason'
    || (l.facet === 'comments' && isWording(commentedFile(l.text))) || (l.facet === UNPLANNED && l.text.startsWith('test '));
  const out = e.lines.filter((l) => !isMinor(l)).map((l) => `it holds the line "${l.sign} ${l.facet}: ${l.text}"`);
  for (const a of e.affected) {
    const v = a.after ?? a.before!;
    const reworded = !a.before || !a.after || affectedBehavior(a.before) !== affectedBehavior(a.after);
    if (reworded && v.facet !== 'tests' && !(v.facet === 'comments' && isWording(v.file))) out.push(`it changes the planned work ${a.reference}`);
  }
  if (e.change.claims.some((c) => c.kind === UNBUILT)) out.push('it takes a built place back');
  if (e.change.splitFrom !== null) out.push(`it extracts work from #${e.change.splitFrom}`);
  const touchesProduct = (c: PieceCommit) => c.files.some((f) => layout.isProduct(f.file));
  for (const c of e.change.commits.flatMap((hash) => commitsNamed(commits, hash))) {
    const earlier = commits.slice(0, commits.indexOf(c)).filter(touchesProduct);
    if (touchesProduct(c) && c.pieces.every((slug) => earlier.some((o) => o.pieces.includes(slug)))) out.push(`its commit ${c.sha.slice(0, 8)} changes the product's code after the piece was built`);
  }
  return out;
}

/** The annotations a decision can name. The approval's ids distinguish several planned calls in one function. */
function affectedVersions(snapshot: PlanSnapshot, ids: NonNullable<PlanBaseline['ids']>, pieces: PlanPiece[] = [], journeyCases: JourneyCase[] = []): AffectedWorkVersion[] {
  const lots = snapshot.units.find((u) => u.kind === 'delivery')?.facets.lots ?? [];
  const lotNamed = (index: number) => (index < 0 ? null : `${index + 1} · ${lots[index].split(' ')[0]}`);
  // A journey case is named by its screen. Its test is where the case stands, or for one that went, where the
  // other cases of its journey do.
  const cases = (snapshot.units.find((u) => u.kind === 'journey')?.facets.cases ?? []).flatMap((text): AffectedWorkVersion[] => {
    const read = new RegExp(`^(.*?) · (${KEBAB}) — `).exec(text);
    if (!read) return [];
    const at = journeyCases.find((c) => caseLineOf(c) === text);
    const file = at?.file ?? journeyCases.find((c) => c.journey === read[1])?.file ?? '';
    const lot = lotNamed(lots.findIndex((l) => new RegExp(`(?:^|\\s)@${read[2]}(?=\\s|$)`).test(l.split(' — ')[0])));
    return [{ piece: `@${read[2]}`, facet: 'cases', text, file, fn: null, places: [], lot, ...(at ? { line: at.line, column: at.column } : {}) }];
  });
  return [...cases, ...snapshot.units.filter((u) => u.kind === 'piece').flatMap((u) => {
    const slug = u.name.slice(1);
    const piece = pieces.find((p) => p.slug === slug);
    const lotIndex = lots.findIndex((l) => slugRefs(l).includes(slug));
    const lot = lotIndex < 0 ? null : `${lotIndex + 1} · ${lots[lotIndex].split(' ')[0]}`;
    return (['sites', 'comments', 'tests'] as const).flatMap((facet) => (u.facets[facet] ?? []).flatMap((text, position, texts): AffectedWorkVersion[] => {
      const site = /^(?:changed|added|removed|evidence) (\S+) in (\S+) — /.exec(facet === 'sites' ? text : '');
      const filed = /^(?:changes|removes|unit|server|narrative) (\S+) — /.exec(facet !== 'sites' ? text : '');
      const file = site?.[1] ?? filed?.[1];
      if (!file) return [];
      const calls = facet === 'sites' ? [...(piece?.sites.filter((s) => siteLineOf(s) === text) ?? []), ...(piece?.marks.filter((s) => s.place && piece.ids[s.place] === text) ?? [])] : [];
      const at = facet === 'sites' ? calls[0]
        : facet === 'comments' ? piece?.statics.find((s) => commentLineOf(s) === text) : piece?.todos.find((t) => testLineOf(t) === text);
      const places = facet === 'sites' ? [...new Set([
        ...Object.entries(ids[slug] ?? {}).filter(([, line]) => line === text).map(([id]) => id),
        ...calls.flatMap((s) => s.place ? [s.place] : []),
      ])] : [];
      if (places.length && texts.indexOf(text) !== position) return [];
      return (places.length ? places.map((id) => [id]) : [[]]).map((named) => {
        const location = named.length ? calls.find((s) => s.place === named[0]) : at;
        return { piece: u.name, facet, text, file, fn: site?.[2] ?? null, places: named, lot,
          ...(location ? { line: location.line, column: location.column, ...('on' in location ? { on: location.on } : {}) } : {}),
        };
      });
    }));
  })];
}

/** Resolve exact ids or a unique quoted fragment on either side; never guess between same-function annotations. */
function affectedChanges(changes: PlanChange[], before: AffectedWorkVersion[], after: AffectedWorkVersion[]): Array<Pick<UnitEdit, 'affected' | 'invalidAffects'>> {
  const counterpart = (v: AffectedWorkVersion, others: AffectedWorkVersion[]) => {
    const samePieceId = others.filter((o) => o.piece === v.piece && v.places.some((id) => o.places.includes(id)));
    if (samePieceId.length) return samePieceId;
    const sameId = others.filter((o) => o.file === v.file && o.fn === v.fn && v.places.some((id) => o.places.includes(id)));
    if (sameId.length) return sameId;
    const identityCompatible = (o: AffectedWorkVersion) => !v.places.length || !o.places.length || v.places.some((id) => o.places.includes(id));
    const exact = others.filter((o) => identityCompatible(o) && o.facet === v.facet && o.text === v.text);
    if (exact.length) return exact;
    // An older approval may not have saved an id. A unique function is still a concrete match.
    return v.facet === 'sites' ? others.filter((o) => identityCompatible(o) && o.facet === v.facet && o.file === v.file && o.fn === v.fn) : [];
  };
  return changes.map((change) => {
    const affected: AffectedWork[] = [];
    const invalidAffects: string[] = [];
    for (const reference of change.affects) {
      const ref = new RegExp(`^([#@]${KEBAB})(?::(${KEBAB})|\\s+"([^"]+)")$`).exec(reference)!;
      const matches = (v: AffectedWorkVersion) => v.piece === ref[1] && (ref[2] ? v.places.includes(ref[2]) : `${v.text} ${v.on ?? ''}`.includes(ref[3]));
      let was = before.filter(matches);
      let now = after.filter(matches);
      if (was.length === 1 && now.length === 0) now = counterpart(was[0], after);
      if (now.length === 1 && was.length === 0) was = counterpart(now[0], before);
      if (was.length > 1 || now.length > 1) {
        invalidAffects.push(`affects ${reference} is ambiguous (${was.length} approved, ${now.length} proposed annotations); use a site id or a more specific fragment`);
      } else if (was.length + now.length === 0) {
        invalidAffects.push(`affects ${reference} names no approved or proposed annotation`);
      } else {
        const b = was[0] ?? null;
        const a = now[0] ?? null;
        affected.push({ reference, before: b, after: a, status: !b ? 'added' : !a ? 'removed' : affectedBehavior(b) !== affectedBehavior(a) ? 'changed'
          : b.piece !== a.piece || b.file !== a.file || b.fn !== a.fn || (b.lot !== null && a.lot !== null && b.lot !== a.lot) ? 'moved' : 'unchanged' });
      }
    }
    return { affected, invalidAffects };
  });
}

/** Explicit prose provenance for a split: the old scope is never inferred from similar wording. */
function splitOf(change: PlanChange, kind: UnitKind, name: string, approved: PlanSnapshot | null, current: PlanSnapshot): Pick<UnitEdit, 'split' | 'invalidSplit'> {
  const source = change.splitFrom;
  if (source === null) return { split: null, invalidSplit: null };
  const fail = (why: string) => ({ split: null, invalidSplit: `split-from ${source} ${why}` });
  if (kind !== 'piece') return fail('belongs to a piece\'s Changed paragraph, not a decision across pieces');
  if (source === name) return fail('cannot name the receiving piece itself');
  if (approved?.units.some((u) => u.kind === 'piece' && u.name === name)) return fail('requires a new receiving piece; an existing piece has its own approved scope to compare');
  const scope = (snapshot: PlanSnapshot | null, piece: string): SplitScope | null => {
    const unit = snapshot?.units.find((u) => u.kind === 'piece' && u.name === piece);
    const statement = unit?.facets.statement?.[0];
    return statement ? { piece, statement, reason: unit!.facets.reason ?? [] } : null;
  };
  const before = scope(approved, source);
  const remaining = scope(current, source);
  const extracted = scope(current, name);
  if (!before) return fail('names no approved piece with a statement');
  if (!remaining) return fail('must retain a current source piece with its remaining scope');
  if (!extracted) return fail('requires a current statement for the receiving piece');
  return { split: { approved: before, extracted, remaining }, invalidSplit: null };
}

/** The sites whose clause names a shell's function: where the new code will be called from. */
export function callersOf(plan: Pick<Plan, 'pieces'>, shell: PlanSite): PlanSite[] {
  return plan.pieces.flatMap((piece) => piece.sites).filter((x) => x !== shell && names(x.sentence, shell.fn));
}

/** The planned tests whose title names a shell's function: an entry point nothing in the repository calls is
 *  called by the test that simulates its caller. */
export function testsNaming(plan: Pick<Plan, 'pieces'>, shell: PlanSite): PlanTodo[] {
  return plan.pieces.flatMap((piece) => piece.todos).filter((t) => names(t.title, shell.fn));
}

/** What a lot still owes: its pieces' open sites and tests, and the journey cases of its screens. All zero, it
 *  is delivered — nobody writes that down. */
export function lotLeft(plan: Pick<Plan, 'pieces' | 'journeyCases'>, lot: PlanLot): { sites: number; tests: number; cases: number } {
  const pieces = plan.pieces.filter((x) => lot.pieces.includes(x.slug));
  return {
    sites: pieces.reduce((n, x) => n + x.sites.length + x.statics.length, 0),
    tests: pieces.reduce((n, x) => n + x.todos.filter(isOpenTest).length, 0),
    cases: plan.journeyCases.filter((c) => lot.screens.includes(c.screen)).length,
  };
}

/** Whether a file holds a test or a doc and no code: a page of the product's own code, a template, is code. */
const isWordingFile = (file: string, layout: Layout) => !layout.isProduct(file) && (layout.isTest(file) || /\.(?:md|html)$/.test(file));

/** Whether a piece has tests to write and shows no code they are for: no place where it changes code, planned or
 *  built. Its comments on tests and docs show none, and evidence is where a bug shows, not where it is fixed. A
 *  piece `plan.md` does not hold yet is not asked, nor a refactoring, whose tests can be all it moves. */
function showsNoCode(piece: PlanPiece, layout: Layout): boolean {
  if (piece.doc === null || piece.doc.kind === 'refactoring' || !piece.todos.some(isOpenTest)) return false;
  // A folder of code holds its own docs, a runbook beside its scripts: a comment there announces code by its place alone.
  const isCode = (file: string) => !file.endsWith('.md') && !isWordingFile(file, layout);
  return piece.built.sites.length === 0 && piece.marks.length === 0 && !piece.built.comments.some((line) => isCode(fileOfComment(line)))
    && piece.sites.every((s) => s.change === 'evidence') && piece.statics.every((s) => s.place === undefined && !isCode(s.file));
}

// ── Assembly ───────────────────────────────────────────────────────────────────

/** What a feature folder holds beside its sites. */
export interface FeatureDocs {
  folderExists: boolean;
  /** `plan.md`, parsed. */
  plan: { file: string; intent: Intent } | null;
  /** `spec.md`, parsed. */
  spec: { file: string; intent: Intent } | null;
  /** `plan.approved.json`, when the plan was approved. */
  approved?: { file: string; baseline: PlanBaseline } | null;
  /** `plan-feedback.json`, when the reviewer has answered from the pages. */
  feedback?: PlanFeedback | null;
  /** The commits whose message names a piece of the feature, oldest first, whether the commit of the
   *  approval is in this branch's history, and every commit of the branch from the oldest of them on. */
  commits?: { list: PieceCommit[]; baseKnown: boolean; history: CommitTouch[] } | null;
  /** The commit `plan.md` was written on (`commitBeforePlan`); null with no `plan.md`, and where git cannot tell. */
  beforePlan?: string | null;
  /** What a repository says of a piece of this feature it plans; null when no checkout of it is known. */
  pointed?: (repository: string, slug: string) => PointerTarget | null;
  /** What `file` changed at no place of the plan since the commit of the approval, as lines of `BESIDE`, given
   *  the functions the plan's places name in it (`changedAway`). */
  away?: (file: string, named: ReadonlySet<string>) => string[];
  /** The commits that changed the function `fn` of `file` since the commit of the approval, by their hash; null
   *  when the file holds no single function of that name, when it was edited since its last commit, and where
   *  git cannot tell. What gives a line of `BESIDE` to a piece (`besideLines`). */
  changedBy?: (file: string, fn: string) => string[] | null;
  /** How many lines the function `fn` of `file` holds that it did not hold at the commit of the approval, the
   *  lines that stand directly on it counted with it; null when no such function can be placed, or no such
   *  commit read. What tells a place built from a place skipped or undone (`unplannedLines`). */
  gained?: (file: string, fn: string) => number | null;
}

export interface PlanInput {
  /** Intended sequences belong to the approval, without claiming an observed run or landing. */
  narrativePlans?: Array<{ feature: string; title: string; steps: string[]; /** By step, the pieces of the feature it links. */ pieces?: string[][] }>;
  sites: PlanSite[];
  statics: StaticSite[];
  todos: PlanTodo[];
  /** The journey tests' `todo` cases, of every feature. A feature these alone name has a spec and no plan yet. */
  journeyCases?: JourneyCase[];
  /** The written cases of the journeys, each by its journey and its title: what tells a case of an approved
   *  plan that was written from one that was deleted. */
  journeyTests?: JourneyTest[];
  /** Every narrative with a canonical story, in any order. `steps` is its story as lines, a step each
   *  (`<function> — <sentence>`): what a plan landing in it is approved against. `stepPlaces` is the function
   *  each step stands in, in the order of `steps`: what puts a built place the approval froze nowhere on its
   *  flow (`builtLandings`). */
  narratives: Array<{ title: string; tags: NarrativeTag[]; steps?: string[]; stepPlaces?: Array<{ file: string; fn: string }> }>;
  docs(feature: string): FeatureDocs;
  /** What the project's configuration says of a file: product code, a unit test. */
  layout: Layout;
}

/** One plan per feature any site names, the pieces in the order they are told. */
export function assemblePlans(input: PlanInput): Plan[] {
  const features = [...new Set([...input.sites, ...input.statics, ...input.todos].map((s) => s.feature))].sort();
  // A narrative tagged `mechanism` last: a piece is told where the learner's action crosses it, and under the
  // inner workings only when no other story does.
  const inner = (n: { tags: NarrativeTag[] }) => Number(n.tags.includes('mechanism'));
  const narratives = [...input.narratives].sort((a, b) => inner(a) - inner(b) || a.title.localeCompare(b.title));
  return features.map((feature) => {
    const docs = input.docs(feature);
    const doc = docs.plan ? planDocOf(docs.plan.intent, docs.plan.file) : null;
    const bySlug = new Map<string, PlanPiece>();
    const pieceOf = (slug: string): PlanPiece => {
      let piece = bySlug.get(slug);
      if (!piece) {
        const own = doc?.sections.find((s) => s.piece === slug) ?? null;
        piece = {
          slug, sites: [], statics: [], todos: [], sql: [],
          doc: own ? pieceDocOf(own, doc!.file) : null,
          bug: doc?.sections.find((s) => s.bug && s.anchor === own?.under) ?? null,
          decidedIn: doc ? doc.sections.filter((s) => s.piece === null && !s.bug && s.slugs.includes(slug)) : [],
          built: { sites: [], comments: [] },
          takenBack: { sites: [], comments: [] },
          reproduced: [],
          asApproved: docs.approved?.baseline.units.find((u) => u.kind === 'piece' && u.name === `#${slug}`),
          frozen: (docs.approved?.baseline.chains?.[slug] ?? []).map(chainAsText),
          landed: docs.approved?.baseline.landings?.[slug] ?? [],
          lands: [],
          marks: [],
          ids: docs.approved?.baseline.ids?.[slug] ?? {},
          unkept: [],
          commits: [],
        };
        bySlug.set(slug, piece);
      }
      return piece;
    };
    // A `built` call is no place left to build: it stands for one that is code.
    for (const s of input.sites.filter((x) => x.feature === feature).sort(byPlace)) pieceOf(s.slug)[s.change === 'built' ? 'marks' : 'sites'].push(s);
    for (const s of input.statics.filter((x) => x.feature === feature).sort(byPlace)) {
      const piece = pieceOf(s.slug);
      piece.statics.push(s);
      if (s.file.startsWith(`specs/features/${feature}/`) && s.file.endsWith('.sql') && !piece.sql.includes(s.file)) piece.sql.push(s.file);
    }
    for (const t of input.todos.filter((x) => x.feature === feature).sort(byPlace)) pieceOf(t.slug).todos.push(t);

    // Once a delivery is approved the plan is being implemented: a site or a comment the approval held and that
    // is gone became code, and the piece keeps its line as built — unless its id still has a planned call
    // (possibly relocated or reworded), its unnamed location is still planned, or another piece holds the line.
    const approved = docs.approved ?? null;
    const approvedPieces = (approved?.baseline.units ?? []).filter((u) => u.kind === 'piece');
    const implementing = approved !== null && approved.baseline.units.some((u) => u.kind === 'delivery');
    // A test the approval holds as a reproduction is compared with the body approved from then on.
    for (const unit of approvedPieces) {
      const piece = bySlug.get(unit.name.slice(1));
      if (!piece) continue;
      piece.reproduced = (unit.facets[REPRODUCTIONS] ?? []).map(reproductionOfLine);
      const held = [...(unit.facets.sites ?? []), ...(unit.facets.comments ?? [])];
      piece.unkept = [...piece.sites, ...piece.statics].filter((x) => x.place !== undefined && held.includes(placeLineOf(x)) && piece.ids[x.place] !== placeLineOf(x));
    }
    if (implementing) {
      const heldBy = new Map<string, string>();
      for (const piece of bySlug.values()) for (const line of [...piece.sites.map(siteLineOf), ...piece.statics.map(commentLineOf)]) heldBy.set(line, piece.slug);
      for (const unit of approvedPieces) {
        const piece = pieceOf(unit.name.slice(1));
        const went = (facet: 'sites' | 'comments', held: string[], before = unit.facets[facet] ?? []) => {
          const places = new Set(held.map((text) => placeOfLine({ facet, sign: '+', text })));
          return linesOver(before, held).filter((text) => !places.has(placeOfLine({ facet, sign: '−', text })) && (heldBy.get(text) ?? piece.slug) === piece.slug);
        };
        // A pending id owns its approved place even when its location or clause has changed.
        // Match ids first; only declarations without an approved id use location-based matching.
        const pendingIds = new Set(piece.sites.map((s) => s.place));
        const heldById = Object.entries(piece.ids).filter(([id]) => pendingIds.has(id)).map(([, line]) => line);
        const unmatched = piece.sites.filter((s) => s.place === undefined || piece.ids[s.place] === undefined);
        piece.built = {
          sites: went('sites', unmatched.map(siteLineOf), linesOver(unit.facets.sites ?? [], heldById)),
          comments: linesOver(went('comments', piece.statics.map(commentLineOf)), piece.sites.flatMap((s) => commentMadeACall(s, piece.ids) ?? [])),
        };
        piece.lands = builtLandings(piece, narratives);
      }
    }
    const commits = docs.commits?.list ?? [];
    for (const c of commits) for (const slug of c.pieces) bySlug.get(slug)?.commits.push(c);

    const left = new Set(bySlug.values());
    const groups: PlanGroup[] = [];
    for (const n of narratives) {
      const first = (piece: PlanPiece) => Math.min(...piece.sites.flatMap((s) => s.crossedBy.filter((c) => c.narrative === n.title).map((c) => c.at)));
      const crossed = [...left].filter((piece) => Number.isFinite(first(piece))).sort((a, b) => first(a) - first(b));
      // A piece with no call left is told where its built places land, after the pieces still to build.
      const builtAt = (piece: PlanPiece) => Math.min(...piece.lands.filter((l) => l.narrative === n.title).map((l) => l.step));
      const built = [...left].filter((piece) => piece.sites.length === 0 && Number.isFinite(builtAt(piece))).sort((a, b) => builtAt(a) - builtAt(b));
      const pieces = [...crossed, ...built];
      if (pieces.length === 0) continue;
      for (const s of pieces) left.delete(s);
      groups.push({ kind: 'narrative', narrative: n.title, pieces });
    }
    // A piece all built that lands in no narrative has no place left: it is told last, by its name.
    const place = (piece: PlanPiece): At | undefined => piece.sites[0] ?? [...piece.statics, ...piece.todos].sort(byPlace)[0];
    const inFileOrder = (pieces: PlanPiece[]) => pieces.sort((a, b) => {
      const [x, y] = [place(a), place(b)];
      return x && y ? byPlace(x, y) : x ? -1 : y ? 1 : a.slug.localeCompare(b.slug);
    });
    const uncrossed = inFileOrder([...left].filter((s) => s.sites.length > 0));
    const statics = inFileOrder([...left].filter((s) => s.sites.length === 0));
    if (uncrossed.length) groups.push({ kind: 'uncrossed', narrative: null, pieces: uncrossed });
    if (statics.length) groups.push({ kind: 'static', narrative: null, pieces: statics });

    const todos = [...bySlug.values()].flatMap((s) => s.todos).sort(byPlace);
    const waivers = doc?.waivers ?? [];
    // A written test a comment of the plan removes owns no rule: the planned case that holds it instead does.
    const going = new Set([...bySlug.values()].flatMap((s) => s.statics).filter((x) => x.removes && x.on !== null).map((x) => x.on));
    const owns = (t: PlanTodo) => !going.has(`test "${t.feature}#${t.slug}: ${t.title}${t.rule ? ` [${t.rule}]` : ''}"`);
    const rules = docs.spec ? rulesOf(docs.spec.intent, docs.spec.file).map((r) => ({ ...r, owners: todos.filter((t) => t.rule === r.slug && owns(t)), waiver: waivers.find((w) => w.rule === r.slug) ?? null })) : [];
    const pieces = groups.flatMap((g) => g.pieces);
    const journeyCases = (input.journeyCases ?? []).filter((c) => c.feature === feature).sort(byPlace);
    // A piece the approved plan holds is still one once its last site is implemented: its section and its lot
    // go on naming it.
    const approvedSlugs = new Set(approvedPieces.map((u) => u.name.slice(1)));
    // A journey case the approval held, that is no `todo` any more and that a test of its journey is titled
    // after, was written. One no test is titled after was deleted, or reworded: a case the plan lost.
    const openCases = journeyCases.map(caseLineOf);
    const writtenCase = (line: string) => (input.journeyTests ?? []).some((t) => line.startsWith(`${t.journey} · `) && line.endsWith(` — ${t.title}`));
    const builtCases = implementing ? linesOver(approved!.baseline.units.find((u) => u.kind === 'journey')?.facets.cases ?? [], openCases).filter(writtenCase) : [];
    const known = (slug: string) => bySlug.has(slug) || approvedSlugs.has(slug);
    const pointers = (doc?.pointers ?? []).map((p) => ({ ...p, target: docs.pointed?.(p.repository, p.slug) ?? null }));
    // A section may name a piece planned elsewhere; a lot may not: it delivers what is planned here.
    const named = (slug: string) => known(slug) || pointers.some((p) => p.slug === slug);
    // The stories the plan is read against: of every narrative a site lands in, and of every one the approved
    // plan landed in, so that a story is still compared once the sites that crossed it are code.
    const landed = new Set([...pieces.flatMap((x) => x.sites.flatMap((s) => s.crossedBy.map((c) => c.narrative))), ...(approved?.baseline.units ?? []).filter((u) => u.kind === 'story').map((u) => narrativeOfStory(u.name))]);
    const sectionOf = (kind: UnitKind, name: string) => (kind === 'piece' ? doc?.sections.find((x) => x.piece === name.slice(1)) : kind === 'decision' ? doc?.sections.find((x) => x.piece === null && unitNameOf(x) === name) : undefined);
    const explained = (kind: UnitKind, name: string) => (sectionOf(kind, name)?.changed.length ?? 0) > 0;
    // A built place a `Changed:` says is unbuilt is taken back before the plan is read: it is then a line the
    // piece lost, which the edit stands on.
    for (const piece of pieces) takeBack(piece, sectionOf('piece', `#${piece.slug}`)?.changed ?? []);
    const snapshot = snapshotOf({ pieces, doc, journeyCases, builtCases }, [...narratives.flatMap((n) => (landed.has(n.title) && n.steps ? [{ title: n.title, steps: n.steps }] : [])), ...(input.narrativePlans ?? []).filter((n) => n.feature === feature).map((n) => ({ title: intendedName(n.title), steps: n.steps }))]);
    const bugOf = (name: string) => {
      const under = sectionOf('piece', name)?.under;
      const bug = under ? doc?.sections.find((x) => x.bug && x.anchor === under) : undefined;
      return bug ? unitNameOf(bug) : null;
    };
    const relocations: PlanRelocation[] = pieces.flatMap((piece) => piece.sites.flatMap((site) => {
      const before = site.place === undefined ? undefined : piece.ids[site.place];
      const after = siteLineOf(site);
      const was = before === undefined ? null : builtPlaceOf(before);
      const now = builtPlaceOf(after);
      return before !== undefined && before !== after && was && now && was.change === now.change && was.clause === now.clause
        ? [{ piece: `#${piece.slug}`, place: site.place!, before, after }] : [];
    }));
    // Keep current locations in the snapshot for the next approval; ignore only unchanged relocations
    // while comparing it to the existing approval. The relocations are displayed separately.
    const comparison = { units: snapshot.units.map((unit) => {
      if (unit.kind !== 'piece') return unit;
      const remaining = relocations.filter((r) => r.piece === unit.name);
      const sites = (unit.facets.sites ?? []).map((line) => {
        const at = remaining.findIndex((r) => r.after === line);
        return at < 0 ? line : remaining.splice(at, 1)[0].before;
      });
      // A place a comment announced and a call announces now is read as the comment it was.
      const piece = bySlug.get(unit.name.slice(1));
      const made = (piece?.sites ?? []).flatMap((site) => { const line = commentMadeACall(site, piece!.ids); return line ? [{ site: siteLineOf(site), line }] : []; });
      return { ...unit, facets: { ...unit.facets, sites: linesOver(sites, made.map((m) => m.site)), comments: [...(unit.facets.comments ?? []), ...made.map((m) => m.line)] } };
    }) };
    const diffed = approved ? diffSnapshots(approved.baseline, comparison, explained, bugOf, input.layout, new Set(commits.filter((c) => c.sinceApproval).flatMap((c) => c.rewritten ?? []))) : null;
    for (const d of diffed?.delta ?? []) {
      if (!d.story) continue;
      const title = narrativeOfStory(d.name);
      const added = new Set(d.facets.flatMap((f) => f.added));
      if (d.story.planned) {
        const sequence = (input.narrativePlans ?? []).find((n) => n.feature === feature && n.title === title);
        const linked = (sequence?.pieces ?? []).filter((_, step) => added.size === 0 || added.has(sequence!.steps[step]));
        d.story.pieces = [...new Set(linked.flat())];
      } else {
        // A piece answers for a step one of its built places stands in or is called from, where that is certain.
        const steps = narratives.find((n) => n.title === title)?.steps ?? [];
        d.story.pieces = pieces.filter((x) => x.lands.some((l) => l.narrative === title && l.how !== 'after' && l.among === 1 && added.has(steps[l.step]))).map((x) => x.slug);
      }
    }
    // What the commits made since the approval did beyond the plan joins the delta of the piece each names.
    if (diffed && implementing) {
      for (const [slug, lines] of unplannedLines(commits, new Set([...filesNamed(approved!.baseline), ...filesNamed(snapshot)]), input.layout, [...bySlug.values()], docs.gained)) {
        if (!bySlug.has(slug)) continue;
        const name = `#${slug}`;
        let d = diffed.delta.find((x) => x.kind === 'piece' && x.name === name);
        if (!d) diffed.delta.push(d = { kind: 'piece', name, state: 'changed', facets: [], reason: 'none', edits: [], unclaimed: [] });
        d.facets.push({ facet: UNPLANNED, added: lines, removed: [] });
        d.reason = explained('piece', name) ? 'given' : 'needed';
      }
      // What they changed at no place, in a file the plan names: listed with the piece, and asks nothing.
      for (const [slug, lines] of besideLines(commits, new Set([...filesNamed(approved!.baseline), ...filesNamed(snapshot)]), input.layout, [...bySlug.values()], docs.away, docs.changedBy)) {
        if (!bySlug.has(slug)) continue;
        const name = `#${slug}`;
        let d = diffed.delta.find((x) => x.kind === 'piece' && x.name === name);
        if (!d) diffed.delta.push(d = { kind: 'piece', name, state: 'changed', facets: [], reason: 'none', edits: [], unclaimed: [] });
        d.facets.push({ facet: BESIDE, added: lines, removed: [] });
      }
      // What a commit reviewed in person changed beyond the plan: listed with the piece, answered once a commit,
      // so the piece is a unit of the delta even where the commit changed nothing beyond the plan.
      const glanced = inPersonLines(commits, new Set([...filesNamed(approved!.baseline), ...filesNamed(snapshot)]), input.layout, [...bySlug.values()]);
      for (const slug of new Set(glanceItems({ pieces: [...bySlug.values()], commits }).map((i) => i.unit.slice(1)))) {
        if (!bySlug.has(slug)) continue;
        const name = `#${slug}`;
        let d = diffed.delta.find((x) => x.kind === 'piece' && x.name === name);
        if (!d) diffed.delta.push(d = { kind: 'piece', name, state: 'changed', facets: [], reason: 'none', edits: [], unclaimed: [] });
        if (glanced.has(slug)) d.facets.push({ facet: IN_PERSON, added: glanced.get(slug)!, removed: [] });
      }
    }
    // A piece whose tests were rewritten as planned, and nothing else of which moved, is as approved.
    if (diffed) diffed.delta = diffed.delta.filter((d) => d.state !== 'changed' || d.facets.length === 0 || d.facets.some((f) => f.facet !== REWRITTEN));
    const result: Plan = {
      feature,
      folderExists: docs.folderExists,
      doc,
      groups,
      pieces,
      snapshot,
      approved: approved ? { file: approved.file, base: approved.baseline.base, approvedOn: approved.baseline.approvedOn } : null,
      delta: diffed?.delta ?? null,
      moves: diffed?.moves ?? [],
      relocations,
      feedback: docs.feedback ?? {},
      unknownLotPieces: doc ? doc.lots.flatMap((l) => l.pieces.filter((slug) => !known(slug)).map((slug) => ({ slug, lot: l.slug, line: l.line }))) : [],
      pointers,
      rulesFile: docs.spec?.file ?? null,
      rules,
      unknownRules: todos.filter((t) => t.rule !== null && !rules.some((r) => r.slug === t.rule)),
      unknownWaivers: waivers.filter((w) => !rules.some((r) => r.slug === w.rule)),
      journeyCases,
      builtCases,
      implementing,
      commits,
      history: docs.commits?.history ?? [],
      unknownCommitPieces: commits.flatMap((c) => c.pieces.filter((slug) => !bySlug.has(slug)).map((slug) => ({ sha: c.sha, slug }))),
      baseKnown: docs.commits?.baseKnown ?? true,
      beforePlan: docs.beforePlan ?? null,
      codeless: pieces.filter((piece) => showsNoCode(piece, input.layout)).map((piece) => piece.slug),
      unknownRefs: doc ? doc.sections.flatMap((s) => [...new Set([...(s.piece === null ? [] : [s.piece]), ...s.slugs])].filter((slug) => !named(slug)).map((slug) => ({ slug, section: s.title, line: s.line }))) : [],
    };
    // The approval keeps a journey case by its words alone: where it stands is read from the cases that stand now.
    const before = approved ? affectedVersions(approved.baseline, approved.baseline.ids ?? {}, [], journeyCases) : [];
    const after = affectedVersions(snapshot, {}, pieces, journeyCases);
    // Unchanged clauses moved between existing pieces leave the ordinary delta. An explicit explanation
    // may still review that movement; unchanged context alone must not manufacture a plan change.
    for (const section of doc?.sections ?? []) {
      const kind = section.piece === null ? 'decision' : 'piece';
      const name = unitNameOf(section);
      if (!result.delta || result.delta.some((d) => d.kind === kind && d.name === name)) continue;
      const effects = affectedChanges(section.changed, before, after);
      const splits = section.changed.map((c) => splitOf(c, kind, name, approved?.baseline ?? null, snapshot));
      if (effects.some((e) => e.invalidAffects.length || e.affected.some((a) => a.status !== 'unchanged')) || splits.some((s) => s.invalidSplit)) {
        result.delta.push({ kind, name, state: 'changed', facets: [], reason: 'given', edits: [], unclaimed: [] });
      }
    }
    for (const d of result.delta ?? []) {
      const changes = sectionOf(d.kind, d.name)?.changed ?? [];
      groupEdits(d, changes, d.kind === 'piece' ? bySlug.get(d.name.slice(1)) : undefined, affectedChanges(changes, before, after));
      for (const edit of d.edits) Object.assign(edit, splitOf(edit.change, d.kind, d.name, approved?.baseline ?? null, snapshot), { notRoutine: routineRefusals(edit, commits, input.layout) });
    }
    // The journey cases are the spec's criteria and have no section of `plan.md`: a case added or removed is
    // explained by a `Changed:` that names it, `affects @screen "fragment"`, in the section of the piece that
    // answers for it. One that none names fails the check.
    const cases = result.delta?.find((d) => d.kind === 'journey');
    if (cases) {
      const namedIn = new Map<string, string[]>();
      for (const d of result.delta!) for (const a of d.edits.flatMap((e) => e.affected)) for (const v of [a.before, a.after]) {
        if (v?.facet === 'cases' && a.status !== 'unchanged') namedIn.set(v.text, [...(namedIn.get(v.text) ?? []), d.name]);
      }
      const moved = cases.facets.flatMap((f) => [...f.added, ...f.removed]);
      cases.unexplained = moved.filter((line) => !namedIn.has(line));
      cases.reason = cases.unexplained.length ? 'needed' : 'given';
      cases.explainedIn = [...new Set(moved.flatMap((line) => namedIn.get(line) ?? []))];
    }
    return result;
  });
}

// ── What the archive leaves ────────────────────────────────────────────────────

/** The lines of a file that still name a feature: a tag of it (`<feature>#…`: a `built` call, a test's title, a
 *  comment) or a path into its folder, written from wherever (`specs/features/<feature>/…`, `../<feature>/…`: a
 *  planned screen's mockup, a link, an ignore rule). What the strip of an archive reads a file for once it has
 *  taken off what it can: a line left is settled by hand, or the folder's deletion leaves it naming nothing.
 *  A path read back from a commit (`git show <commit>:<path>`) names what the history keeps, and is no such line. */
export function namesFeature(text: string, feature: string): Array<{ line: number; text: string }> {
  if (!text.includes(feature)) return [];
  const name = feature.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tag = new RegExp(`(?<![a-z0-9-])${name}#`);
  const path = new RegExp(`([^\\s"'\`()<>\\[\\]]*)(?<![a-z0-9-])${name}/`, 'g');
  const inFolder = (line: string) => [...line.matchAll(path)].some((m) => !/^[0-9a-f]{7,40}:/.test(m[1]));
  return text.split('\n').flatMap((line, i) => (tag.test(line) || inFolder(line) ? [{ line: i + 1, text: line.trim() }] : []));
}

// ── What `--check` says of a plan ──────────────────────────────────────────────

const at = (s: At) => `${s.file}:${s.line}`;

/** `failures` exit 1; `info` is printed. A new function no site names fails, and so do a unit that is not as
 *  approved and says no `Changed:`, a `Changed:` standing on no difference, and a piece in no lot or in two once
 *  `plan.md` holds a "## Delivery". With `archive`, every planned call, comment and test to write left is a
 *  failure, and so are a journey case of the spec still a `todo` and a rule with neither an owner nor a waiver: an
 *  implemented piece holds code, a `built` call a place and a `narrate`, and its tests are written, still
 *  tagged. The gate passes with those marks standing: the strip then takes them off (`namesFeature` reads
 *  what it left). */
export function findings(plan: Plan, archive = false): { failures: string[]; info: string[] } {
  const failures: string[] = [...(plan.referenceIssues ?? [])];
  const info: string[] = [];
  const all = plan.pieces.flatMap((s) => [...s.sites, ...s.statics, ...s.todos]);
  const open = (s: PlanPiece) => [...s.sites, ...s.statics, ...s.todos.filter(isOpenTest)];
  const left = plan.pieces.flatMap(open);
  if (!plan.folderExists) failures.push(`planned: specs/features/${plan.feature}/ does not exist, yet ${all.length} site${all.length === 1 ? '' : 's'} name${all.length === 1 ? 's' : ''} it (${all.map(at).join(', ')})`);
  // The budgets: each fact has one home, and each home is short.
  const over = (n: number, max: number, where: string, what: string, goes: string) => {
    if (n > max) failures.push(`planned: ${where} ${what} in ${n} words, and the budget is ${max} — ${goes}`);
  };
  // A paragraph names commits of the feature, each by a start of its hash that one commit has.
  const namesCommits = (where: string, hashes: string[]) => {
    for (const hash of hashes) {
      const n = commitsNamed(plan.commits, hash).length;
      if (n !== 1) failures.push(`planned: ${where} names the commit ${hash}, and ${n === 0 ? `no commit of ${plan.feature} has that hash` : `${n} commits of ${plan.feature} open with it`} — a paragraph names a commit whose message holds "Piece: ${plan.feature}#<piece>", by seven digits of its hash or more`);
    }
  };
  for (const t of plan.unknownRules) failures.push(`planned: ${at(t)} claims [${t.rule}], which is no rule of ${plan.rulesFile ?? `specs/features/${plan.feature}/spec.md (no such file)`}`);
  for (const r of plan.rules) {
    if (r.owners.length > 1) failures.push(`planned: rule ${plan.feature} [${r.slug}] has ${r.owners.length} owners, and a rule has one — ${r.owners.map(at).join(', ')}`);
    if (r.waiver && r.owners.length) failures.push(`planned: rule ${plan.feature} [${r.slug}] has a test (${r.owners.map(at).join(', ')}) and a waiver (${plan.doc!.file}:${r.waiver.line}), and a rule has one or the other`);
    if (r.waiver) {
      over(words(r.waiver.reason), BUDGET.waiver, `${plan.doc!.file}:${r.waiver.line} [${r.slug}]`, 'says why no test holds it', 'one reason: what makes the rule true without a test');
      if (archive && r.waiver.toConfirm) failures.push(`archive ${plan.feature}: the waiver of [${r.slug}] still opens "To confirm:" (${plan.doc!.file}:${r.waiver.line})`);
    }
    if (r.owners.length === 0 && !r.waiver) (archive ? failures : info).push(archive ? `archive ${plan.feature}: rule [${r.slug}] is owned by no test (${plan.rulesFile}:${r.line})` : `rule [${r.slug}] has no owner yet (${plan.rulesFile}:${r.line})`);
  }
  for (const p of plan.pointers) {
    const where = `${plan.doc!.file}:${p.line}`;
    const there = `${p.repository}'s ${plan.feature}#${p.slug}`;
    over(words(p.reason), BUDGET.pointer, `${where} #${p.slug}`, 'says what the plan relies on', 'what is relied on, and which pieces stand on it: the piece is stated where it is planned');
    if (plan.pieces.some((x) => x.slug === p.slug)) failures.push(`planned: ${where} points at ${there}, and #${p.slug} is a piece of this plan too — a piece is planned here or there, under two tags when both repositories change`);
    if (p.target === null) info.push(`planned: ${where} points at ${there}, which is not checked — no checkout of ${p.repository} is named under "repositories" of the configuration, or none is there`);
    else if (p.target.statement === null) failures.push(`planned: ${where} points at ${there}, and the plan of that repository holds no such piece (${p.target.source})`);
  }
  for (const w of plan.unknownWaivers) failures.push(`planned: ${plan.doc!.file}:${w.line} waives [${w.rule}], which is no rule of ${plan.rulesFile ?? `specs/features/${plan.feature}/spec.md (no such file)`}`);
  for (const ref of plan.unknownRefs) failures.push(`planned: ${plan.doc!.file}:${ref.line} "${ref.section}" names #${ref.slug}, which is no piece of ${plan.feature}`);
  for (const s of plan.pieces) if (plan.doc && s.doc === null) info.push(`piece #${s.slug} has no section "## #${s.slug}" in ${plan.doc.file}`);
  const elsewhere = `the reason goes to plan.md's "## #slug" section, the cases to the test titles`;
  for (const s of plan.pieces) {
    for (const x of s.sites) over(words(x.sentence), BUDGET.clause, at(x), 'states its change', elsewhere);
    for (const x of s.sites) over(words(x.today ?? ''), BUDGET.today, at(x), 'says what it does today', 'only what the change replaces, removes or moves: the code itself is a link away');
    // A comment's text runs over the comment lines under it (`plannedComments`): the count may hold a comment that
    // was there before, which the message has to say, since the wording is then not what is over.
    for (const x of s.statics) over(words(x.text), BUDGET.clause, at(x), 'states its change', `${elsewhere}; the count runs over the comment lines directly under the tag, so a blank line parts it from a comment that was there before`);
    for (const t of s.todos) over(words(t.title), BUDGET.title, at(t), 'is titled', 'a title names one behaviour, and its data is the test\'s');
    // A bracket that holds no slug is the title's own words to every reader: no rule is claimed, and the strip
    // of an archive leaves it on the title. What was meant is said: a rule by its slug, or words out of a bracket.
    for (const t of s.todos) {
      const bracket = BRACKET_END.exec(t.title);
      if (bracket) failures.push(`planned: ${at(t)} ends with ${bracket[1]}, which claims no rule — a rule of the spec is claimed by its kebab-case slug, as [the-rule], and a title that claims none ends with no bracket`);
    }
    if (s.doc) {
      const where = `${plan.doc!.file}:${s.doc.section.line} #${s.slug}`;
      over(words(s.doc.what), BUDGET.what, where, 'states the piece', 'the statement is the first paragraph, the reason the next');
      // The reason alone: a proposal, asked or confirmed, is a decision of the reviewer's and has its own paragraph.
      const why = s.doc.why.reduce((n, b) => n + (b.kind === 'p' ? words(b.text) : b.items.reduce((m, i) => m + words(i.text), 0)), 0);
      over(why, BUDGET.why, where, 'gives its reason', 'what the sites and the titles already say is not said again');
      if (s.doc.ask) over(words(`${s.doc.ask.question} ${s.doc.ask.detail}`), BUDGET.ask, `${plan.doc!.file}:${s.doc.ask.line} #${s.slug}`, 'asks its question', 'the proposal in bold, then the alternative');
      // A yes writes the proposal alone, so one that fits as a question fits once confirmed; this holds the
      // paragraph an agent writes for any other answer.
      for (const c of s.doc.confirmed) over(words(c.text), BUDGET.ask, `${plan.doc!.file}:${c.line} #${s.slug}`, 'says what was confirmed', 'the decision as the reviewer took it: its reason is the piece\'s');
      if (s.doc.ask) namesCommits(`${plan.doc!.file}:${s.doc.ask.line} #${s.slug}`, s.doc.ask.commits);
      for (const n of s.doc.notes) {
        over(words(n.text), BUDGET.note, `${plan.doc!.file}:${n.line} #${s.slug}`, 'notes what it was built with', 'one point a note: a second point is a second "Note:"');
        if (n.what === null) failures.push(`planned: ${plan.doc!.file}:${n.line} #${s.slug} holds a note with no point — "Note: **the point.** what follows from it", so the reader knows what to keep before reading why`);
      }
    }
  }
  // A bug's evidence: a place that expects a value shows the bug when a reproduction saw another there, and one
  // whose crossings should each see their own when two saw the same.
  for (const s of plan.pieces) {
    const reproductions = s.todos.filter((t) => t.reproduction);
    for (const x of s.sites) {
      const claims = [x.expect !== null ? `expects ${x.expect}` : '', x.distinct.length ? `says each crossing sees its own ${x.distinct.join(', ')}` : ''].filter(Boolean).join(' and ');
      if (x.change !== 'evidence' && !claims) continue;
      if (x.change === 'evidence' && reproductions.length === 0) failures.push(`planned: ${at(x)} is evidence of #${s.slug}, which has no reproduction — a bug's evidence is what a test that fails today saw: declare one with the stack's reproduction form, or take the call off`);
      else if (x.seenBy.length === 0 && reproductions.length > 0) info.push(`${at(x)} (#${s.slug}) is crossed by no reproduction of its piece in the stories on file — run ${reproductions.map((t) => t.file).filter((f, i, all) => all.indexOf(f) === i).join(', ')}, then check again`);
      else if (claims && x.seenBy.length > 0 && !showsTheBug(x)) failures.push(`planned: ${at(x)} ${claims}, and that is what ${x.seenBy.length === 1 ? 'the reproduction that crosses it' : `the ${x.seenBy.length} reproductions that cross it`} saw at every crossing — the bug does not show at this place: correct the diagnosis, or take the expectation off`);
    }
  }
  // A shell nobody names is drawn on no flow: the reviewer cannot see where the new code runs. An entry point
  // nothing in the repository calls is named by the title of a planned test that calls it.
  for (const s of plan.pieces) {
    for (const x of s.sites) {
      if (x.change === 'added' && callersOf(plan, x).length === 0 && testsNaming(plan, x).length === 0) failures.push(`planned: ${at(x)} the new \`${x.fn}\` (#${s.slug}) is named by no other site — the clause of the place that will call it names it in backticks, and the page draws it there; an entry point nothing calls is named by the title of a planned test that calls it`);
    }
  }
  // Tests with no code beside them: the reviewer reads what is checked and not what is written, nor in which file.
  for (const slug of plan.codeless) failures.push(`planned: ${plan.doc!.file}:${plan.pieces.find((s) => s.slug === slug)!.doc!.section.line} #${slug} has tests to write and shows no code — plan the place where its code goes: a shell for a new function, in its new file if need be, a planned call on code that runs, or a comment naming its place in a file the stack reads no call in`);
  // The approved plan: what differs from it says why, and a "Changed:" stands on a difference.
  const unitOf = unitNameOf;
  for (const d of plan.delta ?? []) {
    if (d.reason === 'needed' && d.kind === 'journey') failures.push(`planned: the journey cases of the spec are not as approved (${plan.approved!.file}: ${d.facets.map((f) => `${f.facet}${f.added.length ? ` +${f.added.length}` : ''}${f.removed.length ? ` −${f.removed.length}` : ''}`).join(', ')}) and no "Changed:" of ${plan.doc?.file ?? 'plan.md'} names each case added or removed — in the section of the piece that answers for it, a paragraph saying why that ends ' → affects @screen "a fragment of its title"':${(d.unexplained ?? []).map((l) => `\n      ${l}`).join('')}`);
    else if (d.reason === 'needed') failures.push(`planned: ${d.kind === 'piece' ? d.name : `"${d.name}"`} is not as approved (${plan.approved!.file}: ${d.state === 'new' ? 'new' : d.facets.map((f) => `${f.facet}${f.added.length ? ` +${f.added.length}` : ''}${f.removed.length ? ` −${f.removed.length}` : ''}`).join(', ')}) and its section of ${plan.doc?.file ?? 'plan.md'} holds no "Changed:" — one paragraph saying why, which the reviewer reads before approving again`);
  }
  for (const d of plan.delta ?? []) {
    const where = d.kind === 'piece' ? d.name : `"${d.name}"`;
    for (const e of d.edits) for (const problem of e.invalidAffects) failures.push(`planned: ${plan.doc!.file}:${e.change.line} ${where} ${problem}`);
    for (const e of d.edits) if (e.invalidSplit) failures.push(`planned: ${plan.doc!.file}:${e.change.line} ${where} ${e.invalidSplit}`);
    for (const e of d.edits) if (e.notRoutine.length) failures.push(`planned: ${plan.doc!.file}:${e.change.line} ${where} says "Changed (routine):", and ${e.notRoutine.join('; ')} — what the product does or a piece promises is the reviewer's to read: the paragraph opens "Changed:"`);
    for (const e of d.edits) for (const claim of e.unmatched) failures.push(`planned: ${plan.doc!.file}:${e.change.line} ${where} claims ${claim}, and no line of its delta is of that kind and holds that fragment`);
    const loose = d.edits.length > 1 ? d.unclaimed.filter((l) => !asksNoEdit(l.facet)) : [];
    if (loose.length) failures.push(`planned: ${where} holds ${d.edits.length} "Changed:" and ${loose.length} line${loose.length === 1 ? '' : 's'} of its delta that none of them names — an edit ends ' → kind "fragment"; …' naming its lines:${loose.map((l) => `\n      ${l.sign} ${kindOfLine(l)}: ${l.text}`).join('')}`);
    // A reproduction edited since the approval is answered for a commit at a time, or a later edit would ride
    // under the paragraph an earlier difference took. Asked where the difference stands, and a paragraph with it.
    const moved = (facet: string, key: string) => d.facets.some((f) => f.facet === facet && f.removed.some((line) => reproductionOfLine(line) === key));
    for (const c of d.edits.length ? plan.commits : []) {
      if (!c.sinceApproval || d.edits.some((e) => e.change.commits.some((hash) => c.sha.startsWith(hash)))) continue;
      const did = (c.edited ?? []).filter((e) => `#${e.slug}` === d.name && (e.helper === null ? moved(REPRODUCTIONS, e.key) : moved(HELPERS, `${e.key}${BODY}${e.helper}`)));
      for (const key of new Set(did.map((e) => e.key))) failures.push(`planned: ${where} — the commit ${c.sha.slice(0, 8)} edited the reproduction "${key.slice(key.indexOf(' — ') + 3)}" (${did.filter((e) => e.key === key).map((e) => (e.helper === null ? 'its own lines' : `its helper ${e.helper}`)).join(', ')}) and no "Changed:" of its section names it — a reproduction is held as written, and each commit that edits it is answered for: the paragraph that says why ends ' → test "<its title>"; ${COMMIT} ${c.sha.slice(0, 8)}'`);
    }
  }
  // A place that becomes code names itself, once in its piece, and the approval holds the name before the
  // place is built: its `built` call is read by it.
  for (const piece of plan.pieces) {
    const tag = `${plan.feature}#${piece.slug}`;
    // A comment that announces code names its place the same way; one that names none announces none.
    const named: Array<PlanSite | StaticSite> = [...piece.sites.filter(takesAnId), ...piece.statics.filter((x) => x.place !== undefined)];
    for (const site of named) {
      if (site.place === undefined) failures.push(`planned: ${at(site)} names no place — planned('${tag}:<place>', …): the id of the place within #${piece.slug}, which its \`built\` call carries once it is code`);
      else if (named.find((other) => other.place === site.place) !== site) failures.push(`planned: ${at(site)} is the second place of #${piece.slug} named "${site.place}" — a place has its own id`);
      else if (piece.ids[site.place] !== undefined && piece.ids[site.place] !== placeLineOf(site) && isBuilt(piece, piece.ids[site.place])) failures.push(`planned: ${at(site)} takes the id "${site.place}", which a built place of #${piece.slug} holds — a place has its own id`);
    }
    for (const site of piece.unkept) failures.push(`planned: ${at(site)} the id "${site.place}" is not in the approval (${plan.approved?.file}) — an id is kept by the approval: approve again before the place is built, or its \`built\` call names nothing`);
    // A place that is code keeps a call: the commit that took its `planned` off wrote it. So does the place a
    // comment named: the commit that took the comment off wrote the call in the code it announced.
    for (const [place, line] of Object.entries(piece.ids)) {
      if (piece.sites.some((site) => site.place === place)) continue;
      if (!isBuilt(piece, line) || piece.marks.some((mark) => mark.place === place)) continue;
      const read = builtPlaceOf(line);
      const where = read ? (read.change === 'removed' ? null : `${read.file} in ${read.fn}`) : piece.built.comments.includes(line) ? fileOfComment(line) : null;
      if (where === null) continue;
      failures.push(`planned: #${piece.slug} — the place "${place}" (${where}) is code and no built('${plan.feature}#${piece.slug}:${place}') stands for it — the commit that takes ${read ? 'a `planned` call' : 'the comment'} off writes the \`built\` call of its place where the change is, or the comment @built ${plan.feature}#${piece.slug}:${place} in a file the stack reads no call in; a place that was not built is taken back by a "Changed:" (→ unbuilt …)`);
    }
  }
  // A `built` call names a place the approval holds as built, and one call a place.
  for (const piece of plan.pieces) {
    for (const mark of piece.marks) {
      const line = mark.place === undefined ? undefined : piece.ids[mark.place];
      const where = `planned: ${at(mark)} built('${plan.feature}#${piece.slug}:${mark.place}')`;
      if (line === undefined) failures.push(`${where} names a place the approval does not hold — the places of #${piece.slug} with an id: ${Object.keys(piece.ids).join(', ') || 'none'}`);
      else if (!isBuilt(piece, line)) failures.push(`${where} stands for a place that is not built — its ${builtPlaceOf(line) ? '`planned` call' : 'comment'} is still there, or a "Changed:" took the place back`);
      else if (piece.marks.find((other) => other.place === mark.place) !== mark) failures.push(`${where} is the second call of that place — one call stands for a place`);
    }
  }
  const marks = plan.pieces.flatMap((piece) => piece.marks);
  // What is built keeps its marks through the gate: the strip takes them off once it passes.
  const tagged = plan.pieces.flatMap((piece) => piece.todos.filter((t) => !isOpenTest(t)));
  if (archive && marks.length + tagged.length) info.push(`archive ${plan.feature}: ${marks.length} built call${marks.length === 1 ? '' : 's'} and ${tagged.length} tagged test title${tagged.length === 1 ? '' : 's'} stand, for the strip to take off`);
  // A bug is what its pieces fix: one with no piece under it is fixed by nothing the plan holds.
  for (const section of plan.doc?.sections ?? []) {
    if (!section.bug) continue;
    const where = `${plan.doc!.file}:${section.line} bug "${section.title}"`;
    if (!plan.pieces.some((piece) => piece.bug === section)) failures.push(`planned: ${where} has no piece under it — the pieces that fix a bug are the "## #slug" sections that follow its own, up to the next bug`);
    over(section.blocks.reduce((n, b) => n + (b.kind === 'p' ? (CHANGED.test(b.text) ? 0 : words(b.text)) : b.items.reduce((m, i) => m + words(i.text), 0)), 0), BUDGET.bug, where, 'says what is wrong', 'what whoever meets the bug sees: the cause is its pieces\', and the chain their reproductions\'');
  }
  for (const section of plan.doc?.sections ?? []) {
    for (const c of section.changed) {
      const where = `${plan.doc!.file}:${c.line} ${unitOf(section)}`;
      over(words(c.text), c.routine ? BUDGET.routine : BUDGET.changed, where, 'says what moved and why', 'one edit a paragraph: a second edit is a second "Changed:"');
      namesCommits(where, c.commits);
      if (c.what === null) failures.push(`planned: ${where} gives a reason and does not say what moved — "Changed: **what moved.** why", one edit a paragraph, so the reviewer knows which change the reason speaks of`);
      // A claim that takes a place back names one: checked whatever the number of edits, since nothing else would say.
      const took = section.piece === null ? [] : Object.values(plan.pieces.find((x) => x.slug === section.piece)?.takenBack ?? {}).flat();
      for (const claim of c.claims) if (claim.kind === UNBUILT && !took.some((line) => line.includes(claim.fragment))) failures.push(`planned: ${where} claims ${UNBUILT} "${claim.fragment}", and no built place of ${section.piece === null ? 'a decision' : `#${section.piece}`} holds that fragment — it names a place the approval holds and that reads as built, by a fragment of its line`);
      if (plan.delta === null) failures.push(`planned: ${where} says "Changed:" and the plan was never approved — there is nothing to have changed from`);
      else if (!plan.delta.some((d) => d.name === unitOf(section))) failures.push(`planned: ${where} says "Changed:" and is as approved (${plan.approved!.file}) — the paragraph goes`);
    }
  }
  // The delivery: every piece and every screen with a case to write is in one lot.
  const lots = plan.doc?.lots ?? [];
  if (lots.length) {
    const where = (l: PlanLot) => `${plan.doc!.file}:${l.line} lot "${l.slug}"`;
    for (const u of plan.unknownLotPieces) failures.push(`planned: ${plan.doc!.file}:${u.line} lot "${u.lot}" names #${u.slug}, which is no piece of ${plan.feature}`);
    for (const l of lots) over(words(l.reason), BUDGET.lot, where(l), 'gives its reason', 'why these pieces together and why here: what a piece says is not said again');
    const held = (name: string, what: string, inLots: PlanLot[]) => {
      if (inLots.length === 0) failures.push(`planned: ${what} ${name} is in no lot of "## ${DELIVERY_SECTION}" (${plan.doc!.file})`);
      if (inLots.length > 1) failures.push(`planned: ${what} ${name} is in ${inLots.length} lots, and it is delivered once — ${inLots.map((l) => `"${l.slug}"`).join(', ')}`);
    };
    for (const s of plan.pieces) held(`#${s.slug}`, 'piece', lots.filter((l) => l.pieces.includes(s.slug)));
    // The fix of a bug is read whole, so it is one lot. What is built already does not count: a fix planned again
    // after a reading is a lot of its own, and so is what a plan says waits on one, hence a notice and no failure.
    for (const section of plan.doc!.sections.filter((s) => s.bug)) {
      const open = lots.filter((l) => plan.pieces.some((x) => x.bug === section && l.pieces.includes(x.slug) && x.sites.length + x.statics.length + x.todos.filter(isOpenTest).length > 0));
      if (open.length > 1) info.push(`the fix of the bug "${section.title}" is still to build in ${open.length} lots, ${open.map((l) => `"${l.slug}"`).join(' and ')} (${plan.doc!.file}:${section.line}) — a bug is fixed in one lot, but for what waits on a reading`);
    }
    // Lots built at the same time are built in a checkout each, and brought together afterwards: a file two of
    // them change is a conflict then, or a change one of them never saw.
    const filesOf = (l: PlanLot) => new Set([
      ...plan.pieces.filter((x) => l.pieces.includes(x.slug)).flatMap((x) => [...x.sites, ...x.statics, ...x.todos.filter(isOpenTest)].map((at) => at.file)),
      ...plan.journeyCases.filter((c) => l.screens.includes(c.screen)).map((c) => c.file),
    ]);
    for (const wave of lotWaves(lots)) {
      wave.forEach((l, i) => wave.slice(0, i).forEach((other) => {
        const shared = [...filesOf(l)].filter((f) => filesOf(other).has(f)).sort();
        if (shared.length) failures.push(`planned: ${where(l)} is parallel with "${other.slug}", and both change ${shared.join(', ')} — lots built at the same time share no file: one of them waits for the other, or the place moves`);
      }));
    }
    for (const screen of [...new Set(plan.journeyCases.map((c) => c.screen))]) held(`@${screen}`, 'the journey cases of', lots.filter((l) => l.screens.includes(screen)));
  }
  // The lots as delivered: what a commit did that the plan cannot hold as a line, and a piece no commit names.
  for (const u of plan.unknownCommitPieces) failures.push(`planned: the commit ${u.sha.slice(0, 8)} names #${u.slug}, which is no piece of ${plan.feature} — "Piece: ${plan.feature}#<piece>" names a piece of the plan`);
  for (const c of plan.commits.filter((x) => x.sinceApproval)) {
    if (c.inPerson && !reviewedInPerson(c, plan.pieces)) failures.push(`planned: the commit ${c.sha.slice(0, 8)} says "Review: in person", and ${c.pieces.filter((slug) => plan.pieces.find((p) => p.slug === slug)?.doc?.kind !== 'refactoring').map((slug) => `#${slug}`).join(', ')} is no refactoring — only the commit of a "Kind: refactoring" piece is reviewed in person; what any other changes beyond the plan says why in a "Changed:"`);
    if (reviewedInPerson(c, plan.pieces)) continue;
    for (const t of c.untagged) failures.push(`planned: ${t.file} — "${t.title}" was added by ${c.sha.slice(0, 8)} (#${c.pieces[0]}) under no planned title — a test beyond the plan is titled "${plan.feature}#<piece>: …" and its piece says why in a "Changed:", or it goes`);
  }
  if (plan.approved && !plan.baseKnown) info.push(`the commit of the approval, ${plan.approved.base.slice(0, 8)}, is not in this branch's history: the commits of the lots are not read against the plan`);
  for (const l of lots) {
    const left = lotLeft(plan, l);
    if (!plan.implementing || left.sites + left.tests + left.cases > 0) continue;
    const unnamed = plan.pieces.filter((x) => l.pieces.includes(x.slug) && x.commits.length === 0 && x.built.sites.length + x.built.comments.length + x.todos.length > 0);
    if (unnamed.length) failures.push(`planned: lot "${l.slug}" is delivered and no commit names ${unnamed.map((x) => `#${x.slug}`).join(', ')} — the message of a piece's commit ends with the line "Piece: ${plan.feature}#<piece>"`);
  }
  if (archive && plan.journeyCases.length) failures.push(`archive ${plan.feature}: ${plan.journeyCases.length} journey case${plan.journeyCases.length === 1 ? '' : 's'} of the spec remain${plan.journeyCases.length === 1 ? 's' : ''} to write — ${plan.journeyCases.map(at).join(', ')}`);
  if (archive && left.length) failures.push(`archive ${plan.feature}: ${left.length} planned site${left.length === 1 ? '' : 's'} remain${left.length === 1 ? 's' : ''} — ${plan.pieces.filter((s) => open(s).length).map((s) => `#${s.slug} at ${open(s).map(at).join(', ')}`).join('; ')}`);
  return { failures, info };
}
