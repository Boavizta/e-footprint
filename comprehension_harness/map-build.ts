/**
 * map-build — the narratives as data, for `comprehension_harness/map.mjs` (`npm run map`).
 *
 * The pages `render.ts` draws are for a person: 80 to 220 kB of HTML each. An agent asks one
 * question at a time and needs the answer in a screen of text. Both read the same derivation
 * (`deriveNarratives` over the stories of the last unit run); this script writes it once as JSON under
 * `map/narratives.json` of the project's cache, and the verbs of `map.mjs` only read that file, so a
 * question costs a process start and not a read of the whole source.
 *
 * Beside what the pages show (steps, branches told by a variant case, narratives ridden, the debts and
 * rules naming a step), the snapshot holds what the source reader can say about the code AROUND a step and
 * no run says (`SourceReader.around`): who refers to the step's function, and which functions it calls, each
 * marked as holding a `narrate` or not. That is the list of un-narrated code next to a narrative (`map around`).
 *
 * `inputs` lists every file the snapshot was read from with its modification time: `map.mjs` compares
 * them and rebuilds when one moved.
 *
 * Run by `map.mjs` when the snapshot is stale, on `commands.tool` of the configuration.
 */
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { headLog } from './commits';
import { reviewFiles } from './review-references';
import { config, MAP_DIR, STORIES_DIR, featureFolder, storyFile, testCommandOf } from './config';
import { openSource, toolSources } from './project-stack';
import type { After, JourneyDeclaration, NarrativeTag, Neighbour, StoryHit } from './stack';
import { PAGES, buildBacklinks, markersFor } from './backlinks';
import { callersOf as sitesNaming, findings, lotLeft, reviewItems, type Plan, type ReviewItem } from './plan';
import { ROOT, SourceIndex, arrivalLinks, deriveNarratives, derivePlans, narrativeFindings, narrativeIssues, ranAsDeclared, readJourneys, readPlanSources, readStories, sharedSteps, stepChanges, entryOf, type Entry, type StepChange } from './render';
import type { Narrative } from './render';

export { MAP_DIR };
export const NARRATIVE_MAP = join(MAP_DIR, 'narratives.json');

export type { Neighbour };

export interface MapStep {
  n: number;
  file: string;
  line: number;
  fn: string;
  sentence: string;
  /** The cause (`event`) the step answers in the canonical case, when one preceded it. */
  cause: string | null;
  /** The headline (`section`) it stands under in the canonical case, when one was crossed since its cause. */
  section?: string;
  /** The arrivals the step needs, by name, in the order they came; how they lead to it. */
  after?: After;
  /** Where the source hands on the code of the step, when the reference case entered it from outside the source
   *  (`entryOf`), read at the step's first stop. */
  entry?: Entry[];
  stops: number;
  /** First and last line of the function the site sits in. */
  range: [number, number] | null;
  /** How many tests reach the site, in how many test files. */
  reachedBy: { tests: number; files: string[] };
  /** Debts, rules and conventions naming the step's function or file. */
  named: Array<{ kind: string; title: string; page: string; line: number; via: string }>;
  callers: Neighbour[];
  callees: Neighbour[];
  /** The other narratives that tell this step as their own, no ride being declared between them: where a ride
   *  somebody forgot is seen. `step` is its number there, null when only a variant of that narrative reaches it. */
  alsoIn: Array<{ slug: string; title: string; step: number | null }>;
}

/** An arrival the steps of a narrative need, at the crossing they need. */
export interface MapArrival {
  name: string;
  file: string;
  line: number;
  fn: string;
  sentence: string;
  /** The first step the reference case crosses after it. */
  before: number;
  /** As a step's. */
  entry?: Entry[];
}

export interface MapNarrative {
  /** The sequence its reference test declares. `planned`: the test is to write. `changed`: a plan changes a
   *  narrative that runs, and the steps are the order it leaves. A step is where it will stand and what it will
   *  say, a removed one (`n` 0) where it stands and what it says; `planned` is false for a step that stays.
   *  `ranAsDeclared`: the reference run crosses the declared steps in their order. */
  intended?: { planned: boolean; changed: boolean; ranAsDeclared: boolean; steps: Array<{ id: string; n: number; change: StepChange; file: string; line: number; fn: string; sentence: string; changes: string[]; planned: boolean }> };
  slug: string;
  tags: NarrativeTag[];
  title: string;
  summary: string;
  /** The declaring test file and its reference case. */
  file: string;
  line: number;
  /** The command that runs that file, null where no tool does (`testCommandOf`). */
  command: string[] | null;
  /** What `--check` fails on in this narrative alone (`narrativeFindings`). */
  findings: string[];
  canonical: string | null;
  variants: string[];
  steps: MapStep[];
  arrivals: MapArrival[];
  /** `narrate` sites the reference case does not reach and another case of the narrative does. */
  branches: Array<{ file: string; line: number; fn: string; sentence: string; toldBy: string }>;
  /** The narratives it rides on: those its reference case crosses, with the number of hits, and those it
   *  declares and does not cross (no hit), which a narrative with no run yet says before it has any. */
  ridesOn: Array<{ slug: string; title: string; hits: number }>;
  /** The narratives whose reference case rides on it. */
  riddenBy: string[];
  /** The step files edited after the run the steps were read from. Their sites were found again by sentence
   *  (`SourceIndex.realign`), so the steps are placed right; what the run observed may have changed since. */
  editedSince: string[];
}

export interface NarrativeMap {
  /** What `--check` fails on between the narratives (`narrativeIssues` of the render): a hit the stack could not
   *  map, a declared order or a planned step out of place, an arrival's name, a ride. */
  narrativeIssues: string[];
  builtAt: string;
  /** Each input's modification time; null for a file that was not there, so that writing it rebuilds the map. */
  inputs: Record<string, number | null>;
  narratives: MapNarrative[];
  /** The journeys the tests declare, with their screens (`readJourneys`). */
  journeys: JourneyDeclaration[];
  /** Every feature with a `planned` call, an `@planned` comment or a tagged test to write, as `derivePlans` gives
   *  it (groups hold slugs here: the steps are in `steps`), with what `--check` would say of it. */
  plans: Array<Omit<Plan, 'groups' | 'snapshot'> & {
    groups: Array<{ kind: string; narrative: string | null; slugs: string[] }>;
    /** By the id of a shell: the sites whose clause names its function. */
    calledFrom: Record<string, Array<{ file: string; line: number; slug: string }>>;
    /** By lot: what it still owes (`lotLeft`). */
    lotsLeft: Record<string, { sites: number; tests: number; cases: number }>;
    /** The files a built place is marked by a `@built` comment in: those the stack reads no call in. */
    builtByComment: string[];
    /** What the reviewer answers on the pages (`reviewItems`); `feedback` holds the answers given, by key. */
    items: ReviewItem[];
    failures: string[];
    info: string[];
  }>;
  /** The test files whose stories are left out of the snapshot, each older than the source (a call it crossed is
   *  gone), and the command that runs the test file again, null where no tool runs it (`testCommandOf`). `map.mjs`
   *  has each recorded again. */
  stale: Array<{ file: string; command: string[] | null }>;
  /** The test files that declare a narrative no story tells, as a fresh checkout leaves every one: the narrative
   *  is in no list above, and the steps it holds would read as those of the narratives that cross them. Each
   *  with the command that runs it, null where no tool does. `map.mjs` has each run, once. */
  unrecorded: Array<{ file: string; command: string[] | null }>;
  /** The hits the stack could not map that no single call of their file says (`SourceIndex.unplaced`): each is
   *  left out of its story, said with every answer, and among `narrativeIssues`. */
  unplaced: string[];
}

const rel = (file: string) => relative(ROOT, file);

function build(): NarrativeMap {
  const index = new SourceIndex(openSource());
  // A story file older than the source is left out whole, and listed (`NarrativeMap.stale`): a story read
  // without the hits whose call is gone would tell a flow no test ran.
  const recorded = readStories();
  index.realign(recorded);
  const stale = index.olderThanSource(recorded);
  const stories = recorded.filter((story) => !stale.includes(story.file));
  const narratives = deriveNarratives(stories, index);
  // A narrative a test file declares and no story tells: the file has not run on this checkout. One planned
  // before its first run has no story to record yet, and a stale file is listed as stale.
  const told = new Set(recorded.flatMap((story) => (story.narrative ? [`${story.file}::${story.narrative.title}`] : [])));
  const unrecorded = [...new Set(index.narrativeDeclarations()
    .filter((d) => !d.intended?.planned && !told.has(`${d.file}::${d.title}`) && !stale.includes(d.file))
    .map((d) => d.file))].sort();
  const backlinks = buildBacklinks(index, ROOT);

  // Which tests reach each site, over every story of the run.
  const reach = new Map<string, Map<string, Set<string>>>();
  for (const story of stories) {
    for (const hit of story.hits) {
      if (hit.kind !== 'step') continue;
      const id = index.identity(hit.site).id;
      const files = reach.get(id) ?? new Map<string, Set<string>>();
      reach.set(id, files);
      files.set(story.file, (files.get(story.file) ?? new Set<string>()).add(story.test));
    }
  }

  const shared = sharedSteps(narratives, index);
  const sources = readPlanSources();

  const out: MapNarrative[] = narratives.map((n) => {
    const causes = new Map<string, string | null>();
    let cause: string | null = null;
    const headlines = new Map<string, string>();
    let headline: string | null = null;
    const rides = new Map<Narrative, number>();
    for (const hit of n.canonical?.hits ?? []) {
      if (hit.kind === 'event') { cause = hit.sentence; headline = null; continue; }
      if (hit.kind === 'section') { headline = hit.sentence; continue; }
      if (hit.kind !== 'step') continue;
      const id = index.identity(hit.site).id;
      if (!causes.has(id)) { causes.set(id, cause); if (headline !== null) headlines.set(id, headline); }
      const m = n.folded.get(id);
      if (m) rides.set(m, (rides.get(m) ?? 0) + 1);
    }
    const links = new Map(n.steps.map((s) => [s, arrivalLinks(n.canonical!, s, index)]));
    const entered = (hit: StoryHit) => { const entry = entryOf(hit, n.canonical!, index); return entry.length ? { entry } : {}; };
    const hits = n.canonical?.hits ?? [];
    const arrivals = hits.flatMap((hit, at): MapArrival[] => {
      const link = hit.kind === 'arrival' ? [...links.values()].flat().find((l) => l.hit === hit) : undefined;
      if (!link) return [];
      const { file, line, fn } = index.identity(hit.site);
      return [{ name: link.name, file, line, fn, sentence: hit.sentence, before: n.steps.find((s) => hits.indexOf(s.stops[0]) > at)!.n, ...entered(hit) }];
    });
    const branches: MapNarrative['branches'] = [];
    const seen = new Set<string>();
    for (const story of n.variants) for (const hit of story.hits) {
      if (hit.kind !== 'step') continue;
      const site = index.identity(hit.site);
      if (n.stepIds.has(site.id) || n.folded.has(site.id) || seen.has(site.id)) continue;
      seen.add(site.id);
      branches.push({ file: site.file, line: site.line, fn: site.fn, sentence: hit.sentence, toldBy: story.test });
    }
    return {
      ...(n.intended ? { intended: { planned: n.intended.planned, changed: n.intended.after !== undefined, ranAsDeclared: ranAsDeclared(n), steps: n.intended.steps.flatMap((step) => {
        const order = n.intended!.after ?? n.intended!.ids;
        const at = step.change === 'added' || step.change === 'restated' ? step.planned : step.today ?? step.planned;
        return at ? [{ id: step.id, n: order.indexOf(step.id) + 1, change: step.change, file: at.file, line: at.line, fn: at.fn,
          sentence: (step.change === 'removed' ? step.today ?? at : at).sentence!, changes: stepChanges(step), planned: step.change !== 'kept' }] : [];
      }) } } : {}),
      slug: n.slug,
      tags: n.tags,
      title: n.title,
      summary: n.summary,
      file: n.file,
      line: n.declaredAt,
      command: testCommandOf(n.file),
      findings: narrativeFindings(n, index),
      canonical: n.canonicalTest,
      variants: n.variants.map((v) => v.test),
      steps: n.steps.map((s) => {
        const around = index.around(s.source);
        const files = reach.get(s.id) ?? new Map<string, Set<string>>();
        return {
          n: s.n,
          file: s.source.file,
          line: s.source.line,
          fn: s.source.fn,
          sentence: s.sentence,
          cause: causes.get(s.id) ?? null,
          ...(headlines.has(s.id) ? { section: headlines.get(s.id) } : {}),
          ...(s.source.after ? { after: { arrivals: links.get(s)!.map((l) => l.name), via: s.source.after.via } } : {}),
          ...entered(s.stops[0]),
          stops: s.stops.length,
          range: around?.range ?? null,
          reachedBy: { tests: [...files.values()].reduce((a, t) => a + t.size, 0), files: [...files.keys()].sort() },
          named: markersFor(backlinks, { fn: s.source.fn, file: s.source.file, linked: [] })
            .map(({ entry, via }) => ({ kind: entry.kind, title: entry.title, page: rel(entry.page), line: entry.line, via: via.tier })),
          callers: around?.callers ?? [],
          callees: around?.callees ?? [],
          alsoIn: (shared.find((x) => x.site.id === s.id)?.tellers ?? []).filter((m) => m !== n)
            .map((m) => ({ slug: m.slug, title: m.title, step: m.steps.find((theirs) => theirs.id === s.id)?.n ?? null })),
        };
      }),
      arrivals,
      branches,
      ridesOn: [...[...rides].map(([m, hits]) => ({ slug: m.slug, title: m.title, hits })),
        ...n.rides.filter((m) => !rides.has(m) && n.ridesOn.includes(m.title)).map((m) => ({ slug: m.slug, title: m.title, hits: 0 }))],
      riddenBy: [],
      editedSince: ((ranAt) => [...new Set([...n.steps.map((s) => s.source.file), ...arrivals.map((a) => a.file), ...branches.map((b) => b.file)])]
        .filter((f) => statSync(join(ROOT, f)).mtimeMs > ranAt).sort())(existsSync(storyFile(n.file)) ? statSync(storyFile(n.file)).mtimeMs : 0),
    };
  });
  for (const n of out) for (const r of n.ridesOn) if (r.hits) out.find((m) => m.slug === r.slug)!.riddenBy.push(n.slug);

  // What the snapshot was read from: the stories, the files holding a site, the narrative tests, the pages that name code.
  const inputs: Record<string, number | null> = {};
  const add = (file: string) => { const abs = join(ROOT, file); if (existsSync(abs)) inputs[file] = statSync(abs).mtimeMs; };
  if (existsSync(STORIES_DIR)) for (const f of readdirSync(STORIES_DIR)) add(rel(join(STORIES_DIR, f)));
  for (const file of index.siteFiles()) add(file);
  for (const n of out) for (const s of n.steps) for (const x of [...n.arrivals.flatMap((a) => (a.entry ?? []).flatMap((h) => [h, ...h.from])), ...s.callers, ...s.callees, ...(s.entry ?? []).flatMap((h) => [h, ...h.from])]) add(x.file);
  for (const f of index.narrativeTestFiles()) add(f);
  for (const p of PAGES) add(p.page);
  for (const file of reviewFiles(config.review ?? {})) {
    inputs[file] = existsSync(join(ROOT, file)) ? statSync(join(ROOT, file)).mtimeMs : null;
  }
  for (const f of toolSources()) add(f);
  const log = headLog(ROOT);
  if (log) add(rel(log));

  // A journey's test, and its folder, which moves when a journey is added there.
  const journeys = readJourneys();
  for (const j of journeys) { add(j.file); add(dirname(j.file)); }

  // The plans: every file a site, a comment or a todo sits in is an input, and so are the feature's two markdown files.
  const plans = derivePlans(stories, narratives, index, sources).map((plan) => {
    const { groups, snapshot: _snapshot, referenceFiles, ...rest } = plan;
    for (const file of referenceFiles ?? []) add(file);
    for (const piece of plan.pieces) for (const x of [...piece.sites, ...piece.statics, ...piece.todos]) add(x.file);
    for (const c of plan.journeyCases) add(c.file);
    // A file of the folder that is not there yet is an input too: the day it is written, the map is rebuilt.
    for (const f of ['spec.md', 'plan.md', 'plan.approved.json', 'plan-feedback.json']) {
      const file = `${featureFolder(plan.feature)}/${f}`;
      inputs[file] = existsSync(join(ROOT, file)) ? statSync(join(ROOT, file)).mtimeMs : null;
    }
    const shells = plan.pieces.flatMap((x) => x.sites).filter((x) => x.change === 'added');
    return {
      ...rest,
      groups: groups.map((g) => ({ kind: g.kind, narrative: g.narrative, slugs: g.pieces.map((x) => x.slug) })),
      calledFrom: Object.fromEntries(shells.map((shell) => [shell.id, sitesNaming(plan, shell).map((x) => ({ file: x.file, line: x.line, slug: x.slug }))])),
      lotsLeft: Object.fromEntries((plan.doc?.lots ?? []).map((lot) => [lot.slug, lotLeft(plan, lot)])),
      // The files a built place is marked by a comment in: those the stack reads no call in.
      builtByComment: [...new Set(plan.pieces.flatMap((piece) => piece.statics).filter((x) => x.place !== undefined && !index.reads(x.file)).map((x) => x.file))],
      items: reviewItems(plan),
      ...findings(plan),
    };
  });

  return { builtAt: new Date().toISOString(), inputs, narratives: out, journeys, plans, stale: stale.map((file) => ({ file, command: testCommandOf(file) })), unrecorded: unrecorded.map((file) => ({ file, command: testCommandOf(file) })), unplaced: index.unplaced(), narrativeIssues: narrativeIssues(narratives, index, sources) };
}

// A failure the tooling words itself (a story older than its source, a malformed tag) is one line: its message
// says what to do. Anything else is a defect of this script, and keeps its stack.
const map = (() => {
  try {
    return build();
  } catch (err) {
    if (!(err instanceof Error) || !/^comprehension-[a-z]+: /.test(err.message)) throw err;
    console.error(`map-build: ${err.message}`);
    process.exit(1);
  }
})();
mkdirSync(dirname(NARRATIVE_MAP), { recursive: true });
writeFileSync(NARRATIVE_MAP, JSON.stringify(map));
console.error(`map-build: ${rel(NARRATIVE_MAP)} — ${map.narratives.length} narratives, ${map.narratives.reduce((a, n) => a + n.steps.length, 0)} steps`);
