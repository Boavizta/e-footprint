/**
 * render.ts — the narrative pages and the plan pages, generated from `narrate` stories.
 *
 *   npm run comprehension:render                       # render every page
 *   npm run comprehension:render -- --check            # symbols that did not link, gaps, dead actions, a ride declared on
 *                                              # no narrative, both ways or that no case exercises, a plan out of order
 *                                              # (a missing feature folder, a rule claimed that does not exist or
 *                                              # claimed twice, a `#slug` of plan.md naming no piece); exit 1 on any;
 *                                              # plus informative lists (unclaimed sites, steps two narratives tell with
 *                                              # no ride between them, stale page tokens, untraced entries, rules with
 *                                              # no owner)
 *   npm run comprehension:render -- --check --archive <feature>           # the archive gate: fails while a planned site of it remains
 *   npm run comprehension:render -- --strip <feature> [--dry-run]         # once the gate passes: takes the feature's `built` calls, the
 *                                              # tags of its test titles and its planned screens off the code, then
 *                                              # lists every line outside its folder that still names it; exit 1
 *                                              # while one is in the code
 *   npm run comprehension:render -- --approve <feature>                   # on the reviewer's word only: writes the plan as it stands to
 *                                              # `specs/features/<feature>/plan.approved.json` and takes the `Changed:`
 *                                              # paragraphs off `plan.md`, once the plan passes the check; `--check`
 *                                              # then holds every difference to a reason
 *
 * Reads every story the stack's collector wrote under the stories folder of the project's cache
 * (one JSON array per test file; a cache, so a clean install empties it and a unit run refills it) and
 * renders one page per narrative under `specs/comprehension_harness/narratives/`, one plan page per feature with a planned
 * site under `specs/comprehension_harness/plans/`, and `specs/comprehension_harness/index.html`, which lists every
 * generated page by kind, the journeys' and the specs' included, all on the one stylesheet
 * `specs/comprehension_harness/comprehension_harness.css` (hand-written, inlined). Nothing on a page is hand-written
 * or declared here: a narrative is declared where its story is produced —
 *
 *  - the test file declares it under a title, with the stack's own declaration, and with what it rides on and
 *    its tags; the collector stamps each story with that title. The comment above
 *    the declaration is the summary, read from the source. The first test is canonical unless one
 *    marks itself so; the others are variants. A page's title is the narrative's, its lede the summary;
 *    why a subsystem is shaped as it is belongs to the document that owns it, which links the page;
 *  - a feature's plan is its tagged sites (`plan.ts` holds the model and the rules): a piece is a
 *    slug, `<feature>#<slug>`, on every `planned('<feature>#<slug>', sentence)` call (or
 *    `planned.remove(…)`, or the only body of a shell that throws after it), every
 *    test to write titled `<feature>#<slug>: …` in any test file and every comment opening with `@planned` and
 *    the tag. The plan page opens with the feature's `plan.md` (what no site carries: one section per
 *    decision, each `#slug` linking its piece), then draws the narratives the plan declares a change of,
 *    each as its steps once the plan is built (`narrate.planned`, and the planned order of its reference
 *    test), then tells the pieces in the order of `plan.md`, each with its sites, the narrative step
 *    each runs near, the tests that reach it, its planned tests by tier, and — for the piece that
 *    carries the feature folder's proposed `.sql` — the `db:plan` diff of the database view; it ends
 *    with the rules of `spec.md` and the one test that owns each. A narrative page tells what the code
 *    does today: the places of a plan its story crosses are one closed line under the cause that reached
 *    them, each with its call chain. A place a narrative it rides on crosses is told on that one's page,
 *    and a bug's evidence and a place already built on the plan's alone. `--check --archive <feature>`
 *    fails while any site remains;
 *  - a step's identity is derived, `<file>#<function>#<ordinal>`: the ordinal counts the
 *    `narrate` sites of one function in source order, read from the source index, so a
 *    story's hit is matched to a step by its call site alone — no id is written anywhere;
 *  - a narrative's steps are the distinct sites that fired during its canonical test, in
 *    first-hit order; the page shows revisits in execution order as compact, numbered rows,
 *    grouping consecutive stops at the same site. A variant is paired to the canonical by
 *    that identity and reports the canonical steps it did not reach;
 *  - a narrative declares the narratives it rides on. A narrative's territory is every site its stories hit,
 *    a variant's included, and a story's hits in the territory of a narrative its own rides on are no steps
 *    of it: they collapse into one "rides on" row per ridden narrative per segment, placed where the first
 *    such hit occurred, naming the steps crossed and linking their page. A page's "Rides on" block and the
 *    ridden page's "Ridden by" list are computed from the same facts. With no ride declared, each narrative
 *    tells the step as its own, and its row names the others that do ("also in"): a ride somebody forgot
 *    shows there, and as an informative line of `--check`. No ride is derived: which of two narratives the
 *    other stands on is what its author knows, and a count of sites would hand a step to any small narrative
 *    that crosses one of a larger one;
 *  - the sentence is markdown-lite: `**bold**` is the rule the step enacts, a backticked
 *    token is a code symbol, resolved from the step's point of view by the stack's source
 *    reader (an import → its declaration; a local of the step's own function → its line; a
 *    top-level declaration of the file; a top-level declaration, exported or not, unique
 *    across `src/`; otherwise plain code) and linked like the step's own line, with a "called
 *    here" alternate — the line inside the step's own function where the symbol is used, the
 *    traced call line when the stories carry one, else the first static reference;
 *  - causes: an `event` hit opens a segment, and every step hit that follows belongs to it
 *    until the next event; the row carries an actor chip (learner / world, from the
 *    sentence's subject) and the segment's steps are grouped beneath it. An event written in
 *    a test helper links the line of the case that called the helper, the helper as a named
 *    alternate ("via `mount`") in the link's right-click menu; a hit under `src/` links its
 *    own site. A leading segment
 *    with no event is a gap, an event with no step after it a dead action — both in `--check`.
 *    A cause whose right answer is silence says so, "…; nothing follows." — then a step
 *    after it is the finding;
 *  - the chip, from the file's folder; the watch names and values, from the thunk;
 *  - arrivals: an `arrival` hit opens no segment, since what came last is no cause of what runs next. A step
 *    names the arrivals it needs, and how they lead to it (`after`, `via`). Each is linked to its last crossing
 *    before the step's first. Every crossing of an arrival some step of the story needs is a row, where it came,
 *    so a render that an earlier answer set off shows that answer; a crossing no step is linked to is drawn
 *    fainter. An arrival no step of the story needs is not drawn. A run holds the order, and the author alone says it is a cause: `--check` fails when
 *    the reference case crosses no such arrival before the step, when another case crosses it only after, and
 *    on a name no call or two calls carry, or no step needs;
 *  - the call chain, from the call stack: a row is led by its number, then the functions that were running
 *    when it was crossed, outermost first — the frames above the site, then the site's function — each with
 *    the line it was at, linked. The chain is where a row says its place in the code: the text beside it
 *    names its file only when no chain tells it (a cause written in a test), and says otherwise only what
 *    the chain cannot — which visits a row holds when a step is visited more than once, how many variants
 *    reach it. A row tells the chains of the stops it holds: stops that came through the same functions
 *    share one chain and list their lines; paths that differ by one call share one chain too, which forks
 *    at that call and names the stops that took each side; paths that differ by more are written one under
 *    the other, each under the stops that took it. A chain is
 *    read against the one written above it: a function that one was already in is drawn fainter, and the
 *    calls it repeats line for line are folded into one line once there are more than two, which names
 *    them when pointed at — so what changed from one row to the next stands out, however deep the stack.
 *    The test's own frames are left out: the page names its test once. (A link a collector may record
 *    through the async context is not used here: it does not survive every promise scheduler.);
 *  - backlinks: the pages that name code — `specs/backlog/tech-debt.md`, the constitution, the
 *    conventions — are indexed by `backlinks.ts` (their backticked tokens resolved with
 *    no step scope), and a step whose function, file or linked sentence symbol an entry names
 *    carries a marker in its watch column, or its text when no watch is declared, linking the entry; a page lists every
 *    entry that names any of its steps under "Named by". Nothing is cross-referenced by hand.
 *
 * Every source link carries the `data-review-source-href` the repo's `specs/review-links.js`
 * re-points on the reader's machine, so VS Code links and the debug route work unchanged.
 *
 * What the source says without running — where the calls are, where a name is declared, what a test file
 * holds — is asked of the project's stack (`stack.ts`; `source-index.ts` gives a site its identity). This
 * file reads no source language itself.
 */
import { renderStamp } from './render-stamp';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CONFIG_FILE, FEATURES, JOURNEYS, PAGES, ROOT, STORIES, STORIES_DIR, config, featureFolder, layout, testCommandOf, typed } from './config';
import { blocksHtml, parseIntent, type MdBlock } from './intent-md';
import { loadPlanDiff, openSource, strip, titles } from './project-stack';
import { DELIVERY_NAVIGATION, deliveryDecisions } from './delivery-review';
import { reviewHtml } from './review-answers';
import { SourceIndex, type SourceSite } from './source-index';
import type { Declaration, Handing, Location, NarrativeTag, PlannedSite, Resolution, SourceReader, Story, StoryFrame, StoryHit, Stripped, SymbolContext, TestTitle } from './stack';
import { readReferences, referenceIssues, reviewHtmlWithReferences } from './review-references';
import { affectedBehavior, approvalRefusal, assemblePlans, narrativeOfStory, isOpenItem, isRoutine, opensAChange, REWRITTEN, type BuiltComment, builtPlaceOf, markOfComment, scanBuiltComments, stripFile, idsToKeep, landingsToFreeze, markOf, namesLine, commentLineOf, commitBlocks, commitsNamed, editItems, filesNamed, glanceItems, IN_PERSON, findings, isOpenTest, isOwnNotice, namesFeature, isStoryOf, lotLeft, lotWaves, names, shared, siteLineOf, unexpected, type CommitBlock, type Crossing, type FrozenChain, type FunctionLines, BESIDE, HELPERS, NOTES, asksNoEdit, changedAway, REPRODUCTIONS, UNPLANNED, chainsToFreeze, fixedChains, isBuiltPlace, placesCrossed, helperLinesOf, reproductionKeyOf, reproductionLineOf, testLineOf, type PieceCommit, overArrivalBudget, overSentenceBudget, parseTag, pieceDocOf, pieceQuestion, planDocOf, reviewItems, waiverQuestion, writeAcceptedAnswers, type PointerTarget, replaceSlugRefs, scanJourneyCases, scanJourneyTests, scanPlannedComments, scanTodos, todosByTier, TIERS, type FeatureDocs, type JourneyCase, type JourneyTest, type PlanBaseline, type DeltaLine, type PlanChange, type PlanSplit, type PlanFeedback, type PlanLot, type PlanMove, type ReviewItem, type UnitDelta, type Plan, type PlanGroup, type PlanSite, type PlanSection, type PlanPiece, type PlanTodo, type StaticSite, unitNameOf } from './plan';
import { commitBeforePlan, commitsOfLines, hunkReader, readPieceCommits, textAt, type HunkReader } from './commits';
import { buildBacklinks, describeEntry, markersFor, unresolvedDeclaredLooking, untracedEntries, type BacklinkIndex, type Marker, type PageEntry, type StepKeys } from './backlinks';

export type { PlannedSite, Story, StoryFrame, StoryHit };
export { SourceIndex };
export { TIERS, todosByTier };
export type { Plan, PlanDoc, PlanGroup, PlanRule, PlanSection, PlanSite, PlanPiece, PlanTodo, StaticSite, Tier } from './plan';

export { ROOT };
/** This script, from the root: what a page and a message tell the reader to run. */
const SELF = relative(ROOT, fileURLToPath(import.meta.url));
const PAGE_CSS = join(ROOT, PAGES, 'comprehension_harness.css');
export const NARRATIVES_DIR = join(ROOT, PAGES, 'narratives');
export const PLANS_DIR = join(ROOT, PAGES, 'plans');
/** The analysis pages: a stack writes them from a run on real data, and no render here draws or removes one
 *  (`README.md` § "Analysis pages"). */
export const ANALYSES_DIR = join(ROOT, PAGES, 'analyses');
/** The list of every generated page, by kind. */
export const INDEX_PAGE = join(ROOT, PAGES, 'index.html');
/** From a page folder to the repository root, for `data-review-source-href`. */
const TO_ROOT = `${relative(NARRATIVES_DIR, ROOT)}/`;
/** From a page folder to the documents' folder, where `review-links.js` is. */
const TO_DOCS = `${relative(NARRATIVES_DIR, join(ROOT, config.docs))}/`;
/** The link every page carries back to the project's hub, when it has one: from the folder the page is written in, or
 *  after the `prefix` a server puts before the paths of `fromDir`. */
const hubLink = (fromDir: string, prefix = '') => config.hub ? `<a href="${prefix}${relative(fromDir, join(ROOT, config.hub.page))}" target="_blank" rel="noopener">${config.hub.label}</a>` : '';
const HUB = hubLink(NARRATIVES_DIR);
/** The way back to the list of every generated page, first on the top line of each page written in `fromDir`.
 *  Styled inline: the journey and spec pages carry a stylesheet of their own. */
export const homeLink = (fromDir: string) => `<a href="${relative(fromDir, INDEX_PAGE)}" title="Every generated page" style="display:inline-block;margin-right:.5em;padding:0 .45em;border-radius:4px;background:#4f46e5;color:#fff;font-weight:600;text-decoration:none">CH</a>`;
/** The app's own folders, as a message names them. */
const APP = config.source.app.join(', ');
/** The folders a `narrate` site is expected to belong to a narrative tagged `mechanism` in (`--check`, informative). */
const MECHANISM_FOLDERS = config.source.mechanisms;

// ── Stories ────────────────────────────────────────────────────────────────────

/**
 * Every story of the last unit run: one JSON array per test file, in test order.
 *
 * The stories of a test file that is gone (deleted, renamed, merged into another) are removed from the cache as
 * they are met, and said: no run would record them again, and a call they crossed that is gone too would be read
 * as a story older than the source, whose remedy, a run of its test file, cannot be had. Every reader of the
 * stories goes through here, so none meets such a story.
 */
export function readStories(dir = STORIES_DIR, root = ROOT): Story[] {
  if (!existsSync(dir)) return [];
  const stories: Story[] = [];
  for (const f of readdirSync(dir).sort()) {
    if (!f.endsWith('.json')) continue;
    const ofFile: unknown = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    if (!Array.isArray(ofFile)) throw new Error(`comprehension-render: ${join(dir, f)} is not an array of stories — delete it and run the unit project again`);
    const testFile = (ofFile as Story[])[0]?.file;
    if (testFile !== undefined && !existsSync(join(root, testFile))) {
      rmSync(join(dir, f), { force: true });
      console.error(`comprehension-render: removed ${relative(root, join(dir, f))}: its test file, ${testFile}, is gone`);
      continue;
    }
    stories.push(...(ofFile as Story[]));
  }
  return stories;
}

/** What a script prints when the cache holds no story: a cold start (a fresh checkout, an `npm ci`), with its remedy. */
export const NO_STORIES = `no unit stories under ${STORIES}/ (a fresh checkout or an \`npm ci\` leaves none) — ${typed(config.commands.tests)}`;

// ── Derivation ─────────────────────────────────────────────────────────────────

export interface Step {
  n: number;
  /** The derived identity, `<file>#<function>#<ordinal>`. */
  id: string;
  source: SourceSite;
  sentence: string;
  site: StoryFrame;
  stops: StoryHit[];
}

/** What a plan makes of a step: `restated` is a step that runs and will say something else, or stand elsewhere. */
export type StepChange = 'kept' | 'added' | 'restated' | 'removed';

/** A step of a declared sequence, by its id. */
export interface IntendedStep {
  id: string;
  change: StepChange;
  /** The `narrate` call that tells it today: none for a step a plan adds. */
  today?: SourceSite;
  /** The planned declaration: what an added or a restated step will say and where, the mark of a removed one. */
  planned?: SourceSite;
  /** A restated step the planned order puts on the other side of a step that stays. */
  reordered?: true;
}

/** The places and pieces a declared step's change is linked to. */
export const stepChanges = (step: IntendedStep): string[] => step.planned?.narration!.changes ?? [];

/** A narrative as the stories and the source declare it. */
export interface Narrative {
  tags: NarrativeTag[];
  /** The titles of the narratives it declares it rides on. */
  ridesOn: string[];
  /**
   * The sequence its reference test declares, separate from observed steps and from what it rides on. `planned`:
   * the test is to write, so none of it is observed. `ids` is the order the test declares, today's for a written
   * one; `after` the whole order a plan leaves, where the test gives one beside it. `steps` is every step of
   * either, in the order a reader meets them: the planned order, a removed step where it stood.
   */
  intended?: { planned: boolean; ids: string[]; after?: string[]; steps: IntendedStep[] };
  title: string;
  slug: string;
  /** The declaring test file. */
  file: string;
  summary: string;
  declaredAt: number;
  /** The reference case's title: the marked one, else the first `it`. */
  canonicalTest: string | null;
  canonical: Story | null;
  variants: Story[];
  /** The canonical's steps, with the sites a narrative it rides on tells left out. */
  steps: Step[];
  stepIds: Set<string>;
  /** Its territory: every site any story of the narrative hit, a variant's included. A site only a variant
   *  reaches (the wrapper's disabled branch) would otherwise surface as a step of whichever narrative rides on it. */
  siteIds: Set<string>;
  /** The places of a plan, still to build, that any story of the narrative crossed. */
  placeIds: Set<string>;
  /** Every narrative it rides on, directly or through another, the nearest first. */
  rides: Narrative[];
  /** The sites of its territory that a narrative it rides on tells, each with that narrative. */
  folded: Map<string, Narrative>;
}

const EMPTY = new Set<string>();

/** The changes a place still waits for: a bug's evidence says what is there today, and a built place is no more to come. */
const TO_BUILD: ReadonlySet<PlannedSite['change']> = new Set(['changed', 'removed', 'added']);

/** The step hits grouped by call site, in first-hit order, leaving out the sites in `exclude` (another
 *  narrative's). Events are not steps: see `deriveSegments`. */
function deriveSteps(story: Story, index: SourceIndex, exclude: { has(id: string): boolean } = EMPTY): Step[] {
  const byId = new Map<string, Step>();
  for (const hit of story.hits) {
    if (hit.kind !== 'step') continue;
    const source = index.identity(hit.site);
    if (exclude.has(source.id)) continue;
    let step = byId.get(source.id);
    if (step === undefined) {
      step = {
        n: byId.size + 1,
        id: source.id,
        source,
        sentence: hit.sentence,
        site: hit.site,
        stops: [],
      };
      byId.set(source.id, step);
    }
    step.stops.push(hit);
  }
  return [...byId.values()];
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The declared steps its reference run crossed, each at its first crossing. */
const observedOrder = (n: Narrative): string[] => [...new Set(n.canonical?.hits.filter((h) => h.kind === 'step').map((h) => h.step)
  .filter((id): id is string => id !== undefined && n.intended!.ids.includes(id)) ?? [])];

/** The reference run crosses the declared steps in their order. */
export const ranAsDeclared = (n: Narrative): boolean => n.intended !== undefined && JSON.stringify(observedOrder(n)) === JSON.stringify(n.intended.ids);

/** The steps of a declared sequence (`Narrative.intended.steps`), each with the calls that tell it. */
function intendedSteps(declared: NonNullable<Declaration['intended']>, named: SourceSite[]): IntendedStep[] {
  const today = (id: string) => named.find((s) => s.id === id && !s.narration!.planned);
  const planned = (id: string) => named.find((s) => s.id === id && s.narration!.planned);
  const after = declared.plannedSteps;
  // The steps of both orders that changed sides with this one. Two restated steps that swapped, with none that
  // stays between them, both moved; a restated step that one which moved went past did not.
  const passed = (id: string) => declared.steps.filter((o) => o !== id && after!.includes(o)
    && (declared.steps.indexOf(o) < declared.steps.indexOf(id)) !== (after!.indexOf(o) < after!.indexOf(id)));
  const passedOneThatStays = (id: string) => passed(id).some((o) => !planned(o));
  const reordered = (id: string) => after !== undefined && declared.steps.includes(id) && after.includes(id)
    && (passedOneThatStays(id) || passed(id).some((o) => !passedOneThatStays(o)));
  const stated = (id: string): IntendedStep => {
    const [t, p] = [today(id), planned(id)];
    return t ? (p ? { id, change: 'restated', today: t, planned: p, ...(reordered(id) ? { reordered: true } : {}) } : { id, change: 'kept', today: t }) : { id, change: 'added', ...(p ? { planned: p } : {}) };
  };
  if (!after) return declared.steps.map(stated);
  const out: IntendedStep[] = [];
  const removed = (id: string) => { const [t, p] = [today(id), planned(id)]; out.push({ id, change: 'removed', ...(t ? { today: t } : {}), ...(p ? { planned: p } : {}) }); };
  // A removed step is told where it stood: right after the step that preceded it, before one the plan adds there.
  let at = 0;
  const gone = (until: number) => { for (; at < until; at += 1) if (!after.includes(declared.steps[at])) removed(declared.steps[at]); };
  const next = () => { while (at < declared.steps.length && !after.includes(declared.steps[at])) removed(declared.steps[at++]); };
  next();
  for (const id of after) {
    const was = declared.steps.indexOf(id);
    if (was >= at) gone(was);
    out.push(stated(id));
    if (was >= at) { at = was + 1; next(); }
  }
  gone(declared.steps.length);
  return out;
}

/** Every narrative the stories and the source declare, by title, each with what it folds. */
export function deriveNarratives(stories: Story[], index: SourceIndex): Narrative[] {
  const groups = new Map<string, Story[]>();
  for (const s of stories) {
    if (!s.narrative) continue;
    const key = `${s.file}::${s.narrative.title}`;
    const body = { ...s, hits: s.hits.filter((h) => h.phase === undefined || h.phase === 'call'),
      ...(s.capped ? { capped: s.capped.filter((c) => c.phase === undefined || c.phase === 'call') } : {}) };
    groups.set(key, [...(groups.get(key) ?? []), body]);
  }
  const narratives: Narrative[] = [];
  const declaredNarratives = [...groups.values()].map((group) => ({ file: group[0].file, title: group[0].narrative!.title }));
  for (const declaration of index.narrativeDeclarations()) {
    if (declaration.intended && !groups.has(`${declaration.file}::${declaration.title}`)) {
      declaredNarratives.push({ file: declaration.file, title: declaration.title });
    }
  }
  const namedSteps = index.namedSteps();
  for (const { file, title } of declaredNarratives) {
    const group = groups.get(`${file}::${title}`) ?? [];
    const declared = index.declaration(file, title);
    const marked = group.filter((s) => s.canonical);
    if (marked.length > 1) throw new Error(`comprehension-render: "${title}" marks ${marked.length} cases canonical: ${marked.map((s) => s.test).join(' | ')}`);
    const canonicalTest = declared.intended?.test ?? marked[0]?.test ?? declared.firstTest;
    const canonical = group.find((s) => s.test === canonicalTest) ?? null;
    narratives.push({
      ...(declared.intended ? { intended: { planned: declared.intended.planned, ids: declared.intended.steps,
        ...(declared.intended.plannedSteps ? { after: declared.intended.plannedSteps } : {}),
        steps: intendedSteps(declared.intended, namedSteps) } } : {}),
      tags: declared.tags ?? [], ridesOn: declared.ridesOn ?? [],
      title, slug: slug(title), file,
      summary: declared.summary, declaredAt: declared.line,
      canonicalTest, canonical,
      variants: group.filter((s) => s !== canonical).sort((a, b) => a.order - b.order),
      steps: [], stepIds: new Set(), siteIds: new Set(), placeIds: new Set(), rides: [], folded: new Map(),
    });
  }
  narratives.sort((a, b) => a.title.localeCompare(b.title));
  for (const n of narratives) {
    n.rides = ridesOf(n, narratives);
    for (const story of narrativeStories(n)) for (const h of story.hits) {
      if (h.kind === 'step') n.siteIds.add(index.identity(h.site).id);
      else if (h.kind === 'planned') {
        const site = index.identity(h.site);
        if (TO_BUILD.has(site.planned!.change)) n.placeIds.add(site.id);
      }
    }
  }
  for (const n of narratives) {
    // A site several of the narratives it rides on reach is told by the one the others ride on.
    for (const id of n.siteIds) {
      const reaching = n.rides.filter((m) => m.siteIds.has(id));
      const teller = reaching.find((m) => !reaching.some((other) => m.rides.includes(other))) ?? reaching[0];
      if (teller) n.folded.set(id, teller);
    }
    if (!n.canonical) continue;
    n.steps = deriveSteps(n.canonical, index, n.folded);
    n.stepIds = new Set(n.steps.map((s) => s.id));
  }
  return narratives;
}

/** Every narrative `n` rides on, directly or through another, the nearest first. A title no narrative carries, its
 *  own, and one met again along a cycle add nothing here: `rideIssues` says them. */
function ridesOf(n: Narrative, narratives: Narrative[]): Narrative[] {
  const out: Narrative[] = [];
  for (let from: Narrative | undefined = n, next = 0; from; from = out[next++]) {
    for (const title of from.ridesOn) {
      const ridden = narratives.find((m) => m.title === title);
      if (ridden && ridden !== n && !out.includes(ridden)) out.push(ridden);
    }
  }
  return out;
}

/** What is wrong with the rides the narratives declare: a title no narrative carries, a ride on itself or on a
 *  narrative that rides back, and a ride no case exercises. A narrative with no run yet says what it will ride
 *  on, and one it rides on may have none either. */
export function rideIssues(narratives: Narrative[]): string[] {
  const issues: string[] = [];
  for (const n of narratives) {
    for (const title of n.ridesOn) {
      const ridden = narratives.find((m) => m.title === title);
      if (!ridden) issues.push(`${n.title}: it rides on "${title}", and no narrative has that title`);
      else if (ridden === n) issues.push(`${n.title}: it rides on itself`);
      else if (ridden.rides.includes(n)) issues.push(`${n.title}: it rides on "${title}", which rides on it — a ride goes one way`);
      else if (n.canonical && ridden.canonical && ![...n.folded.values()].includes(ridden)) issues.push(`${n.title}: it rides on "${title}", and none of its cases crosses a step that narrative tells`);
    }
  }
  return issues;
}

/** The other narratives that tell the site `id` as their own, a step of `n`: no ride was declared between them,
 *  and one somebody forgot shows here. Every case counts, a variant's included. */
function alsoToldBy(n: Narrative, id: string, narratives: Narrative[]): Narrative[] {
  return narratives.filter((m) => m !== n && m.siteIds.has(id) && !m.folded.has(id));
}

/** Every site two narratives or more tell as their own, with those narratives. */
export function sharedSteps(narratives: Narrative[], index: SourceIndex): Array<{ site: SourceSite; tellers: Narrative[] }> {
  const sites = new Map<string, SourceSite>();
  for (const n of narratives) for (const story of narrativeStories(n)) for (const h of story.hits) {
    if (h.kind !== 'step') continue;
    const site = index.identity(h.site);
    if (!n.folded.has(site.id)) sites.set(site.id, site);
  }
  return [...sites.values()].map((site) => ({ site, tellers: narratives.filter((n) => n.siteIds.has(site.id) && !n.folded.has(site.id)) }))
    .filter(({ tellers }) => tellers.length > 1)
    .sort((a, b) => a.site.file.localeCompare(b.site.file) || a.site.line - b.site.line);
}

/**
 * What is wrong with the declared sequences and the steps declared for them. Source links describe intent; only
 * a written reference run can establish the sequence. `pieces` are the pieces a comment or a test title alone
 * names, and the places a comment names, beside those of the `planned` and `built` calls: a step may link one.
 */
export function narrativePlanIssues(narratives: Narrative[], index: SourceIndex, pieces: ReadonlySet<string> = new Set()): string[] {
  const issues: string[] = [];
  const named = index.namedSteps();
  // A step that runs and a declaration of what a plan makes of it share an id; two of either do not.
  const seen = new Set<string>();
  const used = new Set(narratives.flatMap((n) => [...(n.intended?.ids ?? []), ...(n.intended?.after ?? [])]));
  const known = new Set(index.plannedSites().flatMap((s) => {
    const p = s.planned!;
    return [`${p.feature}#${p.slug}`, ...(p.place ? [`${p.feature}#${p.slug}:${p.place}`] : [])];
  }));
  for (const piece of pieces) known.add(piece);
  for (const site of named) {
    const key = `${site.narration!.planned ? 'planned' : 'code'} ${site.id}`;
    if (seen.has(key)) issues.push(`duplicate narrative step ${site.id} at ${site.file}:${site.line}`);
    seen.add(key);
    if (site.narration!.planned && !used.has(site.id)) issues.push(`planned narrative step ${site.id} is named by no reference sequence`);
    for (const change of site.narration!.changes) if (!known.has(change)) issues.push(`${site.id} links to unknown change ${change.includes(':') ? 'place' : 'piece'} ${change}`);
  }
  for (const n of narratives) {
    if (!n.intended) continue;
    const { ids, after, steps, planned } = n.intended;
    for (const step of steps) if (!step.today && !step.planned) issues.push(`${n.title}: no declaration for intended step ${step.id}`);
    if (planned) {
      for (const step of steps) if (step.change === 'restated' || step.planned?.narration!.removes) issues.push(`${n.title}: its reference test is to write, and ${step.id} is declared as a change of a step that runs`);
      continue;
    }
    if (!ranAsDeclared(n)) issues.push(`${n.title}: reference sequence differs; expected ${ids.join(' → ')}, observed ${observedOrder(n).join(' → ') || 'no run'}`);
    for (const step of steps) {
      const declaration = step.planned?.narration;
      if (!after) {
        if (declaration) issues.push(`${n.title}: written reference still names planned step ${step.id}`);
        continue;
      }
      if (step.change === 'removed' && !declaration?.removes) issues.push(`${n.title}: the planned order leaves out ${step.id}, which no narrate.planned.remove marks`);
      if (step.change !== 'removed' && declaration?.removes) issues.push(`${n.title}: ${step.id} is marked removed and is in the planned order`);
      // A change of a narrative that runs is on the plan of the feature it links.
      if (declaration && declaration.changes.length === 0) issues.push(`${n.title}: the planned change of ${step.id} links no place or piece of a plan`);
    }
    // The steps no declaration touches keep their order among themselves: one that moves is declared at its new place.
    if (after) {
      const stays = new Set(steps.filter((step) => step.change === 'kept').map((step) => step.id));
      const [was, next] = [ids.filter((id) => stays.has(id)), after.filter((id) => stays.has(id))];
      const apart = next.filter((id, i) => was.includes(id) && was[i] !== id);
      if (apart.length) issues.push(`${n.title}: the planned order reorders ${apart.join(', ')}, and no planned declaration says which moves: declare it under its id at its new place, linked to the place or the piece that moves it`);
    }
    if (after && steps.every((step) => step.change === 'kept') && JSON.stringify(after) === JSON.stringify(ids)) issues.push(`${n.title}: the planned order is the one that runs and no step is declared changed: take planned=(…) off its reference test`);
  }
  return issues;
}

/** A cause and the step hits that follow it until the next cause. A leading segment with no
 *  event is a gap: steps ran before anything was said to cause them. */
interface Segment {
  event: StoryHit | null;
  hits: StoryHit[];
}

function deriveSegments(story: Story): Segment[] {
  const segments: Segment[] = [];
  for (const hit of story.hits) {
    if (hit.kind === 'event') segments.push({ event: hit, hits: [] });
    else if (segments.length === 0 && hit.kind === 'arrival') continue;
    else if (segments.length === 0) segments.push({ event: null, hits: [hit] });
    else segments[segments.length - 1].hits.push(hit);
  }
  return segments;
}

/** How many hits of a segment its cause can answer for: data that came is no step it set off. */
const answered = (segment: Segment): number => segment.hits.filter((h) => h.kind !== 'arrival').length;

/** An arrival a step needs, as one story recorded it. */
export interface ArrivalLink {
  name: string;
  /** Its last crossing before the step's first; null when there is none. A live read answers again, and what
   *  the step runs on is the latest answer. */
  hit: StoryHit | null;
  /** How many of its crossings came before the step's first: `hit` is that one. */
  nth: number;
  /** Crossed, but never before the step's first crossing. */
  late: boolean;
}

/** The arrivals `step` needs, as `story` recorded them: in the order they came, then those that did not.
 *  `step` is one of that story's own (`deriveSteps`): its first stop is a hit of it. */
export function arrivalLinks(story: Story, step: Step, index: SourceIndex): ArrivalLink[] {
  const first = story.hits.indexOf(step.stops[0]);
  const at = (link: ArrivalLink) => (link.hit ? story.hits.indexOf(link.hit) : Infinity);
  return (step.source.after?.arrivals ?? []).map((name): ArrivalLink => {
    const crossed = story.hits.filter((h) => h.kind === 'arrival' && index.identity(h.site).arrival === name);
    const before = crossed.filter((h) => story.hits.indexOf(h) < first);
    return { name, hit: before.at(-1) ?? null, nth: before.length, late: crossed.length > 0 && before.length === 0 };
  }).sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)));
}

/** What the source alone says of the arrivals: a name no call carries, or two do; one no step needs; a sentence
 *  over its budget. */
export function arrivalIssues(index: SourceIndex): string[] {
  const issues: string[] = [];
  const sites = index.sourceSites();
  const where = (s: SourceSite) => `${s.file}:${s.line}`;
  const declared = new Map<string, SourceSite>();
  for (const site of sites) {
    if (site.kind !== 'arrival') continue;
    const other = declared.get(site.arrival!);
    if (other) issues.push(`arrival ${site.arrival} at ${where(site)} is also the name of ${where(other)}`);
    else declared.set(site.arrival!, site);
    for (const over of overArrivalBudget('sentence', site.sentence!)) issues.push(`arrival ${site.arrival} at ${where(site)}: its sentence ${over}`);
  }
  const needed = new Set<string>();
  for (const site of sites) {
    if (!site.after) continue;
    for (const name of site.after.arrivals) {
      needed.add(name);
      if (!declared.has(name)) issues.push(`the step at ${where(site)} needs the arrival ${name}, and no call carries that name`);
    }
    for (const over of overArrivalBudget('via', site.after.via)) issues.push(`the step at ${where(site)}: its via ${over}`);
  }
  for (const [name, site] of declared) if (!needed.has(name)) issues.push(`no step needs the arrival ${name} at ${where(site)}: an arrival is marked for the step it explains`);
  return issues;
}

/** Where the runs of a narrative do not hold what its steps say they need. The reference case crosses every
 *  arrival first. In another case a read may not apply, so it may cross none, but never only after the step. */
export function arrivalOrderIssues(n: Narrative, index: SourceIndex): string[] {
  return narrativeStories(n).flatMap((story) => deriveSteps(story, index, n.folded).flatMap((step) => arrivalLinks(story, step, index)
    .filter((link) => !link.hit && (link.late || story === n.canonical))
    .map((link) => `${n.title}: the step at ${step.source.file}:${step.source.line} needs the arrival ${link.name}, and "${story.test}" crosses it ${link.late ? 'only after the step' : 'nowhere'}`)));
}

/** The actor of an event, from the sentence's subject: the learner, or the world. */
const ACTOR = new RegExp(`^The ${config.actor}\\b`);
const isActor = (sentence: string) => ACTOR.test(sentence);
const actor = (sentence: string) => (isActor(sentence) ? config.actor : 'world');

/** A cause whose right answer is silence says so; then a step after it is the finding, not the absence of one. */
const EXPECTS_SILENCE = /\bnothing follows\.?$/i;

const frameName = (f: StoryFrame) => f.fn ?? f.mappedFn ?? '(anonymous)';

/** The functions that were running at a hit, outermost first: the frames above it, then its site, the test's own
 *  left out. Each carries the line it was at. A site written in a test has no chain to tell. */
const chainOf = (hit: StoryHit): StoryFrame[] => [...hit.stack].reverse().concat(hit.site).filter((f) => !layout.isTest(f.file));

/** A frame's line as a chain tells it: `?` for one the stack could not map (`StoryFrame.mapped`). */
const chainLine = (f: StoryFrame): number | '?' => (f.mapped === false ? '?' : f.line);

const sameFunction = (a: StoryFrame, b: StoryFrame | undefined) => b !== undefined && a.file === b.file && frameName(a) === frameName(b);

/** One line of a test file, as the run that named it read it; empty where the file or the line is not there. */
const testLines = new Map<string, string[]>();
function testLineText(file: string, line: number): string {
  if (!testLines.has(file)) testLines.set(file, existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file), 'utf8').split('\n') : []);
  return testLines.get(file)![line - 1] ?? '';
}

/** A place the source hands on the code of a row, as the reference run bears it out. `seen`: the run recorded,
 *  before the row, who called the function that hands it on, and `from` is those callers alone, each at the line
 *  it called from. Otherwise `from` is every function the source says refers to it.
 *  `resumed`: no place it is handed on, but the call the run saw start it, before it waited. */
export type Entry = Handing & { seen: boolean; resumed?: true };

/** The callers of the function that hands a row's code on, kept to those the run recorded up to the row. The
 *  function has returned by then, and is on no stack of the row: it is found on the stack of an earlier hit, a
 *  step told while a component rendered for one. Two callers recorded by then are both kept, and no run says which
 *  of them this crossing came from. */
function seenCalling(handing: Handing, before: StoryHit[]): Entry {
  const { by, from } = handing;
  const is = (f: StoryFrame, fn: { file: string; fn: string }) => f.file === fn.file && frameName(f) === fn.fn;
  const lines = new Map<Handing['from'][number], Set<number>>();
  for (const hit of by ? before : []) {
    const chain = chainOf(hit);
    for (let depth = 1; depth < chain.length; depth += 1) {
      if (!is(chain[depth], by!)) continue;
      const caller = from.find((f) => is(chain[depth - 1], f));
      if (!caller) continue;
      const at = lines.get(caller) ?? new Set<number>();
      if (chain[depth - 1].mapped !== false) at.add(chain[depth - 1].line);
      lines.set(caller, at);
    }
  }
  if (lines.size === 0) return { ...handing, seen: false };
  return { ...handing, seen: true, from: from.filter((f) => lines.has(f)).map((f) => (lines.get(f)!.size ? { ...f, uses: [...lines.get(f)!].sort((a, b) => a - b) } : f)) };
}

/** What started a function that waited and runs again with nothing above it: read at the earlier hits that have it
 *  on their stack, from before it waited. Each function seen calling it, at the line it called from, and where the
 *  source hands it on when nothing stood above it then either. A run that crosses it twice names what started
 *  each: no hit says which of them it resumes. */
function startedBy(fn: StoryFrame, before: StoryHit[], index: SourceIndex): Entry[] {
  const out = new Map<string, Entry>();
  for (const [i, hit] of before.entries()) {
    const chain = chainOf(hit);
    const depth = chain.findIndex((f) => sameFunction(f, fn));
    if (depth === -1 || index.resumed(chain[depth])) continue;
    const caller = chain[depth - 1];
    const entries: Entry[] = !caller ? index.handed(chain[0]).map((h) => seenCalling(h, before.slice(0, i)))
      : caller.mapped === false ? []
        : [{ fn: frameName(fn), how: 'called before it waited', file: caller.file, line: caller.line, by: { file: caller.file, line: caller.line, fn: frameName(caller), narrated: false }, from: [], seen: true, resumed: true }];
    for (const entry of entries) out.set(JSON.stringify([entry.file, entry.line, entry.how]), entry);
  }
  return [...out.values()];
}

/**
 * How the code of a row was entered, where the run shows it was from outside the source: a browser calling
 * a listener, a framework a handler, a timer its callback, a runtime a function that waited for its data. Read at
 * one hit of `story`, from the functions of the source that were running. The row's function alone: it was called
 * from outside, and the source says where it is handed on. One inline callback above it and nothing else: the
 * callback was, and it is handed on where it is written. A longer chain names the row's callers itself, and its
 * outermost function was entered from outside too, unless the limit of the stack cut the chain there. No run says
 * so, and the source does: a function it never calls has no caller to cut, and one it calls tells no entry.
 *
 * A test that calls the function by its name stands in for whoever calls it in production, a router for one,
 * and the entry is told all the same, unless code of the source calls the function too: the test is then one
 * caller among others, and where the function is handed on says nothing of this run.
 *
 * A function that waited before the row and that other code can name is told by what started it (`startedBy`).
 *
 * `lineOfTest` reads a line of a test file.
 */
export function entryOf(hit: StoryHit, story: Story, index: SourceIndex, lineOfTest: (file: string, line: number) => string = testLineText): Entry[] {
  const source = index.identity(hit.site);
  const chain = chainOf(hit);
  const [outer] = chain;
  if (!outer || outer.mapped === false) return [];
  const own = (f: StoryFrame) => f.file === source.file && (sameFunction(f, hit.site) || frameName(f) === source.fn);
  const above = chain.filter((f) => !own(f));
  const alone = above.length === 0 || (above.length === 1 && above[0] === outer && outer.fn === null);
  if (!alone && index.called(outer)) return [];
  const before = story.hits.slice(0, story.hits.indexOf(hit));
  if ((above.length === 0 || !alone) && index.resumed(outer)) return startedBy(outer, before, index);
  let handed = index.handed(outer);
  const test = above.length === 0 ? hit.stack.find((f) => layout.isTest(f.file) && f.mapped !== false) : undefined;
  if (test) {
    const line = lineOfTest(test.file, test.line);
    // A method is called on a value: its own name is what the line holds, whatever it is qualified by.
    const named = (fn: string) => new RegExp(`(?<![\\w$])${fn.split('.').at(-1)!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w$])`).test(line);
    const hands = (c: { file: string; fn: string }) => handed.some((h) => h.by?.file === c.file && h.by.fn === c.fn);
    const calledToo = (index.around(source)?.callers ?? []).some((c) => !c.how && !hands(c));
    handed = handed.filter((h) => h.fn === null || !(calledToo && named(h.fn)));
  }
  return handed.map((h) => seenCalling(h, before));
}

/** A row's leading cell, its mark (a step's number, a cause's, the sign of another kind of row) then its call
 *  chain, twice: with each line linked, and as plain text for a place that holds no link. `located` is whether
 *  a chain tells where the row is. */
type ChainCell = { linked: string; plain: string; located: boolean };
/** What a row counts, and from which number: a step's stops as its watch numbers them, another row's hits. */
type Counted = { noun: string; first: number };
type ChainColumn = (hits: StoryHit[], mark: string | number, counted?: Counted, entered?: Entry[]) => ChainCell;

/** How many calls a chain may repeat of the chain above, line for line, before they are folded into one line. */
const REPEATED_CALLS_SHOWN = 2;

/** "stop 2", "stops 1–3", "hits 1, 3–4": the hits of a row that took one path, as the row numbers them. */
function countedLabel(members: number[], { noun, first }: Counted): string {
  const runs: Array<[number, number]> = [];
  for (const member of members) {
    const run = runs.at(-1);
    if (run && run[1] === first + member - 1) run[1] = first + member;
    else runs.push([first + member, first + member]);
  }
  return `${noun}${members.length > 1 ? 's' : ''} ${runs.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(', ')}`;
}

/** How many of the functions that refer to the one handing a function on are named on a line. */
const ENTRY_FROM_SHOWN = 3;

const ENTRY_TITLE = 'Read in the source, not seen by the run. No code of the source stood above this row\'s code when the run reached it: it was called from outside, and this is where it is handed on for that. Where it is at several places, no run says which one led here.';
const STARTED_TITLE = 'Seen in the run: it called the function below, which waited for something and went on here, with nothing above it any more. Where the run saw several calls, each is named.';
const CALLER_TITLE = 'Seen in the run: it called the function below before this row. Where several did by then, all are named.';

/** How a row's code was entered, as frames above its chain: the functions that call the one handing it on, those
 *  the run saw or else those the source names, each at the line it does, then that one, at the line it does, and how. `outer` is the chain's own first
 *  function: the name handed on is told where it is another. */
function entryFrames(handed: Entry[], outer: StoryFrame | undefined): { html: string; depth: number } {
  const at = (file: string, line: number, text = `:${line}`) => srcLink(file, line, 1, text, ` title="${esc(`${file}:${line}`)}"`);
  const frame = (depth: number, body: string, apart = false, title = ENTRY_TITLE) => `<span class="frame entry${apart ? ' apart' : ''}" style="--depth:${depth}" title="${esc(title)}"><span class="call">${body}</span></span>`;
  const named = (fn: string) => `<span class="fn">${esc(fn).replaceAll('.', '.<wbr>')}</span>`;
  const html = handed.map((h, i) => {
    const from = h.from.length > ENTRY_FROM_SHOWN ? `${h.from.length} functions`
      : h.from.map((f) => `${named(f.fn)} ${(f.uses ?? [f.line]).map((line) => at(f.file, line)).join(' ')}`).join(', ');
    const by = h.by ? `${named(h.by.fn)} ${at(h.file, h.line)}` : at(h.file, h.line, `${basename(h.file)}:${h.line}`);
    const what = h.fn !== null && outer && h.fn !== frameName(outer) ? `${h.fn} ` : '';
    return (from ? frame(0, from, i > 0, h.seen ? CALLER_TITLE : ENTRY_TITLE) : '') + frame(from ? 1 : 0, `${by}<span class="how">↪ ${esc(what + h.how)}</span>`, !from && i > 0, h.resumed ? STARTED_TITLE : ENTRY_TITLE);
  }).join('');
  return { html, depth: handed.some((h) => h.from.length > 0) ? 2 : 1 };
}

/** An entry in one line of text, for a hover: who refers to the function that hands the code on, that one, and how. */
const entryNames = (handed: Entry[]): string =>
  handed.map((h) => [h.from.map((f) => f.fn).join(', '), h.by?.fn ?? `${basename(h.file)}:${h.line}`, h.how].filter(Boolean).join(' › ')).join(' · ');

/** How many lines an entry takes when it is told in full (`entryFrames`). */
const entryLength = (handed: Entry[]): number => handed.reduce((lines, h) => lines + (h.from.length ? 2 : 1), 0);

/** How deep in `chain` the function is that the next row's chain comes back to: the first call the two do not share
 *  line for line, where it is the same function at another line and `chain` went deeper from it. Infinity for none. */
function comesBackTo(chain: StoryFrame[], next: StoryFrame[]): number {
  const depth = chain.findIndex((f, i) => !sameFunction(f, next[i]) || chainLine(f) !== chainLine(next[i]));
  return depth !== -1 && depth < chain.length - 1 && sameFunction(chain[depth], next[depth]) ? depth : Infinity;
}

/** The call chains of one story's rows, asked row after row: a chain is compared with the one written above it.
 *  `entered`, how the row's code was entered, is drawn above its linked chain, which is then set in under it. Where
 *  the row above was entered the same way, the entry and the calls repeated after it, however few, are one fold.
 *
 *  `rows` is the hits of every row, in the order they are asked. Where the row below comes back to a function this
 *  one went deeper from, the fold stops short of that function: both rows then show it, each at its own line. */
function chainColumn(rows: StoryHit[][]): ChainColumn {
  let above: StoryFrame[] = [];
  let enteredAbove = '';
  let asked = 0;
  return (hits, mark, counted = { noun: 'hit', first: 1 }, entered = []) => {
    const chains = hits.map(chainOf);
    asked += 1;
    const returned = comesBackTo(chains.at(-1) ?? [], rows[asked]?.length ? chainOf(rows[asked][0]) : []);
    // The hits that came through the same functions took one path.
    const paths: number[][] = [];
    chains.forEach((chain, hit) => {
      const path = paths.find(([first]) => chains[first].length === chain.length && chain.every((f, depth) => sameFunction(f, chains[first][depth])));
      if (path) path.push(hit);
      else paths.push([hit]);
    });
    // Paths that differ by one call are told as one chain, which forks at that call and names who took each side.
    // Paths that differ by more are told one under the other, each under the hits that took it.
    const [shape = []] = chains;
    const differing = paths.every(([first]) => chains[first].length === shape.length)
      ? shape.flatMap((f, depth) => (paths.some(([first]) => !sameFunction(chains[first][depth], f)) ? [depth] : []))
      : [];
    const fork = paths.length > 1 && differing.length === 1 ? differing[0] : -1;
    const blocks = paths.length > 1 && fork === -1
      ? paths.map((members) => ({ members, heading: countedLabel(members, counted) }))
      : [{ members: chains.map((_, hit) => hit), heading: '' }].filter(({ members }) => members.length > 0);
    const how = entered.length ? JSON.stringify(entered) : '';
    const again = how !== '' && how === enteredAbove;
    enteredAbove = how;
    // What a block shares with the chain above it, from the outermost call and never its fork or its own function:
    // the calls made from the same line are repeated, the others of the same functions are kept.
    const told = blocks.map(({ members, heading }, block) => {
      const own = members.map((hit) => chains[hit]);
      const [first] = own;
      const end = fork === -1 ? first.length - 1 : fork;
      const leading = (same: (depth: number) => boolean) => {
        const differs = first.findIndex((_, depth) => !same(depth));
        return Math.max(0, Math.min(differs === -1 ? first.length : differs, end));
      };
      const kept = leading((depth) => sameFunction(first[depth], above[depth]));
      const repeated = leading((depth) => own.every((chain) => sameFunction(chain[depth], above[depth]) && chainLine(chain[depth]) === chainLine(above[depth])));
      above = own.at(-1)!;
      const withEntry = again && block === 0;
      const foldable = Math.min(repeated, returned);
      return { members, heading, first, kept, withEntry, folded: withEntry || foldable > REPEATED_CALLS_SHOWN ? foldable : 0 };
    });
    const entry = entered.length && !again ? entryFrames(entered, chains[0]?.[0]) : { html: '', depth: 0 };
    const cell = (linked: boolean) => {
      const under = linked ? entry.depth : 0;
      // A frame the stack could not map holds the running code's line, no line of its file: it is drawn with none.
      const at = (frames: StoryFrame[]) => frames.filter((f, i, all) => all.findIndex((g) => chainLine(g) === chainLine(f)) === i)
        .map((f) => (f.mapped === false ? `<span title="${esc(`${f.file}: the line is unknown, the frame was not mapped to the source`)}">:?</span>`
          : linked ? srcLink(f.file, f.line, f.column, `:${f.line}`, ` title="${esc(`${f.file}:${f.line}`)}"`) : `:${f.line}`)).join(' ');
      // A qualified name breaks after a dot before it breaks anywhere else.
      const call = (frame: StoryFrame, lines: string, depth: number, kind = '', taken = '') =>
        `<span class="frame${kind}" style="--depth:${depth}"><span class="call"><span class="fn">${esc(frameName(frame)).replaceAll('.', '.<wbr>')}</span> ${lines}${taken}</span></span>`;
      const frames = told.map(({ members, heading, first, kept, withEntry, folded }, block) => {
        const lines = folded + (withEntry ? entryLength(entered) : 0);
        const shown = (depth: number) => under + (lines ? depth - folded + 1 : depth);
        const head = heading ? `<span class="heading${block > 0 ? ' path' : ''}">${esc(heading)}</span>` : '';
        const fold = lines
          ? `<span class="frame fold" style="--depth:${under}" title="${esc([...(withEntry ? [entryNames(entered)] : []), ...first.slice(0, folded).map((f) => `${frameName(f)} :${chainLine(f)}`)].join(' › '))}"><span class="call">⋮ ${lines} call${lines > 1 ? 's' : ''} as above</span></span>`
          : '';
        return head + fold + first.map((frame, depth) => {
          if (depth < folded) return '';
          if (depth === fork) return paths.map((path) => call(chains[path[0]][depth], at(path.map((hit) => chains[hit][depth])), shown(depth), ' fork', ` <span class="taken">${esc(countedLabel(path, counted))}</span>`)).join('');
          return call(frame, at(members.map((hit) => chains[hit][depth])), shown(depth), depth < kept ? ' kept' : '');
        }).join('');
      }).join('');
      return `<span class="chain"><b>${mark}</b><span class="frames">${linked ? entry.html : ''}${frames}</span></span>`;
    };
    return { linked: cell(true), plain: cell(false), located: told.some(({ first }) => first.length > 0) };
  };
}

const LANE_HEAD = '<div class="lane-head"><span>step and call chain</span><span>what happens and the rule it enacts</span><span>where to stop, what to check</span></div>';

/** The short label of a step in a variant's summary: the function, plus `#ordinal` when it has several sites. */
function label(step: Step, index: SourceIndex): string {
  return index.siblings(step.source) > 1 ? `${step.source.fn}#${step.source.ordinal}` : step.source.fn;
}

const CHIPS = config.source.chips;

function chip(file: string): string {
  const hit = CHIPS.find(([folder]) => file.startsWith(folder + '/'));
  if (hit) return `<span class="node ${hit[1]}">${hit[2]}</span>`;
  const folder = file.split('/').slice(0, 2).join('/');
  return `<span class="node app">${esc(folder)}</span>`;
}

// ── Sentences: markdown-lite, symbols resolved ─────────────────────────────────

interface SentenceToken {
  name: string;
  resolution: Resolution;
  /** "Open call": the line where the symbol is used. Inside the step's own function first — the traced call
   *  line when the stories carry one, else the first static reference; failing that, the first reference inside
   *  a function the stories saw call the step's own function (`how: 'caller'`, `fn` naming it), then inside
   *  another step's function of the same narrative (`how: 'sibling'`). Null when none of them uses it. */
  calledHere: { at: Location; how: 'traced' | 'static' | 'caller' | 'sibling'; fn?: string } | null;
  staticAt: Location | null;
  tracedAt: Location | null;
}

/** The line in the step's own function from which a narrated function was called, as the stories saw it: a hit at
 *  one of that function's own sites whose stack carries the step's function as a frame, one the stack mapped. */
function tracedCall(site: SymbolContext, name: string, at: Location, stories: Story[], index: SourceIndex): Location | null {
  if (!layout.isApp(at.file)) return null;
  const narrated = [...index.sites(at.file).values()].some((s) => s.kind !== 'planned' && s.fn === name);
  if (!narrated) return null;
  for (const story of stories) {
    for (const h of story.hits) {
      if (h.kind === 'event' || h.site.file !== at.file || index.identity(h.site).fn !== name) continue;
      const frame = h.stack.find((f) => f.mapped !== false && f.file === site.file && (f.fn ?? f.mappedFn) === site.fn);
      if (frame) return { file: frame.file, line: frame.line, column: frame.column };
    }
  }
  return null;
}

/** The first use of a symbol inside a function that called the step's own function, as the stories saw it: the
 *  first `src/` frame above a hit at the step's site that is not the step's function, each caller tried once.
 *  A sentence may tell what the caller set up for its step — a decision made on what its reader read — and
 *  the caller may be no step of its own. */
function callerCall(site: SymbolContext, name: string, at: Location, stories: Story[], index: SourceIndex): { at: Location; fn: string } | null {
  if (!('kind' in site)) return null;
  const tried = new Set<string>();
  for (const story of stories) {
    for (const h of story.hits) {
      if (h.kind !== site.kind || h.site.file !== site.file || h.site.line !== site.line) continue;
      const caller = h.stack.find((f) => !(f.file === site.file && (f.fn ?? f.mappedFn) === site.fn));
      const fn = caller && layout.isApp(caller.file) ? caller.fn ?? caller.mappedFn : null;
      if (!caller || !fn) continue;
      const key = `${caller.file}#${fn}`;
      if (tried.has(key)) continue;
      tried.add(key);
      const use = index.useIn(caller.file, fn, name, at);
      if (use) return { at: use, fn };
    }
  }
  return null;
}

/** The first use of a symbol inside another step's function of the narrative, each function tried once. */
function siblingCall(site: SymbolContext, name: string, at: Location, siblings: SourceSite[], index: SourceIndex): { at: Location; fn: string } | null {
  const tried = new Set([`${site.file}#${site.fn}`]);
  for (const sibling of siblings) {
    const key = `${sibling.file}#${sibling.fn}`;
    if (tried.has(key)) continue;
    tried.add(key);
    const use = index.useSite(sibling, name, at);
    if (use) return { at: use, fn: sibling.fn };
  }
  return null;
}

function inlineSentenceHtml(sentence: string, renderCode: (code: string) => string = (code) => `<code>${esc(code)}</code>`): string {
  return sentence.replace(/\*\*([^*]+)\*\*|`([^`]+)`|[^*`]+|[*`]/g, (text, bold?: string, code?: string) => {
    // The bold may name a symbol: it links there as anywhere, and the check holds it.
    if (bold !== undefined) return `<b>${inlineSentenceHtml(bold, renderCode)}</b>`;
    return code === undefined ? esc(text) : renderCode(code);
  });
}

/** `**bold**` → <b>, `` `symbol` `` → a source link when it resolves (with an "Open call" alternate when a
 *  function of the narrative uses it), <code> otherwise; nothing else. `stories` lets a traced call line win over
 *  the static one; `siblings` are the sites of the narrative's steps, searched when the step's own function
 *  never uses the symbol. */
function sentenceHtml(sentence: string, site: SymbolContext, index: SourceIndex, stories: Story[] = [], siblings: SourceSite[] = []): { html: string; tokens: SentenceToken[] } {
  const tokens: SentenceToken[] = [];
  const html = inlineSentenceHtml(sentence, (code) => {
    const resolution = index.resolve(site, code);
    if (!resolution.linked) {
      tokens.push({ name: code, resolution, calledHere: null, staticAt: null, tracedAt: null });
      return `<code>${esc(code)}</code>`;
    }
    const staticAt = index.useSite(site, code, resolution.at);
    const tracedAt = tracedCall(site, code, resolution.at, stories, index);
    const caller = tracedAt || staticAt ? null : callerCall(site, code, resolution.at, stories, index);
    const sibling = tracedAt || staticAt || caller ? null : siblingCall(site, code, resolution.at, siblings, index);
    const calledHere: SentenceToken['calledHere'] = tracedAt ? { at: tracedAt, how: 'traced' } : staticAt ? { at: staticAt, how: 'static' } : caller ? { ...caller, how: 'caller' } : sibling ? { ...sibling, how: 'sibling' } : null;
    tokens.push({ name: code, resolution, calledHere, staticAt, tracedAt });
    const label = calledHere?.fn ? `Open call (in ${calledHere.fn})` : 'Open call';
    return srcLink(resolution.at.file, resolution.at.line, resolution.at.column, code, '', calledHere ? [{ label, at: calledHere.at }] : []);
  });
  return { html, tokens };
}

// `--check` holds a sentence to the stack's `looksDeclared` (`stack.ts`): a token shaped like a name the
// language declares, that is not a watch key of the step, must have linked.

function watchKeys(step: Step): Set<string> {
  const keys = new Set<string>();
  for (const stop of step.stops) if (stop.watch && typeof stop.watch === 'object') for (const k of Object.keys(stop.watch)) keys.add(k);
  return keys;
}

// ── HTML ───────────────────────────────────────────────────────────────────────

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tagBadges = (tags: readonly NarrativeTag[] = []) => tags.map((tag) => ` <span class="badge" data-narrative-tag="${tag}">${tag}</span>`).join('');

/** A named alternate target of a source link, listed in the right-click menu beside the primary. */
interface Alternate {
  label: string;
  at: Location;
}

const sourceHref = (at: Location) => `${TO_ROOT}${at.file}#L${at.line}:${at.column}`;

/** One link mechanism: a primary target in `data-review-source-href`, zero or more named alternates in
 *  `data-review-alt-hrefs` (JSON `[{ label, href }]`), each resolved by `review-links.js` like the primary. */
function srcLink(file: string, line: number, column: number, text: string, extra = '', alternates: Alternate[] = []): string {
  const abs = join(ROOT, file);
  const alts = alternates.length ? ` data-review-alt-hrefs="${esc(JSON.stringify(alternates.map((a) => ({ label: a.label, href: sourceHref(a.at) }))))}"` : '';
  return `<a class="src"${extra} href="vscode://file/${abs}:${line}:${column}" data-review-source-href="${sourceHref({ file, line, column })}"${alts}>${esc(text)}</a>`;
}

/** The tests of each test file a line was asked of, as the file stood when it was last changed. */
const testsRead = new Map<string, { changed: number; tests: TestTitle[] }>();

/** Where the test file declares the case: the line the stack's title reader gives the test of that title, or 1.
 *  A page asks it of every story, several times a story: a file is read again only once it has changed. */
function testLine(file: string, test: string): number {
  const abs = join(ROOT, file);
  if (!existsSync(abs)) return 1;
  const changed = statSync(abs).mtimeMs;
  let read = testsRead.get(file);
  if (read?.changed !== changed) {
    read = { changed, tests: titles.read(file, readFileSync(abs, 'utf8')).tests };
    testsRead.set(file, read);
  }
  return read.tests.find((t) => t.title === test)?.line ?? 1;
}

function testLink(story: Story, extra = '', text = story.file.replace(/\.test\.tsx?$/, '')): string {
  const line = testLine(story.file, story.test);
  return srcLink(story.file, line, 1, text, extra);
}

function testName(story: Story, index: SourceIndex): string {
  return story.test.startsWith('test_') ? story.test
    : index.functions(story.file).find((f) => f.line === testLine(story.file, story.test))?.fn.split('.').pop() ?? story.test;
}

function readableTestTitle(story: Story, index: SourceIndex): string {
  const title = testName(story, index).replace(/^test_([^\[]+)/, (_, name: string) => name.replace(/_/g, ' '));
  return title.charAt(0).toUpperCase() + title.slice(1);
}

function testDescriptionHtml(story: Story, index: SourceIndex): string {
  if (story.test === testName(story, index)) return '';
  const line = testLine(story.file, story.test);
  const fn = index.functions(story.file).find((f) => f.line === line)!.fn;
  const context = { file: story.file, line, column: 1, fn };
  return `<p class="test-description">${sentenceHtml(story.test, context, index, [story]).html}</p>`;
}

function value(v: unknown): string {
  const flat = JSON.stringify(v);
  if (flat === undefined) return '<code>undefined</code>';
  if (flat.length <= 96) return `<code>${esc(flat)}</code>`;
  return `<pre class="val">${esc(JSON.stringify(v, null, 2))}</pre>`;
}

function stopHtml(stop: StoryHit, k: number, total: number): string {
  const watch = stop.watch && typeof stop.watch === 'object' ? Object.entries(stop.watch as Record<string, unknown>) : [];
  const rows = watch.map(([name, v]) => `<div class="kv"><span class="k">${esc(name)}</span>${value(v)}</div>`).join('');
  const head = total > 1 ? `<b>stop ${k}</b> <small>+${stop.atMs} ms</small>` : `<small>+${stop.atMs} ms</small>`;
  return `<div class="stop">${head}${rows || '<small>no watch</small>'}</div>`;
}

/** Where a page's links to the other pages go. */
interface PageLinks {
  /** From this page to a narrative's page. */
  narrative(n: Narrative): string;
  /** From this page to a feature's plan page. */
  plan(feature: string): string;
}

/** What one narrative's rendering needs beside the story. */
interface RenderContext {
  index: SourceIndex;
  narrative: Narrative;
  narratives: Narrative[];
  links: PageLinks;
  backlinks: BacklinkIndex;
  /** Which steps already carry their anchor (a step shown in two segments gets one); null in a variant, which anchors nothing. */
  anchored: Set<string> | null;
}

/** The arrivals the steps of one story need, by step. */
type Needed = ReadonlyMap<Step, ArrivalLink[]>;

const arrivalAnchor = (ctx: RenderContext, name: string, nth: number) => `${ctx.narrative.slug}-arrival-${name}-${nth}`;

/** A step's "after" line: each arrival it needs, linked to its row, when it came, which came last in this run;
 *  then how they lead to the step, as its author says it. */
function afterHtml(step: Step, links: ArrivalLink[], ctx: RenderContext): string {
  if (!step.source.after) return '';
  const came = links.filter((l) => l.hit);
  const one = (link: ArrivalLink) => {
    if (!link.hit) return `<code>${esc(link.name)}</code> <small>${link.late ? 'only came after this step' : 'did not come in this case'}</small>`;
    const name = ctx.anchored === null ? `<code>${esc(link.name)}</code>` : `<a href="#${esc(arrivalAnchor(ctx, link.name, link.nth))}"><code>${esc(link.name)}</code></a>`;
    return `${name} <small>+${link.hit.atMs} ms${came.length > 1 && link === came.at(-1) ? ', the last to come in this run' : ''}</small>`;
  };
  return `<span class="after" data-after="${esc(step.source.after.arrivals.join(' '))}">↳ after ${links.map(one).join(', ')}<span class="via">${sentenceHtml(step.source.after.via, step.source, ctx.index, narrativeStories(ctx.narrative), ctx.narrative.steps.map((s) => s.source)).html}</span></span>`;
}

/** One crossing of an arrival some step of the story needs: which answer of its run it is, and whether a step is
 *  linked to it. */
type ArrivalCrossing = { name: string; hit: StoryHit; nth: number; total: number; linked: boolean };

/** What a row says under its sentence: its place when no chain tells it, then what the chain cannot tell. */
function rowFacts(site: SourceSite, chain: ChainCell, others: string[]): string {
  const facts = [chain.located ? '' : `${srcLink(site.file, site.line, site.column, `${site.file}:${site.line}`)} in <code>${esc(site.fn)}</code>`, ...others].filter(Boolean);
  return facts.length ? `\n      <span class="test">${facts.join(' · ')}</span>` : '';
}

/** An arrival's row, at one of its crossings. */
function arrivalHtml({ name, hit, nth, total, linked }: ArrivalCrossing, chain: ChainCell, ctx: RenderContext): string {
  const source = ctx.index.identity(hit.site);
  return `
  <div class="arrival${source.hasWatch ? '' : ' without-watch'}${linked ? '' : ' unlinked'}" data-arrival="${esc(name)}"${ctx.anchored === null ? '' : ` id="${esc(arrivalAnchor(ctx, name, nth))}"`}>${chain.linked}
    <div><span class="node data">data arrives</span><code>${esc(name)}</code> ${sentenceHtml(hit.sentence, source, ctx.index).html}${rowFacts(source, chain, [total > 1 ? `answer ${nth} of ${total}` : '', linked ? '' : 'no step is linked to this answer'])}</div>
    ${source.hasWatch ? `<div class="watch">${stopHtml(hit, 1, 1)}</div>` : `<small>+${hit.atMs} ms</small>`}
  </div>`;
}

/** The first row shows the full step; later rows expand to the same details for their own stops. A later row
 *  tells its chain in its summary, where no link can stand, and linked in its place once opened. */
function stepHtml(step: Step, chain: ChainCell, variants: Story[], ctx: RenderContext, stops: StoryHit[], links: ArrivalLink[]): string {
  const { index } = ctx;
  const { site } = step;
  const reach = variants.filter((v) => v.hits.some((h) => h.kind === 'step' && index.identity(h.site).id === step.id)).length;
  const total = step.stops.length;
  const k = (s: StoryHit) => step.stops.indexOf(s) + 1;
  const first = k(stops[0]);
  const visits = stops.length === 1 ? `Visit ${first}` : `Visits ${first}–${first + stops.length - 1}`;
  const shown = stops.slice(0, 3).map((s) => stopHtml(s, k(s), total)).join('');
  const folded = stops.length > 3
    ? `<details><summary>${stops.length - 3} more stop${stops.length > 4 ? 's' : ''}</summary>${stops.slice(3).map((s) => stopHtml(s, k(s), total)).join('')}</details>`
    : '';
  const anchor = ctx.anchored === null || ctx.anchored.has(step.id) ? '' : ` id="${esc(ctx.narrative.slug)}-step-${step.n}"`;
  ctx.anchored?.add(step.id);
  const sentence = sentenceHtml(step.sentence, step.source, index, narrativeStories(ctx.narrative), ctx.narrative.steps.map((s) => s.source));
  const named = markersFor(ctx.backlinks, stepKeys(step, sentence.tokens));
  const markers = markersHtml(named);
  const hasWatch = step.source.hasWatch;
  const watchClass = hasWatch ? '' : ' without-watch';
  const layer = chip(site.file);
  // The narratives that tell this step too, none riding on another: where a ride somebody forgot is seen.
  const also = first === 1 ? alsoToldBy(ctx.narrative, step.id, ctx.narratives).map((m) => {
    const theirs = m.steps.find((s) => s.id === step.id);
    return `<a href="${ctx.links.narrative(m)}${theirs ? `#${esc(m.slug)}-step-${theirs.n}` : ''}">${esc(m.title)}</a>`;
  }) : [];
  // What the chain does not tell: the place when there is no chain, the visits of a step visited again, the variants.
  const facts = [
    chain.located ? '' : `${srcLink(site.file, site.line, site.column, `${site.file}:${site.line}`)} in <code>${esc(site.fn ?? site.mappedFn ?? '(anonymous)')}</code>`,
    first === 1 && total > 1 ? visits : '',
    variants.length ? `reached by ${reach} of ${variants.length} variant${variants.length === 1 ? '' : 's'}` : '',
    also.length ? `<span data-also-in title="No ride is declared between these narratives: each tells this step as its own">also in ${also.join(', ')}</span>` : '',
  ].filter(Boolean);
  const body = `
    <div>${hasWatch ? '' : markers}${layer}${sentence.html}${first === 1 ? afterHtml(step, links, ctx) : ''}${facts.length ? `
      <span class="test">${facts.join(' · ')}</span>` : ''}</div>
    ${hasWatch ? `<div class="watch">${markers}Stop at ${srcLink(site.file, site.line, site.column, 'the call', ' data-watch')}.${shown}${folded}</div>` : ''}`;
  if (first === 1) {
    return `
  <div class="step${watchClass}" data-step="${esc(step.id)}"${anchor}>${chain.linked}${body}
  </div>`;
  }
  return `
  <details class="step-revisit" data-step="${esc(step.id)}">
    <summary><span class="revisit-summary">${chain.plain}${layer}<span class="revisit-description">${inlineSentenceHtml(step.sentence)}</span><span class="revisit-number">${visits}</span></span></summary>
    <div class="step step-revisit-body${watchClass}">${chain.linked}${body}
    </div>
  </details>`;
}

const narrativeStories = (n: Narrative): Story[] => [n.canonical, ...n.variants].filter((s): s is Story => s !== null);
/** The label of a narrative of the inner workings: a plan tells a change under it last. */
const isMechanism = (n: Narrative): boolean => n.tags.includes('mechanism');

/** What the backlink index is asked about a step: its function, its file, the symbols its sentence links. */
function stepKeys(step: Step, tokens: SentenceToken[]): StepKeys {
  const linked: StepKeys['linked'] = [];
  for (const t of tokens) if (t.resolution.linked) linked.push({ key: `${t.resolution.at.file}#${t.name}`, name: t.name });
  return { fn: step.source.fn, file: step.source.file, linked };
}

const MARK_LABEL: Record<PageEntry['kind'], string> = { debt: 'debt', rule: 'rule', convention: 'convention' };

/** The marker: one click target, the entry's line in the markdown file through `data-review-source-href`, which
 *  `review-links.js` opens in VS Code (a browser link to the `.md` only ever shows plain text). */
function markerHtml(entry: PageEntry, via: Marker['via']): string {
  return `<span class="mark ${entry.kind}${via.tier === 'fn' ? '' : ' weak'}" data-via="${via.tier}">${srcLink(entry.page, entry.line, 1, `${MARK_LABEL[entry.kind]} · ${entry.title}`, ` title="${esc(entry.lead)} — ${esc(via.text)}"`)}</span>`;
}

/** The step's markers: the function- and file-tier ones visible, the sentence-tier ones (the noisy tier, an entry
 *  that names a symbol the sentence links) collapsed into one pill with a count that expands to the list. */
function markersHtml(named: ReturnType<typeof markersFor>): string {
  if (named.length === 0) return '';
  const shown = named.filter((m) => m.via.tier !== 'sentence');
  const folded = named.filter((m) => m.via.tier === 'sentence');
  const pill = folded.length
    ? `<details class="via-sentence"><summary>+${folded.length} via sentence</summary>${folded.map((m) => markerHtml(m.entry, m.via)).join(' ')}</details>`
    : '';
  return `<div class="named">${shown.map((m) => markerHtml(m.entry, m.via)).join(' ')}${pill}</div>`;
}

/** A page's "Named by": every page entry that names any of its steps, and which steps. Nothing when none does. */
function namedByHtml(mechanism: Narrative, ctx: RenderContext): string {
  const byEntry = new Map<PageEntry, { via: Marker['via']; steps: number[] }>();
  for (const step of mechanism.steps) {
    const { tokens } = sentenceHtml(step.sentence, step.source, ctx.index);
    for (const { entry, via } of markersFor(ctx.backlinks, stepKeys(step, tokens))) {
      const seen = byEntry.get(entry) ?? { via, steps: [] };
      seen.steps.push(step.n);
      byEntry.set(entry, seen);
    }
  }
  const rows = [...byEntry].map(([e, { via, steps }]) => `${markerHtml(e, via)}<small>${esc(e.lead)} — ${esc(via.text)} · step${steps.length === 1 ? '' : 's'} ${steps.join(', ')}</small>`);
  return rows.length ? `<small class="kicker">Named by</small><div class="narr-list">${rows.join('\n  ')}</div>` : '';
}

/** The "rides on" disclosure keeps the ridden narrative's steps and timing out of the main story until opened. */
function ridesHtml(mechanism: Narrative, hits: StoryHit[], ctx: RenderContext): string {
  const crossed = new Map<Step, number>();
  const beyond = new Map<string, number>();
  for (const h of hits) {
    const site = ctx.index.identity(h.site);
    const step = mechanism.steps.find((s) => s.id === site.id);
    if (step) crossed.set(step, (crossed.get(step) ?? 0) + 1);
    else beyond.set(site.fn + (ctx.index.siblings(site) > 1 ? `#${site.ordinal}` : ''), (beyond.get(site.fn) ?? 0) + 1);
  }
  const page = ctx.links.narrative(mechanism);
  const steps = [...crossed].sort(([a], [b]) => a.n - b.n).map(([s, n]) => `<a href="${page}#${esc(mechanism.slug)}-step-${s.n}">step ${s.n}</a> <code>${esc(label(s, ctx.index))}</code>${n > 1 ? ` ×${n}` : ''}`).join(', ');
  const extra = beyond.size ? `${steps ? '; ' : ''}beyond its canonical: ${[...beyond].map(([l, n]) => `<code>${esc(l)}</code>${n > 1 ? ` ×${n}` : ''}`).join(', ')}` : '';
  return `
  <details class="rides" data-rides-on="${esc(mechanism.slug)}">
    <summary>Rides on <a href="${page}">${esc(mechanism.title)}</a></summary>
    <div class="ride-details">${steps}${extra}<span class="test">${hits.length} hit${hits.length === 1 ? '' : 's'} from +${hits[0].atMs} ms · the stops are on its page</span></div>
  </details>`;
}

/** The planned row: a `planned` site's hits in this segment — what this place will do once its
 *  piece of the feature's plan lands, linking the piece on the plan page. A removed site's row says so. */
function plannedRowHtml(site: SourceSite, hits: StoryHit[], chain: ChainCell, ctx: RenderContext): string {
  const p = site.planned!;
  const page = `${ctx.links.plan(p.feature)}#piece-${p.slug}`;
  const verb = p.change === 'removed' ? 'removed by' : 'planned';
  return `
  <div class="planned" data-planned="${esc(site.id)}">${chain.linked}
    <div><span class="node plan">${verb}</span><a href="${page}">${esc(p.feature)}#${esc(p.slug)}</a>${p.change === 'removed' ? ` — <code>${esc(site.fn)}</code> goes: ` : ': '}${sentenceHtml(p.sentence, site, ctx.index).html}${rowFacts(site, chain, [`${hits.length} hit${hits.length === 1 ? '' : 's'} from +${hits[0].atMs} ms`])}</div>
  </div>`;
}

type Item =
  | { kind: 'step'; step: Step; stops: StoryHit[] }
  | { kind: 'rides'; ridden: Narrative; hits: StoryHit[] }
  | { kind: 'arrival'; crossing: ArrivalCrossing };

/** The hits of a segment at each place of a plan this narrative tells, in the order they were reached: a place still
 *  to build that no narrative it rides on crosses. */
function plannedPlaces(segment: Segment, ctx: RenderContext): Array<{ site: SourceSite; hits: StoryHit[] }> {
  const places = new Map<string, { site: SourceSite; hits: StoryHit[] }>();
  for (const hit of segment.hits) {
    if (hit.kind !== 'planned') continue;
    const site = ctx.index.identity(hit.site);
    if (!ctx.narrative.placeIds.has(site.id) || ctx.narrative.rides.some((m) => m.placeIds.has(site.id))) continue;
    const place = places.get(site.id);
    if (place) place.hits.push(hit);
    else places.set(site.id, { site, hits: [hit] });
  }
  return [...places.values()];
}

/** The planned changes a segment crosses, as one closed line that names their features. Their chains are compared
 *  among themselves: no row outside the line may stand on one it hides. */
function plannedHtml(segment: Segment, story: Story, ctx: RenderContext): string {
  const places = plannedPlaces(segment, ctx);
  if (places.length === 0) return '';
  const features = [...new Set(places.map(({ site }) => site.planned!.feature))];
  const chain = chainColumn(places.map(({ hits }) => hits));
  return `
  <details class="planned-changes">
    <summary>${plural(places.length, 'planned change')}: ${features.map((f) => `<a href="${ctx.links.plan(f)}">${esc(f)}</a>`).join(', ')}</summary>${places.map(({ site, hits }) =>
    plannedRowHtml(site, hits, chain(hits, '⋯', undefined, entryOf(hits[0], story, ctx.index)), ctx)).join('')}
  </details>`;
}

/** One segment's hits as rows, in execution order: a step with its consecutive stops, a
 *  ridden narrative's sites collapsed into one "rides on" row at the first hit, or an arrival at each crossing of
 *  a name some step needs. The places of a plan are none: `plannedHtml` tells them, and they part no stops. */
function deriveItems(segment: Segment, steps: Step[], needed: Needed, story: Story, ctx: RenderContext): Item[] {
  const items: Item[] = [];
  const links = [...needed.values()].flat();
  const names = new Set(links.map((l) => l.name));
  const hits = segment.hits.filter((h) => h.kind !== 'planned');
  for (const [i, hit] of hits.entries()) {
    if (hit.kind === 'arrival') {
      const name = ctx.index.identity(hit.site).arrival!;
      if (!names.has(name)) continue;
      const crossed = story.hits.filter((h) => h.kind === 'arrival' && ctx.index.identity(h.site).arrival === name);
      items.push({ kind: 'arrival', crossing: { name, hit, nth: crossed.indexOf(hit) + 1, total: crossed.length, linked: links.some((l) => l.hit === hit) } });
      continue;
    }
    const source = ctx.index.identity(hit.site);
    const id = source.id;
    const ridden = ctx.narrative.folded.get(id);
    if (ridden) {
      const open = items.find((i): i is Item & { kind: 'rides' } => i.kind === 'rides' && i.ridden === ridden);
      if (open) open.hits.push(hit);
      else items.push({ kind: 'rides', ridden, hits: [hit] });
      continue;
    }
    const step = steps.find((s) => s.id === id);
    if (!step) throw new Error(`comprehension-render: ${id} fired in "${ctx.narrative.title}" but is no step of it — a site the canonical did not reach`);
    const open = items.at(-1);
    if (open?.kind === 'step' && open.step === step && open.stops.at(-1) === hits[i - 1]) open.stops.push(hit);
    else items.push({ kind: 'step', step, stops: [hit] });
  }
  return items;
}

/** The hits of each row of a segment that tells a chain, in order. */
const rowsOf = (items: Item[]): StoryHit[][] =>
  items.flatMap((item) => (item.kind === 'rides' ? [] : [item.kind === 'arrival' ? [item.crossing.hit] : item.stops]));

/** The rows of one segment, each led by its call chain; a ridden narrative's row tells the chains on its own page. */
function segmentStepsHtml(segment: Segment, steps: Step[], needed: Needed, story: Story, variants: Story[], chain: ChainColumn, ctx: RenderContext): string {
  return deriveItems(segment, steps, needed, story, ctx).map((item) => {
    if (item.kind === 'rides') return ridesHtml(item.ridden, item.hits, ctx);
    if (item.kind === 'arrival') return arrivalHtml(item.crossing, chain([item.crossing.hit], '◆', undefined, entryOf(item.crossing.hit, story, ctx.index)), ctx);
    // A step's stops are numbered as its watch numbers them: over the whole story.
    const stops = { noun: 'stop', first: item.step.stops.indexOf(item.stops[0]) + 1 };
    return stepHtml(item.step, chain(item.stops, item.step.n, stops, entryOf(item.stops[0], story, ctx.index)), variants, ctx, item.stops, needed.get(item.step) ?? []);
  }).join('');
}

/** Where an event written in a test is linked from: the OUTERMOST frame still under `tests/` — the line in the
 *  `it` body that called the helper (`mount`, `renderList`, …), so the reader sees the cause in its case — with
 *  the helper's own site as the "via" alternate. An event called directly in the case has no helper to name. */
function eventFrames(e: StoryHit): { primary: StoryFrame; via: StoryFrame | null } {
  if (!layout.isTest(e.site.file)) return { primary: e.site, via: null };
  const outer = [...e.stack].reverse().find((f) => layout.isTest(f.file));
  return outer ? { primary: outer, via: e.site } : { primary: e.site, via: null };
}

function eventHtml(segment: Segment, chain: ChainColumn, ctx: RenderContext, n: number): string {
  const e = segment.event;
  if (e === null) {
    return `\n  <div class="event">${chain([], '·').linked}<div><span class="node world">before any event</span>${answered(segment)} step hit${answered(segment) === 1 ? '' : 's'} fired before anything was said to cause them — a gap: narrate the cause as an <code>event</code>.</div></div>`;
  }
  const { index } = ctx;
  const watch = e.watch && typeof e.watch === 'object' ? Object.entries(e.watch as Record<string, unknown>) : [];
  const rows = watch.map(([name, v]) => `<div class="kv"><span class="k">${esc(name)}</span>${value(v)}</div>`).join('');
  const silent = EXPECTS_SILENCE.test(e.sentence);
  const followed = answered(segment);
  const after = followed === 0
    ? (silent ? ` · <span class="quiet">no step followed, as the sentence says</span>` : ` · <span class="none">dead action: no step followed</span>`)
    : (silent ? ` · <span class="none">${followed} step hits followed a cause that says nothing follows</span>` : '');
  const { primary, via } = eventFrames(e);
  const alternates: Alternate[] = via ? [{ label: `via ${via.fn ?? via.mappedFn ?? '(anonymous)'}`, at: { file: via.file, line: via.line, column: via.column } }] : [];
  const inFn = via ? 'the case' : (primary.fn ?? primary.mappedFn ?? '(anonymous)');
  const cell = chain([e], n);
  return `\n  <div class="event" data-event="${esc(index.identity(e.site).id)}">${cell.linked}
    <div><span class="node ${isActor(e.sentence) ? 'actor' : 'world'}">${esc(actor(e.sentence))}</span>${sentenceHtml(e.sentence, index.identity(e.site), index).html}
      <span class="test">${cell.located ? '' : `${srcLink(primary.file, primary.line, primary.column, `${primary.file}:${primary.line}`, '', alternates)} in <code>${esc(inFn)}</code> · `}+${e.atMs} ms${after}</span></div>
    <div class="watch">${rows || '<small>no watch</small>'}</div>
  </div>`;
}

/** The story as segments: each cause, then the steps it set off. */
function stepsHtml(story: Story, steps: Step[], variants: Story[], ctx: RenderContext): string {
  const segments = deriveSegments(story);
  const needed: Needed = new Map(steps.map((step) => [step, arrivalLinks(story, step, ctx.index)]));
  const chain = chainColumn(segments.flatMap((segment) => [segment.event ? [segment.event] : [], ...rowsOf(deriveItems(segment, steps, needed, story, ctx))]));
  let n = 0;
  return segments.map((segment) => {
    if (segment.event) n += 1;
    return `${eventHtml(segment, chain, ctx, n)}\n  <div class="segment">${segmentStepsHtml(segment, steps, needed, story, variants, chain, ctx)}${plannedHtml(segment, story, ctx)}\n  </div>`;
  }).join('');
}

/** Whether a story passes through any of the given sites. */
function crosses(story: Story, ids: ReadonlySet<string>, index: SourceIndex): boolean {
  return story.hits.some((h) => h.kind === 'step' && ids.has(index.identity(h.site).id));
}

/** The narrative's own step hits and its hits on each narrative it rides on. */
function hitCounts(story: Story, ctx: RenderContext): { steps: number; ridden: Map<Narrative, number> } {
  let steps = 0;
  const ridden = new Map<Narrative, number>();
  for (const h of story.hits) {
    if (h.kind !== 'step') continue;
    const m = ctx.narrative.folded.get(ctx.index.identity(h.site).id);
    if (m) ridden.set(m, (ridden.get(m) ?? 0) + 1);
    else steps += 1;
  }
  return { steps, ridden };
}

function runDetailsHtml(story: Story, steps: Step[], ctx: RenderContext, extra = ''): string {
  const counts = hitCounts(story, ctx);
  const segments = deriveSegments(story);
  const planned = segments.reduce((n, s) => n + plannedPlaces(s, ctx).length, 0);
  const ridden = [...counts.ridden].map(([m, n]) => `<li>${plural(n, 'step hit')} of <a href="${ctx.links.narrative(m)}">${esc(m.title)}</a></li>`).join('');
  return `<details class="run-details">
    <summary>Run details</summary>
    <ul>
      <li>${plural(segments.filter((s) => s.event).length, 'event')}</li>
      <li>${plural(counts.steps, 'narrative step hit')} across ${plural(steps.length, 'distinct step')}</li>
      ${ridden}
      ${planned ? `<li>${plural(planned, 'planned change')} crossed</li>` : ''}
      <li>Result: ${esc(story.state ?? 'unknown')} · Test duration: ${story.durationMs ?? '?'} ms</li>
      ${extra}
    </ul>
  </details>`;
}

function variantHtml(story: Story, ctx: RenderContext): string {
  const { index, narrative } = ctx;
  const steps = deriveSteps(story, index, narrative.folded);
  const missed = narrative.steps.filter((c) => !steps.some((s) => s.id === c.id));
  const beyond = steps.filter((s) => !narrative.stepIds.has(s.id));
  const stepLink = (s: Step) => srcLink(s.source.file, s.source.line, s.source.column, label(s, index), ` title="${esc(s.sentence.replace(/\*\*|`/g, ''))}"`);
  // The variant's own steps are numbered as the canonical numbers them, so the two read alike.
  for (const s of steps) s.n = narrative.steps.find((c) => c.id === s.id)?.n ?? s.n;
  const reached = steps.map((s) => `${label(s, index)} ×${s.stops.length}`).join(', ');
  return `
<details class="fold">
  <summary>${esc(readableTestTitle(story, index))}${missed.length || beyond.length ? ` <small>${missed.length ? ` · <span style="color:#b45309">Not reached: ${missed.map(stepLink).join(', ')}</span>` : ''}${beyond.length ? ` · <span style="color:#6d28d9">Additional step${beyond.length === 1 ? '' : 's'} reached: ${beyond.map(stepLink).join(', ')}</span>` : ''}</small>` : ''}</summary>
  <div class="fbody">
    ${testDescriptionHtml(story, index)}
    <p class="source-test">Source test: ${testLink(story)}</p>
    ${runDetailsHtml(story, steps, ctx, `<li>Steps reached: ${esc(reached)}</li>${missed.length ? '' : '<li>Every canonical step reached</li>'}`)}
    ${LANE_HEAD}
    ${stepsHtml(story, steps, [], { ...ctx, anchored: null })}
  </div>
</details>`;
}

/** The other tests, by file, that cross a narrative's sites — the raw material of the coverage index. */
function elsewhereHtml(narrative: Narrative, stories: Story[], index: SourceIndex): string {
  const own = new Set([narrative.canonical, ...narrative.variants]);
  const elsewhere = new Map<string, number>();
  for (const s of stories) if (!own.has(s) && !s.narrative && crosses(s, narrative.stepIds, index)) elsewhere.set(s.file, (elsewhere.get(s.file) ?? 0) + 1);
  if (elsewhere.size === 0) return '';
  const total = [...elsewhere.values()].reduce((a, b) => a + b, 0);
  const rows = [...elsewhere].sort().map(([file, n]) => `${srcLink(file, 1, 1, file)} <small style="display:inline">· ${n} test${n === 1 ? '' : 's'}</small>`).join('<br>');
  const list = elsewhere.size > 8 ? `<details><summary>${elsewhere.size} files</summary>${rows}</details>` : rows;
  return `<small class="kicker">Also crossed by</small><div class="narr-list">${list}<small>${total} tests in ${elsewhere.size} files pass through at least one step of this narrative; their stories are written and not rendered.</small></div>`;
}

/** The anchor of a declared step's row, on the narrative's page and on a plan's. */
const stepAnchor = (id: string) => `nstep-${id}`;

/** A restated step that will stand in another function. */
const changesPlace = (step: IntendedStep) => step.change === 'restated' && (step.today!.file !== step.planned!.file || step.today!.fn !== step.planned!.fn);

/** What a plan makes of a step, in a word: a restated step moved when it will stand in another function or at
 *  another place in the order. */
function stepWord(step: IntendedStep): string {
  if (step.change === 'added') return 'new';
  if (step.change === 'removed') return 'removed';
  if (step.change !== 'restated') return '';
  return changesPlace(step) || step.reordered ? 'moved' : 'reworded';
}

const STEP_MARK: Record<StepChange, string> = { kept: '', added: 'added', restated: 'changed', removed: 'removed' };

/** A step of a declared sequence as a row: its number once the plan is built, what becomes of it, where it
 *  stands, what it says, and the places and pieces that make the change. `feature` is the plan the row is drawn
 *  on: its own changes are links within the page. */
function intendedStepRow(n: Narrative, step: IntendedStep, index: SourceIndex, feature?: string): string {
  const chip = (tag: string) => {
    const [ofFeature, rest] = tag.split('#');
    const place = rest.includes(':');
    const fragment = place ? `#${encodeURIComponent(changePlaceAnchor(tag))}` : `#piece-${rest}`;
    const href = feature === ofFeature ? fragment : `../plans/${ofFeature}.html${fragment}`;
    return `<a class="slug" href="${esc(href)}" title="Linked change ${place ? 'place' : 'piece'}">${esc(feature ? pieceOfChange(tag) : tag)}</a>`;
  };
  const sentence = (site: SourceSite) => sentenceHtml(site.sentence!, site, index).html;
  const at = intendedSiteOf(step);
  if (!at) return `<div class="pline"><span class="mark removed">missing</span><span>${esc(step.id)}</span></div>`;
  const reworded = step.change === 'restated' && step.today!.sentence !== step.planned!.sentence;
  const said = step.change === 'removed' ? (step.today ? `<del>${sentence(step.today)}</del>` : esc(step.id))
    : `${reworded ? `<del>${sentence(step.today!)}</del><br>` : ''}${sentence(at)}`;
  const links = stepChanges(step).map(chip).join(' ');
  const from = [...(changesPlace(step) ? [`<code>${esc(step.today!.fn)}</code>`] : []), ...(step.reordered ? [`step ${n.intended!.ids.indexOf(step.id) + 1}`] : [])].join(', ');
  return `<div class="pline nstep ${step.change}" id="${esc(stepAnchor(step.id))}" data-step="${esc(step.id)}">${intendedMark(n, step)}<span class="where">${placeLink(at.file, at.line, at.column)} <code>${esc(at.fn)}</code>${from ? ` <small>from ${from}</small>` : ''}</span><span class="clause">${said}${links ? `<br>${links}` : ''}</span></div>`;
}

/** Where a declared step is read: what a plan adds or restates at its planned place, any other where it runs. */
const intendedSiteOf = (step: IntendedStep) => (step.change === 'added' || step.change === 'restated' ? step.planned : step.today ?? step.planned);

/** A declared step's number in the order its narrative will have, none for a removed one, and what becomes of it. */
function intendedMark(n: Narrative, step: IntendedStep): string {
  const number = step.change === 'removed' ? '' : `${(n.intended!.after ?? n.intended!.ids).indexOf(step.id) + 1}`;
  return `<span class="mark ${STEP_MARK[step.change]}">${[number, stepWord(step)].filter(Boolean).join(' · ')}</span>`;
}

const foldedSteps = (count: number, what: string) => `<div class="pline nstep fold"><span class="mark"></span><span class="where"></span><span class="clause"><small>… ${plural(count, 'step')}${what}</small></span></div>`;

/**
 * A declared sequence, a row a step: the steps as the narrative will tell them, each change marked and linked to
 * the places and pieces that make it. A removed step is struck where it stood, a reworded one above its new
 * sentence. Where a plan changes a narrative that runs, the unchanged steps away from a change are folded into
 * one row. `feature` is the plan the sequence is drawn on.
 */
function intendedNarrativeHtml(n: Narrative, index: SourceIndex, feature?: string): string {
  if (!n.intended) return '';
  const { planned, after, steps } = n.intended;
  const rows = steps.map((step) => intendedStepRow(n, step, index, feature));
  // Away from a change, a run of steps that stay says nothing of the plan.
  const near = (i: number) => [i - 1, i, i + 1].some((j) => steps[j] !== undefined && steps[j].change !== 'kept');
  const drawn: string[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    let run = i;
    while (after && run < rows.length && !near(run)) run += 1;
    if (run - i < 2) { drawn.push(rows[i]); continue; }
    drawn.push(foldedSteps(run - i, ' unchanged'));
    i = run - 1;
  }
  const count = (change: StepChange) => steps.filter((step) => step.change === change).length;
  const counts = ([['added', 'new'], ['restated', 'restated'], ['removed', 'removed'], ['kept', 'unchanged']] as const).flatMap(([change, word]) => (count(change) ? [`${count(change)} ${word}`] : [])).join(', ');
  const legend = planned ? 'Planned narrative · intended order, not an observed run'
    : after ? `Changed by a plan · ${counts} · the order its reference test plans, not an observed run`
      : 'Declared reference sequence · the reference run is held to it';
  const title = feature === undefined ? esc(n.title) : `<a href="${narrativeHref(n)}">${esc(n.title)}</a>`;
  return `<section class="pbox intended" data-planned-narrative="${esc(n.slug)}"><h3>${title}${tagBadges(n.tags)}</h3><p class="legend">${legend}. Reference test: ${srcLink(n.file, n.declaredAt, 1, n.canonicalTest ?? n.file)}.${n.ridesOn.length ? ` Rides on ${n.ridesOn.map((ridden) => `“${esc(ridden)}”`).join(', ')}.` : ''}</p><div class="plines">${drawn.join('')}</div></section>`;
}

function narrativeHtml(narrative: Narrative, stories: Story[], narratives: Narrative[], index: SourceIndex, links: PageLinks, backlinks: BacklinkIndex): string {
  const { canonical, variants, steps } = narrative;
  if (!canonical) {
    if (narrative.intended) return intendedNarrativeHtml(narrative, index);
    return `<section class="narr" id="${esc(narrative.slug)}"><header><strong>${esc(narrative.title)}</strong><small>no story yet for its canonical case${narrative.canonicalTest ? ` "${esc(narrative.canonicalTest)}"` : ''} — run <code>npm run comprehension</code> or <code>${esc(typed(config.commands.tests, narrative.file))}</code></small></header></section>`;
  }
  const ctx: RenderContext = { index, narrative, narratives, links, backlinks, anchored: new Set() };
  // A declared order that no plan changes and the run follows would be the same steps drawn twice.
  const declared = narrative.intended && !narrative.intended.after && ranAsDeclared(narrative)
    ? `<p class="legend">The reference run follows the order its test declares: ${srcLink(narrative.file, narrative.declaredAt, 1, plural(narrative.intended.ids.length, 'step'))}.</p>`
    : intendedNarrativeHtml(narrative, index);
  return `${declared}
<section class="narr" id="${esc(narrative.slug)}" data-narrative>
  <header>
    <strong>Main narrative test: ${testLink(canonical, ' data-narrative-test', readableTestTitle(canonical, index))}</strong>
  </header>
  ${testDescriptionHtml(canonical, index)}
  ${runDetailsHtml(canonical, steps, ctx)}
  ${LANE_HEAD}
${stepsHtml(canonical, steps, variants, ctx)}
</section>
${variants.length ? `<small class="kicker">Variants</small>${variants.map((v) => variantHtml(v, ctx)).join('')}` : ''}
${namedByHtml(narrative, ctx)}
${riddenByHtml(narrative, narratives, index, links)}
${elsewhereHtml(narrative, stories, index)}`;
}

/** A page's "Ridden by": every narrative that folds sites of this one, and which of its steps they cross. Nothing
 *  when none does. */
function riddenByHtml(narrative: Narrative, narratives: Narrative[], index: SourceIndex, links: PageLinks): string {
  const rows: string[] = [];
  for (const n of narratives) {
    const folds = (h: StoryHit) => h.kind === 'step' && n.folded.get(index.identity(h.site).id) === narrative;
    const stories = narrativeStories(n);
    const crossing = stories.filter((s) => s.hits.some(folds));
    if (crossing.length === 0) continue;
    const stepsCrossed = new Set<number>();
    for (const s of crossing) for (const h of s.hits) if (folds(h)) {
      const step = narrative.steps.find((m) => m.id === index.identity(h.site).id);
      if (step) stepsCrossed.add(step.n);
    }
    const what = stepsCrossed.size ? `steps ${[...stepsCrossed].sort((a, b) => a - b).join(', ')} of this narrative` : 'what a variant of this narrative alone reaches';
    rows.push(`<a href="${links.narrative(n)}"><strong>${esc(n.title)}</strong></a><small>${crossing.length} of ${stories.length} stor${stories.length === 1 ? 'y' : 'ies'} cross${crossing.length === 1 ? 'es' : ''} ${what}</small>`);
  }
  return rows.length ? `<small class="kicker">Ridden by</small><div class="narr-list">${rows.join('\n  ')}</div>` : '';
}

/** A page's "Rides on": the narratives whose steps its reference case folds, and those it declares and does not
 *  cross, which a narrative with no run yet says before it has any. */
function ridesOnHtml(narrative: Narrative, narratives: Narrative[], index: SourceIndex, links: PageLinks): string {
  const crossed = new Set<Narrative>();
  for (const h of narrative.canonical?.hits ?? []) {
    const ridden = h.kind === 'step' ? narrative.folded.get(index.identity(h.site).id) : undefined;
    if (ridden) crossed.add(ridden);
  }
  const uncrossed = narrative.canonical ? 'declared; its reference case crosses none of its steps' : 'declared; no run yet';
  const lines = narrative.rides.filter((m) => crossed.has(m) || narrative.ridesOn.includes(m.title))
    .map((m) => `<li><a href="${links.narrative(m)}">${esc(m.title)}</a>${crossed.has(m) ? '' : ` <small>${uncrossed}</small>`}</li>`);
  for (const title of narrative.ridesOn) if (!narratives.some((m) => m.title === title)) lines.push(`<li>${esc(title)} <small>declared; no narrative has that title</small></li>`);
  return lines.length
    ? `<ul class="rules">\n  ${lines.join('\n  ')}\n</ul>`
    : `<p><small>It rides on no other narrative.</small></p>`;
}

/** The pages' one stylesheet, hand-written beside them and inlined so a page opens from file://. */
function pageStyle(): string {
  if (!existsSync(PAGE_CSS)) throw new Error(`comprehension-render: ${relative(ROOT, PAGE_CSS)} is missing — the pages' stylesheet lives there`);
  return readFileSync(PAGE_CSS, 'utf8');
}


/** How the links of a narrative page are used: the same on every page, so said once. */
const LINK_HINT = '<details class="link-help"><summary>Links and debugging</summary><p>A dotted link opens VS Code at the line. Right-click it for the diff against <code>main</code>, or, on a test, to debug that case.</p><p>“▶ debug this narrative” runs the main test under the debugger. Set breakpoints at the watch points you want first, then continue from one stop to the next beside the steps.</p></details>';

/** A page of a plan names the commit the plan was written on (`beforePlan`): `review-links.js` then offers each
 *  source link's difference from it beside its difference from main. */
function pageHtml(title: string, crumb: string, body: string, footerNote: string, extraStyle = '', beforePlan: string | null = null): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(config.name)} comprehension — ${esc(title)} (generated)</title>
<style>
${pageStyle()}${extraStyle}</style>
</head>
<body${beforePlan ? ` data-review-plan-base="${beforePlan}"` : ''}>

<p class="crumb">${homeLink(NARRATIVES_DIR)}${HUB ? `${HUB} / ` : ''}${crumb} · ${stampOfRender ?? renderStamp()}</p>
${body}
<footer>${esc(config.name)} comprehension · ${HUB ? `${HUB} · ` : ''}generated by <code>${esc(SELF)}</code> from the stories the test run wrote under <code>${esc(STORIES)}/</code> · ${footerNote}</footer>
<script src="${TO_DOCS}review-links.js" defer></script>
</body>
</html>
`;
}

const NARRATIVE_LINKS: PageLinks = {
  narrative: (n) => `${n.slug}.html`,
  plan: (feature) => `../plans/${feature}.html`,
};
const PLAN_LINKS: PageLinks = {
  narrative: (n) => `../narratives/${n.slug}.html`,
  plan: (feature) => `${feature}.html`,
};

// ── Plans: a feature's tagged sites, with what the stories observed at them ──────
// The model, the scans and the order the pieces are told in are `plan.ts`; here is what needs the
// source reader, the stories and the disk, and the page.

/** The folders a planned site can stand in. */
const SCAN_ROOTS = config.source.scan;
/** The files a planned site can stand in, by extension. */
export const SCANNED = /\.(?:[cm]?[jt]sx?|py|s?css|sql|md|html|ya?ml|toml|sh)$/;

/** A plan's sites with no `planned` call: the `@planned` comments and the tagged tests to write. */
export interface PlanSources {
  statics: StaticSite[];
  /** The `@built` comments: each stands for a built place in a file the stack reads no call in. */
  marks: BuiltComment[];
  todos: PlanTodo[];
  /** The `todo` cases of the journey tests: the spec's criteria nobody has written yet. */
  journeyCases: JourneyCase[];
  /** The written cases of the journey tests: what tells a case that was written from one that was deleted. */
  journeyTests: JourneyTest[];
}

/** Read from the working tree: the tracked files and the new ones git does not ignore, so never `node_modules`
 *  nor a generated page — a proposed migration is a site before its first commit. */
export function readPlanSources(): PlanSources {
  const listed = execFileSync('git', ['ls-files', '-z', '-co', '--exclude-standard', '--', ...SCAN_ROOTS], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  const files = [...new Set(listed.split('\0'))].filter((f) => SCANNED.test(f) && existsSync(join(ROOT, f))).sort();
  const texts = new Map<string, string>();
  const text = (f: string) => texts.get(f) ?? texts.set(f, readFileSync(join(ROOT, f), 'utf8')).get(f)!;
  // The files the title reader will be asked for, said at once: a reader that costs a process answers in one.
  titles.prime?.(files.filter((f) => text(f).includes('@planned') || layout.isJourneyTest(f) || (layout.isTestFile(f) && text(f).includes('#'))).map((file) => ({ file, text: text(file) })));
  // Where server steps are declared, each naming the test of the real server that is its truth.
  const truths = files.filter((f) => layout.declaresTruths(f)).map(text).join('\n');
  const statics: StaticSite[] = [];
  const marks: BuiltComment[] = [];
  const todos: PlanTodo[] = [];
  const journeyCases: JourneyCase[] = [];
  const journeyTests: JourneyTest[] = [];
  for (const f of files) {
    const t = text(f);
    statics.push(...scanPlannedComments(f, t, titles));
    marks.push(...scanBuiltComments(f, t));
    if (layout.isJourneyTest(f)) {
      journeyCases.push(...scanJourneyCases(f, t, titles));
      journeyTests.push(...scanJourneyTests(f, t, titles));
    }
    // A written test counts when its tag names a feature in flight: titles such as `auth#login: …` open the same way.
    if (layout.isTestFile(f)) todos.push(...scanTodos(f, t, titles)
      .filter((todo) => !todo.written || existsSync(join(ROOT, featureFolder(todo.feature))))
      .map((todo) => ({ ...todo, tier: layout.tierOf(f, truths) })));
  }
  return { statics, marks, todos, journeyCases, journeyTests };
}

/** The test files that hold a reproduction of a plan, each with the command that runs it once (`testCommandOf`):
 *  null for one no tool runs, left to a run by hand. */
export function reproductionFiles(sources: PlanSources): Array<{ file: string; command: string[] | null }> {
  return [...new Set(sources.todos.filter((t) => t.reproduction).map((t) => t.file))].sort().map((file) => ({ file, command: testCommandOf(file) }));
}

/** One run of the reproductions: the command as typed, its files following, and what it printed. */
interface ReproductionRun { command: string; ok: boolean; output: string }

/**
 * Runs the reproductions the plans hold, before a page is drawn or a plan checked: a bug's evidence is what its
 * reproductions saw, and a page drawn from whichever run came last says "no run" of a test nobody ran lately.
 * Whole files, a run per command and no option: a file's stories are then complete, and a failure is worded the
 * same at each render. A run that exits with an error is returned with what it printed: a reproduction that
 * passes fails it, since its failure is expected strictly, and so does a server its command needs and finds down.
 */
export function runReproductions(files: Array<{ file: string; command: string[] | null }>): { ran: number; failed: ReproductionRun[] } {
  const byCommand = new Map<string[], string[]>();
  for (const { file, command } of files) if (command) byCommand.set(command, [...(byCommand.get(command) ?? []), file]);
  const failed: ReproductionRun[] = [];
  for (const [[program, ...args], ofCommand] of byCommand) {
    const done = spawnSync(program, [...args, ...ofCommand], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const run = { command: typed([program, ...args], ...ofCommand), ok: done.status === 0, output: `${done.stdout ?? ''}${done.stderr ?? ''}${done.error ? String(done.error) : ''}` };
    if (!run.ok) failed.push(run);
  }
  return { ran: [...byCommand.values()].flat().length, failed };
}

/** What a run of the reproductions that did not end well says, in a few lines. */
const reproductionsFailed = (run: ReproductionRun) => `the reproductions did not run as expected — ${run.command}\n${run.output.trim().split('\n').slice(-12).map((line) => `    ${line}`).join('\n')}`;

/** A line that stands on the declaration under it: a decorator, an attribute, a comment. The line above a
 *  nested function is often its enclosing function's own code, so nothing else is taken for the function's. */
const STANDS_ON = /^\s*(?:@|#|\/\/|\/\*|\*|\[)/;

/**
 * The functions of a file as a change is read into them (`FunctionLines`): the source index's, as the code
 * stands, each with the lines that stand directly on it (`STANDS_ON`) — a decorator is where a change of a
 * function is often written. None for a file the stack gives no function of. With `was`, the file's text as an
 * older commit held it, the functions of that text.
 */
function functionLines(file: string, index: SourceIndex, was?: string): FunctionLines[] {
  const functions = was !== undefined ? index.functions(file, was) : existsSync(join(ROOT, file)) ? index.functions(file) : [];
  if (functions.length === 0) return [];
  const text = (was ?? readFileSync(join(ROOT, file), 'utf8')).split('\n');
  return functions.map((f) => {
    let from = f.line;
    while (from > 1 && STANDS_ON.test(text[from - 2] ?? '')) from -= 1;
    return { ...f, from };
  });
}

/**
 * How many lines a function holds that it did not hold at the commit of an approval, whose difference `since`
 * reads: what tells a place built from one that was skipped or undone (`FeatureDocs.gained`). Null where the
 * index places no single function of that name, and where git cannot read that commit.
 */
export function gainedSince(since: HunkReader, index: SourceIndex): NonNullable<FeatureDocs['gained']> {
  return (file, fn) => {
    const named = functionLines(file, index).filter((f) => f.fn === fn);
    const hunks = named.length === 1 ? since(file) : null;
    if (named.length !== 1 || !hunks) return null;
    const [{ from, endLine }] = named;
    return hunks.reduce((n, h) => n + (h.now ? Math.max(0, Math.min(h.now[1], endLine) - Math.max(h.now[0], from) + 1) : 0), 0);
  };
}

/** What a file changed at no place of a plan since the commit of its approval (`FeatureDocs.away`,
 *  `changedAway`): the difference is git's (`since`), the functions the source index's, as the code stands at
 *  this render and as that commit held the file, whose text `was` gives. */
export function awaySince(since: HunkReader, feature: string, index: SourceIndex, was: (file: string) => string | null): NonNullable<FeatureDocs['away']> {
  return (file, named) => {
    const hunks = since(file);
    if (!hunks) return [];
    const functions = functionLines(file, index);
    const before = functions.length ? was(file) : null;
    return changedAway(file, hunks, feature, named, functions, before === null ? [] : functionLines(file, index, before));
  };
}

/** The commits that changed a function since the commit of an approval (`FeatureDocs.changedBy`): git's trace
 *  of its lines as the code stands, what stands directly on it counted with it. */
export function changedBySince(base: string, index: SourceIndex): NonNullable<FeatureDocs['changedBy']> {
  return (file, fn) => {
    const named = functionLines(file, index).filter((f) => f.fn === fn);
    return named.length === 1 ? commitsOfLines(file, named[0].from, named[0].endLine, base, ROOT) : null;
  };
}

/** What a feature folder holds beside its sites: `plan.md` and `spec.md`, parsed. */
function featureDocs(feature: string): FeatureDocs {
  const dir = featureFolder(feature);
  const read = (name: string) => {
    const file = `${dir}/${name}`;
    return existsSync(join(ROOT, file)) ? { file, intent: parseIntent(readFileSync(join(ROOT, file), 'utf8'), file) } : null;
  };
  const file = `${dir}/${APPROVED_FILE}`;
  const approved = existsSync(join(ROOT, file)) ? { file, baseline: JSON.parse(readFileSync(join(ROOT, file), 'utf8')) as PlanBaseline } : null;
  return {
    folderExists: existsSync(join(ROOT, dir)), plan: read('plan.md'), spec: read('spec.md'),
    approved,
    feedback: readFeedback(feature),
    commits: readPieceCommits(feature, approved?.baseline.base ?? null, ROOT, titles, layout),
    beforePlan: existsSync(join(ROOT, dir, 'plan.md')) ? commitBeforePlan(`${dir}/plan.md`, ROOT) : null,
    pointed: (repository, slug) => pointerTarget(feature, repository, slug),
  };
}

/** What another repository's plan of the same feature says of a piece, read from its checkout's files: its
 *  `plan.md` and its approval. Nothing of that repository is run. Null when the configuration names no
 *  checkout of it, or none is there: another machine may hold this repository alone. */
function pointerTarget(feature: string, repository: string, slug: string): PointerTarget | null {
  const at = config.repositories?.[repository];
  const root = at === undefined ? null : resolve(ROOT, at);
  if (root === null || !existsSync(root)) return null;
  // Its documents' folder is its own configuration's.
  const theirs = join(root, CONFIG_FILE);
  const docs = existsSync(theirs) ? (JSON.parse(readFileSync(theirs, 'utf8')) as { docs?: string }).docs ?? config.docs : config.docs;
  const source = join(root, docs, 'features', feature, 'plan.md');
  const absent = { statement: null, approvedOn: null, source, line: 1 };
  if (!existsSync(source)) return absent;
  const section = planDocOf(parseIntent(readFileSync(source, 'utf8'), source), source).sections.find((s) => s.piece === slug);
  if (!section) return absent;
  const approval = join(dirname(source), APPROVED_FILE);
  const baseline = existsSync(approval) ? JSON.parse(readFileSync(approval, 'utf8')) as PlanBaseline : null;
  const approved = baseline?.units.some((u) => u.kind === 'piece' && u.name === `#${slug}`) ?? false;
  return { statement: pieceDocOf(section, source).what, approvedOn: approved ? baseline!.approvedOn : null, source, line: section.line };
}

/** The reviewer's answers, written from the pages by the local app (`npm run comprehension`); deleted by an approval. */
const FEEDBACK_FILE = 'plan-feedback.json';
const feedbackPath = (feature: string) => join(ROOT, featureFolder(feature), FEEDBACK_FILE);
export const readFeedback = (feature: string): PlanFeedback => (existsSync(feedbackPath(feature)) ? JSON.parse(readFileSync(feedbackPath(feature), 'utf8')) as PlanFeedback : {});

/** One answer from a page: approved, or not, with what should change. It replaces the answer the item had. */
export function saveFeedback(feature: string, answer: { key: string; unit: string; what: string; verdict: string; note: string }): void {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(feature) || !existsSync(join(ROOT, featureFolder(feature), 'plan.md'))) throw new Error(`no plan.md for "${feature}"`);
  if (answer.verdict !== 'approved' && answer.verdict !== 'refused') throw new Error(`"${answer.verdict}" is no verdict: approved, or refused`);
  if (!/^[0-9a-f]{8}$/.test(answer.key)) throw new Error('the item key is missing');
  if (answer.verdict === 'refused' && answer.note.trim() === '') throw new Error('an item that is not approved says what should change');
  const all = readFeedback(feature);
  all[answer.key] = { unit: answer.unit, what: answer.what, verdict: answer.verdict, note: answer.note.trim(), at: new Date().toISOString() };
  writeFileSync(feedbackPath(feature), `${JSON.stringify(all, null, 2)}\n`);
}

/** The approval given from the page: every edit of the plan as it stands was answered "approved", and no routine
 *  one, which the approval covers, was refused (`isOpenItem`). Then it is
 *  `approve`, which refuses while a `To confirm:` stands in `plan.md`: a question answered there is still one
 *  until the agent has written the answer as a statement. */
export function approveFromPage(feature: string, source: SourceReader = openSource()): { file: string; units: number; cleared: number } {
  const index = new SourceIndex(source);
  const stories = readStories();
  index.realign(stories);
  const plan = derivePlans(stories, deriveNarratives(stories, index), index).find((p) => p.feature === feature);
  if (!plan) throw new Error(`no plan for "${feature}"`);
  const open = reviewItems(plan).filter((i) => isOpenItem(i, plan.feedback));
  if (open.length) throw new Error(`${open.length} item${open.length === 1 ? ' is' : 's are'} not approved: ${open.map((i) => `${i.unit} — ${i.what}`).join('; ')}`);
  return approve(feature, source);
}

/** The approved plan of a feature, in its folder: deleted with it at the archive. */
const APPROVED_FILE = 'plan.approved.json';

/**
 * Approves a feature's plan as it stands: writes its snapshot, with the commit it was read on, and takes the
 * `Changed:` paragraphs off `plan.md` — they told the reviewer what moved, and it is approved. Refuses, with
 * nothing written, while a point is still to confirm (an approval with a question open approves nothing) and
 * while the plan fails the check: what is approved is a plan that passes. Run on the reviewer's word.
 */
export function approve(feature: string, source: SourceReader = openSource()): { file: string; units: number; cleared: number; answered: string[] } {
  const index = new SourceIndex(source);
  const stories = readStories();
  index.realign(stories);
  const planOf = () => derivePlans(stories, deriveNarratives(stories, index), index).find((p) => p.feature === feature);
  const read = planOf();
  if (!read?.doc) throw new Error(`comprehension-render --approve ${feature}: ${read ? `${featureFolder(feature)}/plan.md does not exist` : 'no planned site names it'}`);
  // Refused before anything is written: a failed approval leaves `plan.md` as the reviewer read it.
  const refusal = approvalRefusal(read);
  if (refusal) throw new Error(`comprehension-render --approve ${feature}: ${refusal}`);
  const md = join(ROOT, read.doc.file);
  // A point answered "Yes, as proposed" on the page is written in as a `Confirmed:` paragraph, and the plan read
  // again: the approval holds the line.
  const answered = writeAcceptedAnswers(readFileSync(md, 'utf8'), read);
  if (answered.applied.length) writeFileSync(md, answered.text);
  const plan = answered.applied.length ? planOf()! : read;
  const lines = readFileSync(md, 'utf8').split('\n');
  // A `Changed:` paragraph runs to the next blank line; the blank line before it goes with it.
  const kept: string[] = [];
  let cleared = 0;
  for (let i = 0; i < lines.length; i += 1) {
    if (!opensAChange(lines[i])) {
      kept.push(lines[i]);
      continue;
    }
    cleared += 1;
    while (i + 1 < lines.length && lines[i + 1].trim() !== '') i += 1;
    if (kept.length && kept[kept.length - 1].trim() === '') kept.pop();
  }
  if (cleared) writeFileSync(md, kept.join('\n'));
  const baseline: PlanBaseline = {
    feature,
    base: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(),
    approvedOn: new Date().toISOString().slice(0, 10),
    units: plan.snapshot.units,
  };
  // What each reproduction tells today is kept: once its piece is built, no run tells it again.
  const chains = Object.fromEntries(plan.pieces.map((piece) => [piece.slug, chainsToFreeze(piece)] as const).filter(([, kept]) => kept.length > 0));
  if (Object.keys(chains).length) baseline.chains = chains;
  // Where each place lands today is kept too: once it is code, no story crosses a `planned` call there.
  const told = deriveNarratives(stories, index).filter((n) => n.canonical).map((n) => ({ title: n.title, steps: n.steps.map((step) => `${label(step, index)} — ${step.sentence}`) }));
  const landings = Object.fromEntries(plan.pieces.map((piece) => [piece.slug, landingsToFreeze(piece, told)] as const).filter(([, kept]) => kept.length > 0));
  if (Object.keys(landings).length) baseline.landings = landings;
  const ids = Object.fromEntries(plan.pieces.map((piece) => [piece.slug, idsToKeep(piece)] as const).filter(([, kept]) => Object.keys(kept).length > 0));
  if (Object.keys(ids).length) baseline.ids = ids;
  const file = `${featureFolder(feature)}/${APPROVED_FILE}`;
  writeFileSync(join(ROOT, file), `${JSON.stringify(baseline, null, 2)}\n`);
  // The answers were on the plan that is now approved: the round is closed.
  if (existsSync(feedbackPath(feature))) rmSync(feedbackPath(feature));
  return { file, units: baseline.units.length, cleared, answered: answered.applied };
}

/**
 * The canonical step a planned call's change lands in, and how that is told (`PlanSite.crossedBy`), the first
 * of these that tells:
 *  - `in`: the call sits in a step's own function — when the function holds several steps, the one whose
 *    `narrate` stands nearest the call;
 *  - `after`: the call's function had, under the same cause, already called down to a step (the reader after
 *    its decision): the change is met right after that step;
 *  - `via`: it sits in a helper a step's sentence names in backticks;
 *  - `after`: any step ran before it under the same cause (a child component React renders, code reached
 *    across an `await`);
 *  - `via`: the nearest frame above the hit is a step's function.
 * Null when none tells.
 */
function landsIn(story: Story, at: number, site: SourceSite, n: Narrative, index: SourceIndex): { step: Step; how: 'in' | 'via' | 'after' } | null {
  const own = n.steps.filter((s) => s.source.file === site.file && s.source.fn === site.fn);
  if (own.length) return { step: own.reduce((a, b) => (Math.abs(b.source.line - site.line) < Math.abs(a.source.line - site.line) ? b : a)), how: 'in' };
  const before: Array<{ step: Step; hit: StoryHit }> = [];
  for (let k = at - 1; k >= 0; k -= 1) {
    const hit = story.hits[k];
    if (hit.kind === 'event') break;
    if (hit.kind !== 'step') continue;
    const id = index.identity(hit.site).id;
    const step = n.steps.find((s) => s.id === id);
    if (step) before.push({ step, hit });
  }
  const inside = before.find(({ hit }) => hit.stack.some((f) => f.file === site.file && (f.fn ?? f.mappedFn) === site.fn));
  if (inside) return { step: inside.step, how: 'after' };
  const named = n.steps.find((s) => s.sentence.includes(`\`${site.fn}\``));
  if (named) return { step: named, how: 'via' };
  if (before.length) return { step: before[0].step, how: 'after' };
  for (const f of story.hits[at].stack) {
    const step = n.steps.find((s) => s.source.file === f.file && s.source.fn === (f.fn ?? f.mappedFn));
    if (step) return { step, how: 'via' };
  }
  return null;
}

/** One plan per feature a site names. The `planned` calls come from the source index, what crosses them from the stories;
 *  the comments and the todos from `sources`. */
export function derivePlans(stories: Story[], narratives: Narrative[], index: SourceIndex, sources: PlanSources = readPlanSources()): Plan[] {
  const sites: PlanSite[] = index.plannedSites().map((site) => {
    const p = site.planned!;
    const crossedBy: PlanSite['crossedBy'] = [];
    const reachedBy = new Map<string, string[]>();
    const seenBy: PlanSite['seenBy'] = [];
    for (const story of stories) {
      const here = (h: StoryHit) => h.kind === 'planned' && index.identity(h.site).id === site.id;
      const at = story.hits.findIndex(here);
      if (at < 0) continue;
      reachedBy.set(story.file, [...(reachedBy.get(story.file) ?? []), story.test]);
      // A bug's evidence is what a test that fails today saw at the place, every time it crossed it.
      if (story.reproduction) seenBy.push({ file: story.file, test: story.test, at, crossings: story.hits.filter(here).map((h) => ({ watch: h.watch, expect: h.expect ?? null })) });
      const n = narratives.find((x) => x.file === story.file && x.title === story.narrative?.title && x.canonical?.test === story.test);
      if (!n?.canonical) continue;
      const narrativeAt = n.canonical.hits.findIndex(here);
      if (narrativeAt < 0) continue;
      const lands = landsIn(n.canonical, narrativeAt, site, n, index);
      crossedBy.push({ narrative: n.title, at: narrativeAt, step: lands ? { n: lands.step.n, label: label(lands.step, index), how: lands.how } : null });
    }
    return {
      feature: p.feature, slug: p.slug, id: site.id, file: site.file, line: site.line, column: site.column, fn: site.fn,
      change: p.change, ...(p.place ? { place: p.place } : {}), sentence: p.sentence, signature: p.signature, expect: p.expect ?? null, distinct: p.distinct ?? [], seenBy,
      crossedBy, reachedBy: [...reachedBy].sort(([a], [b]) => a.localeCompare(b)).map(([file, titles]) => ({ file, tests: titles.length, titles })),
    };
  });
  // A `@built` comment stands for a place where the stack reads no call. Where it reads them, a story crosses
  // the `built` call and tells the step the place lands in: there the comment is refused.
  for (const mark of sources.marks) {
    if (index.reads(mark.file)) throw new Error(`comprehension-plan: ${mark.file}:${mark.line} — a \`@built\` comment in a file the stack reads calls in: the place ${mark.feature}#${mark.slug}:${mark.place} takes its \`built\` call`);
  }
  // A reproduction's last run: its state and how it failed, from its story.
  const todos = sources.todos.map((todo) => {
    const story = todo.reproduction ? stories.find((s) => isStoryOf(todo, s)) : undefined;
    return story ? { ...todo, run: { state: story.state, failure: story.failure ?? null } } : todo;
  });
  const plans = assemblePlans({
    narrativePlans: narratives.filter((n) => n.intended).flatMap((n) => {
      const features = new Set(n.intended!.steps.flatMap((step) => stepChanges(step).map((tag) => tag.split('#')[0])));
      if (n.canonicalTest?.includes('#')) features.add(n.canonicalTest.split('#')[0]);
      // The sequence as the plan leaves it: a step by what it will say, a removed one by its id.
      return [...features].map((feature) => ({ feature, title: n.title,
        pieces: n.intended!.steps.map((step) => stepChanges(step).map(pieceOfChange).filter((piece) => piece.startsWith(`${feature}#`)).map((piece) => piece.slice(feature.length + 1))),
        steps: n.intended!.steps.map((step) => (step.change === 'removed' ? `removed ${step.id}` : `${step.id} — ${(step.planned ?? step.today)?.sentence ?? 'MISSING DECLARATION'}`)),
      }));
    }),
    sites: [...sites, ...sources.marks.map(markOfComment)],
    statics: sources.statics,
    todos,
    journeyCases: sources.journeyCases,
    journeyTests: sources.journeyTests,
    narratives: narratives.filter((n) => n.canonical).map((n) => ({ title: n.title, tags: n.tags, steps: n.steps.map((step) => `${label(step, index)} — ${step.sentence}`), stepPlaces: n.steps.map((step) => ({ file: step.source.file, fn: step.source.fn })) })),
    // A place of an approved plan is read by its function: what it gained since the approval. So is what a
    // lot changed beside its places.
    docs: (feature) => {
      const docs = featureDocs(feature);
      const base = docs.approved?.baseline.base;
      if (!base) return docs;
      // Made here, for this render: the working tree moves between two renders of the local app.
      const since = hunkReader(base, ROOT);
      return { ...docs, gained: gainedSince(since, index), away: awaySince(since, feature, index, (file) => textAt(base, file, ROOT)), changedBy: changedBySince(base, index) };
    },
    layout,
  });
  if (config.review) {
    const refs = projectReferences();
    for (const plan of plans) if (plan.doc) {
      plan.referenceIssues = referenceIssues(refs, plan.doc.file, readFileSync(join(ROOT, plan.doc.file), 'utf8'));
    }
  }
  return plans;
}

// ── The database change of a plan ──────────────────────────────────────────────

/** What drawing a proposed migration's diff came to: the fragment, or why there is none. */
export type DbDiff =
  | { drawn: true; html: string; css: string; infidelity: string[]; /** The feature's files applied before it, in order. */ after: string[] }
  | { drawn: false; unreachable: boolean; reason: string };

/** By `.sql` file, relative to the root. */
export type DbDiffs = Map<string, DbDiff>;

/** The project's hook that draws one (`planDiff` of the configuration), loaded when a plan first proposes a migration. */
let planDiff: ReturnType<typeof loadPlanDiff> | undefined;
const drawnDiffs = new Map<string, DbDiff>();

/**
 * The diff of every proposed change of the database: a `.sql` file of a feature folder carrying a `@planned`
 * tag, drawn by the project's own hook (`PlanDiff`, `stack.ts`) on a copy of its database. **A feature's files
 * are read in name order, and each is diffed against the state the earlier ones leave**: a file that rewrites
 * what another added shows that rewrite, not both changes at once. The render never needs that
 * database: when it cannot be reached, or with SQL that fails, the diff is a reason the page shows in red, and a
 * warning here. A diff is drawn once per process for the same SQL.
 */
export async function planDbDiffs(sources: PlanSources = readPlanSources()): Promise<DbDiffs> {
  const files = [...new Set(sources.statics.filter((s) => s.file.startsWith(`${featureFolder(s.feature)}/`) && s.file.endsWith('.sql')).map((s) => `${s.feature}\n${s.file}`))].sort();
  const earlierOf = new Map<string, Array<{ file: string; sql: string }>>();
  const out: DbDiffs = new Map();
  if (files.length === 0) return out;
  planDiff ??= loadPlanDiff();
  if (planDiff === null) return out;
  let unreachable: string | null = null;
  for (const entry of files) {
    const [feature, file] = entry.split('\n');
    const sql = readFileSync(join(ROOT, file), 'utf8');
    const earlier = earlierOf.get(feature) ?? [];
    earlierOf.set(feature, [...earlier, { file, sql }]);
    const key = [feature, ...earlier.map((e) => e.sql), sql].join('\n');
    let diff = drawnDiffs.get(key);
    if (!diff && unreachable !== null) diff = { drawn: false, unreachable: true, reason: unreachable };
    if (!diff) {
      try {
        diff = { drawn: true, after: earlier.map((e) => e.file), ...await planDiff.draw(sql, join(PLANS_DIR, `${feature}.html`), earlier.map((e) => e.sql)) };
        drawnDiffs.set(key, diff);
      } catch (error) {
        const reason = (error as Error).message;
        if (planDiff.isUnreachable(error)) {
          unreachable = reason;
          console.warn(`comprehension-render: WARNING — the database diff of ${file} is not drawn: ${reason}. ${planDiff.remedy}`);
        } else {
          console.warn(`comprehension-render: WARNING — the database diff of ${file} is not drawn: its SQL failed on the throwaway copy — ${reason}`);
        }
        diff = { drawn: false, unreachable: planDiff.isUnreachable(error), reason };
      }
    }
    out.set(file, diff);
  }
  return out;
}

// ── The plan page ──────────────────────────────────────────────────────────────
// Read top down: the points the reviewer must answer; the narratives the plan adds, each as its steps; then a card
// per piece of the plan (its statement and reason from plan.md, one line per place in the code with the steps it
// changes in the narratives that run right under it, one line per test); then the rules' owners and the decisions
// across pieces.
// A declared step is linked both ways with the places and pieces that make its change: a place no step is linked
// to carries no chip, and its card's header says which narrative's reference case crosses it, near which step.

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What rendering a plan needs beside the plan. */
interface PlanContext {
  plan: Plan;
  index: SourceIndex;
  narratives: Narrative[];
  diffs: DbDiffs;
  lineCommits: LineCommits;
  /** The declared steps linked to a place (`<feature>#<piece>:<place>`) or to a piece (`<feature>#<piece>`). */
  stepLinks: Map<string, Array<{ narrative: Narrative; step: IntendedStep }>>;
  /** The piece whose card draws a changed step of a narrative that runs, by the step's id: the first, as the page
   *  reads, of those it is linked to. The others point at it. */
  stepHome: Map<string, string>;
}

/** The narratives a plan declares a sequence of: one whose reference test is the feature's, or a step of which
 *  links a place or a piece of it. */
const narrativesOfPlan = (narratives: Narrative[], feature: string): Narrative[] => narratives.filter((n) => n.intended
  && (n.canonicalTest?.startsWith(`${feature}#`) || n.intended.steps.some((step) => stepChanges(step).some((tag) => tag.startsWith(`${feature}#`)))));

/** The piece a change link names, whether it names a place of it or the whole. */
const pieceOfChange = (tag: string) => tag.split(':')[0];

/**
 * Where the steps a piece changes stand in the narratives that run, on its card: each in its order, with the steps
 * on either side. A step drawn under its place (`placeSteps`) is a line that points there; one linked to the whole
 * piece is told here. A step several pieces change has one new sentence, which no piece has a part of: the first of
 * them draws it and the others point there, as does a step beside it that another piece changes.
 */
function pieceNarrativesHtml(piece: PlanPiece, ctx: PlanContext, underPlaces: PlaceSteps['drawn']): string {
  const tag = `${ctx.plan.feature}#${piece.slug}`;
  return narrativesOfPlan(ctx.narratives, ctx.plan.feature).filter(changesOneThatRuns).map((n) => {
    const steps = n.intended!.steps;
    const changed = steps.filter((step) => stepChanges(step).some((change) => pieceOfChange(change) === tag));
    if (changed.length === 0) return '';
    const homeOf = (step: IntendedStep) => ctx.stepHome.get(step.id);
    const own = new Set(changed.flatMap((step) => (homeOf(step) === piece.slug ? [steps.indexOf(step)] : [])));
    const drawn: string[] = [];
    let last = -1;
    steps.forEach((step, i) => {
      if (!changed.includes(step) && !own.has(i - 1) && !own.has(i + 1)) return;
      if (last >= 0 && i - last > 1) drawn.push(foldedSteps(i - last - 1, ''));
      last = i;
      const home = homeOf(step);
      const at = intendedSiteOf(step);
      const place = underPlaces.get(step.id);
      drawn.push(step.change === 'kept' || (home === piece.slug && !place) || !at ? intendedStepRow(n, step, ctx.index, ctx.plan.feature)
        : `<div class="pline nstep ${step.change}">${intendedMark(n, step)}<span class="where">${placeLink(at.file, at.line, at.column)} <code>${esc(at.fn)}</code></span><span class="clause"><small>${place ? `<a class="slug" href="#${encodeURIComponent(stepAnchor(step.id))}">shown above</a>` : home
          ? `${changed.includes(step) ? 'changed by this piece too, and shown' : 'shown'} under <a class="slug" href="#${encodeURIComponent(stepAnchor(step.id))}">#${home}</a>`
          : 'changed by another plan'}</small></span></div>`);
    });
    return `<div class="nchange" data-changed-narrative="${esc(n.slug)}"><p class="also">Changes ${plural(changed.length, 'step')} of ${narrativeAtStep(n, changed[0])}${tagBadges(n.tags)}</p><div class="plines">${drawn.join('')}</div></div>`;
  }).join('');
}

/** A narrative that runs and that a plan changes, told on the cards of the pieces that change it. Any other a plan
 *  declares is new, and told whole at the top of the page. */
const changesOneThatRuns = (n: Narrative): boolean => n.intended?.after !== undefined;

/** The chips of the declared steps a place or a piece is linked to: each opens the step's row, on the card that
 *  draws it or in the new narrative at the top. Nothing for one no step is linked to, nor for the steps of `but`. */
function stepChips(tag: string, ctx: PlanContext, but: ReadonlySet<string> = new Set()): string {
  const sign: Record<StepChange, string> = { added: '+', removed: '−', restated: '~', kept: '' };
  return (ctx.stepLinks.get(tag) ?? []).filter(({ step }) => !but.has(step.id)).map(({ narrative, step }) => ` <a class="slug nstep ${step.change}" href="#${encodeURIComponent(stepAnchor(step.id))}" title="${esc(narrative.title)} — step ${stepWord(step)}">${sign[step.change]} ${esc(step.id)}</a>`).join('');
}

/** The steps a card draws under its places, and where: by the step's id, the place it is drawn under. */
interface PlaceSteps {
  drawn: Map<string, string>;
  /** What a place's line says of the steps it is linked to: `chips` on the line, `rows` right under it. */
  of(place: string | undefined): { chips: string; rows: string };
}

/**
 * The change a place makes to the narratives that run, right under its line: each step it is linked to, as it will
 * read. A step is drawn once, under the first of its places the card draws; another place of it, and a step another
 * piece's card draws, keep a chip that opens it. Asked in the order the card is read.
 */
function placeSteps(piece: PlanPiece, ctx: PlanContext): PlaceSteps {
  const drawn: PlaceSteps['drawn'] = new Map();
  return {
    drawn,
    of(place) {
      if (place === undefined) return { chips: '', rows: '' };
      const tag = `${ctx.plan.feature}#${piece.slug}:${place}`;
      const here = (ctx.stepLinks.get(tag) ?? []).filter(({ narrative, step }) => changesOneThatRuns(narrative) && ctx.stepHome.get(step.id) === piece.slug && !drawn.has(step.id));
      for (const { step } of here) drawn.set(step.id, place);
      const rows = [...new Set(here.map((link) => link.narrative))].map((n) => {
        const steps = here.filter((link) => link.narrative === n).map((link) => link.step);
        return `<div class="nunder"><p class="also">Changes ${narrativeAtStep(n, steps[0])}</p>${steps.map((step) => intendedStepRow(n, step, ctx.index, ctx.plan.feature)).join('')}</div>`;
      }).join('');
      return { chips: stepChips(tag, ctx, new Set(here.map(({ step }) => step.id))), rows };
    },
  };
}

const narrativeHref = (n: Narrative) => PLAN_LINKS.narrative(n);

/** A narrative's title, opening its own page at a step, in a new tab. */
const narrativeAtStep = (n: Narrative, step: IntendedStep) => `<a href="${esc(`${narrativeHref(n)}#${encodeURIComponent(stepAnchor(step.id))}`)}" target="_blank" rel="noopener" title="Open the whole narrative in a new tab, at the change">${esc(n.title)} ↗</a>`;

/** `plan.md`'s markdown-lite, plus its own two links: `[text](url)` and `#slug`, a piece of this plan. */
function planInline(text: string, plan: Plan): string {
  const known = new Set(plan.pieces.map((s) => s.slug));
  const elsewhere = new Set(plan.pointers.map((p) => p.slug));
  const refs = replaceSlugRefs(esc(text), (slug) => (known.has(slug)
    ? `<a class="slug" href="#piece-${slug}">#${slug}</a>`
    : elsewhere.has(slug) ? `<a class="slug" href="#elsewhere-${slug}" title="planned in another repository">#${slug}</a>`
      : `<span class="flag" title="no site carries this tag">#${slug} — no such piece</span>`));
  return refs
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(MD_LINK, (_, shown: string, href: string) => mdLink(shown, href, plan));
}

const MD_LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** A `[text](url)` of `plan.md`, its text already HTML. A link to a file beside `plan.md` opens that file: the
 *  page is generated elsewhere. */
const mdLink = (shown: string, href: string, plan: Plan) => (/^(?:[a-z][a-z0-9+.-]*:|[#/]|\.\.)/i.test(href)
  ? `<a href="${href}">${shown}</a>`
  : `<a class="src" href="vscode://file/${join(ROOT, featureFolder(plan.feature), href)}" data-review-source-href="${sourceHref({ file: `${featureFolder(plan.feature)}/${href}`, line: 1, column: 1 })}">${shown}</a>`);

const mdBlocks = (blocks: MdBlock[], plan: Plan) => blocksHtml(blocks, (t) => planInline(t, plan));

/** A file reference of a plan line: the file's name and the line, the whole path in the tooltip. */
const placeLink = (file: string, line: number, column = 1) => srcLink(file, line, column, `${basename(file)}:${line}`, ` title="${esc(file)}:${line}"`);

/** Where the function a place names stands in its file today: the top-level declaration of that name, else the
 *  one named function of that name the file holds — a function inside another (`moveFigure`, which `stepper`
 *  returns) is no declaration of the file and is a function of it. Null when the file holds neither. */
function functionPlace(index: SourceIndex, file: string, fn: string): { file: string; line: number; column: number } | null {
  const name = fn.replace(/#\d+$/, '');
  const declared = index.resolveUnscoped(name, [file]);
  if (declared && declared.file === file) return declared;
  const lines = index.lines(file, name);
  return lines ? { file, line: lines[0], column: 1 } : null;
}

const declarationKey = (file: string, fn: string) => `${file}#${fn}`;
const declarationRow = (file: string, fn: string) => ` data-declaration="${esc(declarationKey(file, fn))}"`;

const projectReferences = () => readReferences(config.review ?? {}, (file) =>
  existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file), 'utf8') : null);

function reviewBody(body: string, plan: Plan, index: SourceIndex): string {
  const marked = withIntroducedReferences(body, plan, index);
  return config.review ? reviewHtmlWithReferences(marked, projectReferences(), (t) =>
    srcLink(t.file, t.line, t.column, t.label, ` title="${esc(t.file)}:${t.line}"`)) : marked;
}

/** Mark resolved references by their declaration, so aliases work and namesakes stay distinct. */
function withIntroducedReferences(body: string, plan: Plan, index: SourceIndex): string {
  const declarations = new Map<string, { key: string; file: string }>();
  for (const piece of plan.pieces) {
    const added = [
      ...piece.sites.filter((s) => s.change === 'added'),
      ...piece.built.sites.flatMap((line) => { const place = builtPlaceOf(line); return place?.change === 'added' ? [place] : []; }),
    ];
    for (const place of added) {
      // Only a declaration highlighted on this page is a target.
      if (!body.includes(declarationRow(place.file, place.fn))) continue;
      const at = functionPlace(index, place.file, place.fn);
      if (at) declarations.set(sourceHref(at), { key: declarationKey(place.file, place.fn), file: place.file });
    }
  }
  let marked = false;
  const html = body.replace(/<a\b[^>]*\bdata-review-source-href="([^"]+)"[^>]*>([^<]*)<\/a>/g, (link, href: string, label: string) => {
    const declaration = declarations.get(href);
    if (!declaration || link.includes(' data-artifact-source') || label === esc(basename(declaration.file)) || label.startsWith(`${esc(basename(declaration.file))}:`)) return link;
    marked = true;
    return `${link} <button type="button" class="mark added new-reference" data-new-declaration="${esc(declaration.key)}" title="Introduced by this change · highlight its declaration" aria-label="Highlight the declaration of ${label}">new</button>`;
  });
  return marked ? `${html}${DECLARATION_SCRIPT}` : html;
}

const DECLARATION_SCRIPT = `<script>
(function () {
  var highlighted, timer;
  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-new-declaration]');
    if (!button) return;
    var rows = Array.from(document.querySelectorAll('[data-declaration]')).filter(function (row) { return row.dataset.declaration === button.dataset.newDeclaration; });
    var visible = function (row) { var rect = row.getBoundingClientRect(); return rect.height > 0 && rect.top >= 0 && rect.bottom <= window.innerHeight; };
    var row = rows.find(visible) || rows[0];
    if (!row) return;
    clearTimeout(timer);
    if (highlighted) highlighted.classList.remove('declaration-highlight');
    highlighted = row;
    row.classList.add('declaration-highlight');
    if (!visible(row)) row.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    timer = setTimeout(function () { row.classList.remove('declaration-highlight'); }, 2000);
  });
})();
</script>`;

const changePlaceAnchor = (tag: string) => `change-${tag}`;
const changeRow = (site: Pick<PlanSite, 'feature' | 'slug' | 'place'>) => site.place
  ? ` id="${esc(changePlaceAnchor(`${site.feature}#${site.slug}:${site.place}`))}"` : '';

function pieceKindHtml(piece: PlanPiece): string {
  return piece.doc?.kind === 'refactoring' ? '<span class="badge">Refactoring</span>' : '';
}

/** A piece's chip: the link to its card, amber and marked `?` when the card holds a point to confirm. */
function pieceChip(piece: PlanPiece): string {
  return `<a class="slug${piece.doc?.ask ? ' ask' : ''}" href="#piece-${piece.slug}">#${piece.slug}${piece.doc?.ask ? ' ?' : ''}</a>${pieceKindHtml(piece)}`;
}

/**
 * The opening clause of a sentence, for a row with room for one: what stands before its first full
 * stop, colon, dash, semicolon or bracket, then before its first comma when five words or more precede it (any
 * comma for an event), cut at 12 words. A sentence has no short form of its own; this is the nearest thing the
 * page can derive.
 */
export function headClause(sentence: string, atComma = false): string {
  const plain = sentence.replace(/\*\*/g, '');
  let cut = plain.split(atComma ? /\. |: | — |; |, / : /\. |: | — |; | \(/)[0];
  const comma = cut.indexOf(', ');
  if (comma > 0 && cut.slice(0, comma).split(/\s+/).length >= 5) cut = cut.slice(0, comma);
  const w = cut.split(/\s+/);
  if (w.length > 12) cut = `${w.slice(0, 12).join(' ')} …`;
  if ((cut.match(/`/g) ?? []).length % 2 === 1) cut += '`';
  return cut.replace(/[.,:]$/, '');
}

const clauseInline = (text: string) => esc(text).replace(/`([^`]+)`/g, '<code>$1</code>');

/** A planned call's clause, its symbols linked. */
function siteClause(site: PlanSite, ctx: Pick<PlanContext, 'index'>): string {
  const source = ctx.index.sites(site.file).get(site.line);
  if (!source) throw new Error(`comprehension-render: the planned site ${site.id} is no call at ${site.file}:${site.line}`);
  return sentenceHtml(site.sentence, source, ctx.index).html;
}

const CHANGE_MARK: Record<PlannedSite['change'], string> = { changed: 'changed', removed: 'removed', added: 'new', evidence: 'evidence', built: 'built' };

// ── The built places ──

/** A place the approval held and that is code now: its line as approved, read (`builtPlaceOf`). */
type BuiltPlace = NonNullable<ReturnType<typeof builtPlaceOf>> & { line: string };

/** The commits that changed a function's lines, read once a render (`builtCommits`). */
type LineCommits = Map<string, string[] | null>;

/**
 * The commits of a built place's piece that changed the function the place stands in, oldest first: the diff a
 * reviewer reads its clause against. A call marks a line, not a stretch, so the function is what is read; two
 * places of one function share its commits. Empty where git cannot tell (the file is being edited).
 */
function builtCommits(place: BuiltPlace, of: PlanPiece, index: SourceIndex, lineCommits: LineCommits): PieceCommit[] {
  const lines = index.lines(place.file, place.fn);
  if (lines === null || of.commits.length === 0) return [];
  const key = `${place.file}:${lines[0]}-${lines[1]}:${of.commits[0].sha}`;
  if (!lineCommits.has(key)) lineCommits.set(key, commitsOfLines(place.file, lines[0], lines[1], of.commits[0].sha, ROOT));
  const changed = lineCommits.get(key) ?? [];
  return of.commits.filter((c) => changed.includes(c.sha));
}

/** The link from a built place to what was written for it: the commits of its piece that changed its function,
 *  each one opening in the editor and, when they read as one diff, all of them at once. Nothing where git names
 *  none: the piece's commits are on the delivery page. */
function builtCommitsHtml(place: BuiltPlace, of: PlanPiece, plan: Plan, index: SourceIndex, lineCommits: LineCommits, review?: DeliveryReview): string {
  const commits = builtCommits(place, of, index, lineCommits);
  const links = review?.row([{ facet: 'sites', text: place.line }], place.fn, commits) ?? '';
  if (commits.length === 0) return links;
  const one = (c: PieceCommit) => `<a href="vscode://local.plan-review-links/commit?sha=${c.sha}" title="${esc(subjectHead(c.subject))}"><code>${c.sha.slice(0, 8)}</code></a>`;
  const together = commits.length > 1 && commitBlocks(commits, plan.history).length === 1
    ? ` <a href="vscode://local.plan-review-links/commits?shas=${commits.map((c) => c.sha.slice(0, 12)).join(',')}&amp;title=${encodeURIComponent(`${plan.feature}#${of.slug} · ${place.fn}`)}" title="Open what these commits come to as one diff">${review ? `Diff for ${commits.length} commits touching this function` : 'as one diff'}</a>` : '';
  if (review) {
    const first = commits[0];
    const diff = commits.length === 1 ? `<a href="${commitFileHref(first, place.file)}">View file diff · #${review.number(first)}</a>`
      : together ? together
        : `<a href="#${review.commitId(first)}">History · ${commits.map((c) => `#${review.number(c)}`).join(', ')}</a>`;
    return ` <small class="built-in">${diff}</small>${links}`;
  }
  return ` <small class="built-in" title="the commits of #${esc(of.slug)} that changed ${esc(place.fn)}">built in ${commits.map(one).join(' ')}${together}</small>`;
}

// ── The cards ──

/** The mark of a `@planned` comment outside the tests: what its file is, or, in the code, a change like a `planned`
 *  call's, drawn apart because no run crosses a comment. */
function staticMark(site: StaticSite): string {
  if (site.removes) return '<span class="mark removed">deleted</span>';
  if (site.file.endsWith('.sql')) return '<span class="mark">sql</span>';
  if (/\.(?:md|html)$/.test(site.file)) return '<span class="mark">doc</span>';
  return '<span class="mark changed uncrossed" title="A change announced by a comment, as for a type: nothing runs at a comment, so the page cannot check whether a test or a narrative reaches this place">changed</span>';
}

interface PlaceRow {
  file: string;
  fn?: string;
  html: (member?: string) => string;
  extra?: boolean;
}

function artifactLink(name: string, at: { file: string; line: number; column: number } | null, member?: string): string {
  const title = member ? `${esc(name)} · ` : '';
  const label = member ?? name;
  return `<code class="artifact">${at ? srcLink(at.file, at.line, at.column, label, ` data-artifact-source title="${title}${esc(at.file)}:${at.line}"`) : esc(label)}</code>`;
}

/** An unscoped lookup can fall back to a declaration in another file. Only the owner here is a target. */
function classHeading(name: string, file: string, index: SourceIndex): string {
  const at = index.resolveUnscoped(name, [file]);
  const label = at?.file === file ? srcLink(file, at.line, at.column, name, ` data-artifact-source title="${esc(file)}:${at.line}"`) : esc(name);
  return `<div class="place-class"><code>${label}</code></div>`;
}

/** Only adjacent members share a heading. A helper inside a method keeps its entire local path. */
function placeRowsHtml(rows: PlaceRow[], outside: boolean, index: SourceIndex): string {
  const owner = (row: PlaceRow) => {
    const fn = row.fn?.split('.<locals>.')[0];
    return fn && fn.includes('.') ? fn.slice(0, fn.lastIndexOf('.')) : '';
  };
  let html = '';
  for (let i = 0; i < rows.length;) {
    const name = owner(rows[i]);
    let end = i + 1;
    while (name && end < rows.length && owner(rows[end]) === name) end++;
    const grouped = end > i + 1;
    for (let j = i; j < end; j++) {
      const row = rows[j];
      if (row.extra && !outside && !rows[j - 1]?.extra) html += '<div class="place-also">Also changed</div>';
      if (grouped && j === i) html += `<div class="place-members">${classHeading(name, row.file, index)}`;
      html += row.html(grouped ? row.fn!.slice(name.length + 1) : undefined);
    }
    if (grouped) html += '</div>';
    i = end;
  }
  return `<div class="place-rows">${html}</div>`;
}

/** The directory is the module. Each file holds its places first, then any additional changes. */
function placeGroupsHtml(rows: PlaceRow[], index: SourceIndex, plannedFiles = new Set(rows.filter((r) => !r.extra).map((r) => r.file))): string {
  const modules = new Map<string, Map<string, PlaceRow[]>>();
  for (const row of rows) {
    const module = dirname(row.file);
    if (!modules.has(module)) modules.set(module, new Map());
    const files = modules.get(module)!;
    if (!files.has(row.file)) files.set(row.file, []);
    files.get(row.file)!.push(row);
  }
  if (!modules.size) return '';
  const groups = [...modules].map(([module, files]) => {
    const leaf = basename(module);
    const heading = module === '.' ? '' : `<span class="place-module-name">${esc(module.slice(0, -leaf.length))}<strong>${esc(leaf)}/</strong></span>`;
    const list = [...files].map(([file, entries]) => {
      const places = entries.filter((r) => !r.extra);
      const extra = entries.filter((r) => r.extra);
      const outside = !plannedFiles.has(file);
      const name = existsSync(join(ROOT, file)) ? srcLink(file, 1, 1, basename(file), ` title="${esc(file)}"`) : esc(basename(file));
      return `<div class="place-file"><div class="place-file-head"><code>${name}</code>${outside ? ' <span class="place-outside">File outside the plan</span>' : ''}</div>${placeRowsHtml([...places, ...extra], outside, index)}</div>`;
    }).join('');
    return `<div class="place-module">${heading}${list}</div>`;
  }).join('');
  return `<div class="plines place-groups">${groups}</div>`;
}

function siteLine(site: PlanSite, ctx: Pick<PlanContext, 'index'>, steps?: PlaceSteps, ofABug = false, review?: DeliveryReview): PlaceRow {
  const told = steps?.of(site.place);
  const name = site.change === 'added' && site.signature ? site.signature.replace(/^export\s+(?:default\s+)?(?:async\s+)?(?:function\s+|const\s+)?/, '') : site.fn;
  // What a reproduction saw is in no narrative: a bug is in no told flow, or it would not be one.
  const flag = site.change === 'added' || site.change === 'evidence' || ofABug ? ''
    : site.crossedBy.length === 0 ? ' <small class="pending" title="no narrative\'s reference case crosses this call">no narrative crosses it</small>'
      : '';
  const untested = site.change !== 'added' && site.reachedBy.length === 0 ? ' <small class="pending">no test reaches it</small>' : '';
  return { file: site.file, fn: site.fn, html: (member) => `<div class="pline" data-planned="${esc(site.id)}"${changeRow(site)}${site.change === 'added' && steps ? declarationRow(site.file, site.fn) : ''}><span class="mark ${site.change}">${CHANGE_MARK[site.change]}</span><span class="where">${artifactLink(name, site, name === site.fn ? member : undefined)}</span><span class="clause">${siteClause(site, ctx)}${flag}${untested}${told?.chips ?? ''}${review?.row([{ facet: 'sites', text: siteLineOf(site) }], site.fn) ?? ''}</span></div>${told?.rows ?? ''}` };
}

/** A comment on a test says what becomes of the test under it: deleted, or changed. Elsewhere its mark is
 *  `staticMark`'s. The colours are the code's: red goes, amber changes, green is new. */
function staticLine(site: StaticSite, plan: Plan, steps?: PlaceSteps, review?: DeliveryReview): PlaceRow {
  const told = steps?.of(site.place);
  const onTest = layout.isTest(site.file);
  const mark = onTest ? (site.removes ? '<span class="mark removed">deleted</span>' : '<span class="mark changed">changed</span>') : staticMark(site);
  return { file: site.file, html: () => `<div class="pline"${changeRow(site)}>${mark}<span class="where">${artifactLink(site.on ?? `Line ${site.line}`, site)}</span><span class="clause">${site.text ? planInline(site.text, plan) : '<small class="flag">no text after the tag</small>'}${told?.chips ?? ''}${review?.row([{ facet: 'comments', text: commentLineOf(site) }], site.on ?? basename(site.file)) ?? ''}</span></div>${told?.rows ?? ''}` };
}

/** A comment on a planned test belongs with its title on both review pages. */
function plannedTestNotes(todos: PlanTodo[], sites: StaticSite[]) {
  const fullTitle = (t: PlanTodo) => `${t.feature}#${t.slug}: ${t.title}${t.rule ? ` [${t.rule}]` : ''}`;
  const notes = new Map<PlanTodo, StaticSite[]>();
  const attached = new Set<StaticSite>();
  for (const site of sites) {
    if (site.removes || !layout.isTest(site.file)) continue;
    const stoodOn = /^(?:it|test) "(.*)"$/.exec(site.on ?? '')?.[1];
    const test = stoodOn === undefined ? undefined : todos.find((t) => fullTitle(t) === stoodOn);
    if (!test) continue;
    notes.set(test, [...(notes.get(test) ?? []), site]);
    attached.add(site);
  }
  return { notes, attached };
}

const extendsTest = (notes: StaticSite[]) => notes.some((site) => /\bno case is added\b/.test(site.text));

function todoLine(todo: PlanTodo, plan: Plan, fixed: boolean, notes: StaticSite[]): string {
  const rule = todo.rule === null ? ''
    : plan.rules.some((r) => r.slug === todo.rule) ? ` <a class="rule" href="#rule-${todo.rule}" title="owns this rule of spec.md">${todo.rule}</a>`
      : ` <span class="flag">[${esc(todo.rule)}] is no rule of spec.md</span>`;
  const unnamed = todo.tier === 'unit' && layout.isServerTest(todo.file) ? ' <small>a db or edge test no server step names as its truth</small>' : '';
  if (todo.reproduction) return `<div class="pline"><span class="mark failing">fails today</span><span class="where">${placeLink(todo.file, todo.line, todo.column)} <small>${todo.tier} · reproduction</small></span><span class="clause">${clauseInline(todo.title)}${rule}</span></div>`;
  // A reproduction that passes is a test like another: it says what it was approved as.
  if (fixed) return `<div class="pline"><span class="mark done">passes</span><span class="where">${placeLink(todo.file, todo.line, todo.column)} <small>${todo.tier} · was the reproduction</small></span><span class="clause">${clauseInline(todo.title)}${rule}</span></div>`;
  const mark = extendsTest(notes) ? 'changed' : 'added';
  const detail = notes.map((site) =>
    `<br><small${changeRow(site)}>${planInline(site.text, plan)} ${placeLink(site.file, site.line, site.column)}</small>`).join('');
  return `<div class="pline"><span class="mark ${mark}">${mark}</span><span class="where">${placeLink(todo.file, todo.line, todo.column)} <small>${todo.tier}${todo.written ? ' · written' : ''}</small></span><span class="clause">${clauseInline(todo.title)}${rule}${unnamed}${detail}</span></div>`;
}

/** The spec's journey cases still to write, under their journey. They carry no piece: a case on screen usually
 *  needs several, and is written once those are in. */
function planJourneyCasesHtml(plan: Plan): string {
  if (plan.journeyCases.length === 0) return '';
  const journeys = [...new Set(plan.journeyCases.map((c) => c.journey))];
  const boxes = journeys.map((journey) => {
    const cases = plan.journeyCases.filter((c) => c.journey === journey);
    return `<div class="pbox"><p class="also"><b>${esc(journey)}</b> · ${srcLink(cases[0].file, cases[0].line, 1, basename(cases[0].file))}</p><div class="plines tests">${cases.map((c) => `<div class="pline"><span class="mark tier">journey</span><span class="where">${placeLink(c.file, c.line, c.column)} <small>at ${esc(c.screen)}</small></span><span class="clause">${clauseInline(c.title)}</span></div>`).join('')}</div></div>`;
  });
  return `
<h2 id="journeys">The spec's journey cases — ${plural(plan.journeyCases.length, 'case')} to write</h2>
<p class="legend">Declared by the spec in the journey tests, as <code>todo</code>. Each is written once the pieces behind it are in, so none is listed under a piece.</p>
${boxes.join('\n')}`;
}

/** The proposed migration of a piece: the diff of the database view, folded; a red note when it could not be drawn. */
function dbDiffHtml(file: string, ctx: PlanContext): string {
  // A project with no way to draw a migration's diff shows the migration as any other place of the piece.
  if (config.planDiff === null) return '';
  const diff = ctx.diffs.get(file);
  const head = `The database after ${srcLink(file, 1, 1, basename(file))}`;
  if (!diff) return `<p class="note red">${head} is not drawn by this render: the diff needs the local Postgres, and this render did not ask for it. Run <code>npm run comprehension:render</code>.</p>`;
  if (!diff.drawn) {
    return `<p class="note red">${head} is not drawn: ${diff.unreachable
      ? `the local Postgres is not reachable (${esc(diff.reason)}). Run <code>${esc(planDiff?.remedy ?? '')}</code>.`
      : `the SQL failed on the throwaway copy — <code>${esc(diff.reason)}</code>`}</p>`;
  }
  const infidelity = diff.infidelity.length ? `<p class="fine">The throwaway copy reads differently from the shared database in ${plural(diff.infidelity.length, 'place')}, the same on both sides of the diff.</p>` : '';
  // Open: for a change of the database this is the place to read, and the file is only what produced it.
  const after = diff.after.length ? `, read after ${diff.after.map((f) => srcLink(f, 1, 1, basename(f))).join(', ')}` : '';
  return `<details class="pfold dbdiff" open><summary>${head} — the diff of the view${after}</summary>${infidelity}${diff.html}</details>`;
}

/**
 * Where a piece's places run, for its card's header: the narratives whose reference case crosses them, and the
 * step each is nearest to, or why there is none. **A position, read off a run: it says where to open the
 * narrative, not that the step changes**, which a declared step alone says (`stepChips`).
 */
function landsLabel(piece: PlanPiece, group: PlanGroup | undefined, narratives: Narrative[], plan: Plan): string {
  const product = (title: string) => Number(narratives.some((n) => n.title === title && isMechanism(n)));
  const near = (by: Map<string, Set<number>>) => [...by].sort((x, y) => product(x[0]) - product(y[0])).map(([title, ns]) => {
    const n = narratives.find((x) => x.title === title);
    const steps = [...ns].sort((x, y) => x - y).map((k) => (n ? `<a href="${narrativeHref(n)}#${esc(n.slug)}-step-${k}">${k}</a>` : `${k}`)).join(', ');
    return `${esc(title)}, near ${ns.size === 1 ? 'step' : 'steps'} ${steps}`;
  }).join(' — ');
  const stepsOf = (sites: PlanSite[]) => {
    const by = new Map<string, Set<number>>();
    for (const site of sites) for (const c of site.crossedBy) if (c.step) by.set(c.narrative, (by.get(c.narrative) ?? new Set()).add(c.step.n));
    return near(by);
  };
  const lands = stepsOf(piece.sites);
  if (lands) return `crossed by ${lands}`;
  // A piece all built is told where its places landed.
  const builtBy = new Map<string, Set<number>>();
  for (const l of piece.lands) {
    const step = narratives.find((n) => n.title === l.narrative)?.steps[l.step];
    if (step) builtBy.set(l.narrative, (builtBy.get(l.narrative) ?? new Set()).add(step.n));
  }
  const builtIn = near(builtBy);
  if (piece.sites.length === 0) return piece.built.sites.length ? (builtIn ? `built, crossed by ${builtIn}` : 'built: its places are code') : piece.statics.length ? 'no runtime line' : 'no place in this repository\'s code';
  // A piece of shells runs where the sites that name its functions land.
  const shells = piece.sites.filter((x) => x.change === 'added');
  const callers = plan.pieces.flatMap((other) => other.sites).filter((x) => !piece.sites.includes(x) && shells.some((shell) => names(x.sentence, shell.fn)));
  const calledFrom = stepsOf(callers);
  if (calledFrom) return `new code, called from ${calledFrom}`;
  return group?.kind === 'narrative' ? `crossed by ${esc(group.narrative!)}, in no step of it` : 'crossed by no narrative';
}

/** A piece planned elsewhere: where, what its repository states of it and whether that is approved there, then
 *  what this plan relies on. */
function pointerHtml(pointer: Plan['pointers'][number], plan: Plan): string {
  const { target } = pointer;
  const state = target === null ? 'not checked: no checkout of that repository is known here'
    : target.statement === null ? '<span class="flag">no such piece in its plan</span>'
      : target.approvedOn ? `approved there on ${esc(target.approvedOn)}` : 'not approved there yet';
  const stated = target?.statement
    ? `<b>${esc(target.statement)}</b> <small><a class="src" href="vscode://file/${esc(target.source)}:${target.line}:1">its plan.md</a></small><br>`
    : '';
  return `<div class="pline" id="elsewhere-${pointer.slug}"><span class="where"><span class="slug">${esc(pointer.repository)} #${pointer.slug}</span><br><small>${state}</small></span>`
    + `<span class="clause">${stated}${planInline(pointer.reason, plan)} <small>${srcLink(plan.doc!.file, pointer.line, 1, 'plan.md')}</small></span></div>`;
}

/** The watches a place shows in full before the rest is counted. */
const SEEN_SHOWN = 6;

/** What a reproduction saw at one place: each distinct crossing, counted, a value that is not the one the
 *  crossing should have in red, with that one. Where the place says what it should see, the crossings that
 *  differ are shown first and in full; those that saw what they should are counted, and folded. Crossings that
 *  saw one value where each should have its own open the list, together: the value once, then what else each saw. */
function seenValuesHtml(site: Pick<PlanSite, 'expect' | 'distinct'>, crossings: Crossing[]): string {
  const pairsOf = (x: unknown) => (x !== null && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : null);
  const groups = shared(site.distinct, crossings);
  const together = new Set(groups.flat());
  const distinct = new Map<string, { crossing: Crossing; times: number }>();
  for (const crossing of crossings) {
    if (together.has(crossing) || ((crossing.watch ?? null) === null && (crossing.expect ?? null) === null)) continue;
    const flat = JSON.stringify(crossing);
    distinct.set(flat, { crossing, times: (distinct.get(flat)?.times ?? 0) + 1 });
  }
  const rows = [...distinct.values()].map((x) => ({ ...x, wrong: unexpected(x.crossing) }));
  /** The pairs of a crossing, those of `left` aside: a key whose value is not the one it should have in red. */
  const pairsHtml = (crossing: Crossing, left: string[] = []) => {
    const wrong = unexpected(crossing);
    const seen = pairsOf(crossing.watch);
    const should = pairsOf(crossing.expect) ?? {};
    const shouldBe = (key: string) => ` <span class="should">should be ${value(should[key])}</span>`;
    const pairs = seen
      ? Object.entries(seen).filter(([key]) => !left.includes(key)).map(([key, v]) => `<span class="pair${wrong.includes(key) ? ' wrong' : ''}"><span class="k">${esc(key)}</span> ${value(v)}${wrong.includes(key) ? shouldBe(key) : ''}</span>`).join('')
      : crossing.watch === null ? '' : `<span class="pair">${value(crossing.watch)}</span>`;
    const missing = wrong.filter((key) => !(seen && key in seen)).map((key) => `<span class="pair wrong"><span class="k">${esc(key)}</span> <small>not in the watch</small>${shouldBe(key)}</span>`).join('');
    return `${pairs}${missing}`;
  };
  const row = ({ crossing, times }: typeof rows[number]) => `<div class="seen">${times > 1 ? `<small class="times">×${times}</small>` : ''}${pairsHtml(crossing)}</div>`;
  const sharedRows = groups.map((group) => {
    const seen = pairsOf(group[0].watch)!;
    const same = site.distinct.map((key) => `<span class="pair wrong"><span class="k">${esc(key)}</span> ${value(seen[key])}</span>`).join('');
    const each = group.map((crossing) => pairsHtml(crossing, site.distinct)).filter(Boolean).map((pairs) => `<div class="seen each">${pairs}</div>`).join('');
    return `<div class="seen"><small class="times">×${group.length}</small>${same} <span class="should">should be one for each crossing</span></div>${each}`;
  }).join('');
  const list = (some: typeof rows) => `${some.slice(0, SEEN_SHOWN).map(row).join('')}${some.length > SEEN_SHOWN ? `<div class="seen"><small>… and ${plural(some.length - SEEN_SHOWN, 'other value')}</small></div>` : ''}`;
  if (site.expect === null && site.distinct.length === 0) return list(rows);
  const wrong = rows.filter((x) => x.wrong.length > 0);
  const right = rows.filter((x) => x.wrong.length === 0);
  const times = right.reduce((n, x) => n + x.times, 0);
  const stated = site.expect !== null && !wrong.length && !groups.length ? `<div class="seen"><small>should see</small><code>${esc(site.expect)}</code></div>` : '';
  return `${sharedRows}${wrong.map(row).join('')}${stated}${right.length ? `<details class="pfold"><summary>${plural(times, 'other crossing')} saw ${site.expect === null ? `a value of ${times === 1 ? 'its' : 'their'} own` : `what ${times === 1 ? 'it' : 'they'} should`}</summary>${list(right)}</details>` : ''}`;
}

/** Why a reproduction has no story, and what gives it one: the render's own run of it wrote none (a server it
 *  needs was down, the run died before the file's end), or no tool runs it. */
function noRunHtml(file: string): string {
  const command = testCommandOf(file);
  const link = srcLink(file, 1, 1, file);
  if (command) return `the render ran ${link} first (<code>${esc(typed(command, file))}</code>) and the run wrote no story: what the render printed says why. Once it can run, render again.`;
  if (layout.isBrowserTest(file)) return `${link} runs in a browser, whose run writes no story here: its diagnostic holds how it fails.`;
  return `no tool runs ${link} (<code>commands.testsUnder</code> of <code>${CONFIG_FILE}</code>): run it by hand, then render again.`;
}

/**
 * The bug a piece fixes, as its reproductions tell it: each test declared to fail today, the places of the
 * piece it crossed in run order with what it saw at each, then how it failed. A reproduction is run under the
 * debugger from here. Evidence no reproduction crossed is listed last: it shows nothing yet. `shown` is the
 * places the block draws, which the piece's own list then leaves out.
 */
function bugHtml(piece: PlanPiece, ctx: PlanContext, steps: PlaceSteps): { html: string; shown: Set<PlanSite> } {
  const reproductions = piece.todos.filter((t) => t.reproduction);
  const evidence = piece.sites.filter((s) => s.change === 'evidence');
  const shown = new Set<PlanSite>();
  if (reproductions.length === 0 && evidence.length === 0) return { html: '', shown };
  const told = reproductions.map((t) => {
    const crossed = placesCrossed(piece, t);
    for (const { site } of crossed) shown.add(site);
    const rows = crossed.map(({ site, seen }) => ({ site, seen, told: steps.of(site.place) })).map(({ site, seen, told }) => `<div class="pline"${changeRow(site)}><span class="mark ${site.change}">${CHANGE_MARK[site.change]}</span><span class="where">${placeLink(site.file, site.line, site.column)} <code>${esc(site.fn)}</code>${seen.crossings.length > 1 ? ` <small>crossed ×${seen.crossings.length}</small>` : ''}</span><span class="clause">${siteClause(site, ctx)}${told.chips}${seenValuesHtml(site, seen.crossings)}</span></div>${told.rows}`).join('');
    const failure = t.run?.failure;
    const failed = failure ? `<div class="failure"><small>it fails at ${failure.file ? placeLink(failure.file, failure.line) : `line ${failure.line}`}:</small><pre>${esc(failure.message)}</pre></div>`
      : t.run ? `<p class="also"><span class="flag">Its last run did not fail (${esc(t.run.state ?? 'no state')}):</span> a reproduction that passes is a test like another, declared as one.</p>`
        : `<p class="also"><span class="pending">No run on file:</span> ${noRunHtml(t.file)}</p>`;
    return `<div class="repro"><div class="repro-head"><span class="mark failing">fails today</span><span>${clauseInline(t.title)}</span>${srcLink(t.file, t.line, t.column, '▶ debug this reproduction', ' data-debug-reproduction title="Run this test under the VS Code debugger, stopping at your breakpoints"')}</div>`
      + `${rows ? `<div class="plines">${rows}</div>` : t.run ? '<p class="also">It crosses no place of the piece.</p>' : ''}${failed}</div>`;
  });
  return { html: `<div class="bug"><p class="bug-head"><b>The bug today</b> — what each reproduction saw at the piece's places, in the order it crossed them, then how it failed.</p>${told.join('')}</div>`, shown };
}

/**
 * The bug a built piece fixed, as the approval kept it (`FrozenChain`): each test that was its reproduction, the
 * places it crossed with what it saw at each, how it failed then, and the test as it stands now. The evidence is
 * gone from the source and the test passes: no run tells this again, so it is drawn from the approval, and a
 * place is named by its file and its function, not by a line. Empty for a piece whose approval froze nothing.
 */
function fixedBugHtml(piece: PlanPiece, plan: Plan): string {
  const chains = fixedChains(piece);
  if (chains.length === 0) return '';
  const file = (f: string) => (existsSync(join(ROOT, f)) ? srcLink(f, 1, 1, basename(f), ` title="${esc(f)}"`) : esc(basename(f)));
  const told = chains.map((chain: FrozenChain) => {
    const t = piece.todos.find((o) => o.file === chain.file && o.title === chain.title);
    const rows = chain.crossed.map((x) => `<div class="pline"><span class="mark ${x.change}">${CHANGE_MARK[x.change]}</span><span class="where">${file(x.file)} <code>${esc(x.fn)}</code>${x.crossings.length > 1 ? ` <small>crossed ×${x.crossings.length}</small>` : ''}</span><span class="clause">${clauseInline(x.sentence).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')}${seenValuesHtml(x, x.crossings)}</span></div>`).join('');
    const failed = chain.failure ? `<div class="failure"><small>it failed${chain.failure.file ? ` in ${file(chain.failure.file)}` : ''}:</small><pre>${esc(chain.failure.message)}</pre></div>` : '';
    const now = t ? `<span class="mark done">a test now</span>${placeLink(t.file, t.line, t.column)}` : '<span class="flag">the test is gone</span>';
    return `<div class="repro"><div class="repro-head"><span class="mark failing">failed when approved</span><span>${clauseInline(chain.title)}</span><span class="now">${now}</span></div>`
      + `${rows ? `<div class="plines">${rows}</div>` : '<p class="also">It crossed no place of the piece.</p>'}${failed}</div>`;
  });
  return `<div class="bug fixed"><p class="bug-head"><b>The bug, as approved${plan.approved ? ` on ${esc(plan.approved.approvedOn)}` : ''}</b> — what each reproduction saw then at the piece's places, and how it failed. The places are code now, and the evidence went with the fix.</p>${told.join('')}</div>`;
}

/** What of a piece is not as approved, under its card. The card of a new piece is all of its plan: only what it
 *  does not show is left, its edits to answer and what its commits did beyond the plan. */
function sinceApprovalHtml(d: UnitDelta, plan: Plan, index: SourceIndex): string {
  const isNew = d.state === 'new';
  const html = unitDeltaHtml(d, plan, index, (l) => isNew && l.facet !== UNPLANNED && l.facet !== BESIDE);
  if (!html) return '';
  const summary = isNew ? 'new since your approval — what the card above does not show'
    : 'since your approval — the card above is the plan as it stands; this is what differs from the plan you approved';
  return `<details class="pfold since" open><summary>${summary}</summary>${html}</details>`;
}

function planPieceHtml(piece: PlanPiece, ctx: PlanContext): string {
  const { plan } = ctx;
  const group = plan.groups.find((g) => g.pieces.includes(piece));
  const doc = piece.doc;
  const statement = doc
    ? `<p class="what">${planInline(doc.what, plan)} <small>${srcLink(plan.doc!.file, doc.section.line, 1, 'plan.md')}</small></p>${doc.why.length ? `<div class="why">${mdBlocks(doc.why, plan)}</div>` : ''}${doc.confirmed.map((c) => `<p class="built-note"><span class="notemark">confirmed</span> ${planInline(c.text, plan)} <small>${srcLink(plan.doc!.file, c.line, 1, 'plan.md')}</small></p>`).join('')}`
    : plan.doc ? `<p class="what"><span class="pending">No section "## #${esc(piece.slug)}" in plan.md: the piece has no statement.</span></p>` : '';
  const moved = (plan.delta ?? []).find((d) => d.kind === 'piece' && d.name === `#${piece.slug}`);
  // A bug's piece says each thing once: a place its reproductions crossed and the reproductions themselves are
  // in the block above, and the lists under it hold the rest.
  const steps = placeSteps(piece, ctx);
  const bug = bugHtml(piece, ctx, steps);
  const ofABug = bug.html !== '';
  const uncrossed = piece.sites.filter((s) => !bug.shown.has(s));
  const todos = piece.todos.filter((t) => !t.reproduction);
  const { notes, attached } = plannedTestNotes(todos, piece.statics);
  const places = [...uncrossed.map((s) => siteLine(s, ctx, steps, ofABug)), ...piece.statics.filter((s) => !attached.has(s)).map((s) => staticLine(s, plan, steps)), ...builtPlaceRows(piece, plan, ctx.index, ctx.lineCommits, true, steps)];
  const tests = todos.map((t) => todoLine(t, plan, piece.reproduced.includes(reproductionKeyOf(t)), notes.get(t) ?? []));
  const placesHead = ofABug && uncrossed.length ? `<p class="also">${plural(uncrossed.length, 'place')} of the piece no reproduction crosses:</p>` : '';
  const noPlace = '<div class="pline"><span class="mark"></span><span class="where"></span><span class="clause"><small>no place in the code: planned tests only</small></span></div>';
  const reach = piece.sites.filter((s) => s.reachedBy.length);
  const reached = reach.length ? `<details class="pfold"><summary>the tests that reach these places today</summary>${reach.map((s) => {
    const total = s.reachedBy.reduce((n, r) => n + r.tests, 0);
    return `<p>${placeLink(s.file, s.line, s.column)} — ${plural(total, 'test')}: ${s.reachedBy.map((r) => `${srcLink(r.file, 1, 1, r.file)} <small>${r.tests}</small>`).join(', ')}</p>`;
  }).join('')}</details>` : '';
  const across = piece.decidedIn.length ? `<p class="also">Also decided in ${piece.decidedIn.map((s) => `<a href="#${s.anchor}">${esc(s.title)}</a>`).join(', ')}.</p>` : '';
  return `
<section class="piece" id="piece-${piece.slug}" data-piece="${esc(plan.feature)}#${piece.slug}">
  <header><a class="slug big" href="#piece-${piece.slug}">#${piece.slug}</a>${pieceKindHtml(piece)}<small>${landsLabel(piece, group, ctx.narratives, plan)}</small>${stepChips(`${plan.feature}#${piece.slug}`, ctx)}${moved ? `<a class="slug ask" href="${deliveryPage(plan.feature)}#piece-${piece.slug}">${moved.state === 'new' ? 'new' : 'modified'} since your approval</a>` : ''}</header>
  ${statement}
  ${notesHtml(piece, plan, (t) => planInline(t, plan))}
  ${pieceAskHtml(piece, plan)}
  ${relocationsHtml(piece, plan)}
  ${bug.html}
  ${fixedBugHtml(piece, plan)}
  ${placesHead}
  ${places.length ? placeGroupsHtml(places, ctx.index) : ofABug ? '' : `<div class="plines">${noPlace}</div>`}
  ${pieceNarrativesHtml(piece, ctx, steps.drawn)}
  ${tests.length ? `<div class="plines tests">${tests.join('')}</div>` : ofABug ? '' : '<p class="also">No planned test yet.</p>'}
  ${piece.sql.map((file) => dbDiffHtml(file, ctx)).join('')}
  ${moved ? sinceApprovalHtml(moved, plan, ctx.index) : ''}
  ${reached}
  ${across}
</section>`;
}

/** The rules of `spec.md` and the one test that owns each; a rule with none or with two is flagged. A rule the
 *  plan waives reads "no test" and its reason, with the amber mark and the reviewer's answer under it while the
 *  waiver is to confirm. */
function planRulesHtml(plan: Plan): string {
  if (plan.rulesFile === null || (plan.rules.length === 0 && plan.unknownRules.length === 0)) return '';
  const owner = (todo: PlanTodo) => `${todo.tier} · ${placeLink(todo.file, todo.line, todo.column)} <a class="slug" href="#piece-${todo.slug}">#${todo.slug}</a>`;
  const rows = plan.rules.map((r) => {
    const waived = r.waiver
      ? `${r.waiver.toConfirm ? '<span class="slug ask">?</span> ' : ''}${srcLink(plan.doc!.file, r.waiver.line, 1, 'no test')}: ${planInline(r.waiver.reason, plan)}`
      : '';
    const state = r.waiver && r.owners.length ? `<span class="flag">a test and a waiver — a rule has one or the other</span> ${r.owners.map(owner).join(' ')}`
      : r.waiver ? waived
        : r.owners.length === 1 ? owner(r.owners[0])
          : r.owners.length === 0 ? `<span class="pending">no owner yet</span>`
            : `<span class="flag">${r.owners.length} owners — a rule has one</span> ${r.owners.map(owner).join(' ')}`;
    return `<div class="pline" id="rule-${r.slug}"><span class="rule">${r.slug}</span><span class="clause">${planInline(headClause(r.text), plan)} <small>${srcLink(plan.rulesFile!, r.line, 1, `spec.md:${r.line}`)}</small></span><span class="where">${state}</span></div>${r.waiver?.toConfirm ? verdictHtml(waiverQuestion(r.waiver)) : ''}`;
  });
  const stray = plan.unknownRules.map((t) => `<div class="pline"><span class="flag">[${esc(t.rule!)}]</span><span class="clause"><span class="flag">is no rule of spec.md</span></span><span class="where">${owner(t)}</span></div>`);
  const owned = plan.rules.filter((r) => r.owners.length === 1 && !r.waiver).length;
  const waivedCount = plan.rules.filter((r) => r.waiver && r.owners.length === 0).length;
  return `
<h2 id="rules">Behavioral requirements — ${owned} of ${plan.rules.length} owned by one test${waivedCount ? `, ${waivedCount} held by no test` : ''}</h2>
<div class="pbox rules">${[...rows, ...stray].join('')}</div>`;
}

/** What the user will see, as a link to the spec: its page once a journey run drew it, else `spec.md`; null for a
 *  feature with none, as a batch of bugs is. */
export function specRefHtml(plan: Plan, drawn = isGeneratedSpec(join(ROOT, featureFolder(plan.feature), 'spec.html'))): string | null {
  if (plan.rulesFile === null) return null;
  return drawn ? `<a href="${esc(relative(PLANS_DIR, join(ROOT, featureFolder(plan.feature), 'spec.html')))}">the spec</a>` : srcLink(plan.rulesFile, 1, 1, 'the spec');
}

export function renderPlanPage(plan: Plan, stories: Story[], narratives: Narrative[], index: SourceIndex, diffs: DbDiffs = new Map()): string {
  const generatedAt = new Date().toISOString();
  const intended = narrativesOfPlan(narratives, plan.feature);
  const stepLinks: PlanContext['stepLinks'] = new Map();
  for (const narrative of intended) for (const step of narrative.intended!.steps) for (const tag of stepChanges(step)) stepLinks.set(tag, [...(stepLinks.get(tag) ?? []), { narrative, step }]);
  const added = intended.filter((n) => !changesOneThatRuns(n));
  const stepHome: PlanContext['stepHome'] = new Map();
  const ctx: PlanContext = { plan, index, narratives, diffs, lineCommits: new Map(), stepLinks, stepHome };
  const folder = `${featureFolder(plan.feature)}/`;
  const doc = plan.doc;
  const lede = doc
    ? `<div class="lede">${mdBlocks(doc.lead, plan)}</div>`
    : `<p class="lede">${plan.folderExists
      ? `<span class="flag">${esc(folder)}plan.md does not exist</span>: the pieces have no statement and no reason.`
      : `<span class="flag">${esc(folder)} does not exist — <code>--check</code> fails on it.</span>`}</p>`;
  // Review order is authored independently of execution order. Undocumented pieces stay visible at the end.
  const cards = [...plan.pieces].sort((a, b) => (a.doc?.section.line ?? Infinity) - (b.doc?.section.line ?? Infinity));
  const asks = plan.pieces.filter((s) => s.doc?.ask);
  const waiversToConfirm = plan.rules.filter((r) => r.waiver?.toConfirm);
  const points = asks.length + waiversToConfirm.length;
  const bar = doc ? reviewBarHtml(plan) : '';
  const spec = specRefHtml(plan);
  const places = plan.pieces.reduce((n, s) => n + s.sites.length + s.statics.length, 0);
  const toWrite = plan.pieces.reduce((n, s) => n + s.todos.filter((t) => !t.written).length, 0);
  const builtPlaces = plan.pieces.reduce((n, s) => n + s.built.sites.filter(isBuiltPlace).length + s.built.comments.length, 0);
  const across = doc ? doc.sections.filter((s) => s.piece === null && !s.bug) : [];
  // Every edit the page counts to answer is answered on it: a bug's and a decision's under its own text, as a
  // piece's is under its card, its `Changed:` paragraphs then said once, by the edit. An edit no card holds
  // (a piece with a section and nothing planned) is drawn after the cards, as the delivery page draws it.
  const sectionDelta = (s: PlanSection) => (plan.delta ?? []).find((d) => d.kind === 'decision' && d.name === unitNameOf(s));
  const sectionBody = (s: PlanSection) => {
    const d = sectionDelta(s);
    const said = new Set(d?.edits.length ? s.changed.map((c) => c.line) : []);
    return `${mdBlocks(s.blocks.filter((b) => b.kind !== 'p' || !said.has(b.line)), plan)}${d ? sinceApprovalHtml(d, plan, index) : ''}`;
  };
  // A plan of bugs is read a bug at a time: what is wrong, then the pieces that fix it, in the order plan.md
  // holds them. A piece under no bug keeps its place before them.
  const bugs = doc ? doc.sections.filter((s) => s.bug) : [];
  const lineOf = (piece: PlanPiece) => piece.doc?.section.line ?? 0;
  const fixing = (bug: PlanSection) => plan.pieces.filter((s) => s.bug === bug).sort((a, b) => lineOf(a) - lineOf(b));
  // A bug is fixed once every piece under it is built: no place left, and its reproductions tests like others.
  const isFixed = (bug: PlanSection) => fixing(bug).length > 0 && fixing(bug).every((s) => pieceState(s).done);
  const drawnUnits = new Set([...plan.pieces.map((x) => `piece #${x.slug}`), ...[...across, ...bugs.filter((bug) => fixing(bug).length)].map((s) => `decision ${unitNameOf(s)}`)]);
  // The journey cases have no section, so no edit of their own: what they gained or lost is drawn with where it is explained.
  const undrawn = (plan.delta ?? []).filter((d) => (d.edits.length || d.kind === 'journey') && !drawnUnits.has(`${d.kind} ${d.name}`));
  const bugHead = (bug: PlanSection) => `<section class="abug${isFixed(bug) ? ' fixed' : ''}" id="${bug.anchor}"><h3>${isFixed(bug) ? '<span class="mark done">fixed</span>' : '<span class="mark failing">bug</span>'} ${planInline(bug.title, plan)} <small>${srcLink(doc!.file, bug.line, 1, 'plan.md')}</small></h3>${sectionBody(bug)}<p class="also">${isFixed(bug) ? 'Fixed by' : 'To be fixed by'} ${fixing(bug).map(pieceChip).join(' ')}${isFixed(bug) ? ': each is built, and its reproductions pass as tests.' : ''}</p></section>`;
  const byBug = <T>(pieces: PlanPiece[], piece: (s: PlanPiece) => T, head: (bug: PlanSection) => T): T[] => [
    ...pieces.filter((s) => s.bug === null).map(piece),
    ...bugs.flatMap((bug) => { const its = fixing(bug).filter((s) => pieces.includes(s)); return its.length ? [head(bug), ...its.map(piece)] : []; }),
  ];
  for (const slug of byBug<string | null>(cards, (s) => s.slug, () => null)) {
    if (slug === null) continue;
    for (const n of intended.filter(changesOneThatRuns)) for (const step of n.intended!.steps) {
      if (!stepHome.has(step.id) && stepChanges(step).some((tag) => pieceOfChange(tag) === `${plan.feature}#${slug}`)) stepHome.set(step.id, slug);
    }
  }
  // A drawn diff brings the database view's stylesheet, scoped to the element the fragment sits in (CSS nesting);
  // its `:root` variables are set on that element.
  const drawn = plan.pieces.flatMap((s) => s.sql).map((f) => diffs.get(f)).find((d) => d?.drawn);
  const dbCss = drawn?.drawn ? `.dbdiff { ${drawn.css.replace(':root', '&')} }` : '';
  const body = `
<h1>${esc(doc ? doc.title : `Plan — ${plan.feature}`)}</h1>
${lede}
${spec ? `<p class="legend">What the user will see: ${spec}.</p>` : ''}
${doc && (plan.approved || doc.lots.length) ? `<p class="legend">${plan.approved ? `Approved on ${esc(plan.approved.approvedOn)}${plan.delta!.length ? `; <b>${plural(plan.delta!.length, 'unit')} not as approved</b>` : ', and as approved'}. ` : ''}<a href="${deliveryPage(plan.feature)}">The delivery${doc.lots.length ? `, in ${plural(doc.lots.length, 'lot')}` : ''}, and what moved since the approval</a>.</p>` : ''}
${points || bar ? `
<h2 id="answers">Your answers${points ? ` — ${plural(points, 'point')} to confirm, each answered where it is stated` : ''}</h2>
${points ? `<p class="pbox">${[...asks.map((s) => `<a class="slug ask" href="#ask-${s.slug}">#${s.slug} ?</a>`), ...waiversToConfirm.map((r) => `<a class="slug ask" href="#rule-${r.slug}">no test for ${r.slug} ?</a>`)].join(' ')}</p>` : ''}
${bar}` : ''}
${plan.pointers.length ? `
<h2 id="elsewhere">Planned elsewhere — ${plural(plan.pointers.length, 'piece')}</h2>
<div class="pbox outside">${plan.pointers.map((p) => pointerHtml(p, plan)).join('')}</div>
<p class="legend">Each is planned, built and approved in its own repository, under this feature's name. This plan relies on it and holds none of it.</p>` : ''}
${added.length ? `
<h2 id="narratives">New narratives — ${plural(added.length, 'narrative')}</h2>
${added.map((n) => intendedNarrativeHtml(n, index, plan.feature)).join('\n')}
<p class="legend">Each as its reference test declares it, a step with the place or the piece it explains. A change of a narrative that already runs is on the card of the piece that makes it.</p>` : ''}

<h2 id="plan">The ${bugs.length ? `${plural(bugs.length, 'bug')}, ` : ''}${plural(plan.pieces.length, 'piece')} — ${plural(places, 'place')} in the code, ${plural(toWrite, 'test')} to write${builtPlaces ? `, ${plural(builtPlaces, 'place')} built` : ''}</h2>
${byBug(cards, (s) => planPieceHtml(s, ctx), bugHead).join('\n')}
${planJourneyCasesHtml(plan)}
${planRulesHtml(plan)}
${across.length ? `
<h2 id="across">Decided across pieces</h2>
<div class="cards">${across.map((s) => `<section class="card" id="${s.anchor}"><h2>${srcLink(doc!.file, s.line, 1, s.title)}</h2>${sectionBody(s)}</section>`).join('')}</div>` : ''}
${undrawn.map((d) => `<section class="piece moved" id="unit-${anchorFor(d.name)}"><header><b>${esc(d.name)}</b><small>${d.kind} · ${d.state === 'changed' ? 'modified' : d.state} since your approval</small></header>${unitDeltaHtml(d, plan, index)}</section>`).join('')}
${reviewHtml(plan.feature, plan.feedback)}
`;
  const crumb = `comprehension · plans / ${esc(plan.feature)} · <b>generated</b> from ${stories.length} stor${stories.length === 1 ? 'y' : 'ies'} at ${generatedAt}`;
  return pageHtml(`Plan — ${plan.feature}`, crumb, reviewBody(body, plan, index), `${doc ? 'each piece\'s statement and reason hand-written in plan.md' : 'no hand-written input'}; the places from the <code>planned</code> calls under ${APP} and the <code>@planned</code> comments, the tests from the tagged titles, the narratives it adds or changes from the sequences their reference tests declare, the step a place runs near from the reference case of each narrative`, dbCss, plan.beforePlan);
}


// ── The delivery page: the lots, and what is not as approved ───────────────────

const deliveryPage = (feature: string) => `${feature}-delivery.html`;

/** A word of prose that is shaped like a symbol of the code: camelCase, PascalCase of two words, CONSTANT_CASE. */
const BARE_SYMBOL = /^(?:[a-z][a-z0-9]*[A-Z][A-Za-z0-9]*|[A-Z][a-z0-9]+[A-Z][A-Za-z0-9]*|[A-Z][A-Z0-9]*_[A-Z0-9_]+)$/;

/**
 * A line of the delivery page with its code linked: `#slug` to the piece, `[text](url)` as on the plan page, a backticked symbol and a bare word
 * shaped like one to its declaration — in one of `files` first (the places of the piece the line belongs to),
 * else the one of that name under `src/`, else a local or a property of that name near one of those places. A title names `describeTheCap` with no backticks, and a reader
 * wants to open it all the same. What resolves to nothing stays as it is written.
 */
function codeInline(text: string, plan: Plan, places: ReadonlyArray<{ file: string; line: number }>, index: SourceIndex): string {
  const files = [...new Set(places.map((p) => p.file))];
  const link = (name: string, shown: string) => {
    const bare = name.replace(/\(.*$/, '');
    const at = index.resolveUnscoped(bare, files) ?? index.resolveNear(bare, places);
    return at ? srcLink(at.file, at.line, at.column, shown) : null;
  };
  const known = new Set(plan.pieces.map((x) => x.slug));
  // The odd parts are the tokens the split keeps: a backticked symbol or a `[text](url)`.
  return text.split(/(`[^`]+`|\[[^\]]+\]\([^)\s]+\))/).map((part, i) => {
    if (i % 2 && part.startsWith('`')) {
      const code = part.slice(1, -1);
      return link(code, code) ?? `<code>${esc(code)}</code>`;
    }
    if (i % 2) return part.replace(MD_LINK, (_, shown: string, href: string) => mdLink(esc(shown), esc(href), plan));
    const prose = replaceSlugRefs(esc(part), (slug) => (known.has(slug) ? `<a class="slug" href="#piece-${slug}">#${slug}</a>` : `#${slug}`)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    // Tags hold no word shaped like a symbol but their own attributes: only the text between them is read.
    return prose.split(/(<[^>]+>)/).map((chunk) => (chunk.startsWith('<') ? chunk : chunk.replace(/[A-Za-z_$][A-Za-z0-9_$]*/g, (word) => (BARE_SYMBOL.test(word) ? link(word, word) ?? word : word)))).join('');
  }).join('');
}

/** The places a piece has under `src/`: where a symbol its lines name is looked for first, and near which a
 *  local of that name is taken. */
const filesOf = (piece: PlanPiece | undefined) => [
  ...[...(piece?.sites ?? []), ...(piece?.statics ?? [])].map((x) => ({ file: x.file, line: x.line })),
  // A place that is code now is known by its file alone.
  ...[...(piece?.built.sites ?? []), ...(piece?.built.comments ?? [])].map((line) => ({ file: /^\S+ (\S+) /.exec(line)?.[1] ?? '', line: 1 })),
].filter((x) => layout.isApp(x.file));

/** What a line of the delta is, in the reader's words: the facet says how the plan stores it, this says what it is. */
const LINE_KIND: Record<string, string> = { kind: 'piece kind', statement: 'statement', reason: 'reason', question: 'question', text: 'text', waivers: 'waiver', pointers: 'planned elsewhere', lots: 'lot', cases: 'journey case', steps: 'story step', tests: 'test to write', [REWRITTEN]: 'test rewritten as planned', [UNPLANNED]: 'beyond the plan', [NOTES]: 'note', [REPRODUCTIONS]: 'reproduction', [HELPERS]: 'reproduction', [BESIDE]: 'also changed', [IN_PERSON]: 'in person' };
const DELTA_LABEL_HELP: Record<string, string> = {
  'taken back': 'An edit withdraws a place previously marked as built.',
  'also changed': 'Review this change if an edit refers to it.',
  'not built': 'A planned place taken off: its function gained no line since, or its file got nothing from the commits.',
  file: 'A commit changed this file, and no place of the plan names it.',
  'test goes': 'A commit removed this test, and no place of the plan names it.',
  'in person': 'A commit reviewed in person changed this beyond the plan: read it in the commit\'s diff.',
  reproduction: 'The approved reproduction, or what it rests on in its file, was edited since.',
};
const commentKind = (file: string, removes: boolean) => (removes ? 'test goes' : layout.isTest(file) ? 'test changes' : file.endsWith('.sql') ? 'migration' : /\.(?:md|html)$/.test(file) ? 'doc' : 'code');

/** Link the hash in a delta line to the diff for its file. */
function commitChangeHtml(text: string, f: string, plan: Plan, draw: (t: string) => string): string {
  const m = /^(.* by )([0-9a-f]{8})\b(.*)$/.exec(text);
  const c = m ? plan.commits.find((x) => x.sha.startsWith(m[2])) : undefined;
  if (!m || !c) return draw(text);
  return `${draw(m[1])}<a class="csha" href="${commitFileHref(c, f)}" title="${esc(f)}: open what the commit changed in it in VS Code — in a terminal: git show ${m[2]} -- ${esc(f)}"><code>${m[2]}</code></a>${draw(m[3])}`;
}

/**
 * One unit's differences from the approved plan, as rows. `+` is in the plan now and was not approved; `−` was
 * approved and is no longer in the plan; a `−` and a `+` at the same place are one rewording, drawn `was` then
 * `now`. Each row opens with what the line is (`code`: a place the feature changes; `test to write`, `test
 * written`, `test changes`, `test goes`; `statement`, `reason`; `file`, a file a commit changed that no place
 * of the plan names). The commit a line names opens what it changed in the line's file. A line the plan still holds is drawn from its place: the file
 * and line as a link, the function, the clause's symbols. A line that is gone is its text.
 */
function deltaLinesHtml(lines: DeltaLine[], d: Pick<UnitDelta, 'kind' | 'name'>, plan: Plan, index: SourceIndex, moved = false, placeRefs?: ReadonlyMap<DeltaLine, string>): string {
  const piece = d.kind === 'piece' ? plan.pieces.find((x) => `#${x.slug}` === d.name) : undefined;
  const inline = (t: string) => codeInline(t, plan, filesOf(piece), index);
  const file = (f: string) => (existsSync(join(ROOT, f)) ? srcLink(f, 1, 1, basename(f), ` title="${esc(f)}"`) : esc(f));
  const fn = (f: string, name: string) => {
    const at = functionPlace(index, f, name);
    return at ? srcLink(at.file, at.line, at.column, name) : `<code>${esc(name)}</code>`;
  };
  const tag = (change: string) => (change === 'added' ? ' <span class="badge">new function</span>' : change === 'removed' ? ' <span class="badge">deleted</span>' : '');
  interface Row { sign: '+' | '−'; kind: string; html: string; at: string }
  const row = (facet: string, line: string, sign: Row['sign']): Row => {
    const site = /^(changed|added|removed|evidence) (\S+) in (\S+) — (.*)$/.exec(facet === 'sites' ? line : '');
    if (site) {
      const x = sign === '+' ? piece?.sites.find((o) => siteLineOf(o) === line) : undefined;
      // A place that was built and that its edit takes back: the code no longer does what the clause says.
      const back = sign === '−' && (piece?.takenBack.sites.includes(line) ?? false);
      return { sign, kind: back ? 'taken back' : 'code', at: `sites ${site[2]} ${site[3]}`, html: `${x ? placeLink(x.file, x.line, x.column) : file(site[2])} in ${fn(site[2], site[3])}${tag(site[1])} — ${inline(site[4])}` };
    }
    const comment = /^(changes|removes) (\S+) — (.*)$/.exec(facet === 'comments' ? line : '');
    if (comment) {
      const xs = sign === '+' ? (piece?.statics ?? []).filter((o) => `${o.removes ? 'removes' : 'changes'} ${o.file} — ${o.text}` === line) : [];
      const where = xs.length ? xs.map((x) => `${placeLink(x.file, x.line, x.column)}${x.on ? ` <small>${inline(x.on.replace(/^(?:it|test|describe) /, ''))}</small>` : ''}`).join(' · ') : file(comment[2]);
      const back = sign === '−' && (piece?.takenBack.comments.includes(line) ?? false);
      return { sign, kind: back ? 'taken back' : commentKind(comment[2], comment[1] === 'removes'), at: `comments ${comment[2]}`, html: `${where} — ${inline(comment[3])}` };
    }
    const test = /^(narrative|server|unit) (\S+) — (.*)$/.exec(facet === 'tests' || facet === REWRITTEN ? line : '');
    if (test) {
      const t = sign === '+' ? piece?.todos.find((o) => `${o.tier} ${o.file} — ${o.title}${o.rule ? ` [${o.rule}]` : ''}` === line) : undefined;
      return { sign, kind: t?.written ? 'test written' : 'test to write', at: `tests ${test[2]}`, html: `${t ? placeLink(t.file, t.line, t.column) : file(test[2])} <small>${test[1]}</small> — ${inline(test[3])}` };
    }
    // A reproduction as written: its body as approved, and its body now when it was edited since.
    const reproduced = /^(\S+) — (.*) ⇒ (\S+)$/.exec(facet === REPRODUCTIONS ? line : '');
    if (reproduced) {
      const t = piece?.todos.find((o) => reproductionKeyOf(o) === `${reproduced[1]} — ${reproduced[2]}`);
      return { sign, kind: 'reproduction', at: `${REPRODUCTIONS} ${reproduced[1]} ${reproduced[2]}`, html: `${t ? placeLink(t.file, t.line, t.column) : file(reproduced[1])} — ${inline(reproduced[2])} <small>its body ${sign === '+' ? 'as it stands' : 'as approved'}: <code>${esc(reproduced[3])}</code></small>` };
    }
    // What a reproduction rests on in its own file, drawn the same way: the helper as approved, and as it stands.
    const helped = /^(\S+) — (.*) ⇒ (\S+) ⇒ (\S+)$/.exec(facet === HELPERS ? line : '');
    if (helped) {
      const t = piece?.todos.find((o) => reproductionKeyOf(o) === `${helped[1]} — ${helped[2]}`);
      return { sign, kind: 'reproduction', at: `${HELPERS} ${helped[1]} ${helped[2]} ${helped[3]}`, html: `${t ? placeLink(t.file, t.line, t.column) : file(helped[1])} — ${inline(helped[2])} <small>${fn(helped[1], helped[3])}, which it rests on, ${sign === '+' ? 'as it stands' : 'as approved'}: <code>${esc(helped[4])}</code></small>` };
    }
    // What a commit did and the plan did not say — a test it deleted, a file of the product it changed — and a
    // planned place it took off and wrote nothing at.
    // What a lot changed at no place of the plan, in a file the plan names: a function, or lines of a file
    // with none. Listed, and asked about only when an edit names it.
    const beside = /^(function|lines) (\S+) (?:in (\S+) )?— (.*)$/.exec(facet === BESIDE ? line : '');
    if (beside) return { sign, kind: 'also changed', at: `${BESIDE} ${line}`, html: `${file(beside[2])}${beside[3] ? ` in ${fn(beside[2], beside[3])}` : ''} — ${inline(beside[4])}` };
    // What a commit reviewed in person changed beyond the plan: read in its diff, answered once for the commit.
    const glanced = /^(file|test) (\S+) — (.*)$/.exec(facet === IN_PERSON ? line : '');
    if (glanced) return { sign, kind: 'in person', at: `${IN_PERSON} ${line}`, html: `${file(glanced[2])} — ${commitChangeHtml(glanced[3], glanced[2], plan, esc)}` };
    const beyond = /^(file|test|place) (\S+) — (.*)$/.exec(facet === UNPLANNED ? line : '');
    if (beyond) return { sign, kind: beyond[1] === 'test' ? 'test goes' : beyond[1] === 'place' ? 'not built' : 'file', at: `${UNPLANNED} ${line}`, html: `${file(beyond[2])} — ${commitChangeHtml(beyond[3], beyond[2], plan, inline)}` };
    return { sign, kind: LINE_KIND[facet] ?? facet, at: facet, html: inline(line) };
  };
  const rows = lines.map((line) => {
    const rendered = row(line.facet, line.text, line.sign);
    return { ...rendered, html: placeRefs?.get(line) ?? rendered.html };
  });
  const draw = (r: Row, cls: string, sign: string) => {
    const help = DELTA_LABEL_HELP[r.kind];
    return `<div class="dl ${cls}"><span class="sign">${sign}</span><span class="facet"${help ? ` title="${esc(help)}"` : ''}>${esc(r.kind)}</span><span>${r.html}</span></div>`;
  };
  const drawn = new Set<Row>();
  return rows.map((r) => {
    if (drawn.has(r)) return '';
    const here = rows.filter((o) => o.at === r.at);
    // One line out and one line in at the same place: the place was reworded.
    if (here.length === 2 && here[0].sign !== here[1].sign) {
      const was = here.find((o) => o.sign === '−')!;
      const now = here.find((o) => o.sign === '+')!;
      drawn.add(was).add(now);
      return `${draw(was, 'rem', 'was')}${draw(now, 'add', 'now')}`;
    }
    return moved ? draw(r, 'moved', '→') : draw(r, r.sign === '+' ? 'add' : 'rem', r.sign);
  }).join('');
}

/** A pending place whose stable identity and promised behavior survived a source relocation. */
function relocationsHtml(piece: PlanPiece, plan: Plan): string {
  const moved = plan.relocations.filter((r) => r.piece === `#${piece.slug}`);
  if (moved.length === 0) return '';
  return `<div class="pbox relocations"><b>Pending work relocated, unchanged</b> — nothing to approve.${moved.map((r) => {
    const before = builtPlaceOf(r.before)!;
    const site = piece.sites.find((s) => s.place === r.place)!;
    return `<p><code>${esc(before.file)} · ${esc(before.fn)}</code> → ${placeLink(site.file, site.line, site.column)} <code>in ${esc(site.fn)}</code></p>`;
  }).join('')}</div>`;
}

/** What moved between pieces unchanged: listed once, with no approval requested. */
function movesHtml(plan: Plan, index: SourceIndex): string {
  if (plan.moves.length === 0) return '';
  const lot = (name: string) => {
    const n = (plan.doc?.lots ?? []).findIndex((l) => l.pieces.includes(name.slice(1)));
    return n < 0 ? '' : ` <small>lot ${n + 1}</small>`;
  };
  const chip = (name: string) => `<a class="slug" href="#piece-${name.slice(1)}">${esc(name)}</a>${lot(name)}`;
  const row = (m: PlanMove) => `<div class="moverow"><div class="route">${chip(m.from)} → ${chip(m.to)}</div>${deltaLinesHtml([{ facet: m.facet, sign: '+', text: m.text }], { kind: 'piece', name: m.to }, plan, index, true)}</div>`;
  return `<details class="pbox moves"><summary><b>${plural(plan.moves.length, 'thing')} moved between pieces, unchanged</b> — the same is planned, by another piece: nothing to answer</summary>${plan.moves.map(row).join('')}</details>`;
}

/** The legend of the delta's rows. */

/** Where one item is answered: its buttons, and the place its answer is drawn in by the page's script
 *  (`review-answers.ts`). */
function verdictHtml(item: ReviewItem): string {
  const [yes, no, ask] = item.kind === 'question' ? ['Yes, as proposed', 'Answer…', 'Your answer'] : item.kind === 'glance' ? ['Glanced, fine', 'Not this…', 'What should change'] : ['Approve', 'Not this…', 'What should change'];
  return `<div class="verdict" data-key="${item.key}" data-unit="${esc(item.unit)}" data-what="${esc(item.what)}" data-state="">`
    + `<button type="button" data-act="approve">${yes}</button><button type="button" data-act="open">${no}</button>`
    + `<span class="vstate"></span><span class="vhint" hidden>open this page through <code>npm run comprehension</code> to answer here</span>`
    + `<span class="vform" hidden><textarea rows="2" placeholder="${ask}"></textarea><button type="button" data-act="send">Send</button></span></div>`;
}

/** A question that stands in `plan.md`, with the reviewer's answer under it. */
const askHtml = (item: ReviewItem, text: string, id: string, commits = '') => `<div class="edit" id="${id}" tabindex="-1"><p class="ask"><span class="askmark">to confirm</span> ${text}</p>${commits}${verdictHtml(item)}</div>`;

const PLAN_WORDING = new Set(['statement', 'reason', 'text']);

/** Plan prose uses the same paragraph/list rendering for ordinary revisions and complete split scopes. */
function planProseHtml(texts: string[], inline: (text: string) => string): string {
  let html = '';
  let items: string[] = [];
  const flush = () => { if (items.length) { html += `<ul>${items.map((t) => `<li>${t}</li>`).join('')}</ul>`; items = []; } };
  for (const text of texts) {
    if (text.startsWith('- ')) items.push(inline(text.slice(2)));
    else { flush(); html += `<p>${inline(text)}</p>`; }
  }
  flush();
  return html;
}

/** Written plan updates are prose beside their explanation, separate from annotation-level differences. */
function planUpdateHtml(lines: DeltaLine[], plan: Plan, index: SourceIndex, files: ReturnType<typeof filesOf>, split: PlanSplit | null): string {
  if (split) {
    const scope = (s: PlanSplit['approved'], label: string, approved = false) => {
      const places = filesOf(plan.pieces.find((p) => `#${p.slug}` === s.piece));
      return `<div class="split-scope${approved ? ' plan-approved' : ''}"><p class="plan-update-label">${label} — <a class="slug" href="#piece-${esc(s.piece.slice(1))}">${esc(s.piece)}</a></p>${planProseHtml([s.statement, ...s.reason], (text) => codeInline(text, plan, places, index))}</div>`;
    };
    return `<div class="plan-update split-update"><h4>Plan update</h4>${scope(split.approved, 'Previously approved', true)}<h5>Proposed split</h5>${scope(split.extracted, 'Extracted into')}${scope(split.remaining, 'Remaining in')}</div>`;
  }
  const wording = lines.filter((l) => PLAN_WORDING.has(l.facet));
  if (!wording.length) return '';
  const prose = (sign: DeltaLine['sign']) => planProseHtml(wording.filter((l) => l.sign === sign).map((l) => l.text), (text) => codeInline(text, plan, files, index));
  const before = prose('−');
  const after = prose('+');
  return `<div class="plan-update"><h4>Plan update</h4>${before ? `<div class="plan-approved"><p class="plan-update-label">${after ? 'Approved wording' : 'Removed wording'}</p>${before}</div>` : ''}${after ? `${before ? '<p class="plan-update-label">Proposed wording</p>' : ''}${after}` : ''}</div>`;
}

/** Answer a question where it is stated. Delivery decisions share the history at the end of the piece. */
function pieceAskHtml(piece: PlanPiece, plan: Plan, review?: DeliveryReview): string {
  const item = pieceQuestion(piece);
  const ask = piece.doc?.ask;
  return item && ask ? askHtml(item, `<b>${planInline(ask.question, plan)}</b> ${planInline(ask.detail, plan)}`, `ask-${piece.slug}`, review?.controls(item) ?? namedCommitsHtml(ask.commits, plan, piece.slug)) : '';
}

/**
 * What of a unit is not as approved, an edit at a time, those marked routine folded after the others: marked "changed" as a question is marked "to confirm",
 * then what moved, in bold, then why, then the lines that
 * edit comes to, then the commits it names, then the reviewer's answer. A question the unit raises is no line of it: it is drawn on the
 * piece's card. Delivery cards link to a shared history. The lines no edit names follow, and under several
 * edits they are flagged, since `--check` fails on them.
 *
 * `shown` says which lines the page already shows beside the unit, `claimed` when an edit names the line: they
 * are left out, but for the lines that are flagged.
 */
function unitDeltaHtml(d: UnitDelta, plan: Plan, index: SourceIndex, shown: (line: DeltaLine, claimed: boolean) => boolean = () => false, placeRefs?: ReadonlyMap<DeltaLine, string>, review?: DeliveryReview): string {
  const piece = plan.pieces.find((x) => `#${x.slug}` === d.name);
  const files = filesOf(piece);
  const items = editItems(d);
  const said = (c: PlanChange, routine: boolean) => `<p class="chg"><span class="askmark">${routine ? 'routine' : 'changed'}</span> ${c.what ? `<b>${codeInline(c.what, plan, files, index)}.</b> ` : ''}${codeInline(c.why, plan, files, index)} <small>${srcLink(plan.doc!.file, c.line, 1, 'plan.md')}</small></p>`;
  // The journey cases have no section: a case added or removed is explained where a `Changed:` names it.
  const unitRef = (name: string) => (name.startsWith('#') ? `<a class="slug" href="#piece-${esc(name.slice(1))}">${esc(name)}</a>` : `<a href="#unit-${anchorFor(name)}">${esc(name)}</a>`);
  const need = d.reason !== 'needed' ? ''
    : d.kind === 'journey' ? `<p class="note red">A journey case of the spec was added or removed, and no <code>Changed:</code> of plan.md names it (<code>→ affects @screen "a fragment of its title"</code>, in the section of the piece that answers for it) — <code>--check</code> fails on it.</p>`
    : `<p class="note red">Not as approved, and its section of plan.md says no <code>Changed:</code> — <code>--check</code> fails on it.</p>`;
  const elsewhere = d.explainedIn?.length ? `<p class="note">Explained, and answered, under ${d.explainedIn.map(unitRef).join(', ')}.</p>` : '';
  const drawn = d.edits.map((e, n) => {
    const own = e.lines.filter((l) => !shown(l, true));
    const renderAffected = (a: typeof e.affected[number]) => {
      const v = a.after ?? a.before!;
      const at = v.line ? { file: v.file, line: v.line, column: v.column ?? 1 } : v.fn ? functionPlace(index, v.file, v.fn) : null;
      // A journey case stands in no function, and one that went with its journey's last case in no file.
      const label = v.facet === 'cases' ? `journey case${v.file ? ` · ${v.file}` : ''}` : `${v.file}${v.fn && v.fn !== '(module)' ? ` · ${v.fn}` : ''}`;
      const location = at ? srcLink(at.file, at.line, at.column, label) : v.file ? srcLink(v.file, 1, 1, label) : esc(label);
      const unchanged = a.before && a.after && affectedBehavior(a.before) === affectedBehavior(a.after);
      const version = (x: typeof a.before) => {
        if (!x) return '<span class="note">Not planned</span>';
        const relocated = a.before && a.after && (a.before.file !== a.after.file || a.before.fn !== a.after.fn);
        return `${relocated ? `<code>${esc(x.file)}${x.fn ? ` · ${esc(x.fn)}` : ''}</code><br>` : ''}${x.piece.startsWith('@') ? `<span class="slug">${esc(x.piece)}</span>` : `<a class="slug" href="#piece-${esc(x.piece.slice(1))}">${esc(x.piece)}</a>`} · ${x.lot ? `lot ${esc(x.lot)}` : 'no delivery recorded'}${unchanged ? '' : `<br>${codeInline(affectedBehavior(x), plan, [{ file: x.file, line: x.line ?? 1 }], index)}`}`;
      };
      return `<div class="affected-item"><p><b>${location}</b> <span class="badge">${esc(a.status)}</span> <code>${esc(a.reference)}</code></p><table><tbody><tr><th scope="row">Approved</th><td>${version(a.before)}</td></tr><tr><th scope="row">Proposed</th><td>${version(a.after)}</td></tr></tbody></table>${unchanged ? `<p class="shared-behavior"><b>Planned behavior unchanged:</b> ${codeInline(affectedBehavior(v), plan, [{ file: v.file, line: v.line ?? 1 }], index)}</p>` : ''}</div>`;
    };
    const changed = e.affected.filter((a) => a.status !== 'unchanged').map(renderAffected).join('');
    const context = e.affected.filter((a) => a.status === 'unchanged');
    const affected = changed ? `<div class="affected-work"><h4>Changed work</h4>${changed}</div>` : '';
    const unchanged = context.length ? `<details class="unchanged-context"><summary>Unchanged context (${context.length})</summary>${context.map(renderAffected).join('')}</details>` : '';
    const lines = own.filter((l) => !PLAN_WORDING.has(l.facet) && !e.affected.some((a) => [a.before, a.after].some((v) => v && v.piece === d.name && v.facet === l.facet && v.text === l.text)));
    // The lines the paragraph names stand open: a test it says it added is what it asks to approve. Under
    // affected work, the lines it holds without naming them fold.
    const plines = (ls: DeltaLine[]) => (ls.length ? `<div class="plines">${deltaLinesHtml(ls, d, plan, index, false, placeRefs)}</div>` : '');
    const named = plines(lines.filter((l) => namesLine(e.change, l, piece)));
    const other = plines(lines.filter((l) => !namesLine(e.change, l, piece)));
    const marked = e.notRoutine.length ? `<p class="note red">Marked routine, and it is not: ${e.notRoutine.map(esc).join('; ')} — <code>--check</code> fails on it.</p>` : '';
    return `<div class="edit" id="${itemAnchor(items[n])}" tabindex="-1">${said(e.change, isRoutine(e))}${marked}${e.invalidSplit ? `<p class="note red">${esc(e.invalidSplit)}</p>` : ''}${planUpdateHtml(own, plan, index, files, e.split)}${affected}${e.invalidAffects.map((problem) => `<p class="note red">${esc(problem)}</p>`).join('')}${named}${e.affected.length && other ? `<details><summary>Additional changes</summary>${other}</details>` : other}${unchanged}${review?.controls(items[n]) ?? namedCommitsHtml(e.change.commits, plan, piece?.slug ?? null)}${verdictHtml(items[n])}</div>`;
  });
  // What the reviewer reads stands open; what their approval covers is folded under it.
  const routine = drawn.filter((_, n) => isRoutine(d.edits[n]));
  const edits = `${drawn.filter((_, n) => !isRoutine(d.edits[n])).join('')}${routine.length ? `<details class="pfold routine"><summary><b>${plural(routine.length, 'routine change')}</b> <span>covered by your approval</span></summary>${routine.join('')}</details>` : ''}`;
  // A commit reviewed in person: its lines beyond the plan under it, its diff, one answer.
  const glances = glanceItems(plan).filter((item) => item.unit === d.name).map((item) => {
    const commit = plan.commits.find((c) => item.what.includes(c.sha.slice(0, 8)))!;
    const by = ` by ${commit.sha.slice(0, 8)}`;
    const own = d.unclaimed.filter((l) => l.facet === IN_PERSON && l.text.endsWith(by) && !(review && shown(l, true)));
    return `<div class="edit" id="${itemAnchor(item)}" tabindex="-1"><p class="chg"><span class="askmark">in person</span> <b>${esc(item.what)}.</b> ${esc(item.why)} — you approved this refactoring with the plan, which did not list every file it touches: the diff is the one place to see them, and there is no decision in it.</p>${own.length ? `<div class="plines">${deltaLinesHtml(own, d, plan, index)}</div>` : ''}${review?.controls(item) ?? namedCommitsHtml([commit.sha], plan, piece?.slug ?? null)}${verdictHtml(item)}</div>`;
  }).join('');
  // A note is drawn with its piece, as a note: it is no line to answer.
  // Nor is a test rewritten as planned: the piece's tests list it.
  const unclaimed = d.unclaimed.filter((l) => !isOwnNotice(l.facet) && l.facet !== IN_PERSON && l.facet !== REWRITTEN);
  // A line no edit has to name is listed with no flag: what the lot changed at no place of the plan.
  const owed = d.edits.length > 1 && unclaimed.some((l) => !asksNoEdit(l.facet));
  const lines = owed ? unclaimed : unclaimed.filter((l) => !shown(l, false));
  const loose = lines.length ? `${owed ? '<p class="note red">Lines no edit names:</p>' : ''}<div class="plines">${deltaLinesHtml(lines, d, plan, index, false, placeRefs)}</div>` : '';
  return `${need}${elsewhere}${edits}${glances}${loose}`;
}

/** The plan is approved, and the tasks stage has written a delivery the approval does not hold yet. While it does
 *  not, the delivery is no line of the delta (`diffSnapshots`): a delivery that edits nothing of the plan still
 *  waits for its approval. */
const deliveryToApprove = (plan: Plan) => plan.approved !== null && !plan.implementing && (plan.doc?.lots.length ?? 0) > 0;

/** Where an item is drawn on the delivery page: an edit and a glance by their key, a question where it stands. */
const itemAnchor = (item: ReviewItem) => (item.kind !== 'question' ? `edit-${item.key}` : item.unit.startsWith('#') ? `ask-${item.unit.slice(1)}` : `ask-rule-${item.unit.replace('no test for ', '')}`);

/** What there is to read, on top of the delivery page: each item to review as a link to where it is answered,
 *  with where its answer stands, then the routine edits, folded. */
function reviewListHtml(plan: Plan): string {
  // A piece is linked to its card, any other unit to the item itself.
  const unit = (i: ReviewItem) => (i.unit.startsWith('#') ? `<a class="slug" href="#piece-${esc(i.unit.slice(1))}">${esc(i.unit)}</a>` : `<a href="#${itemAnchor(i)}">${esc(i.unit)}</a>`);
  const row = (i: ReviewItem) => `<div class="rrow"><span class="mark" data-answer="${i.key}" data-none="${i.routine ? 'covered' : 'to answer'}" data-at="#${itemAnchor(i)}"></span>${unit(i)}<a class="rwhat" href="#${itemAnchor(i)}">${clauseInline(i.what)}</a></div>`;
  const items = reviewItems(plan);
  const [read, routine] = [items.filter((i) => !i.routine), items.filter((i) => i.routine)];
  return `${read.length ? `<h3>To review — ${read.length}</h3><div class="pbox">${read.map(row).join('')}</div>` : ''}${routine.length ? `<h3>Routine — ${routine.length}</h3><details class="pfold routine"><summary><b>${plural(routine.length, 'routine change')}</b> <span>covered by your approval: tests, docs and wording, nothing the product does</span></summary>${routine.map(row).join('')}</details>` : ''}`;
}

/** Where the review stands, and the one button that approves the plan once every item is approved: both drawn by
 *  the page's script, from the items named here. A question answered "Yes, as proposed" is approved: the approval
 *  writes it into `plan.md` itself (`writeAcceptedAnswers`). Present while there is something to answer, for a
 *  plan never approved, and for a delivery not approved yet. */
function reviewBarHtml(plan: Plan): string {
  const all = reviewItems(plan);
  const items = all.filter((i) => !i.routine);
  const routine = all.filter((i) => i.routine);
  const delivery = deliveryToApprove(plan);
  if (all.length === 0 && plan.approved !== null && !delivery) return '';
  const asks = items.some((i) => i.kind === 'question');
  const approves = delivery ? 'delivery' : 'plan';
  // Why the button is off, beside it and only while it is.
  const waits = [...(items.length ? [items.length === 1 ? 'the item is approved' : `all ${items.length} items are approved`] : []), ...(routine.length ? ['no routine change is refused'] : [])];
  const standing = items.length === 0 ? `<b>Nothing to answer.</b>${delivery ? ' The delivery is not approved yet.' : ''} `
    : `<b>${plural(items.length, 'item')} to answer</b> — <span id="review-count"></span>. <a id="review-next" hidden>Go to the next one ↓</a> `;
  const covered = routine.length ? `<b>${plural(routine.length, 'routine change')}</b> need${routine.length === 1 ? 's' : ''} no answer: your approval covers ${routine.length === 1 ? 'it' : 'them'}, and you can refuse any. ` : '';
  const confirms = asks ? ` Approving the ${approves} writes each question answered “Yes, as proposed” into <code>plan.md</code>, as a <code>Confirmed:</code> paragraph. Any other answer goes to the agent, which updates <code>plan.md</code> before you can approve.` : '';
  const where = all.length === 0 ? '' : `<details class="pfold"><summary>What happens to your answers</summary><p>They are saved in <code>${esc(featureFolder(plan.feature))}/${FEEDBACK_FILE}</code>. Tell the agent when you are done: it reads them with <code>npm run map -- feedback ${esc(plan.feature)}</code>.${confirms}</p></details>`;
  return `<div class="pbox review" id="review-bar" data-keys="${items.map((i) => i.key).join(' ')}" data-routine="${routine.map((i) => i.key).join(' ')}"><div>${standing}${covered}</div>`
    + `<div class="approve"><button type="button" id="approve-plan" disabled>Approve the ${approves}</button> <small id="review-blocked">${waits.length ? `Available once ${waits.join(' and ')}.` : ''}</small><span id="approve-state"></span></div>${where}</div>`;
}

// ── What is built ──

/** A piece's notes: what it was built with that no line of the plan says, for whoever reads the code or builds
 *  on it. Read, never answered; one written since the approval is marked. */
function notesHtml(piece: PlanPiece, plan: Plan, inline: (text: string) => string): string {
  const fresh = new Set((plan.delta ?? []).filter((d) => d.name === `#${piece.slug}`).flatMap((d) => d.facets.filter((f) => f.facet === NOTES).flatMap((f) => f.added)));
  return (piece.doc?.notes ?? []).map((n) => `<p class="built-note"><span class="notemark">note</span> ${n.what ? `<b>${inline(n.what)}.</b> ` : ''}${inline(n.detail)}${fresh.has(n.text) ? ' <span class="badge">since approval</span>' : ''} <small>${srcLink(plan.doc!.file, n.line, 1, 'plan.md')}</small></p>`).join('');
}

/** The tests a commit of the piece deleted or changed as a comment of the plan said: the titles that comment
 *  stood on. The approval holds the comment's words, git the test it stood on. */
const builtTitles = (piece: PlanPiece, file: string, removes: boolean, text: string) => piece.commits.flatMap((c) => c.planned).filter((x) => x.file === file && x.removes === removes && x.text === text).map((x) => x.title);

/** Where a piece stands: nothing of it started, some of it code, or all of it — no place and no test left. */
function pieceState(piece: PlanPiece): { left: number; toWrite: number; built: number; started: boolean; done: boolean } {
  const left = piece.sites.length + piece.statics.length;
  const toWrite = piece.todos.filter(isOpenTest).length;
  // Evidence that went was no place to build: it started the piece, and is no place of it.
  const built = piece.built.sites.filter(isBuiltPlace).length + piece.built.comments.length;
  const started = built + piece.built.sites.length + piece.todos.filter((t) => t.written).length + piece.commits.length > 0;
  return { left, toWrite, built, started, done: started && left + toWrite === 0 };
}

/**
 * What the approval held of a piece and is code now, a row a line: the file and the function where the change
 * stands today, then the clause as approved, the commits of the piece that changed that function and, from
 * `steps`, the declared steps the place is linked to. A comment on a test is read in the piece's tests, beside
 * the other tests, and is left out when `tests` is false.
 */
function builtPlaceRows(piece: PlanPiece, plan: Plan, index: SourceIndex, lineCommits: LineCommits, tests = true, steps?: PlaceSteps, review?: DeliveryReview): PlaceRow[] {
  const inline = (t: string) => codeInline(t, plan, filesOf(piece), index);
  const row = (mark: string, where: string, clause: string, declaration = '', place?: string) => {
    const told = steps?.of(place);
    return `<div class="pline built"${declaration}><span class="mark done">${mark}</span><span class="where">${where}</span><span class="clause">${clause}${told?.chips ?? ''}</span></div>${told?.rows ?? ''}`;
  };
  const rows: PlaceRow[] = [];
  for (const line of piece.built.sites) {
    const m = builtPlaceOf(line);
    if (!m) continue;
    const at = markOf(piece, line) ?? functionPlace(index, m.file, m.fn);
    const place = Object.keys(piece.ids).find((id) => piece.ids[id] === line);
    const anchor = changeRow({ feature: plan.feature, slug: piece.slug, place });
    rows.push({ file: at?.file ?? m.file, fn: m.fn, html: (member) => row('built', `${artifactLink(m.fn, at, member)}${m.change === 'added' ? ' <span class="badge">new function</span>' : ''}`, `${inline(m.clause)}${builtCommitsHtml({ ...m, line }, piece, plan, index, lineCommits, review)}`, (m.change === 'added' ? declarationRow(m.file, m.fn) : '') + anchor, place) });
  }
  for (const line of piece.built.comments) {
    const m = /^(changes|removes) (\S+) — (.*)$/.exec(line);
    if (!m) continue;
    const onTest = layout.isTest(m[2]);
    if (onTest && !tests) continue;
    const titles = onTest ? builtTitles(piece, m[2], m[1] === 'removes', m[3]) : [];
    // The place a comment named opens where its `built` call stands, in the function the call is in.
    const at = markOf(piece, line);
    const label = at?.fn ?? (titles.join(' · ') || (m[1] === 'removes' ? 'Deleted content' : 'File content'));
    rows.push({ file: at?.file ?? m[2], fn: at?.fn, html: (member) => row(m[1] === 'removes' ? 'deleted' : onTest ? 'changed' : 'built', artifactLink(label, at ?? null, member), inline(m[3]) + (review?.row([{ facet: 'comments', text: line }], label) ?? ''), at ? changeRow({ feature: plan.feature, slug: piece.slug, place: at.place }) : '', at?.place) });
  }
  return rows;
}

/** A commit's subject, short: its `[TAG]` taken off, cut at the first dash and at 16 words. */
function subjectHead(subject: string): string {
  const w = subject.replace(/^\[[A-Z]+\]\s*/, '').split(' — ')[0].split(/\s+/);
  return w.length > 16 ? `${w.slice(0, 16).join(' ')} …` : w.join(' ');
}

type DeliveryReview = ReturnType<typeof pieceReview>;

/** Cross-links are presentation only. The answer keys, declared claims and diff scopes stay fixed. */
function pieceReview(piece: PlanPiece, plan: Plan, delta?: UnitDelta) {
  const { decisions, history, lines, related } = deliveryDecisions(plan, piece, delta);
  const number = (c: PieceCommit) => history.findIndex((h) => h.sha === c.sha) + 1;
  const commitId = (c: PieceCommit) => `commit-${piece.slug}-${c.sha}`;
  const short = (item: ReviewItem) => {
    if (item.kind === 'glance') return `Review commit ${item.what.match(/[a-f0-9]{8}/)?.[0] ?? ''} in person`;
    const words = item.what.split(/\s+/);
    return words.length > 20 ? words.slice(0, 20).join(' ') + '…' : item.what;
  };
  const origins = new Map<string, string[]>();
  const traced = new Map<string, Set<string>>();
  let seq = 0;
  function row(rows: Pick<DeltaLine, 'facet' | 'text'>[], label: string, evidence: PieceCommit[] = [], anchor?: string) {
    return related(rows, evidence).map(({ item, inferred }) => {
      const qualifier = inferred ? ' (inferred)' : '';
      const id = `origin-${piece.slug}-${++seq}`;
      const back = `<a href="#${anchor ?? id}">${esc(label)}${qualifier}</a>`;
      origins.set(item.key, [...(origins.get(item.key) ?? []), back]);
      // A file appearing in a commit alone does not establish which row the decision concerns.
      for (const c of evidence) {
        const key = `${c.sha}:${item.key}`;
        if (!traced.has(key)) traced.set(key, new Set());
        traced.get(key)!.add(`<a href="#${id}" title="${esc(label)}">${esc(label.length > 48 ? label.slice(0, 48).replace(/\s+\S*$/, '') + '…' : label)}${qualifier}</a>`);
      }
      return `<span class="row-decision"><a class="decision-link" id="${id}" data-origin="${esc(label)}${qualifier}" href="#${itemAnchor(item)}" title="${esc(item.what)}">↳ ${esc(short(item))}${qualifier}</a> <span class="decision-state" data-answer="${item.key}" data-none="${item.routine ? 'covered' : 'to answer'}" data-at="#${itemAnchor(item)}"></span></span>`;
    }).join('');
  }
  function controls(item: ReviewItem) {
    const decision = decisions.find((d) => d.item.key === item.key);
    if (!decision) return '';
    const { commits, unresolved } = decision;
    const refs = origins.get(item.key) ?? [];
    const back = `<a class="back-to-row" hidden></a>${refs.length ? `<details class="related-rows"><summary>Related rows (${refs.length})</summary><ul>${refs.map((ref) => `<li>${ref}</li>`).join('')}</ul></details>` : ''}`;
    const flags = unresolved.map((hash) => `<span class="flag">Unknown or ambiguous commit ${esc(hash)}</span>`).join('');
    if (!commits.length) return back + flags;
    const numbers = commits.map((c) => `#${number(c)}`).join(', ');
    const button = `<button type="button" class="show-history" data-highlight-commits="${commits.map(commitId).join(' ')}" data-label="${esc(short(item))}" aria-controls="history-${piece.slug}">Highlight in history · ${numbers}</button>`;
    return `${back}<div class="diff-actions">${flags}${commitBlocksHtml(commits, plan, piece.slug, 'decision')}${button}</div>`;
  }
  function historyHtml() {
    if (!history.length) return '';
    const parts = commitParts(piece.commits, plan, piece.slug, 'piece');
    const diff = parts.length === 1 ? parts[0].content : '';
    const renderRow = (c: PieceCommit) => {
      const links = decisions.filter((d) => d.commits.some((named) => named.sha === c.sha)).map(({ item }) => {
        const evidence = traced.get(`${c.sha}:${item.key}`);
        const targets = evidence ? ` <small>Related rows · ${[...evidence].join(' · ')}</small>` : '';
        return `<span><a class="decision-link" id="from-${commitId(c)}-${item.key}" data-origin="commit #${number(c)}" href="#${itemAnchor(item)}" title="${esc(item.what)}">↳ ${esc(short(item))}</a>${targets}</span>`;
      });
      const external = !piece.commits.some((own) => own.sha === c.sha);
      return commitRowHtml(c, plan, piece.slug, { id: commitId(c), number: number(c), external, links });
    };
    // A cited commit from another piece keeps its chronological position outside the diff groups.
    // It may interrupt a safe group without changing the group's diff or adding a new part.
    const membership = new Map(parts.flatMap((part) => part.block.commits.map((c) => [c.sha, part] as const)));
    const rows: string[] = [];
    for (let i = 0; i < history.length;) {
      const part = membership.get(history[i].sha);
      if (parts.length === 1 || !part) {
        rows.push(renderRow(history[i++]));
        continue;
      }
      const first = part.block.commits[0].sha === history[i].sha;
      const label = `Part ${parts.indexOf(part) + 1} of ${parts.length}`;
      const heading = first ? part.content : `${label} · continued`;
      if (first) rows.push(part.explanation);
      rows.push(`<div class="history-group" role="group" aria-label="${label}"><h4>${heading}</h4>`);
      do { rows.push(renderRow(history[i++])); } while (i < history.length && membership.get(history[i].sha) === part);
      rows.push('</div>');
    }
    return `<div class="commits piece-history" id="history-${piece.slug}" tabindex="-1" role="region" aria-label="Commit history for ${piece.slug}">
      <div class="history-head"><h3>Commit history</h3>${diff}</div>
      <p class="history-selection" hidden><span role="status"></span> · <a>Back to decision</a></p>${rows.join('')}</div>`;
  }
  const pending = decisions.length ? `<a class="piece-pending" data-decisions="${decisions.map(({ item }) => item.key).join(' ')}" href="#${itemAnchor(decisions[0].item)}">${plural(decisions.length, 'decision')}</a>` : '';
  return { row, controls, historyHtml, pending, lines, number, commitId };
}

/** Commits in blocks that each read as one diff (`commitBlocks`), oldest first; a block of several commits opens
 *  as that diff: the `commits` route of the plan-review-links extension, each file from before the block to what
 *  it left. The commits are one block, unless another commit changed one of their files between two of them:
 *  the list then says which commit, and which file, before the block that follows. `home` is the piece they are
 *  listed for, the title of the diff with the feature. */
function commitBlocksHtml(commits: PieceCommit[], plan: Plan, home: string | null, scope?: 'decision'): string {
  return commitParts(commits, plan, home, scope).map((part) => part.explanation + part.content).join('');
}

/** Keep the boundary explanation and link attached to the exact commits they describe. */
function commitParts(commits: PieceCommit[], plan: Plan, home: string | null, scope?: 'piece' | 'decision') {
  const blocks = commitBlocks(commits, plan.history);
  const shaLink = (sha: string) => `<a class="csha" href="vscode://local.plan-review-links/commit?sha=${sha}" title="Open the commit in VS Code — in a terminal: git show ${sha.slice(0, 8)}"><code>${sha.slice(0, 8)}</code></a>`;
  const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
  const parted = (block: CommitBlock) => {
    const others = block.after.map((touch) => {
      const pieces = commitsNamed(plan.commits, touch.sha)[0]?.pieces ?? [];
      return `${shaLink(touch.sha)}${pieces.length ? ` <small>of ${pieces.map((x) => `#${esc(x)}`).join(' ')}</small>` : ''} changed ${list(touch.files.map((f) => `<code title="${esc(f)}">${esc(basename(f))}</code>`))}`;
    });
    return `<p class="cpart">Not one diff with the commits above: between them, ${others.join('; ')}.</p>`;
  };
  const title = encodeURIComponent(home === null ? plan.feature : `${plan.feature}#${home}`);
  return blocks.map((block, n) => {
    const explanation = n > 0 ? parted(block) : '';
    const shas = block.commits.map((c) => c.sha.slice(0, 12)).join(',');
    const first = block.commits[0].sha.slice(0, 8);
    const last = block.commits[block.commits.length - 1].sha.slice(0, 8);
    if (scope) {
      const count = block.commits.length;
      const link = count === 1 ? `commit?sha=${block.commits[0].sha}` : `commits?shas=${shas}&amp;title=${title}`;
      const label = count === 1 ? `View commit ${first}` : `View ${scope === 'piece' && blocks.length === 1 ? 'all ' : ''}${count} commits as one diff`;
      const part = blocks.length > 1 ? `Part ${n + 1} of ${blocks.length} · ` : '';
      return { block, explanation, content: `<a class="csum" href="vscode://local.plan-review-links/${link}">${part}${label}</a>` };
    }
    const whole = blocks.length === 1 ? `The ${block.commits.length} commits` : `These ${block.commits.length} commits`;
    const open = block.commits.length < 2 ? ''
      : `<p class="cblock"><a class="csum" href="vscode://local.plan-review-links/commits?shas=${shas}&amp;title=${title}" title="Open in VS Code what these commits come to, each file once: from before the first of them that changed it to what the last left. No other commit changed these files between them — in a terminal, a file at a time: git diff ${first}^ ${last} -- &lt;file&gt;">${whole} as one diff</a></p>`;
    return { block, explanation, content: open + block.commits.map((c) => commitRowHtml(c, plan, home)).join('') };
  });
}

/** What `c` changed in `file`, opened in the editor at the first line it changed: the `commit` route of the
 *  plan-review-links extension, scoped by `file`. */
function commitFileHref(c: PieceCommit, file: string, line: number | null = c.files.find((x) => x.file === file)?.line ?? null): string {
  return `vscode://local.plan-review-links/commit?sha=${c.sha}&amp;file=${encodeURIComponent(file)}${line === null ? '' : `&amp;line=${line}`}`;
}

/** One commit: its hash, which opens it in the editor with every file it changed in one diff (the `commit`
 *  route of the plan-review-links extension, which finds the commit in the open workspace), its subject, the
 *  pieces it names beside `home`, the piece it is listed for, and its files. */
function commitRowHtml(c: PieceCommit, plan: Plan, home: string | null, entry?: { id: string; number: number; external: boolean; links: string[] }): string {
  const named = filesNamed(plan.snapshot);
  const product = (f: string) => layout.isProduct(f);
  const short = c.sha.slice(0, 8);
  const fileLink = (x: PieceCommit['files'][number]) => `<a class="src" href="${commitFileHref(c, x.file)}" title="${esc(x.file)}: open what the commit changed in it in VS Code — in a terminal: git show ${short} -- ${esc(x.file)}">${x.line === null ? `<s>${esc(basename(x.file))}</s>` : `${esc(basename(x.file))}:${x.line}`}</a>`;
  const fileHtml = (x: PieceCommit['files'][number]) => `<span class="cfile">${fileLink(x)} <small>+${x.added} −${x.removed}${product(x.file) && !named.has(x.file) ? ' · File outside the plan' : ''}</small></span>`;
  const files = [...c.files].sort((a, b) => Number(product(b.file)) - Number(product(a.file)));
  const list = files.map(fileHtml).join('');
  const others = c.pieces.filter((x) => x !== home);
  const id = entry ? ` id="${entry.id}" data-number="${entry.number}"` : '';
  const position = entry ? `<span class="commit-number">#${entry.number}</span> ` : '';
  const related = entry ? `<span class="highlight-label" hidden>Highlighted</span>${entry.external ? '<span class="badge">Referenced only · outside piece diff</span>' : ''}${entry.links.length ? `<span class="commit-decisions">${entry.links.join(' ')}</span>` : ''}` : '';
  return `<div class="crow"${id}><a class="csha" href="vscode://local.plan-review-links/commit?sha=${c.sha}" title="Open the commit in VS Code, every file it changed in one diff — in a terminal: git show ${short}">${position}<code>${short}</code></a><span>${esc(subjectHead(c.subject))}${others.length ? ` <small>${home !== null && c.pieces.includes(home) ? 'also' : 'a commit of'} ${others.map((x) => `#${esc(x)}`).join(' ')}</small>` : ''}${c.sinceApproval ? ' <span class="badge">since approval</span>' : ''}${related}</span>`
    + `${files.length > 8 ? `<details class="cfiles"><summary>${plural(files.length, 'file')}</summary>${list}</details>` : `<div class="cfiles">${list}</div>`}</div>`;
}

/** The commits a paragraph names, under it: what was built as it says. They stand in blocks, oldest first, as a
 *  piece's do (`commitBlocksHtml`), whatever order the paragraph names them in. A hash no commit of the feature
 *  has, or that several open with, says so after them; `--check` fails on it. */
function namedCommitsHtml(hashes: string[], plan: Plan, home: string | null): string {
  if (hashes.length === 0) return '';
  const found = hashes.map((hash) => ({ hash, commits: commitsNamed(plan.commits, hash) }));
  const named = new Set(found.filter((x) => x.commits.length === 1).map((x) => x.commits[0].sha));
  const commits = plan.commits.filter((c) => named.has(c.sha));
  const flags = found.filter((x) => x.commits.length !== 1).map(({ hash, commits: all }) =>
    `<div class="crow"><code>${esc(hash.slice(0, 8))}</code><span class="flag">${all.length === 0 ? 'no commit of the feature has this hash' : `${all.length} commits of the feature open with this hash`}</span></div>`);
  return `<div class="commits named">${commits.length ? commitBlocksHtml(commits, plan, home) : ''}${flags.join('')}</div>`;
}

/** The heading and rows of one kind of test, with how many are done; nothing when there is none. */
function testBlock(head: string, rows: string[]): string {
  const done = rows.filter((r) => r.startsWith('<div class="lrow done"')).length;
  return rows.length ? `<h3>${head} — ${rows.length}${done ? `, ${done} done` : ''}</h3>${rows.join('')}` : '';
}

/** A piece's tests, in its card on the delivery page: reproductions, to write, to change, to delete — each deletion
 *  beside what holds it. What is done stays listed, greyed: a test written, and a test a commit deleted or changed
 *  as planned. `drawn` holds the planned lines it lists (`ledgerKey`). */
function pieceTestsHtml(plan: Plan, piece: PlanPiece, index: SourceIndex, review: DeliveryReview) {
  const inline = (text: string) => codeInline(text, plan, filesOf(piece), index);
  const isNew = (line: string, facet: string) => (plan.delta ?? []).some((d) => d.name === `#${piece.slug}` && d.facets.some((f) => f.facet === facet && f.added.includes(line)));
  const fresh = '<span class="badge">since approval</span>';
  const title = (site: StaticSite) => (site.on ? inline(site.on.replace(/^(?:it|test|describe) /, '')) : '<small>the code under the comment</small>');
  const todos = piece.todos;
  const inTests = piece.statics.filter((x) => layout.isTest(x.file));
  const going = inTests.filter((x) => x.removes);
  const { notes, attached } = plannedTestNotes(todos, inTests);
  const changing = inTests.filter((x) => !x.removes && !attached.has(x));
  const extends_ = (t: PlanTodo) => extendsTest(notes.get(t) ?? []);
  const notesHtml = (t: PlanTodo, lead: string) => (notes.get(t) ?? []).map((x) => `<br><small>${lead}${inline(x.text)}</small>`).join('');
  const rule = (t: PlanTodo) => (t.rule ? ` <span class="rule">${esc(t.rule)}</span>` : '');
  // What a commit already did as the plan said: the approval holds the comment's words, git the test.
  const builtTests = piece.built.comments.flatMap((line) => {
    const m = /^(changes|removes) (tests\/\S+) — (.*)$/.exec(line);
    return m ? [{ removes: m[1] === 'removes', file: m[2], text: m[3], titles: builtTitles(piece, m[2], m[1] === 'removes', m[3]) }] : [];
  });
  const testLinks = (t: PlanTodo) => review.row([
    { facet: 'tests', text: testLineOf(t) }, { facet: REWRITTEN, text: testLineOf(t) },
    { facet: REPRODUCTIONS, text: reproductionLineOf(t) },
    ...(notes.get(t) ?? []).map((s) => ({ facet: 'comments', text: commentLineOf(s) })),
  ], t.title, piece.commits.filter((c) =>
    c.edited?.some((x) => x.slug === piece.slug && x.key === reproductionKeyOf(t))
    || c.introducedTests?.some((x) => x.file === t.file && (x.title === `${plan.feature}#${piece.slug}: ${t.title}${t.rule ? ` [${t.rule}]` : ''}`
      || x.title === t.title && todos.filter((other) => other.file === t.file && other.title === t.title).length === 1))));
  const commentLinks = (site: StaticSite) => review.row([{ facet: 'comments', text: commentLineOf(site) }], site.on ?? basename(site.file));
  const outside = new Set<DeltaLine>();
  const removals = review.lines.flatMap((line) => {
    const m = line.facet === IN_PERSON ? /^test (\S+) — "(.+)" taken out by ([0-9a-f]{8})$/.exec(line.text)
      : line.facet === UNPLANNED && /^test (\S+) — deleted, and the plan removed no such test: (.+)$/.exec(line.text);
    if (!m) return [];
    const [, file, title] = m;
    const matches = piece.commits.filter((c) => (!m[3] || c.sha.startsWith(m[3])) && c.deleted.some((t) => t.file === file && t.title === title)
      && (!c.removals || c.removals.some((t) => t.file === file && t.title === title)));
    const commit = matches.length === 1 ? matches[0] : null;
    const at = commit?.removals?.find((r) => r.file === file && r.title === title);
    const diff = commit ? `<a class="src" href="${commitFileHref(commit, file, at?.line ?? null)}" title="Compare ${esc(file)} before and after ${commit.sha.slice(0, 8)}">View removal · ${commit.sha.slice(0, 8)}</a>` : '<small>Removal commit unclear</small>';
    outside.add(line);
    return [`<div class="lrow go removed-test"><span class="mark">removed</span><span>${esc(title)}<br><small>Removed outside the approved plan</small>${review.row([line], title, commit ? [commit] : [])}</span><span class="where">${esc(basename(file))}${at?.oldLine ? ` · was line ${at.oldLine}` : ''}<br>${diff}</span></div>`];
  });
  const untagged = piece.commits.filter((c) => c.pieces[0] === piece.slug).flatMap((c) => c.untagged.map(({ file, title }) => {
      const row = review.lines.find((l) => l.facet === IN_PERSON && l.text === `test ${file} — "${title}" brought in by ${c.sha.slice(0, 8)}`);
      if (row) outside.add(row);
      return `<div class="lrow"><span class="mark">added</span><span>${esc(title)}<br><small>Added outside the approved plan</small>${review.row(row ? [row] : [], title, [c])}</span><span class="where">${placeLink(file, testLine(file, title))}</span></div>`;
    }));
  const builtRow = (b: typeof builtTests[number]) => `<div class="lrow done"><span class="mark">${b.removes ? 'deleted' : 'changed'}</span><span><b>${b.titles.map(inline).join(' · ') || '<small>the test the comment stood on</small>'}</b><br>${inline(b.text)}${review.row([{ facet: 'comments', text: `${b.removes ? 'removes' : 'changes'} ${b.file} — ${b.text}` }], b.titles.join(' · ') || basename(b.file))}</span><span class="where">${existsSync(join(ROOT, b.file)) ? srcLink(b.file, 1, 1, basename(b.file), ` title="${esc(b.file)}"`) : esc(basename(b.file))}</span></div>`;
  // A reproduction was written before the approval: it is no test to write. It is owed until it passes.
  const reproduces = (t: PlanTodo) => t.reproduction || piece.reproduced.includes(reproductionKeyOf(t));
  // A comment on a reproduction is drawn by no row: a reproduction's row holds no note.
  const noted = todos.filter((t) => !reproduces(t) || extends_(t)).flatMap((t) => notes.get(t) ?? []);
  const drawn = new Set([
    ...todos.map((t) => ledgerKey(piece.slug, 'tests', testLineOf(t))),
    ...todos.filter(reproduces).map((t) => ledgerKey(piece.slug, REPRODUCTIONS, reproductionLineOf(t))),
    ...todos.filter(reproduces).flatMap((t) => helperLinesOf(t).map((line) => ledgerKey(piece.slug, HELPERS, line))),
    ...[...changing, ...going, ...noted].map((x) => ledgerKey(piece.slug, 'comments', commentLineOf(x))),
  ]);
  const out = [
    testBlock('Reproductions, to make pass', todos.filter(reproduces).map((t) => `<div class="lrow${t.reproduction ? '' : ' done'}"><span class="mark">${t.reproduction ? 'fails today' : 'passes'}</span><span>${inline(t.title)}${rule(t)}${testLinks(t)}</span><span class="where">${placeLink(t.file, t.line, t.column)}</span></div>`)),
    testBlock('Tests', todos.filter((t) => !extends_(t) && !reproduces(t)).map((t) => `<div class="lrow${t.written ? ' done' : ''}"><span class="mark">${t.written ? 'written' : t.tier}</span><span>${inline(t.title)}${rule(t)} ${isNew(`${t.tier} ${t.file} — ${t.title}${t.rule ? ` [${t.rule}]` : ''}`, 'tests') ? fresh : ''}${notesHtml(t, 'how it is written: ')}${testLinks(t)}</span><span class="where">${placeLink(t.file, t.line, t.column)}</span></div>`)),
    testBlock('Tests that change', [...todos.filter(extends_).map((t) => `<div class="lrow"><span class="mark">change</span><span><b>${inline(t.title)}</b>${rule(t)}${notesHtml(t, 'an existing test, extended and retitled — ')}${testLinks(t)}</span><span class="where">${placeLink(t.file, t.line, t.column)}</span></div>`), ...changing.map((x) => `<div class="lrow"><span class="mark">change</span><span><b>${title(x)}</b><br>${inline(x.text)} ${isNew(`changes ${x.file} — ${x.text}`, 'comments') ? fresh : ''}${commentLinks(x)}</span><span class="where">${placeLink(x.file, x.line, x.column)}</span></div>`), ...builtTests.filter((b) => !b.removes && b.titles.length).map(builtRow)]),
    testBlock('Tests outside the approved plan', [...removals, ...untagged]),
    testBlock('Tests that go', going.map((x) => `<div class="lrow go"><span class="mark">delete</span><span><b>${title(x)}</b><br>${inline(x.text)} ${isNew(`removes ${x.file} — ${x.text}`, 'comments') ? fresh : ''}${commentLinks(x)}</span><span class="where">${placeLink(x.file, x.line, x.column)}</span></div>`).concat(builtTests.filter((b) => b.removes).map(builtRow))),
  ].join('');
  return { html: out ? `<div class="pbox ledger">${out}</div>` : '', drawn, outside };
}

/** A lot's journey cases, written last: they belong to its screens, not to one of its pieces. */
function lotCasesHtml(plan: Plan, lot: PlanLot): string {
  const cases = plan.journeyCases.filter((c) => lot.screens.includes(c.screen));
  const built = plan.builtCases.flatMap((line) => {
    const m = /^(.*) · (\S+) — (.*)$/.exec(line);
    return m && lot.screens.includes(m[2]) ? [`<div class="lrow done"><span class="mark">written</span><span>${clauseInline(m[3])}</span><span class="where"><small>${esc(m[2])}</small></span></div>`] : [];
  });
  const out = testBlock('Journey cases, written last', [...cases.map((c) => `<div class="lrow"><span class="mark">journey</span><span>${clauseInline(c.title)}</span><span class="where">${placeLink(c.file, c.line, c.column)} <small>${esc(c.screen)}</small></span></div>`), ...built]);
  return out ? `<div class="pbox ledger">${out}</div>` : '';
}

const ledgerKey = (slug: string, facet: string, line: string) => `${slug} ${facet} ${line}`;

/** What a narrative tells that the approval does not hold, or no longer tells: only the steps that differ. */
function departedStoryHtml(d: UnitDelta, plan: Plan, index: SourceIndex): string {
  const candidates = d.story!.pieces.length > 1 ? ` · the pieces that land there: ${d.story!.pieces.map((slug) => `<a class="slug" href="#piece-${slug}">#${slug}</a>`).join(' ')}` : '';
  return `<div class="departed" id="unit-${anchorFor(d.name)}"><p class="note"><b>${esc(d.name)}</b> — ${d.state === 'gone' ? 'a narrative the approval holds, told no more' : 'told otherwise than approved'}${candidates}</p>${unitDeltaHtml(d, plan, index)}</div>`;
}

/** The narratives not told as approved that one piece alone answers for: they are drawn on its card. */
const departedStoriesOf = (slug: string, plan: Plan): UnitDelta[] => (plan.delta ?? []).filter((d) => d.story && !d.story.planned && d.story.pieces.length === 1 && d.story.pieces[0] === slug);

/** Put observed code changes with their file. Decisions link to the same rows when they name them. */
function deliveryChanges(review: DeliveryReview, piece: PlanPiece, plan: Plan, index: SourceIndex) {
  const refs = new Map<DeltaLine, string>();
  const rows = new Map<string, PlaceRow & { id: string }>();
  const inline = (t: string) => codeInline(t, plan, filesOf(piece), index);
  for (const line of review.lines) {
    const beside = line.facet === BESIDE ? /^(?:function|lines) (\S+) (?:in (\S+) )?— (.*)$/.exec(line.text) : null;
    const beyond = line.facet === UNPLANNED || line.facet === IN_PERSON ? /^file (\S+) — (.*)$/.exec(line.text) : null;
    const file = beside?.[1] ?? beyond?.[1];
    if (!file) continue;
    const name = beside?.[2];
    const label = name ?? (beside ? 'Changed lines' : 'File change');
    const key = `${line.facet} ${line.sign} ${line.text}`;
    const id = rows.get(key)?.id ?? `observed-${piece.slug}-${rows.size + 1}`;
    const at = name ? functionPlace(index, file, name) : null;
    const detail = (beside?.[3] ?? beyond![2]).replace(/, and no place of the plan names it(?=;|$)/, '');
    const clause = beside ? inline(detail) : commitChangeHtml(detail, file, plan, inline);
    const sha = beyond && / by ([0-9a-f]{8})\b/.exec(detail)?.[1];
    const evidence = sha ? commitsNamed(plan.commits, sha) : [];
    const why = review.row([line], `${basename(file)} · ${label}`, evidence.length === 1 ? evidence : [], id);
    rows.set(key, { file, id, fn: name, extra: true, html: (member) => `<div class="pline place-extra" id="${id}"><span class="where">${artifactLink(label, at, member)}</span><span class="clause">${clause}${why}</span></div>` });
    refs.set(line, `<a href="#${id}">${esc(basename(file))} · ${esc(label)}</a>`);
  }
  return { rows: [...rows.values()], refs };
}

/** Build the evidence rows before decisions so each decision knows its return targets.
 *  Unrepresented differences and warnings stay with their answers. The history is shared by the piece. */
function deliveryPieceHtml(piece: PlanPiece | undefined, slug: string, plan: Plan, index: SourceIndex, lineCommits: LineCommits): string {
  const d = (plan.delta ?? []).find((x) => x.kind === 'piece' && x.name === `#${slug}`);
  const card = `<a class="slug big" href="${esc(plan.feature)}.html#piece-${slug}" title="its card on the plan page">#${slug}</a>`;
  if (!piece) return `<section class="piece" id="piece-${slug}"><header>${card}<small>nothing of it is planned any more: its sites are code</small></header>${d ? `${unitDeltaHtml(d, plan, index)}` : ''}</section>`;
  const { left, toWrite, built, started, done } = pieceState(piece);
  const state = done ? `<b class="ok">built</b>${piece.commits.length ? `, in ${plural(piece.commits.length, 'commit')}` : ' · <span class="flag">no commit names it</span>'}`
    : `${plural(left, 'place')} and ${plural(toWrite, 'test')} to go${started ? ` · ${plural(built, 'place')} built` : ''}`;
  const review = pieceReview(piece, plan, d);
  const code = [
    ...piece.sites.map((s) => siteLine(s, { index }, undefined, false, review)),
    ...piece.statics.filter((s) => !layout.isTest(s.file)).map((s) => staticLine(s, plan, undefined, review)),
    ...builtPlaceRows(piece, plan, index, lineCommits, false, undefined, review),
  ];
  const plannedFiles = filesNamed({ units: plan.snapshot.units.filter((u) => u.kind === 'piece' && u.name === `#${slug}`) });
  for (const row of code) plannedFiles.add(row.file);
  const changes = deliveryChanges(review, piece, plan, index);
  const stories = departedStoriesOf(slug, plan);
  const places = placeGroupsHtml([...code, ...changes.rows], index, plannedFiles);
  const tests = pieceTestsHtml(plan, piece, index, review);
  const shown = (l: DeltaLine, claimed: boolean) => changes.refs.has(l) || tests.outside.has(l)
    || (l.sign === '+' && ['tests', 'comments', REWRITTEN].includes(l.facet) && tests.drawn.has(ledgerKey(slug, l.facet, l.text)))
    || !claimed && d?.state === 'new' && (
      l.facet === 'statement' || tests.drawn.has(ledgerKey(slug, l.facet, l.text))
      || l.facet === 'sites' && piece.sites.some((site) => siteLineOf(site) === l.text)
      || l.facet === 'comments' && piece.statics.some((site) => !layout.isTest(site.file) && commentLineOf(site) === l.text)
    );
  return `
<section class="piece${d || stories.length ? ' moved' : ''}${done ? ' built' : ''}" id="piece-${slug}">
  <header>${card}${pieceKindHtml(piece)}<small>${state}${d ? ` · <b>${d.state === 'new' ? 'new' : 'modified'} since your approval</b>` : stories.length ? '' : ' · as approved'}${stories.length ? ' · <b>a narrative not told as approved</b>' : ''}</small></header>
  ${piece.doc ? `<p class="what">${codeInline(piece.doc.what, plan, filesOf(piece), index)}</p>` : ''}
  ${notesHtml(piece, plan, (t) => codeInline(t, plan, filesOf(piece), index))}
  ${review.pending}
  ${relocationsHtml(piece, plan)}
  ${stories.map((story) => departedStoryHtml(story, plan, index)).join('')}
  ${fixedBugHtml(piece, plan)}
  ${places}
  ${tests.html}
  ${review.pending ? '<h3 class="decisions-head">Decisions</h3>' : ''}
  ${pieceAskHtml(piece, plan, review)}
  ${d ? unitDeltaHtml(d, plan, index, shown, changes.refs, review) : ''}
  ${review.historyHtml()}
</section>`;
}

/**
 * The delivery page of a plan: what the reviewer reads to approve again, then the lots in order. On top, every
 * unit that is not as approved — the pieces as links to their place in a lot, the rest in full, but for the
 * narratives: one still planned is a line that links its pieces on the plan page, and one not told as approved is
 * on the card of the piece that answers for it, or in full on top when none does alone. Then a lot a
 * section: its reason, what it still owes, its journey cases, and its pieces, each with what moved in it and its
 * tests (to write, to change, to delete beside what holds each). Drawn once the plan is approved or has a delivery.
 */
export function renderDeliveryPage(plan: Plan, stories: Story[], index: SourceIndex): string {
  const generatedAt = new Date().toISOString();
  const doc = plan.doc!;
  const lots = doc.lots;
  const delta = plan.delta ?? [];
  const inLot = new Set(lots.flatMap((l) => l.pieces));
  const loose = plan.pieces.filter((x) => !inLot.has(x.slug));
  const owes = (lot: PlanLot) => {
    const left = lotLeft(plan, lot);
    const pieces = plan.pieces.filter((x) => lot.pieces.includes(x.slug));
    const built = pieces.filter((x) => pieceState(x).done).length;
    return left.sites + left.tests + left.cases === 0 ? 'delivered' : `${plural(left.sites, 'place')}, ${plural(left.tests, 'test')} and ${plural(left.cases, 'journey case')} to go${built ? ` · ${built} of ${plural(pieces.length, 'piece')} built` : ''}`;
  };
  const unitLink = (d: UnitDelta) => (d.kind === 'piece' ? `<a class="slug${d.reason === 'needed' ? ' ask' : ''}" href="#piece-${d.name.slice(1)}">${esc(d.name)}</a>` : `<a href="#unit-${anchorFor(d.name)}">${esc(d.name)}</a>`);
  const count = (d: UnitDelta) => d.facets.map((f) => `${esc(f.facet === 'sites' ? 'code' : f.facet === 'comments' ? 'tests and types' : f.facet === 'tests' ? 'tests to write' : LINE_KIND[f.facet] ?? f.facet)}${f.added.length ? ` +${f.added.length}` : ''}${f.removed.length ? ` −${f.removed.length}` : ''}`).join(', ');
  // Without lots no card is drawn, so a narrative a piece answers for is drawn on top.
  const onACard = (d: UnitDelta) => d.story?.pieces.length === 1 && lots.length > 0;
  const others = delta.filter((d) => d.kind !== 'piece' && !d.story?.planned && !onACard(d));
  const plannedStoryRow = (d: UnitDelta) => {
    const cards = d.story!.pieces.map((slug) => `<a class="slug" href="${esc(plan.feature)}.html#piece-${slug}" title="its card on the plan page">#${slug}</a>`).join(' ');
    return `<div class="pline"><span class="mark">planned</span><span class="where">${esc(narrativeOfStory(d.name))}</span><span class="clause">steps still to build, ${d.state === 'new' ? 'planned' : 'planned otherwise'} since your approval — read them on ${cards ? `the plan page: ${cards}` : `<a href="${esc(plan.feature)}.html">the plan page</a>`}</span></div>`;
  };
  // The rules are drawn on the plan page: a waiver to confirm is answered here too, under the bar.
  const spec = specRefHtml(plan);
  const answers = `${reviewBarHtml(plan)}${doc.waivers.filter((w) => w.toConfirm).map((w) => askHtml(waiverQuestion(w), `<b>No test holds <span class="rule">${esc(w.rule)}</span>.</b> ${planInline(w.reason, plan)}`, `ask-rule-${w.rule}`)).join('')}${reviewListHtml(plan)}`;
  const terminalApproval = !plan.approved || delta.length || deliveryToApprove(plan)
    ? `<details><summary>Approve from the terminal</summary><code>${esc(typed(config.commands.tool, SELF))} --approve ${esc(plan.feature)}</code></details>`
    : '';
  const since = plan.approved === null
    ? `<h2 id="since">Never approved</h2>${answers}${terminalApproval}`
    : `
<h2 id="since">Since your approval — ${delta.length === 0 ? 'nothing moved' : `${plural(delta.length, 'unit')} not as approved`}${deliveryToApprove(plan) ? '; the delivery is not approved yet' : ''}</h2>
<p class="legend">Approved on ${esc(plan.approved.approvedOn)} at <code>${esc(plan.approved.base.slice(0, 8))}</code>.</p>
${answers}
${terminalApproval}
${delta.length ? `<div class="pbox">${delta.map((d) => d.story?.planned ? plannedStoryRow(d) : `<div class="pline"><span class="mark">${d.state === 'changed' ? 'modified' : d.state}</span><span class="where">${unitLink(d)}</span><span class="clause">${count(d)}${d.reason === 'needed' ? ' <span class="flag">no "Changed:"</span>' : ''}</span></div>`).join('')}</div>` : ''}
${movesHtml(plan, index)}
${others.map((d) => d.story ? `<section class="piece moved">${departedStoryHtml(d, plan, index)}</section>` : `<section class="piece moved" id="unit-${anchorFor(d.name)}"><header><b>${esc(d.name)}</b><small>${d.kind} · ${d.state === 'changed' ? 'modified' : d.state} since your approval</small></header>${unitDeltaHtml(d, plan, index)}</section>`).join('')}`;
  const lineCommits: LineCommits = new Map();
  const piecesHtml = (lot: PlanLot | null, slugs: string[]) => `${lot ? lotCasesHtml(plan, lot) : ''}\n${slugs.map((slug) => deliveryPieceHtml(plan.pieces.find((x) => x.slug === slug), slug, plan, index, lineCommits)).join('\n')}`;
  // A lot built at the same time as others says which: the reviewer approves that they wait for nothing of each other.
  const besideOf = (lot: PlanLot) => {
    const others = (lotWaves(lots).find((wave) => wave.includes(lot)) ?? []).filter((l) => l !== lot);
    return others.length ? ` · built at the same time as ${others.map((l) => esc(l.slug)).join(', ')}` : '';
  };
  const lotHtml = (lot: PlanLot, n: number) => `
<h2 id="lot-${lot.slug}">Lot ${n} — ${esc(lot.slug)} <small>${lot.difficulty}${besideOf(lot)} · ${owes(lot)}</small></h2>
<p class="lede">${planInline(lot.reason, plan)}</p>
${piecesHtml(lot, lot.pieces)}`;
  const body = `
<h1>${esc(doc.title.replace(/\s+[—–-]\s+plan$/i, ''))} — delivery</h1>
<p class="lede">The design is on <a href="${esc(plan.feature)}.html">the plan page</a>${spec ? `, and what the user will see in ${spec}` : ''}.${lots.length ? ` Lots: ${lots.map((l, i) => `<a href="#lot-${l.slug}">${i + 1} · ${esc(l.slug)}</a>`).join(' → ')}` : ''}</p>
${since}
${lots.length ? lots.map((l, i) => lotHtml(l, i + 1)).join('\n') : `<h2>No delivery yet</h2><p class="pbox">plan.md holds no "## Delivery": the tasks stage writes it.</p>`}
${loose.length && lots.length ? `<h2 id="loose">In no lot</h2>${piecesHtml(null, loose.map((x) => x.slug))}` : ''}
${reviewHtml(plan.feature, plan.feedback)}
${DELIVERY_NAVIGATION}
`;
  const crumb = `comprehension · plans / ${esc(plan.feature)} / delivery · <b>generated</b> from ${stories.length} stor${stories.length === 1 ? 'y' : 'ies'} at ${generatedAt}`;
  return pageHtml(`Delivery — ${plan.feature}`, crumb, reviewBody(body, plan, index), 'the lots hand-written in plan.md § "Delivery", each <code>Changed:</code> in its section; the approval read from plan.approved.json; every other line from the <code>planned</code> calls, the <code>@planned</code> comments and the tagged test titles; a piece\'s commits from git, by the line <code>Piece: feature#piece</code> of their message.', '', plan.beforePlan);
}

const anchorFor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function renderNarrativePage(narrative: Narrative, stories: Story[], narratives: Narrative[], index: SourceIndex, backlinks: BacklinkIndex): string {
  const generatedAt = new Date().toISOString();
  const body = `
<h1>${esc(narrative.title)}${tagBadges(narrative.tags)}</h1>
<p class="lede">${esc(narrative.summary)}</p>
${LINK_HINT}
<h2 id="structure">Rides on</h2>
${ridesOnHtml(narrative, narratives, index, NARRATIVE_LINKS)}

<h2 id="narratives">Narrative</h2>
<p class="source-test">Source test: ${srcLink(narrative.file, narrative.declaredAt, 1, narrative.file)}</p>
${narrativeHtml(narrative, stories, narratives, index, NARRATIVE_LINKS, backlinks)}
`;
  const crumb = `comprehension · narratives / ${esc(narrative.slug)} · <b>generated</b> from ${narrative.intended?.planned ? 'source declarations (intended, not observed)' : 'test recordings'} at ${generatedAt}`;
  return pageHtml(narrative.title, crumb, body, narrative.intended?.planned ? 'the intended sequence from its reference test and planned narration beside the code; no execution has been observed' : 'no hand-written input; the narrative from the test that declares it; every step, link, chip, stop and value from the run, every symbol link from the source index, every "rides on" from the rides it declares and the stories of the narratives it rides on, every debt / rule / convention marker from the pages that name the code.');
}

/** A generated page, as the index lists it: its path from the folder the list is read from, and its own title. */
export interface ListedPage { href: string; title: string; tags?: NarrativeTag[] }

const SPECS = 'Specs';
const isGeneratedSpec = (file: string) => existsSync(file) && readFileSync(file, 'utf8').includes('<meta name="generator"');

/**
 * The features whose spec page waits for a journey run, among those the journey tests declare cases for
 * (`PlanSources.journeyCases`): the folder holds a `spec.md` and no generated `spec.html`. A spec page is drawn from
 * the captures of a run (`journey-render.ts`), and the captures are not committed: a fresh checkout has none.
 */
export function specsAwaited(planned: Iterable<string>): string[] {
  // With no journeys' command the integration is off: a spec is its `spec.md` alone.
  if (config.commands.journeys.length === 0) return [];
  return [...new Set(planned)].filter((feature) => existsSync(join(ROOT, featureFolder(feature), 'spec.md')) && !isGeneratedSpec(join(ROOT, featureFolder(feature), 'spec.html'))).sort();
}

/** What the index says of the spec pages still to draw. `run` is given where a server can run the journeys
 *  itself (`dev.ts`): `offered` draws the button that asks it to, `running` says a run is under way, and `failure`
 *  what the last one ended on. */
export interface AwaitedSpecs { features: string[]; run?: 'offered' | 'running'; failure?: string | null }

function awaitedHtml({ features, run, failure }: AwaitedSpecs): string {
  if (features.length === 0) return '';
  const command = `<code>${esc(typed(config.commands.journeys))}</code>`;
  const said = `<p>No spec page yet for ${features.map((f) => `<code>${esc(f)}</code>`).join(', ')}: ${features.length === 1 ? 'its journey has' : 'their journeys have'} no run on this checkout.`;
  if (run === undefined) return `${said} Run ${command}, then <code>npm run journey:render</code>.</p>`;
  if (run === 'running') return `${said} Running ${command}: this page loads again when the pages are drawn.</p>`;
  return `${said} Run ${command}: this app draws the pages after it.</p>${failure ? `<p class="failed">The last run ended on ${esc(failure)}; the terminal says why.</p>` : ''}<form method="post" action="/__journeys"><button>Run the journeys</button></form>`;
}

/** What the index says of the test files the pages are read from the runs of, where a server can run them itself
 *  (`dev.ts`): how many declare a narrative or hold a plan's reproduction, whether a run of them is under way, and
 *  what the last run the server made failed on. No save runs a test: the offer is how a reader asks for a run. */
export interface OfferedTests { files: number; run: 'offered' | 'running'; failure?: string | null }

function offeredTestsHtml({ files, run, failure }: OfferedTests): string {
  if (files === 0) return '';
  const said = `<p>A page shows what the last run of its tests recorded: saving a file runs none. ${files} test file${files === 1 ? '' : 's'} declare a narrative or hold a plan's reproduction.`;
  if (run === 'running') return `${said} Running ${files === 1 ? 'it' : 'them'}: this page loads again when the run ends.</p>`;
  return `${said}</p>${failure ? `<p class="failed">The last run ended on ${esc(failure)}; the terminal says why.</p>` : ''}<form method="post" action="/__tests"><button>Run the narrative tests</button></form>`;
}

/** Every generated page on disk, by kind, each with the path from `from` and the title it gives itself. A spec page
 *  is listed when it is a generated one: a feature folder may hold a hand-written `spec.html` of an earlier method. */
export function generatedPages(from: string): Array<{ kind: string; pages: ListedPage[] }> {
  const htmlOf = (dir: string, keep: (f: string) => boolean = () => true) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.html') && !f.endsWith('.skeleton.html') && keep(f)).sort().map((f) => join(dir, f)) : []);
  // A page's own title, without what every generated page's title says.
  const titled = (file: string, narrativePage: boolean): ListedPage => {
    const html = readFileSync(file, 'utf8');
    // A narrative page says its tags in its heading.
    const tags = narrativePage ? [.../<h1>.*?<\/h1>/s.exec(html)?.[0].matchAll(/data-narrative-tag="([^"]+)"/g) ?? []].map((m) => m[1] as NarrativeTag) : [];
    return { href: relative(from, file), title: /<title>([^<]*)<\/title>/.exec(html)?.[1].replace(/^.*? comprehension — | \(generated\)$/g, '').trim() || relative(from, file),
      ...(tags.length ? { tags } : {}) };
  };
  const features = join(ROOT, FEATURES);
  const specs = existsSync(features) ? readdirSync(features).map((f) => join(features, f, 'spec.html')).filter(isGeneratedSpec).sort() : [];
  return [
    { kind: 'Narratives', pages: htmlOf(NARRATIVES_DIR) },
    { kind: 'Plans', pages: htmlOf(PLANS_DIR, (f) => !f.endsWith('-delivery.html')) },
    { kind: 'Deliveries', pages: htmlOf(PLANS_DIR, (f) => f.endsWith('-delivery.html')) },
    { kind: 'Journeys', pages: htmlOf(join(ROOT, JOURNEYS)) },
    { kind: 'Analyses', pages: htmlOf(ANALYSES_DIR) },
    { kind: SPECS, pages: specs },
  ].map(({ kind, pages }) => ({ kind, pages: pages.map((file) => titled(file, kind === 'Narratives')) })).filter((group) => group.pages.length > 0);
}

/** The list of every generated page, by kind. `prefix` goes before each path: `/` where a server serves it from the
 *  documents' folder, nothing in the file under the pages' folder. `tests` is given by a server that can run them. */
export function renderIndexPage(groups: Array<{ kind: string; pages: ListedPage[] }>, prefix = '', awaited: AwaitedSpecs = { features: [] }, tests?: OfferedTests): string {
  // The spec pages still to draw are said under the specs' heading, which is there for them alone when none is drawn.
  const note = awaitedHtml(awaited);
  const shown = note && !groups.some((group) => group.kind === SPECS) ? [...groups, { kind: SPECS, pages: [] }] : groups;
  const list = shown.map(({ kind, pages }) => `<h2>${kind}</h2>${pages.length ? `<ul>${pages.map((x) => `<li><a href="${esc(prefix + x.href)}">${esc(x.title)}</a>${tagBadges(x.tags)} <small>${esc(x.href)}</small></li>`).join('')}</ul>` : ''}${kind === SPECS ? note : ''}`).join('');
  const hub = prefix ? hubLink(join(ROOT, config.docs), prefix) : hubLink(dirname(INDEX_PAGE));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="generator" content="${esc(SELF)}"><title>${esc(config.name)} — generated pages</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem}h2{font-size:1rem;margin:1.4rem 0 .3rem}ul{margin:0;padding-left:1.2rem}small{color:#6b7280;margin-left:.4rem}p{margin:.4rem 0}.failed{color:#b91c1c}button{font:inherit;padding:.25rem .7rem;cursor:pointer}</style></head>
<body><h1>${esc(config.name)} — generated pages</h1>${hub ? `<p>${hub}</p>` : ''}${tests ? offeredTestsHtml(tests) : ''}${list || '<p>No page yet: the first render follows the first test run.</p>'}</body></html>
`;
}

/** Writes a page whole. The local app serves the pages from another process while they are rendered (`dev.ts`):
 *  a page read while it is written in place would be served cut short, without the end that keeps it current. */
function writePage(file: string, html: string): void {
  const draft = `${file}.writing`;
  writeFileSync(draft, html);
  renameSync(draft, file);
}

/** The stamp of the render in progress: every page of one render says the same tree, which git is asked once.
 *  A page drawn outside a render asks for its own. */
let stampOfRender: string | null = null;

/** `diffs` are the database diffs of the plans' proposed migrations (`planDbDiffs`, the one part that is async
 *  and wants the local stack); a plan page drawn without them says so under the piece. `sources` is the scan
 *  both were made from, when the caller already has it. */
export function render(source: SourceReader = openSource(), diffs: DbDiffs = new Map(), sources: PlanSources = readPlanSources()): { stories: number; pages: string[] } {
  stampOfRender = renderStamp();
  try {
    return renderPages(source, diffs, sources);
  } finally {
    stampOfRender = null;
  }
}

function renderPages(source: SourceReader, diffs: DbDiffs, sources: PlanSources): { stories: number; pages: string[] } {
  const stories = readStories();
  const index = new SourceIndex(source);
  index.realign(stories);
  const narratives = deriveNarratives(stories, index);
  const backlinks = buildBacklinks(index, ROOT);
  const pages: string[] = [];
  // One page per narrative; a page whose narrative is gone is removed.
  mkdirSync(NARRATIVES_DIR, { recursive: true });
  const keptNarratives = new Set(narratives.map((n) => `${n.slug}.html`));
  // A `*.skeleton.html` is a hand-written head of an earlier version of these pages: never generated, never removed here.
  for (const f of readdirSync(NARRATIVES_DIR)) if (f.endsWith('.html') && !f.endsWith('.skeleton.html') && !keptNarratives.has(f)) rmSync(join(NARRATIVES_DIR, f));
  for (const n of narratives) {
    const out = join(NARRATIVES_DIR, `${n.slug}.html`);
    writePage(out, renderNarrativePage(n, stories, narratives, index, backlinks));
    pages.push(relative(ROOT, out));
  }
  // One plan page per feature with a planned site of any kind; a page whose feature has none left is removed.
  const plans = derivePlans(stories, narratives, index, sources);
  mkdirSync(PLANS_DIR, { recursive: true });
  const delivered = (p: Plan) => p.doc !== null && (p.approved !== null || p.doc.lots.length > 0);
  const kept = new Set(plans.flatMap((p) => [`${p.feature}.html`, ...(delivered(p) ? [deliveryPage(p.feature)] : [])]));
  for (const f of readdirSync(PLANS_DIR)) if (f.endsWith('.html') && !kept.has(f)) rmSync(join(PLANS_DIR, f));
  for (const p of plans) {
    const out = join(PLANS_DIR, `${p.feature}.html`);
    writePage(out, renderPlanPage(p, stories, narratives, index, diffs));
    pages.push(relative(ROOT, out));
    if (!delivered(p)) continue;
    const delivery = join(PLANS_DIR, deliveryPage(p.feature));
    writePage(delivery, renderDeliveryPage(p, stories, index));
    pages.push(relative(ROOT, delivery));
  }
  writePage(INDEX_PAGE, renderIndexPage(generatedPages(dirname(INDEX_PAGE)), '', { features: specsAwaited(sources.journeyCases.map((c) => c.feature)) }));
  pages.push(relative(ROOT, INDEX_PAGE));
  return { stories: stories.length, pages };
}

// ── `--strip`: what the archive of a feature takes off the code ────────────────

export interface StripReport {
  /** What was taken off, a file each, by the line it stood at. */
  files: Array<{ file: string; taken: Stripped['taken'] }>;
  /** The lines that still name the feature, outside its folder. `code`: in a test or a file of the product,
   *  where the tools would read it as a mark of a feature that no longer exists. */
  remains: Array<{ file: string; line: number; text: string; code: boolean }>;
  /** Whether the stack gives a strip: without one, everything is in `remains`. */
  stripped: boolean;
}

/**
 * Takes a feature's marks off the code, once its archive gate passes: each `built` call, the tag and the rule
 * of each test title, each planned screen of a journey (`Stack.strip`), and each `@built` comment, which the
 * tools take off themselves (`stripFile`). Then reads every file outside the
 * feature's folder for a line that still names a tag of it or a path into the folder. Refuses, with nothing
 * written, while the gate fails: a mark is what a place still to build or a rule with no owner is read by.
 * With `write` false nothing is written, and the report says what would go and what would be left.
 */
export function stripFeature(feature: string, write: boolean, source: SourceReader = openSource()): StripReport {
  const folder = featureFolder(feature);
  // The tracked files and the new ones git does not ignore, the feature's own folder left out.
  let listed = '';
  try {
    listed = execFileSync('git', ['grep', '-l', '-z', '-I', '-F', '--untracked', '-e', feature, '--', '.', `:(exclude)${folder}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  } catch (error) {
    // `git grep` exits 1 when no file holds the word.
    if ((error as { status?: number }).status !== 1) throw error;
  }
  const files = listed.split('\0').filter((f) => f && existsSync(join(ROOT, f))).sort();
  const read = files.map((file) => {
    const text = readFileSync(join(ROOT, file), 'utf8');
    const done = stripFile(file, text, feature, strip);
    return { file, text, after: done.text, taken: done.taken, stripped: done.stripped };
  });
  const changed = read.filter((f) => f.taken.length > 0);
  if (changed.length) {
    const index = new SourceIndex(source);
    const stories = readStories();
    index.realign(stories);
    const plan = derivePlans(stories, deriveNarratives(stories, index), index).find((p) => p.feature === feature);
    // With its folder gone a feature has no gate left to pass: its marks name nothing, and they go.
    const failures = plan?.folderExists ? findings(plan, true).failures : [];
    if (failures.length) throw new Error(`comprehension-render --strip ${feature}: the archive gate does not pass, and nothing is taken off —\n  ${failures.join('\n  ')}`);
    if (write) for (const f of changed) writeFileSync(join(ROOT, f.file), f.after);
  }
  const isCode = (file: string) => layout.isTest(file) || layout.isProduct(file) || layout.isApp(file);
  return {
    files: changed.map((f) => ({ file: f.file, taken: f.taken })),
    remains: read.flatMap((f) => namesFeature(f.after, feature).map((l) => ({ file: f.file, ...l, code: isCode(f.file) }))),
    stripped: read.length === 0 || read.some((f) => f.stripped),
  };
}

// ── `--check`: symbols that did not link, gaps, dead actions, and two informative lines ──

/** The backticked tokens of a step's sentence and of its `via`, each resolved, with the keys of its watch. */
function stepTokens(n: Narrative, step: Step, index: SourceIndex): { tokens: SentenceToken[]; keys: Set<string> } {
  const tokens = [step.sentence, ...(step.source.after ? [step.source.after.via] : [])]
    .flatMap((said) => sentenceHtml(said, step.source, index, narrativeStories(n), n.steps.map((s) => s.source)).tokens);
  return { tokens, keys: watchKeys(step) };
}

/** A token the check fails on: it did not link, looks like a declared symbol and is no key of the step's watch. */
const missed = (t: SentenceToken, keys: Set<string>, index: SourceIndex): boolean => !t.resolution.linked && index.looksDeclared.test(t.name) && !keys.has(t.name);

const missLine = (n: Narrative, step: Step, t: SentenceToken): string => `${n.title}, step ${step.n} \`${t.name}\` — ${t.resolution.linked ? '' : t.resolution.reason}`;

/** Where a story does not hold "no step without a cause, no cause without a step", and where the collector cut
 *  it short: it then counts fewer stops than the run made, and nothing derived from it holds. */
function causeIssues(story: Story): string[] {
  const issues = (story.capped ?? []).map((c) => `capped: "${story.test}" hit ${c.file}:${c.line} ${c.kept + c.omitted} times and the collector kept ${c.kept} — a narrative's case must not loop over a narrated site`);
  const segments = deriveSegments(story);
  if (segments[0] && segments[0].event === null) issues.push(`gap: ${answered(segments[0])} step hits before any event in "${story.test}"`);
  for (const s of segments) {
    if (!s.event) continue;
    const silent = EXPECTS_SILENCE.test(s.event.sentence);
    if (answered(s) === 0 && !silent) issues.push(`dead action: no step after "${s.event.sentence}" in "${story.test}"`);
    if (answered(s) > 0 && silent) issues.push(`not silent: ${answered(s)} step hits after "${s.event.sentence}" in "${story.test}"`);
  }
  return issues;
}

/** The `narrate` calls a narrative tells as its own: its steps, the branches a variant crosses, and what a plan
 *  declares of them. Those of a narrative it rides on are that narrative's. */
function ownSites(n: Narrative, index: SourceIndex): SourceSite[] {
  const sites = new Map<string, SourceSite>();
  for (const story of narrativeStories(n)) for (const h of story.hits) {
    if (h.kind !== 'step') continue;
    const site = index.identity(h.site);
    if (!n.folded.has(site.id)) sites.set(site.id, site);
  }
  for (const step of n.intended?.steps ?? []) if (step.planned) sites.set(`planned ${step.planned.id}`, step.planned);
  return [...sites.values()];
}

const overBudgetLines = (site: SourceSite): string[] => (site.sentence === null ? [] : overSentenceBudget(site.sentence).map((over) => `sentence: ${site.file}:${site.line} in ${site.fn} ${over}`));

/** What `--check` fails on between the narratives, whichever one is asked about: a hit the stack could not map
 *  (`SourceIndex.unplaced`), two calls of a file that say the same, a declared order or a planned step out of
 *  place, an arrival's name or budget, a ride. The map keeps them beside each narrative's own. */
export function narrativeIssues(narratives: Narrative[], index: SourceIndex, sources: PlanSources): string[] {
  const pieces = new Set([...sources.statics.flatMap((x) => (x.place ? [`${x.feature}#${x.slug}:${x.place}`] : [])), ...[...sources.statics, ...sources.todos].map((x) => `${x.feature}#${x.slug}`)]);
  return [...index.unplaced(), ...index.sameSayings(), ...narrativePlanIssues(narratives, index, pieces), ...arrivalIssues(index), ...rideIssues(narratives)];
}

/** What `--check` fails on in one narrative alone: a symbol of a step that looks declared and did not link, a
 *  case cut short, a step with no cause or a cause with no step, an arrival out of order, a sentence of its own
 *  over its budget. The map keeps them by narrative (`map check-narrative`), so one is checked for the price of
 *  its test's run. What stands between narratives (a ride, a declared order, a name two arrivals share) is
 *  not here. */
export function narrativeFindings(n: Narrative, index: SourceIndex): string[] {
  return [
    ...n.steps.flatMap((step) => { const { tokens, keys } = stepTokens(n, step, index); return tokens.filter((t) => missed(t, keys, index)).map((t) => missLine(n, step, t)); }),
    ...narrativeStories(n).flatMap(causeIssues),
    ...arrivalOrderIssues(n, index),
    ...ownSites(n, index).flatMap(overBudgetLines),
  ];
}

/** Lists every backticked token of every canonical step that the rules did not resolve, with the reason;
 *  returns the gate's misses: a token that looks like a declared symbol and is not a watch key, a step
 *  before any cause, a cause with no step (unless it says "nothing follows"), a step after one that does, an arrival out of order
 *  (`arrivalIssues`, `arrivalOrderIssues`), a hit the stack could not map and no single call says (`SourceIndex.unplaced`), two calls
 *  of a file that say the same (`SourceIndex.sameSayings`). */
export function check(source: SourceReader = openSource(), archive: string | null = null): string[] {
  const index = new SourceIndex(source);
  const stories = readStories();
  index.realign(stories);
  const narratives = deriveNarratives(stories, index);
  const sources = readPlanSources();
  const flagged: string[] = [...narrativeIssues(narratives, index, sources), ...narratives.flatMap((n) => arrivalOrderIssues(n, index))];
  const calledHere = { total: 0, traced: 0, static: 0, caller: 0, sibling: 0, disagree: [] as string[] };
  for (const n of narratives) {
    console.log(`\nnarrative "${n.title}"${n.tags.length ? ` [${n.tags.join(', ')}]` : ''} — ${n.file}`);
    if (!n.canonical) {
      console.log(`  no story for its canonical case${n.canonicalTest ? ` "${n.canonicalTest}"` : ''}`);
      continue;
    }
    for (const step of n.steps) {
      const { tokens, keys } = stepTokens(n, step, index);
      const linked = tokens.filter((t) => t.resolution.linked);
      const unlinked = tokens.filter((t) => !t.resolution.linked);
      console.log(`  step ${step.n} ${step.id} — ${tokens.length} symbols, ${linked.length} linked, ${linked.filter((t) => t.calledHere).length} with "Open call"`);
      for (const t of linked) {
        if (!t.resolution.linked) continue;
        calledHere.total += 1;
        if (t.calledHere) calledHere[t.calledHere.how] += 1;
        const where = t.calledHere ? ` · open call ${t.calledHere.at.file}:${t.calledHere.at.line} (${t.calledHere.how}${t.calledHere.fn ? ` ${t.calledHere.fn}` : ''})` : ' · used by no function of the narrative nor a caller of the step';
        if (t.staticAt && t.tracedAt && t.staticAt.line !== t.tracedAt.line) calledHere.disagree.push(`${n.title}, step ${step.n} \`${t.name}\`: static :${t.staticAt.line}, traced :${t.tracedAt.line}`);
        console.log(`    linked   \`${t.name}\` → ${t.resolution.at.file}:${t.resolution.at.line} (rule ${t.resolution.rule})${where}`);
      }
      for (const t of unlinked) {
        if (t.resolution.linked) continue;
        const miss = missed(t, keys, index);
        if (miss) flagged.push(missLine(n, step, t));
        console.log(`    ${miss ? 'MISS    ' : 'unlinked'} \`${t.name}\` — ${t.resolution.reason}${!miss && keys.has(t.name) ? ' (a watch key)' : ''}`);
      }
    }
    // Causes: every story of the narrative is held to "no step without a cause, no cause without a step".
    for (const story of [n.canonical, ...n.variants]) {
      const segments = deriveSegments(story);
      const shape = segments.map((s) => (s.event ? `${actor(s.event.sentence)}:${answered(s)}${EXPECTS_SILENCE.test(s.event.sentence) ? ' (silent)' : ''}` : `GAP:${answered(s)}`)).join(' → ');
      console.log(`  segments of "${story.test.slice(0, 60)}…": ${shape}`);
      flagged.push(...causeIssues(story));
    }
  }
  // Every `narrate` sentence under `src/`, crossed by a story or not, is held to its budget.
  for (const site of index.sitesUnder(config.source.app)) flagged.push(...overBudgetLines(site));
  console.log(`\ninfo: "Open call" — ${calledHere.traced + calledHere.static + calledHere.caller + calledHere.sibling} of ${calledHere.total} linked sentence symbols have one (${calledHere.traced} traced, ${calledHere.static} static, ${calledHere.caller} in the step's caller, ${calledHere.sibling} in another step's function); ${calledHere.disagree.length} where the static reference and the traced call line disagree${calledHere.disagree.length ? ':' : ''}`);
  for (const d of calledHere.disagree) console.log(`  ${d}`);
  // Plans (`findings` in plan.ts): a site whose feature folder is gone fails, a `[rule]` that names no rule
  // of spec.md, a rule with two owners, a `#slug` of plan.md that names no piece; a rule with no owner is
  // informative. `--archive <feature>` fails while any site of it remains.
  const plans = derivePlans(stories, narratives, index, sources);
  for (const plan of plans) {
    console.log(`\nplan "${plan.feature}" — ${plural(plan.pieces.length, 'piece')}${plan.folderExists ? '' : ' (NO FOLDER)'}${plan.doc ? `, ${plan.pieces.filter((s) => s.doc).length} with a section in ${plan.doc.file}` : ', no plan.md'}`);
    for (const group of plan.groups) {
      console.log(`  ${group.kind === 'narrative' ? `in run order — ${group.narrative}` : group.kind === 'uncrossed' ? 'crossed by no narrative' : 'no runtime line'}`);
      for (const s of group.pieces) {
        const tiers = todosByTier(s);
        console.log(`    #${s.slug} — ${TIERS.map((t) => `${t} ${tiers[t].length}`).join(', ')}${s.doc?.ask ? ' · a point to confirm' : ''}${s.decidedIn.length ? ` · also in ${s.decidedIn.map((d) => `"${d.title}"`).join(', ')}` : ''}`);
        for (const site of s.sites) {
          const inside = site.crossedBy.map((c) => `${c.narrative}${c.step ? ` step ${c.step.n} (${c.step.how} ${c.step.label})` : ' (in no step)'}`).join('; ');
          const tests = site.reachedBy.reduce((n, r) => n + r.tests, 0);
          console.log(`      ${site.change} ${site.file}:${site.line} in ${site.fn} — ${site.change === 'added' ? `shell: ${site.signature}` : `${tests} test${tests === 1 ? '' : 's'} in ${site.reachedBy.length} file${site.reachedBy.length === 1 ? '' : 's'}${inside ? `; inside ${inside}` : ''}`}`);
        }
        for (const l of s.lands) {
          const place = builtPlaceOf(l.line);
          const step = narratives.find((n) => n.title === l.narrative)?.steps[l.step];
          if (place && step) console.log(`      built ${place.file} in ${place.fn} — inside ${l.narrative} step ${step.n} (${l.how} ${label(step, index)}, ${l.by === 'call' ? 'by its built call' : l.by === 'approved' ? 'as approved' : 'by its function'})`);
        }
        for (const site of s.statics) console.log(`      comment ${site.file}:${site.line}${site.on ? ` on ${site.on}` : ''}${s.sql.includes(site.file) ? ' (the proposed migration)' : ''}`);
      }
    }
    for (const r of plan.rules) if (r.owners.length) console.log(`  rule [${r.slug}] — owned by ${r.owners.map((o) => `${o.file}:${o.line}`).join(', ')}`);
    if (plan.journeyCases.length) console.log(`  journey cases of the spec to write — ${plan.journeyCases.length}: ${[...new Set(plan.journeyCases.map((c) => c.file))].map((f) => `${f}:${plan.journeyCases.filter((c) => c.file === f).map((c) => c.line).join(',')}`).join('; ')}`);
    for (const r of plan.rules) if (r.waiver) console.log(`  rule [${r.slug}] — held by no test, waived at ${plan.doc!.file}:${r.waiver.line}${r.waiver.toConfirm ? ' · to confirm' : ''}`);
    for (const lot of plan.doc?.lots ?? []) {
      const left = lotLeft(plan, lot);
      console.log(`  lot "${lot.slug}" (${lot.difficulty}${lot.parallel ? ', parallel' : ''}) — ${left.sites + left.tests + left.cases === 0 ? 'delivered' : `${plural(left.sites, 'site')}, ${plural(left.tests, 'test')} and ${plural(left.cases, 'journey case')} to go`}: ${[...lot.pieces.map((x) => `#${x}`), ...lot.screens.map((x) => `@${x}`)].join(' ')}`);
    }
    for (const c of plan.commits) console.log(`  commit ${c.sha.slice(0, 8)} — ${c.pieces.map((x) => `#${x}`).join(' ')}${c.sinceApproval ? ', since the approval' : ''}: ${plural(c.files.length, 'file')}${c.planned.length ? `, ${plural(c.planned.length, 'test')} deleted or changed as planned` : ''}${c.deleted.length ? `, ${c.deleted.length} deleted beyond the plan` : ''}${c.untagged.length ? `, ${c.untagged.length} added under no planned title` : ''}`);
    if (plan.delta === null) console.log(plan.doc ? `  never approved — on the reviewer's word: ${typed(config.commands.tool, SELF)} --approve ${plan.feature}` : '');
    else {
      console.log(`  approved on ${plan.approved!.approvedOn} at ${plan.approved!.base.slice(0, 8)} — ${plan.delta.length === 0 ? 'as approved' : `${plural(plan.delta.length, 'unit')} not as approved`}`);
      for (const d of plan.delta) {
        console.log(`    ${d.state} ${d.kind} ${d.name}${d.reason === 'needed' ? ' — NO "Changed:"' : d.reason === 'given' ? ' — says why' : ''}`);
        for (const f of d.facets) for (const [sign, texts] of [['+', f.added], ['−', f.removed]] as const) for (const text of texts) console.log(`      ${sign} ${f.facet}: ${text}`);
      }
    }
    const found = findings(plan, archive === plan.feature);
    for (const line of found.info) console.log(`  info: ${line}`);
    flagged.push(...found.failures);
  }
  if (archive !== null && !plans.some((p) => p.feature === archive)) console.log(`\narchive ${archive}: no planned site remains`);
  // Informative, no exit code: a mechanism-folder site no story of a narrative tagged `mechanism` claims; a step
  // two narratives tell, neither riding on the other.
  const claimed = new Set<string>();
  for (const s of narratives.filter(isMechanism).flatMap(narrativeStories)) for (const h of s.hits) if (h.kind === 'step') claimed.add(index.identity(h.site).id);
  const unclaimed = index.sitesUnder(MECHANISM_FOLDERS).filter((s) => !claimed.has(s.id));
  console.log(`\ninfo: ${unclaimed.length} narrate site${unclaimed.length === 1 ? '' : 's'} under ${MECHANISM_FOLDERS.map((f) => `${f}*`).join(', ')} that no mechanism story claims${unclaimed.length ? ':' : ''}`);
  for (const s of unclaimed) console.log(`  ${s.id} (${s.file}:${s.line})`);
  for (const { site, tellers } of sharedSteps(narratives, index)) console.log(`info: ${site.file}:${site.line} is a step of ${tellers.map((n) => `"${n.title}"`).join(' and of ')}, and no ride is declared between them`);
  // Informative, no exit code: the backlink index — a page token that looks declared and resolves to nothing
  // (the stale-entry detector, told apart by whether the word still appears in the code at all), and an
  // entry whose named symbols and files no story's hit or frame ever touched.
  const backlinks = buildBacklinks(index, ROOT);
  console.log(`\ninfo: backlink index — ${backlinks.entries.length} entries over ${PAGES_SUMMARY(backlinks)}, ${backlinks.byKey.size} keys (symbol or file) named by at least one entry`);
  const unresolved = unresolvedDeclaredLooking(backlinks, ROOT, index.looksDeclared);
  const stale = unresolved.filter((u) => u.appearsIn.length === 0);
  console.log(`info: ${unresolved.length} page token${unresolved.length === 1 ? '' : 's'} look declared and resolve to nothing — ${stale.length} appear nowhere in the code (stale?), ${unresolved.length - stale.length} appear but not as a top-level declaration under ${APP}:`);
  for (const u of unresolved) console.log(`  ${u.appearsIn.length ? `seen in ${u.appearsIn.join(', ')}` : 'NOWHERE'}  \`${u.token.name}\` — ${describeEntry(u.entry)}`);
  const hitKeys = new Set<string>();
  for (const s of stories) for (const h of s.hits) {
    for (const f of [h.site, ...h.stack]) {
      if (!layout.isApp(f.file)) continue;
      hitKeys.add(f.file);
      hitKeys.add(`${f.file}#${f.fn ?? f.mappedFn ?? '(anonymous)'}`);
    }
  }
  const untraced = untracedEntries(backlinks, hitKeys);
  console.log(`info: ${untraced.length} of ${backlinks.entries.filter((e) => e.keys.size).length} entries that name code name a symbol or file no story has ever hit (informative — it may be legitimately untraced):`);
  for (const e of untraced) console.log(`  ${describeEntry(e)} — names ${[...e.keys].map((k) => `\`${k.includes('#') ? k.split('#')[1] : k}\``).join(', ')}`);
  return flagged;
}

const PAGES_SUMMARY = (b: BacklinkIndex) => [...new Map(b.entries.map((e) => [e.page, b.entries.filter((x) => x.page === e.page).length]))].map(([p, n]) => `${relative(config.docs, p)} ${n}`).join(', ');

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--approve')) {
    const feature = process.argv[process.argv.indexOf('--approve') + 1];
    if (!feature) throw new Error('comprehension-render --approve <feature>: the feature name is missing');
    const done = approve(feature);
    console.log(`comprehension-render --approve: ${done.file} — ${done.units} units${done.cleared ? `, ${done.cleared} "Changed:" paragraph${done.cleared === 1 ? '' : 's'} taken off plan.md` : ''}${done.answered.length ? `, ${done.answered.join(', ')} answered as proposed and written in` : ''}`);
  } else if (process.argv.includes('--strip')) {
    const feature = process.argv[process.argv.indexOf('--strip') + 1];
    if (!feature || feature.startsWith('--')) throw new Error('comprehension-render --strip <feature>: the feature name is missing');
    const dry = process.argv.includes('--dry-run');
    const report = stripFeature(feature, !dry);
    const KIND = { built: 'built call', title: 'test title', screen: 'planned screen' } as const;
    for (const f of report.files) {
      console.log(`${f.file}`);
      for (const t of f.taken) console.log(`  :${t.line} ${KIND[t.kind]} — ${t.was}`);
    }
    const count = (kind: keyof typeof KIND) => report.files.reduce((n, f) => n + f.taken.filter((t) => t.kind === kind).length, 0);
    console.log(`\ncomprehension-render --strip ${feature}: ${dry ? 'would take' : 'took'} off ${plural(count('built'), 'built call')}, the tag of ${plural(count('title'), 'test title')} and ${plural(count('screen'), 'planned screen')}, in ${plural(report.files.length, 'file')}${dry ? ' — nothing written (--dry-run)' : ''}`);
    if (!report.stripped) console.log(`  the stack gives no strip (\`Stack.strip\`): what names the feature is taken off by hand`);
    const elsewhere = report.remains.filter((r) => !r.code);
    if (elsewhere.length) {
      console.log(`\ninfo: ${plural(elsewhere.length, 'line')} outside the code still name${elsewhere.length === 1 ? 's' : ''} ${feature} — to read before its folder goes:`);
      for (const r of elsewhere) console.log(`  ${r.file}:${r.line} ${r.text.slice(0, 140)}`);
    }
    const left = report.remains.filter((r) => r.code);
    if (left.length) {
      console.error(`\ncomprehension-render --strip ${feature}: ${plural(left.length, 'line')} of the code still name${left.length === 1 ? 's' : ''} the feature${dry ? ' after the strip' : ''} — taken off by hand:\n  ${left.map((r) => `${r.file}:${r.line} ${r.text.slice(0, 140)}`).join('\n  ')}`);
      process.exit(1);
    }
    console.log(`\ncomprehension-render --strip ${feature}: no line of the code names the feature${dry ? ' once stripped' : ''}`);
  } else if (process.argv.includes('--check')) {
    const at = process.argv.indexOf('--archive');
    const archive = at >= 0 ? process.argv[at + 1] ?? null : null;
    if (at >= 0 && archive === null) throw new Error('comprehension-render --check --archive <feature>: the feature name is missing');
    // A bug's evidence is checked against what its reproductions see now, not against the last run on file.
    const reproductions = runReproductions(reproductionFiles(readPlanSources()));
    // A gate with nothing to judge has not passed: with no story every list below is empty.
    if (readStories().length === 0) {
      console.error(`comprehension-render --check: ${NO_STORIES}`);
      process.exit(1);
    }
    const flagged = check(undefined, archive);
    for (const run of reproductions.failed) {
      console.error(`\nplanned: ${reproductionsFailed(run)}`);
      flagged.push(`the reproductions did not run as expected — ${run.command}`);
    }
    if (flagged.length) {
      console.error(`\ncomprehension-render --check: ${flagged.length} finding${flagged.length === 1 ? '' : 's'} (a symbol that looks declared and did not link, a gap, a dead action, a cause that was not silent, an arrival out of order, a sentence over its budget, a plan out of order):\n  ${flagged.join('\n  ')}`);
      process.exit(1);
    }
    console.log('\ncomprehension-render --check: every symbol that looks declared is linked; every step has a cause and every cause a step; every arrival a step needs came before it, and is needed; every ride a narrative declares names a narrative its cases cross, and none rides back; every sentence is within its budget; every planned site names a feature folder, every rule a test claims exists and has one owner, every #slug of a plan.md names a piece, every piece of a plan is within its budget of words, every new function is named by the site that will call it, every difference from an approved plan says why, every piece of a plan with a delivery is in one lot, every piece of a delivered lot is named by a commit, and no commit of a lot added a test under no planned title');
  } else {
    const sources = readPlanSources();
    // A plan's page shows what its reproductions see now: they run first, whole files.
    const reproductions = runReproductions(reproductionFiles(sources));
    if (reproductions.ran) console.log(`comprehension-render: ran the reproductions of ${reproductions.ran} test file${reproductions.ran === 1 ? '' : 's'}`);
    for (const run of reproductions.failed) console.error(`comprehension-render: ${reproductionsFailed(run)}`);
    if (readStories().length === 0) {
      // A cold start, not a failure: rendering would overwrite the pages of an earlier run with empty ones,
      // and `npm run docs` chains this script, so it says so and lets the chain go on.
      console.log(`comprehension-render: ${NO_STORIES}; no page rendered`);
    } else {
      // The one async part: the database diff of a plan's proposed migration.
      void planDbDiffs(sources).then((diffs) => {
        const { stories, pages } = render(undefined, diffs, sources);
        console.log(`comprehension-render: ${stories} stories → ${pages.join(', ')}`);
      });
    }
  }
}
