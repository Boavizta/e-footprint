/**
 * journey-render.ts — a design journey's page, generated from a run of its journey test.
 *
 *   <the journeys' command>                     # writes specs/design/journeys-generated/<journey>/
 *   npm run journey:render                      # writes specs/design/journeys-generated/<journey>.html
 *                                               # and specs/features/<feature>/spec.html
 *
 * `npm run comprehension` runs it too, and keeps these pages drawn (`dev.ts`). With no run on disk it renders
 * nothing and says so; a feature whose journeys have no run is named, with the command that gives one.
 *
 * Reads what the stack's journey helper wrote for each journey — `journey.json`, one JSON per case
 * under `cases/`, the screens captured as HTML under `captures/`, the stylesheet under `css/` — and draws
 * one page. Nothing on it is declared here:
 *
 *  - the spine is the first case (lowest line): its screens in order, each with its capture in a frame,
 *    its `why`, and before it what led there — the action, the `event` it fired, the narrative steps the
 *    app crossed, each linked to its anchor on the narrative's page. The link is made by call
 *    site: the browser's hit is mapped to source coordinates by the collector, and the step it is comes
 *    from `render.ts`'s own derivation over the unit stories, so the two
 *    pages cannot disagree on what "step 5" is. Without stories the steps are listed unlinked;
 *  - a variant is any later case. It is attached by comparing its screen sequence with the spine's: a
 *    screen whose id the spine has and whose DOM differs is a DATA variant, drawn under that screen with
 *    the differing elements outlined; a screen whose id the spine lacks is an ACTION branch, drawn under
 *    the screen the variant was at before it; a screen identical to the spine's is where it joins and is
 *    not drawn again;
 *  - "what can be done from here" is the screen's controls as the accessibility tree names them, grouped
 *    by role and name. A control is WALKED when some case acted on it at that screen, with the screen that
 *    followed; the rest are listed as not walked;
 *  - a planned screen (`screen(…, { planned })`) is drawn against its mockup fragment, which must carry
 *    the screen's address (`data-journey-screen`), what differs outlined on both sides, and what is gone pointed at
 *    in the mockup where it stood, with its name;
 *  - a new screen (`plannedScreen(…)`) is drawn after the screen it is reached from, with what the user does
 *    there, nothing outlined since neither is a change of the other. When the feature changes that screen too, it
 *    is reached from its mockup. One row holds a chain of them, and a screen is drawn once (`rowsOf`). Once a
 *    case reaches it, its capture is held against the mockup as a changed screen's is;
 *  - what stays in sight of a cause is the action, with a link to its event in the code, and the flows it crosses. Two
 *    folded lines hold the rest:
 *    the server, a boundary row for each named step (`serverStep`) with what the app sent, what the stub answered, and
 *    the test that pins what the real server does, those that are part of something the app does whatever the screen
 *    (`partOf`) last and counted apart; and the mechanisms the cause rides on.
 *
 * A feature's spec page is drawn from the same run: its `spec.md` (the intent), then each journey the feature plans
 * something on (`planned` on a screen, `todo` and `plannedScreen` beside the cases), the changed screens today against
 * their mockup and the new ones after the screen they are reached from, with the cases to add, the unchanged ones named and linked; then what those screens ride on (`Rides`): the narrative
 * steps crossed, what no narrative tells, the server steps a stub answered. A feature with no `spec.md` gets none.
 *
 * The page is a grid of cells, one per spine screen, as many per row as the window fits: on top of a cell the
 * screen's number and id, then what led to it, under it the capture scaled down (the frame stays 400 × 800, the capture's viewport) with
 * its text in a narrow column beside it. A screen something is planned from takes a
 * whole row: its capture, drawn once, then a band for each feature with what it plans there. A screen's variants are
 * a band across the row below it, headed with the screen's number. A journey of one or two screens
 * is centred and drawn larger.
 *
 * Two captures are compared by `capture-diff.ts`.
 * Captures are embedded as `srcdoc` frames, so styles do not leak either way and the page can restore
 * the scroll offsets a capture carries as attributes. The page is not committed (`.gitignore`).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Cause, Control, JourneyCase, NewScreen, ScreenRecord, ServerCall, StorySite } from './stack';
import { compare } from './capture-diff';
import { blocksHtml, parseIntent } from './intent-md';
import { renderStamp } from './render-stamp';
import { FEATURES as FEATURES_FOLDER, JOURNEYS, MAP_DIR, PAGES, ROOT, config, featureFolder, typed } from './config';
import { openSource } from './project-stack';
import { PLANS_DIR, INDEX_PAGE, NO_STORIES, SourceIndex, captureId, deriveNarratives, generatedPages, homeLink, readPlanSources, readStories, storiesOn, renderIndexPage, specsAwaited, type Narrative } from './render';

const OUT = join(ROOT, JOURNEYS);
/** This script, from the root: an input of what it writes. */
const SELF = relative(ROOT, fileURLToPath(import.meta.url));
/** From a journey page to the narrative pages, and from a feature's spec page to the journey pages. A feature
 *  folder and the journeys' folder are both two folders under the documents', so one page's links serve the other. */
const TO_PAGES = relative(OUT, join(ROOT, PAGES));
const TO_JOURNEYS = relative(join(ROOT, featureFolder('a-feature')), OUT);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A file of the repo as a link VS Code opens, at the line when one is given. The pages are rendered for this checkout and never committed, so the path is absolute. */
const src = (file: string, line?: number | null, text?: string, title?: string): string =>
  `<a class="src"${title ? ` title="${esc(title)}"` : ''} href="vscode://file/${join(ROOT, file).split('/').map(encodeURIComponent).join('/')}${line ? `:${line}:1` : ''}">${esc(text ?? (line ? `${file}:${line}` : file))}</a>`;
/** Markdown-lite, as a narrate sentence: `**bold**` and backticks. */
const lite = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');

// ── the narrative index ──────────────────────────────────────────────────────────────────────────────────

/** Where a `narrate` site is told: a numbered step of a narrative's canonical case (`n`), or a branch that case does not take and another case of the narrative does (`branch`, that case's title). */
interface StepLink { narrative: Narrative; n: number | null; branch: string | null; href: string }

/** A narrative of the inner workings, by its tag: a journey's page folds what it crosses of one. */
const isMechanism = (narrative: Narrative): boolean => narrative.tags.includes('mechanism');

function narrativeIndex(): { linkOf: (site: StorySite, sentence: string) => StepLink | null; stories: number } {
  const recorded = readStories();
  if (recorded.length === 0) return { linkOf: () => null, stories: 0 };
  const index = new SourceIndex(openSource());
  const { stories } = storiesOn(index, recorded);
  const narratives = deriveNarratives(stories, index);
  const byId = new Map<string, StepLink>();
  const pageOf = (narrative: (typeof narratives)[number]) => `${TO_PAGES}/narratives/${narrative.slug}.html`;
  for (const narrative of narratives) {
    const page = pageOf(narrative);
    for (const step of narrative.steps) byId.set(step.id, { narrative, n: step.n, branch: null, href: `${page}#${narrative.slug}-step-${step.n}` });
  }
  // A canonical case takes one path. The `narrate` on a branch it does not take (the gate's offline exit, a
  // disabled live read) has no step number: it is told by the first other case of the narrative that reaches it.
  for (const narrative of narratives) {
    const page = pageOf(narrative);
    for (const story of narrative.variants) for (const hit of story.hits) {
      if (hit.kind !== 'step') continue;
      const id = index.identity(hit.site).id;
      if (!byId.has(id) && !narrative.folded.has(id)) byId.set(id, { narrative, n: null, branch: story.test, href: `${page}#${narrative.slug}` });
    }
  }
  return {
    stories: stories.length,
    // A capture names a site by its line too: it is found where it is now (`SourceIndex.siteNow`).
    linkOf: (site, sentence) => byId.get(index.siteNow(site.file, site.line, 'step', sentence)?.id ?? '') ?? null,
  };
}

// ── the journey ──────────────────────────────────────────────────────────────────────────────────────────

interface Loaded { dir: string; slug: string; cases: JourneyCase[]; html: (c: JourneyCase, s: ScreenRecord) => string }

function load(slug: string): Loaded {
  const dir = join(OUT, slug);
  const cases = readdirSync(join(dir, 'cases')).filter((f) => f.endsWith('.json')).sort()
    .map((f) => JSON.parse(readFileSync(join(dir, 'cases', f), 'utf8')) as JourneyCase)
    .sort((a, b) => a.line - b.line);
  // A return whose DOM is the first visit's wrote no file: it reads the first visit's.
  const html = (c: JourneyCase, s: ScreenRecord): string => readFileSync(join(dir, s.capture ?? c.screens[s.returnsTo!].capture!), 'utf8');
  return { dir, slug, cases, html };
}

/** The screens the features add to a journey. */
const newScreensOf = (J: Loaded): NewScreen[] => J.cases[0].journey.newScreens ?? [];

/** Every feature that plans something on a journey: a screen it changes, a screen it adds, a case. */
const featuresOf = (J: Loaded): Set<string> => new Set([...J.cases[0].screens.flatMap((s) => (s.planned ? [s.planned.feature] : [])), ...(J.cases[0].journey.todos ?? []).map((t) => t.feature), ...newScreensOf(J).map((n) => n.feature)]);

/** A screen as the run captured it, the reference case first; null when no case reaches it. */
function captured(J: Loaded, id: string): { c: JourneyCase; s: ScreenRecord } | null {
  for (const c of J.cases) for (const s of c.screens) if (s.id === id) return { c, s };
  return null;
}

/** The ids that lead to a new screen, itself last: from the captured screen the chain of `from` starts at, or from the
 *  id that is neither captured nor planned. */
function trailOf(J: Loaded, n: NewScreen): string[] {
  const trail = [n.screen];
  for (let from: string | undefined = n.from; from !== undefined && !trail.includes(from);) {
    trail.unshift(from);
    from = captured(J, from) ? undefined : newScreensOf(J).find((o) => o.screen === trail[0])?.from;
  }
  return trail;
}

const controlKey = (controls: Control[], c: Control) =>
  `${c.role ?? c.tag}|${c.name ?? ''}|${controls.filter((o) => o.i < c.i && o.role === c.role && o.name === c.name).length}`;

interface Walk { to: string | null; caseTitle: string; canonical: boolean; events: string[] }

/** Every control some case acted on, by the screen it was on: `<screen id>` → `<role|name|ordinal>` → where it led. */
function walks(cases: JourneyCase[]): Map<string, Map<string, Walk[]>> {
  const out = new Map<string, Map<string, Walk[]>>();
  cases.forEach((c, ci) => {
    const segments: Array<{ from: ScreenRecord; causes: Cause[]; to: string | null }> = [];
    c.screens.forEach((s, k) => { if (k > 0) segments.push({ from: c.screens[k - 1], causes: s.before, to: s.id }); });
    if (c.screens.length > 0) segments.push({ from: c.screens[c.screens.length - 1], causes: c.after, to: null });
    for (const { from, causes, to } of segments) {
      for (const cause of causes) {
        if (cause.kind !== 'action' || cause.control == null) continue;
        const control = from.controls.find((x) => x.i === cause.control);
        if (!control) continue;
        const byKey = out.get(from.id) ?? new Map<string, Walk[]>();
        out.set(from.id, byKey);
        const key = controlKey(from.controls, control);
        byKey.set(key, [...(byKey.get(key) ?? []), { to, caseTitle: c.title, canonical: ci === 0, events: cause.events.map((e) => e.sentence) }]);
      }
    }
  });
  return out;
}

/** Letters and digits in lower case, accents off: what of a label a voice says. */
const spoken = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** What is wrong with a control's accessible name, if anything is. An emoji or a glyph beside words is not, nor a
 *  name that the rows of a list repeat: flagged, they hid the few names worth a fix. */
function nameFlags(c: Control): string[] {
  if (c.pointerOnly) return ['clickable, but no control in the accessibility tree'];
  // A <summary> is announced by its text, though the tree gives it no name.
  if (!c.name) return c.tag === 'summary' ? [] : ['unnamed'];
  if (c.placeholder && c.name === c.placeholder.trim() && !c.ariaLabel && !c.title) return ['named by its placeholder alone'];
  if (!spoken(c.name)) return ['symbol only'];
  // The text recorded is cut at 120 characters, maybe in a word. A field's text is its options or what it holds.
  const shown = ['input', 'select', 'textarea'].includes(c.tag) || !/\p{L}/u.test(c.text) ? '' : spoken(c.text.length === 120 ? c.text.replace(/\S+$/, '') : c.text);
  const said = spoken(c.name);
  return shown.split(' ').every((word) => said.includes(word)) ? [] : [`shows “${c.text}”, which its name does not say`];
}

/** A journey captured at another viewport than a phone's says so (`journey.viewport`): the frames take its size. A
 *  wide one is scaled down to 640 px, and the page is laid out for it (`html.wide`): the text under each frame. */
type Viewport = { viewport?: { width: number; height: number } };
const isWide = (meta: Viewport) => (meta.viewport?.width ?? 400) > 600;
const viewportStyle = (meta: Viewport): string => (meta.viewport
  ? `${isWide(meta) ? ' class="wide"' : ''} style="--vw:${meta.viewport.width}px;--vh:${meta.viewport.height}px${isWide(meta) ? `;--s:${(640 / meta.viewport.width).toFixed(3)}` : ''}"` : '');

/** A capture in a frame. `base` is the path from the page to the journey's folder, where its stylesheet is. */
function frame(html: string, base: string, label: string): string {
  const doc = html
    .replace(/href="[^"]*css\/(app-[a-f0-9]+\.css)"/, `href="${base}/css/$1"`)
    .replace('</head', '<style\n>[data-jd]{outline:2px solid #c026d3!important;outline-offset:1px;background-image:linear-gradient(#c026d314,#c026d314)!important}a[href]{pointer-events:none}.jg{all:initial;position:fixed;z-index:2147483647;display:grid;justify-items:start;padding-bottom:9px;cursor:help}.jg span{all:initial;cursor:help;font:600 13px/18px system-ui,sans-serif;color:#fff;background:#b91c1c;border-radius:4px;padding:0 6px;margin-bottom:1px;white-space:nowrap}.jg i{all:initial;position:absolute;left:var(--x,0);bottom:0;border:6px solid transparent;border-top:9px solid #b91c1c;border-bottom:0}.jg:not(:has(span)){width:12px}.jg.up{padding:9px 0 0}.jg.up i{bottom:auto;top:0;border:6px solid transparent;border-bottom:9px solid #b91c1c;border-top:0}</style\n></head');
  // The frame keeps the capture's own viewport (400 × 800) and is scaled down inside a wrapper of the scaled size.
  return `<div class="shot"><iframe class="cap" title="${esc(label)}" srcdoc="${esc(doc)}"></iframe></div>`;
}

/** The server steps a cause reached beside those the app takes whatever the screen (`partOf`), each once. */
const askedFor = (cause: Cause): ServerCall[] => [...new Map((cause.server ?? []).filter((c) => !c.partOf).map((c) => [c.name, c])).values()];
/** Who a cause is by, before `causeWhat`. */
const causeBy = (cause: Cause): string => (cause.kind === 'open' ? 'the case ' : cause.kind === 'action' ? `the ${config.actor} ` : cause.kind === 'page' ? 'with no action, ' : '');

/** What a cause is, as the rest of a sentence: "opens …", "taps …", "400 ms pass — …". `from` is the screen an action was taken on:
 *  its control names what was acted on, unless the control had taken another label by then ("Record", then "Stop"). */
function causeWhat(cause: Cause, from: ScreenRecord | null): string {
  const control = cause.kind === 'action' && cause.control != null ? from?.controls.find((c) => c.i === cause.control) : undefined;
  const then = cause.on?.ariaLabel || cause.on?.text;
  const relabelled = control && then && control.text && !(control.name ?? '').includes(then) && !control.text.startsWith(then);
  return cause.kind === 'open'
    ? `opens <code>${esc(cause.navigations[0] ?? cause.url)}</code>`
    : cause.kind === 'time'
    ? `${cause.elapsed!.ms} ms pass — ${lite(cause.elapsed!.why)}`
    : cause.kind === 'page'
    ? `${askedFor(cause).length ? 'the server answers' : 'the page goes on by itself'}`
    : `${esc(cause.type === 'click' ? 'taps' : cause.type === 'input' ? 'types in' : cause.type === 'keydown' ? `presses ${cause.key} on` : `${cause.type}s`)} ${control
      ? `<span class="ctl">${esc(control.role ?? control.tag)} “${esc(relabelled ? then : control.name ?? control.text)}”</span>`
      : `<span class="ctl">${esc(cause.on?.tag ?? '')} “${esc(cause.on?.ariaLabel ?? cause.on?.text ?? '')}”</span>`}`;
}

interface Pair { what: string; lines: number; changed: number }

/** A feature, linked to its spec page in a new tab when it has one (a `spec.md`). */
function specLink(feature: string): string {
  const folder = join(ROOT, featureFolder(feature));
  return existsSync(join(folder, 'spec.md'))
    ? `<a href="${esc(relative(OUT, join(folder, 'spec.html')))}" target="_blank"><code>${esc(feature)}</code></a>`
    : `<code>${esc(feature)}</code>`;
}

/** What a capture could not keep of the live screen, counted while it was taken; nothing when it kept everything. */
function lossy(s: ScreenRecord): string {
  const n = (count: number | undefined, one: string, many: string) => (count ? `${count} ${count === 1 ? one : many}` : null);
  const lost = [
    n(s.counts.blobUrls, 'blob URL dropped', 'blob URLs dropped'),
    n(s.counts.unreadableSheets, 'stylesheet unreadable', 'stylesheets unreadable'),
    n(s.counts.runningAnimations, 'endless animation caught mid-run', 'endless animations caught mid-run'),
    n(s.counts.media, 'audio or video element, not playing', 'audio or video elements, not playing'),
  ].filter(Boolean);
  return lost.length ? `<small class="facts bad">⚠ the capture may differ from the live screen: ${lost.join(' · ')}</small>` : '';
}

/** The cases a feature will add at a screen. */
function casesToAdd(c: JourneyCase, feature: string, screen: string): string {
  const todos = (c.journey.todos ?? []).filter((t) => t.feature === feature && t.screen === screen);
  return todos.length === 0 ? '' : `<div class="todos"><b>${todos.length} case${todos.length === 1 ? '' : 's'} to add here</b> <small>${src(c.journey.file)}</small><ul>${todos.map((t) => `<li>${lite(t.title)} <small>${src(c.journey.file, t.line, `line ${t.line}`)}</small></li>`).join('')}</ul></div>`;
}

/** A mockup drawn with today's stylesheet: it is an edited copy of a capture and links the one of the day it was
 *  copied. Null when the file is not there. */
function mockupHtml(file: string, css: string): string | null {
  const path = join(ROOT, file);
  return existsSync(path) ? readFileSync(path, 'utf8').replace(/<!--[\s\S]*?-->\n?/, '').replace(/css\/app-[a-f0-9]+\.css/, css) : null;
}

/** Said when a mockup names another screen than the one it is drawn for. */
const misaddressed = (mockup: string, address: string) => (new RegExp(`data-journey-screen="${address}"`).test(mockup) ? ''
  : `<p class="bad"><small>The mockup does not carry the address <code>${esc(address)}</code>: it may be a copy of another screen.</small></p>`);

/** What a feature plans, a row at a time: a screen it changes, then the new ones reached from it, each from the one
 *  before. `from` says how the row starts, at the screen `start`: `changed`, today's capture then its mockup;
 *  `captured`, today's capture; `planned`, the mockup of another feature's new screen; `drawn`, on another row
 *  already, so a link; `missing`. */
interface Row { start: string; from: 'changed' | 'captured' | 'planned' | 'drawn' | 'missing'; news: NewScreen[] }

/** A feature's rows: the screens it changes or adds a case at, in the journey's order, then the other screens its new
 *  ones are reached from. A screen is drawn once, so the second new screen reached from it opens a row of its own. */
function rowsOf(J: Loaded, feature: string): Row[] {
  const { screens, journey } = J.cases[0];
  const changes = (s: ScreenRecord | undefined) => s?.planned?.feature === feature;
  const rows: Row[] = screens.filter((s, k) => screens.findIndex((o) => o.id === s.id) === k)
    .filter((s) => changes(s) || (journey.todos ?? []).some((t) => t.feature === feature && t.screen === s.id))
    .map((s) => ({ start: s.id, from: changes(s) ? 'changed' : 'captured', news: [] }));
  const drawn = new Set(rows.map((r) => r.start));
  // The screen a new one is reached from comes first, wherever it is declared.
  const news = newScreensOf(J).filter((n) => n.feature === feature).sort((a, b) => trailOf(J, a).length - trailOf(J, b).length);
  for (const n of news) {
    const row = rows.find((r) => (r.news.at(-1)?.screen ?? r.start) === n.from);
    if (row) row.news.push(n);
    else {
      rows.push({ start: n.from, news: [n], from: drawn.has(n.from) ? 'drawn' : captured(J, n.from) ? 'captured'
        : newScreensOf(J).some((o) => o.screen === n.from) ? 'planned' : 'missing' });
    }
    drawn.add(n.from).add(n.screen);
  }
  return rows;
}

/**
 * A row drawn: the screen it starts at, then each new one with what the user does to reach it, its mockup and the
 * cases to add there. A mockup stands against today's capture, what differs outlined and what is gone pointed at. A
 * new screen a case reaches is no longer only a mockup: its capture stands before it, the differences outlined.
 * `anchor` gives the id a screen's figure is linked by, and the link to a screen drawn elsewhere. `shown` is the
 * screen whose capture the page already shows beside the row: it is not drawn again. `width` counts the figures.
 */
function rowBlock(J: Loaded, row: Row, feature: string, base: string, anchor: (screen: string) => string, shown: string | null = null): { html: string; pairs: Pair[]; width: number } {
  const spine = J.cases[0];
  const start = captured(J, row.start);
  const css = start?.s.css ?? spine.screens[0].css;
  const pairs: Pair[] = [];
  const figures: string[] = [];
  let width = 0;
  const figure = (id: string, state: string, html: string, says: string, { by = '', under = '', at = '' } = {}) => { width += 1; figures.push(
    `<figure${at ? ` id="${esc(at)}"` : ''}><figcaption>${by ? `<span>The ${esc(config.actor)} ${lite(by)} →</span>` : ''}<span>${by ? '<span class="new">New screen</span> ' : ''}<b>${esc(id)}</b> · ${state}</span></figcaption>${frame(html, base, `${id} ${state}`)}<p class="says">${esc(says)}</p>${under}</figure>`); };
  const facts = (text: string) => `<p class="facts"><small>${text}</small></p>`;
  /** A mockup's figure, against the capture of the same screen when there is one. */
  const against = (id: string, capture: { state: string; html: string; why: string } | null, planned: { mockup: string; what: string }, under: string, by = '', at = '') => {
    const mockup = mockupHtml(planned.mockup, css);
    const today = capture?.state === 'today';
    const cmp = capture && mockup !== null ? compare(capture.html, mockup, { pointed: today }) : null;
    if (capture && !(today && shown === id)) figure(id, `${capture.state} (captured)`, cmp?.a ?? capture.html, capture.why, { by, at });
    if (cmp) pairs.push({ what: `${id} ${capture!.state} → its ${feature} mockup`, lines: cmp.linesA, changed: cmp.onlyA + cmp.onlyB });
    if (mockup === null) { figures.push(`<div${at && !capture ? ` id="${esc(at)}"` : ''}><p class="bad">The mockup ${src(planned.mockup)} of <code>${esc(id)}</code> does not exist.</p>${under}</div>`); return; }
    figure(id, `${cmp ? `planned (mockup), differences outlined${cmp.gone.length ? ', what is gone pointed at' : ''}` : 'mockup'}`, cmp?.b ?? mockup, planned.what, {
      by: capture ? '' : by, at: capture ? '' : at,
      under: `${under}${facts(`mockup ${src(planned.mockup)}`)}${misaddressed(mockup, `${J.slug}#${id}`)}${cmp && cmp.onlyA + cmp.onlyB === 0 && today ? '<p class="bad"><small>The mockup is today\'s capture, unedited: it plans no change.</small></p>' : ''}`,
    });
  };

  const casesAt = (id: string) => casesToAdd(spine, feature, id);
  const via = newScreensOf(J).find((o) => o.screen === row.start);
  if (row.from === 'changed') {
    const s = spine.screens.find((o) => o.id === row.start)!;
    against(row.start, { state: 'today', html: J.html(spine, s), why: s.why }, s.planned!, casesAt(row.start));
  } else if (row.from === 'captured' && shown === row.start) { if (casesAt(row.start)) figures.push(`<div>${casesAt(row.start)}</div>`); }
  else if (row.from === 'captured') figure(row.start, 'today (captured)', J.html(start!.c, start!.s), start!.s.why, { under: casesAt(row.start) });
  else if (row.from === 'planned') against(row.start, null, via!, '');
  const lead = row.from === 'drawn' ? `<p class="reach">From <a href="#${esc(anchor(row.start))}"><code>${esc(row.start)}</code></a>, drawn on another row:</p>`
    : row.from === 'missing' ? `<p class="reach bad">No case reaches <code>${esc(row.start)}</code>, the screen this one is reached from.</p>` : '';
  for (const n of row.news) {
    const built = captured(J, n.screen);
    const cases = casesAt(n.screen);
    against(n.screen, built && { state: 'built', html: J.html(built.c, built.s), why: built.s.why }, n,
      `${cases}${cases || built ? '' : '<p class="bad"><small>No case is planned at this screen: nothing would say it is still to build.</small></p>'}${facts(`declared at ${src(spine.journey.file, n.line, `line ${n.line}`)}`)}`, n.by, anchor(n.screen));
  }
  return { pairs, width, html: `<div class="planned">${lead}<div class="pair row${row.news.length ? ' led' : ''}">${figures.join('')}</div></div>` };
}

/** Three screens or more captured wide are scaled down to stand side by side. */
const scaled = (meta: Viewport, figures: number): string => (figures > 2 && isWide(meta) ? ` style="--s:${(450 / meta.viewport!.width).toFixed(3)}"` : '');

function render(slug: string, linkOf: (site: StorySite, sentence: string) => StepLink | null): { html: string; report: string[] } {
  const J = load(slug);
  const [spine, ...variants] = J.cases;
  if (!spine) throw new Error(`journey-render: ${slug} has no case — run its journey test`);
  const meta = spine.journey;
  const walked = walks(J.cases);
  /** `<role> "<name>" — <flag>` → the screens it was seen on. */
  const flaggedNames = new Map<string, Set<string>>();

  // Ids are addresses: unique on the spine, a second occurrence only as a declared return.
  const firstVisit = new Map<string, ScreenRecord>();
  for (const s of spine.screens) if (!firstVisit.has(s.id)) firstVisit.set(s.id, s);
  const pairs: Pair[] = [];

  const causeHtml = (cause: Cause, from: ScreenRecord | null): string => {
    const what = causeWhat(cause, from);
    const url = cause.kind === 'action' || cause.kind === 'page' ? (cause.navigations.length ? ` · URL → <code>${esc(cause.navigations[cause.navigations.length - 1])}</code>` : '') : '';
    // An event's sentence mostly says the tap again: the link to its place in the code holds it as its title. With no
    // tap, what happened is said: the event, and what the server answered.
    const link = (e: Cause['events'][number], title?: string) => ` <small>· ${src(e.site.file, e.site.line, `${basename(e.site.file)}:${e.site.line}`, title)}</small>`;
    const happened = cause.kind === 'action' ? '' : [
      ...cause.events.map((e) => `<div class="crossed">${lite(e.sentence)}${link(e)}</div>`),
      ...(cause.kind === 'page' ? askedFor(cause).map((c) => `<div class="crossed"><b>${esc(c.name)}</b>: ${lite(c.does)}</div>`) : []),
    ].join('');
    const events = cause.kind !== 'action' ? '' : cause.events.map((e) => link(e, e.sentence)).join('');
    // Steps by the narrative that owns each, in first-hit order.
    const groups = new Map<string, { narrative: Narrative | null; steps: Array<{ link: StepLink | null; site: StorySite; count: number }> }>();
    for (const step of cause.steps) {
      const link = linkOf(step.site, step.sentence);
      const key = link?.narrative.slug ?? '';
      const g = groups.get(key) ?? { narrative: link?.narrative ?? null, steps: [] };
      groups.set(key, g);
      g.steps.push({ link, site: step.site, count: step.count });
    }
    const crossing = (g: { narrative: Narrative | null; steps: Array<{ link: StepLink | null; site: StorySite; count: number }> }): string => {
      const numbered = g.steps.filter((s) => s.link?.n != null).sort((a, b) => a.link!.n! - b.link!.n!)
        .map((s) => `<a href="${esc(s.link!.href)}" title="${esc(s.site.file)}:${s.site.line} · ×${s.count}">${s.link!.n}</a>`);
      const others = g.steps.filter((s) => s.link?.n == null)
        .map((s) => (s.link ? `the branch at ${src(s.site.file, s.site.line, `${s.site.fn ?? '?'}:${s.site.line}`, `told by its case “${s.link.branch!}”`)}`
          : `<code title="×${s.count}">${esc(s.site.fn ?? '?')}</code> <small>${src(s.site.file, s.site.line)}</small>`));
      const steps = [...(numbered.length ? [`step${numbered.length === 1 ? '' : 's'} ${numbered.join(', ')}`] : []), ...others].join(', ');
      return g.narrative
        ? `<div class="crossed${isMechanism(g.narrative) ? ' mechanism' : ''}">${isMechanism(g.narrative) ? 'rides on' : 'crosses'} <b>${esc(g.narrative.title)}</b>: ${steps}</div>`
        : `<div class="crossed none">narrated, in no narrative's story: ${steps}</div>`;
    };
    const crossings = [...groups.values()];
    const flows = crossings.filter((g) => g.narrative && !isMechanism(g.narrative));
    const mechanisms = crossings.filter((g) => g.narrative && isMechanism(g.narrative));
    const untold = crossings.filter((g) => !g.narrative);
    // A capture written before `serverStep` existed has no list: it reached no named step.
    // The same request answered the same way is one row, counted: how often a page repeats a read varies from run to run.
    const calls = new Map<string, { call: ServerCall; times: number }>();
    for (const call of cause.server ?? []) {
      const key = JSON.stringify([call.name, call.method, call.path, call.sent, call.status, call.answered]);
      const seen = calls.get(key);
      if (seen) seen.times += 1;
      else calls.set(key, { call, times: 1 });
    }
    const server = [...calls.values()].sort((x, y) => Number(!!x.call.partOf) - Number(!!y.call.partOf)).map(({ call: c, times }) => `<details class="server"><summary><b>server · ${esc(c.name)}</b>${times > 1 ? ` <small>×${times}</small>` : ''} ${lite(c.does)}</summary>
        <small><code>${esc(c.method)} ${esc(decodeURIComponent(c.path))}</code>${c.sent === null ? '' : ` sent <code>${esc(JSON.stringify(c.sent))}</code>`} → answered ${c.status}${c.answered === null ? '' : ` <code>${esc(JSON.stringify(c.answered))}</code>`} · stubbed here; what the real server does is pinned by ${src(c.truth)}</small></details>`).join('');
    // Counted by step: how many calls a step takes varies from run to run. What the action asked for comes before what
    // the app asks whatever the screen (`partOf`).
    const asked = new Map<string, Set<string>>();
    for (const { call } of [...calls.values()].sort((x, y) => Number(!!x.call.partOf) - Number(!!y.call.partOf))) {
      asked.set(call.partOf ?? '', (asked.get(call.partOf ?? '') ?? new Set()).add(call.name));
    }
    const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
    const fold = (summary: string, inside: string) => (inside ? `<details class="fold"><summary>${summary}</summary>${inside}</details>` : '');
    const serverFold = fold(`server: ${[...asked].map(([part, names]) => `${count(names.size, 'step')}${part ? ` of ${esc(part)}` : ''}`).join(' · ')}`, server);
    const ridesFold = fold(`rides on: ${[...(mechanisms.length ? [count(mechanisms.length, 'mechanism')] : []), ...(untold.length ? [`${count(untold[0].steps.length, 'step')} in no narrative`] : [])].join(' · ')}`,
      [...mechanisms, ...untold].map(crossing).join(''));
    return `<div class="cause ${cause.kind}"><div class="what">${causeBy(cause).replace(/^./, (c) => c.toUpperCase())}${what}${url}${events}</div>${happened}${flows.map(crossing).join('')}${serverFold}${ridesFold}</div>`;
  };

  /** What led to a screen. What the page still did of the screen before, when an action follows and nothing came of it, is left out. */
  const ledTo = (s: ScreenRecord, from: ScreenRecord | null): string => s.before
    .filter((c, i) => c.kind !== 'page' || i === s.before.length - 1 || c.events.length > 0 || c.navigations.length > 0 || askedFor(c).length > 0)
    .map((c) => causeHtml(c, from)).join('');

  const controlsHtml = (s: ScreenRecord): string => {
    const modal = s.controls.some((c) => c.inDialog);
    const scope = s.controls.filter((c) => !modal || c.inDialog);
    const behind = s.controls.length - scope.length;
    const groups = new Map<string, Control[]>();
    for (const c of scope) { const k = `${c.role ?? `(${c.tag})`}|${c.name ?? ''}`; groups.set(k, [...(groups.get(k) ?? []), c]); }
    let notWalked = 0;
    const rows = [...groups.values()].map((group) => {
      const c = group[0];
      const found = group.flatMap((g) => walked.get(s.id)?.get(controlKey(s.controls, g)) ?? []);
      const flags = nameFlags(c);
      for (const f of flags) {
        const key = `${c.role ?? c.tag} “${c.name ?? c.text}” — ${f}`;
        flaggedNames.set(key, (flaggedNames.get(key) ?? new Set()).add(s.id));
      }
      const to = found.length
        ? [...new Map(found.map((w) => [`${w.to}|${w.canonical}`, w])).values()].map((w) => `→ ${w.to ? `<a href="#${esc(w.to)}">${esc(w.to)}</a>` : 'stays'}${w.canonical ? '' : ` <small>(variant)</small>`}${w.events.length ? ` <small>· event</small>` : ''}`).join(' ')
        : c.disabled ? '<span class="muted">disabled here</span>' : '<span class="notwalked">not walked</span>';
      if (!found.length && !c.disabled) notWalked += group.length;
      return `<tr class="${found.length ? 'walked' : ''}"><td>${esc(c.role ?? `(${c.tag})`)}</td><td>“${esc(c.name ?? c.text)}”${group.length > 1 ? ` <small>×${group.length}</small>` : ''}${flags.map((f) => ` <span class="flag">${esc(f)}</span>`).join('')}</td><td>${to}</td></tr>`;
    }).join('');
    return `<details class="controls"><summary>What can be done from here — ${scope.length} control${scope.length === 1 ? '' : 's'}${modal ? ' in the sheet' : ''}, ${notWalked} not walked${behind ? ` <small>(${behind} more on the page behind the sheet: the accessibility tree still lists them)</small>` : ''}</summary><table>${rows}</table></details>`;
  };

  // A screen's address is what led to it: the page opened, or the last "URL →" above it.
  const facts = (c: JourneyCase, s: ScreenRecord) =>
    `<small class="facts">${s.capture ? `<a href="${esc(`${slug}/${s.capture}`)}">open the capture</a> · ` : ''}${src(c.journey.file, s.line, `line ${s.line}`)}</small>${lossy(s)}`;

  // Variants, attached by comparing screen sequences with the spine.
  const attached = new Map<string, string[]>();
  const attach = (at: string, html: string) => attached.set(at, [...(attached.get(at) ?? []), html]);
  for (const v of variants) {
    v.screens.forEach((s, k) => {
      const onSpine = firstVisit.get(s.id);
      if (onSpine) {
        const cmp = compare(J.html(spine, onSpine), J.html(v, s));
        if (cmp.onlyA + cmp.onlyB === 0) return; // where the variant joins the spine
        pairs.push({ what: `${s.id}: spine → variant “${v.title}”`, lines: cmp.linesA, changed: cmp.onlyA + cmp.onlyB });
        attach(s.id, `<div class="variant data">${frame(cmp.b, slug, `${s.id} — ${v.title}`)}
          <div class="note"><h4>Data variant — ${esc(v.title)}</h4><p class="why">${esc(s.why)}</p>
          <p class="facts"><small>same screen, other data${s.url === onSpine.url ? '' : `, at <code>${esc(s.url)}</code>`} · what differs from the spine's capture is outlined</small></p>${facts(v, s)}</div></div>`);
      } else {
        const from = k > 0 ? v.screens[k - 1] : null;
        const at = from && firstVisit.has(from.id) ? from.id : from ? from.id : spine.screens[0].id;
        attach(at, `<div class="variant action" id="${esc(s.id)}"><h4>Action branch — ${esc(v.title)}</h4>
          <div class="segment"><h3 class="step">${esc(s.id)}</h3>${ledTo(s, from)}</div>
          <div class="screen-body" id="${esc(captureId(s.id))}">${frame(J.html(v, s), slug, s.id)}<div class="side"><p class="why">${esc(s.why)}</p>${facts(v, s)}${controlsHtml(s)}</div></div></div>`);
      }
    });
  }

  // What each feature plans, a row at a time, each with the captured screen it starts from, or the first when it
  // starts from none.
  const rows = [...featuresOf(J)].flatMap((feature) => rowsOf(J, feature).map((row) => {
    const root = row.news.length ? trailOf(J, row.news[0])[0] : row.start;
    return { feature, row, at: captured(J, root) ? root : spine.screens[0].id };
  }));
  /** What is planned from the captured screen `at`, a feature at a time, the feature linked to its spec; null when
   *  nothing is. `shown`: the page shows that capture beside it. */
  const plansAt = (at: string, shown: boolean): { html: string; width: number } | null => {
    const mine = rows.filter((r) => r.at === at);
    if (mine.length === 0) return null;
    let width = 0;
    const html = [...new Set(mine.map((r) => r.feature))].map((feature) => {
      const drawn = mine.filter((r) => r.feature === feature)
        .map(({ row }) => rowBlock(J, row, feature, slug, (screen) => (captured(J, screen) && screen !== at ? `${feature}--${screen}` : screen), shown ? at : null));
      for (const block of drawn) { pairs.push(...block.pairs); width = Math.max(width, block.width); }
      return `<div class="plan"><h4>Planned in ${specLink(feature)}</h4>${drawn.map((block) => block.html).join('')}</div>`;
    }).join('');
    return { html, width };
  };

  /** The variants that hang under a screen, as one band across the row its cell is on. */
  const variantsUnder = (label: string, at: string): string => {
    const items = attached.get(at) ?? [];
    return items.length ? `<section class="under"><h4 class="of">Under ${label} — ${items.length} variant${items.length === 1 ? '' : 's'}</h4><div class="items">${items.join('')}</div></section>` : '';
  };

  // One cell per screen: what led to it on top, then the frame with its text beside. The cells flow in rows. A screen
  // something is planned from takes a whole row, with what is planned beside its capture.
  const spineHtml = spine.screens.map((s, k) => {
    const from = k > 0 ? spine.screens[k - 1] : null;
    const led = ledTo(s, from);
    if (from) {
      const cmp = compare(J.html(spine, from), J.html(spine, s));
      pairs.push({ what: `${from.id} → ${s.id}${s.returnsTo !== null ? ' (return)' : ''}`, lines: cmp.linesA, changed: cmp.onlyA + cmp.onlyB });
    }
    if (s.returnsTo !== null) {
      const moved = s.movedSinceFirstVisit;
      return `<section class="screen return"><div class="segment"><h3 class="step">↩ back at <a href="#${esc(s.id)}">${esc(s.id)}</a></h3>${led}</div>
        <div class="screen-body">${s.identicalToFirstVisit ? '' : frame(J.html(spine, s), slug, `${s.id} (return)`)}
          <div class="side"><p class="why">${esc(s.why)}</p>
          <p class="facts"><small>${s.identicalToFirstVisit ? 'the DOM is the first visit\'s, element for element' : '<b class="bad">the DOM differs from the first visit</b>'}${moved?.focus ? ' · the focus is no longer where it was' : ''}${moved?.scroll ? ' · the scroll offset moved' : ''}</small></p></div>
        </div></section>`;
    }
    const plans = plansAt(s.id, true);
    const text = `<div class="side"><p class="why">${esc(s.why)}</p>${facts(spine, s)}${controlsHtml(s)}</div>`;
    return `<section class="screen${plans ? ' planning' : ''}" id="${esc(s.id)}"${plans ? scaled(meta, plans.width + 1) : ''}><div class="segment"><h3 class="step"><span class="n">${k + 1}</span> ${esc(s.id)}</h3>${led}</div>
        <div class="screen-body" id="${esc(captureId(s.id))}">${plans
          ? `<div class="now"><h4>Today</h4>${frame(J.html(spine, s), slug, s.id)}${text}</div><div class="plans">${plans.html}</div>`
          : `${frame(J.html(spine, s), slug, s.id)}
          ${text}`}
        </div></section>
      ${variantsUnder(`<span class="n">${k + 1}</span> <a href="#${esc(s.id)}"><code>${esc(s.id)}</code></a>`, s.id)}`;
  }).join('\n');

  // An action branch can itself be branched from, or planned from: that hangs in a band of its own, after the spine.
  const orphans = [...new Set([...attached.keys(), ...rows.map((r) => r.at)])].filter((id) => !firstVisit.has(id)).map((id) => {
    const label = `the branch <a href="#${esc(id)}"><code>${esc(id)}</code></a>`;
    const plans = plansAt(id, false);
    return `${plans ? `<section class="under"${scaled(meta, plans.width)}><h4 class="of">From ${label}</h4><div class="plans">${plans.html}</div></section>` : ''}${variantsUnder(label, id)}`;
  }).join('');

  const path = [...spine.screens.map((s) => `<a href="#${esc(s.id)}">${esc(s.id)}</a>${s.returnsTo !== null ? ' ↩' : ''}`)].join(' → ');
  const branches = variants.map((v) => `<li>${esc(v.title)} <small>— ${v.screens.map((s) => esc(s.id)).join(' → ')}</small></li>`).join('');
  const noise = pairs.map((p) => `<tr><td>${esc(p.what)}</td><td>${p.changed}</td><td>${p.lines}</td></tr>`).join('');
  const report = [...flaggedNames].map(([what, screens]) => `${what} (${[...screens].join(', ')})`);
  const flagged = report.map((r) => `<li>${esc(r)}</li>`).join('');

  const html = `<!doctype html>
<html lang="en"${viewportStyle(meta)}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.name)} — journey</title>
<style>${STYLE}</style></head><body><main${spine.screens.length <= 2 && !isWide(meta) && rows.length === 0 ? ` class="few" style="--n:${spine.screens.length}"` : ''}>
<div class="top">
<div class="crumb">${homeLink(OUT)}design · journeys / ${esc(slug)} · <b>generated</b> from ${J.cases.length} case${J.cases.length === 1 ? '' : 's'} of ${src(meta.file)} · ${esc(renderStamp())} · clock fixed at ${esc(meta.now)}</div>
<h1>${esc(meta.name)}</h1>
<div class="intent"><p><b>Who</b> — ${esc(meta.who)}</p><p><b>Wants</b> — ${esc(meta.wants)}</p></div>
<div class="path"><b>Spine</b> — ${esc(spine.title)}: ${path}${branches ? `<ul>${branches}</ul>` : ''}</div>
</div>
<div class="spine${rows.length ? ' planned-from' : ''}">
${spineHtml}
${orphans}
</div>
<div class="end">
<div><h2>Controls with a poor name</h2><ul>${flagged || '<li>none</li>'}</ul></div>
<div><h2>How far apart two captures are</h2>
<table><tr><td><b>pair</b></td><td><b>lines that differ (both sides)</b></td><td><b>lines in the first</b></td></tr>${noise}</table></div>
</div>
</main>
<script>${SCRIPT}</script>
</body></html>
`;
  return { html, report };
}

const STYLE = `
/* --s: how much a captured screen is scaled down. The frame itself stays 400 × 800, the capture's viewport. */
:root{--ink:#1c1917;--mute:#78716c;--line:#e7e5e4;--bg:#fafaf9;--accent:#b45309;--plan:#6d28d9;--var:#0f766e;--vw:400px;--vh:800px;--s:.7;--fw:calc(var(--vw)*var(--s));--fh:calc(var(--vh)*var(--s))}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 ui-sans-serif,system-ui,sans-serif}
main{padding:16px 16px 64px}
h1{font-size:24px;margin:0 0 4px}h3{margin:0 0 6px;font-size:15px}h4{margin:0 0 6px;font-size:14px}
code{font:12px ui-monospace,monospace;background:#f5f5f4;padding:1px 4px;border-radius:4px}small,.muted{color:var(--mute)}a{color:#1d4ed8}
a.src{color:inherit;text-decoration:underline dotted;font:12px ui-monospace,monospace;overflow-wrap:anywhere}
.top{max-width:1100px}.crumb{color:var(--mute);font-size:12.5px;margin-bottom:10px}.intent{border-left:3px solid var(--accent);padding:2px 12px;margin:10px 0}
.intent p{margin:2px 0}.path{margin:10px 0 14px;font-size:13.5px}.path ul{margin:4px 0 0}
/* The spine: one cell per screen, as many per row as fit. A cell is two rows of the grid — what led to the screen,
   then the screen — so the frames of a row start level. A band of comparisons takes a whole row under its screen's;
   the next screen then fills the place left beside it (dense), so the screens keep their order. */
.spine{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(calc(var(--fw) + 260px),100%),1fr));grid-auto-flow:row dense;gap:12px}
.screen{grid-row:span 2;display:grid;grid-template-rows:subgrid;row-gap:0;min-width:0;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden;scroll-margin-top:8px}
.screen.return{background:transparent;border-style:dashed}
.segment{padding:6px 12px 8px;background:var(--bg);border-bottom:1px solid var(--line);overflow-wrap:anywhere}
.segment .step{font-size:16px;margin:0 0 4px}
.cause{padding:3px 0;font-size:13px;line-height:1.4}.cause .what{font-weight:600}.what small{font-weight:400}.ctl{background:#fef3c7;border-radius:4px;padding:0 4px;font-weight:600}
.crossed,.server,.fold{margin-left:12px;color:#44403c}.fold>summary{cursor:pointer;color:var(--mute);font-size:12px}.server{border-left:3px solid #0369a1;padding-left:8px;margin-top:4px}.server summary{cursor:pointer}.server>small{display:block;line-height:1.35}.server small code{font-size:11px}.crossed.mechanism,.crossed.none{color:var(--mute);font-size:12px}
.screen-body{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start;padding:12px;min-width:0}
.shot{flex:none;box-sizing:content-box;width:var(--fw);height:var(--fh);overflow:hidden;border:1px solid #d6d3d1;border-radius:8px;background:#fff}
iframe.cap{display:block;width:var(--vw);height:var(--vh);border:0;transform:scale(var(--s));transform-origin:0 0}
/* The text beside a frame: a narrow column no taller than the frame, scrolling past that, with a shadow where more is hidden. */
.side,.note{flex:1 1 200px;min-width:0;max-height:calc(var(--fh) + 2px);overflow:auto;overflow-wrap:anywhere;font-size:13.5px;
  background:linear-gradient(#fff 30%,#fff0) top/100% 24px no-repeat local,linear-gradient(#fff0,#fff 70%) bottom/100% 24px no-repeat local,
    linear-gradient(#0000001f,#0000) top/100% 8px no-repeat scroll,linear-gradient(#0000,#0000001f) bottom/100% 8px no-repeat scroll}
.screen.return .side{background:none}
.n{display:inline-block;background:var(--ink);color:#fff;border-radius:99px;width:22px;height:22px;text-align:center;font-size:12.5px;line-height:22px}
.why{font-size:14.5px;margin:6px 0 8px}.facts{display:block;margin:4px 0}
.controls{margin-top:10px;font-size:12.5px}.controls summary{cursor:pointer;font-weight:600}
table{border-collapse:collapse;width:100%;margin-top:6px}td{border-top:1px solid var(--line);padding:3px 6px;vertical-align:top}
.controls td{overflow-wrap:normal}.controls td:nth-child(2){overflow-wrap:anywhere}.controls td:first-child{padding-left:0;color:var(--mute)}
tr.walked td{background:#f0fdf4}.notwalked{color:var(--mute);white-space:nowrap}.flag{background:#fee2e2;color:#991b1b;border-radius:4px;padding:0 4px;font-size:11.5px}
.under{grid-column:1/-1;min-width:0;background:#fff;border:1px dashed #d6d3d1;border-radius:12px;padding:8px 12px 12px}
.under .of{color:var(--mute);font-weight:600}
.under .items{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:flex-start}
.variant{flex:1 1 520px;max-width:640px;min-width:0;display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start;border-left:3px solid var(--var);padding-left:12px}
.variant.action{display:block;flex-basis:600px;max-width:720px;scroll-margin-top:8px}.variant.action .segment{border:1px solid var(--line);border-radius:8px}.variant.action .screen-body{padding:12px 0 0}
.variant h4{color:var(--var)}.bad{color:#b91c1c}
.pair{display:flex;gap:8px;flex-wrap:wrap}figure{margin:0}figcaption{font-size:12px;color:var(--mute);margin-bottom:2px}
/* Under a frame, wrapped at its width: the paragraph asks no width of its own. */
.says{contain:inline-size;margin:6px 0 0;font-size:13.5px}
.end{margin-top:28px;border-top:1px solid var(--line);display:grid;grid-template-columns:repeat(auto-fit,minmax(min(440px,100%),1fr));gap:0 32px}.end h2{font-size:16px}.end>div{min-width:0;overflow-wrap:anywhere}
/* One screen per row and too narrow for text beside the frame: the text goes under it, at its full height. */
@media (max-width:560px){.side,.note{max-height:none;background:none}}
/* A journey of one or two screens: the cells take the middle of the window, and the screens are drawn larger. */
main.few{--s:.8;--fw:calc(var(--vw)*var(--s));--fh:calc(var(--vh)*var(--s));max-width:calc(var(--n)*772px + 20px);margin:0 auto}
main.few .spine{grid-template-columns:repeat(var(--n),minmax(0,1fr))}
@media (max-width:1123px){main.few .spine{grid-template-columns:minmax(0,1fr)}}
/* A journey captured wide (a desktop's viewport): a frame takes the width a phone's frame and its text take together,
   so the text goes under it at its full height, and a comparison takes the row. */
html.wide .spine{grid-template-columns:repeat(auto-fill,minmax(min(calc(var(--fw) + 26px),100%),1fr))}
html.wide .screen-body{flex-direction:column;flex-wrap:nowrap}
html.wide .side,html.wide .note{flex:none;width:100%;max-width:calc(var(--fw) + 2px);max-height:none;background:none}
html.wide .shot{max-width:100%}
html.wide .variant{flex:1 1 calc(var(--fw) + 20px);max-width:calc(var(--fw) + 20px);flex-direction:column;flex-wrap:nowrap}
html.wide .changes{grid-template-columns:minmax(0,1fr)}
/* A feature's spec page: the intent as cards, then each changed screen as today against its mockup. */
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:12px;margin:12px 0 4px}
.card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 14px;min-width:0;font-size:14px}
.rides{grid-template-columns:repeat(auto-fit,minmax(min(400px,100%),1fr))}.card ul ul{margin:2px 0 4px}.card .ctl{font-weight:500}
.card h2{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);margin:0 0 6px}.card p{margin:0 0 8px}.card ul{margin:0;padding-left:18px}.card li{margin:0 0 5px}
.card .slug{font:600 11px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;color:#4338ca;background:#eef2ff;border:1px solid #c7d2fe;border-radius:999px;padding:0 7px;margin-right:2px;white-space:nowrap}
.lead{color:var(--mute);margin:0 0 4px;font-size:13.5px}
h2.part{font-size:17px;margin:24px 0 2px}.changes{margin-top:8px}.change h3{font-size:16px;margin:0 0 4px}.change h3 small{font-weight:400}.change h3 small b{background:#ede9fe;border-radius:4px;padding:0 4px}
.changes{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(600px,100%),1fr));gap:12px}
.change{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px;min-width:0;scroll-margin-top:8px}
/* A screen something is planned from: a whole row, today's capture then what each feature plans, a band a feature. */
.planned-from{grid-auto-flow:row}
.planning{grid-column:1/-1}.planning,.under{--fw:calc(var(--vw)*var(--s));--fh:calc(var(--vh)*var(--s))}
.planning .screen-body,html.wide .planning .screen-body{flex-flow:row wrap;gap:12px 20px}
.now{flex:none;width:calc(var(--fw) + 2px);max-width:100%}.now .side{max-height:none;background:none}
.plans{flex:1 1 var(--fw);min-width:0;display:grid;gap:16px}.plan{border-left:3px solid var(--plan);padding-left:12px;min-width:0}.plan h4{color:var(--plan)}
.planned+.planned{margin-top:12px}
/* What a feature plans, in a row. Over a new screen, what leads to it: the captions then keep two lines, and today's
   capture beside them comes down as much, so the frames start level. */
.row{--fw:calc(var(--vw)*var(--s));--fh:calc(var(--vh)*var(--s));gap:12px}.row figure{scroll-margin-top:8px}
.row figcaption{contain:inline-size;display:flex;flex-direction:column;justify-content:flex-end}.row.led figcaption{min-height:3.2em}.row figcaption>span:first-child:not(:last-child){color:var(--ink);font-size:13.5px}
.planning .now>h4{margin-bottom:26px}.planning:has(.plan:first-child>.planned:nth-child(2) .led) .now>h4{margin-bottom:46px}
.row>div{width:var(--fw)}.row .todos,.row .facts,.row .bad{contain:inline-size}.row .todos{font-size:13.5px}
.reach{flex:0 0 100%;margin:0;font-size:14px}.new{background:var(--plan);color:#fff;border-radius:4px;padding:1px 6px;font-size:11.5px;font-weight:600}
html.wide .reach{flex:none}
.todos{margin-top:8px}.todos ul{margin:4px 0 0;padding-left:18px}.todos li{margin:0 0 5px}
`;

const SCRIPT = `
// A capture carries its scroll offsets as attributes and no script: the page applies them once a frame has laid out.
// A frame with outlined differences is scrolled to the first one when it is out of view, and its neighbour in a pair follows it.
const scrollers = (f) => [...f.contentDocument.querySelectorAll('[data-capture-scroll]')];
// What is gone from a mockup is pointed at where it stood, over the page, so that the layout stays the planned one.
// Of the places a label can take around its arrow, it takes the one that covers the least text.
const point = (f) => { try {
  const d = f.contentDocument, w = f.contentWindow;
  d.querySelectorAll('.jg').forEach((el) => el.remove());
  const box = (el) => el.getBoundingClientRect();
  const texts = [...d.querySelectorAll('input,select,textarea,img,svg')].map(box);
  for (const walk = d.createTreeWalker(d.body, 4); walk.nextNode();) if (walk.currentNode.data.trim()) {
    const range = d.createRange(); range.selectNodeContents(walk.currentNode); texts.push(...range.getClientRects());
  }
  const covers = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const beside = (a, b) => a.top < b.bottom && b.top < a.bottom && a.right <= b.left + 1;
  for (const at of d.querySelectorAll('[data-jg-before],[data-jg-end]')) for (const side of ['before', 'end']) {
    const labels = JSON.parse(at.getAttribute('data-jg-' + side) ?? '[]');
    if (!labels.length) continue;
    // Between two rows, the arrow can stand anywhere along them: from x to end.
    let x, y, end;
    if (side === 'before') {
      const here = box(at), prev = at.previousElementSibling && box(at.previousElementSibling);
      if (prev?.width && beside(prev, here)) { x = (prev.right + here.left) / 2; y = here.top; }
      else { x = here.left + 12; end = here.right - 12; y = prev?.height ? (prev.bottom + here.top) / 2 : here.top; }
    } else {
      const whole = box(at), last = [...at.children].reverse().map(box).find((b) => b.width && b.height);
      const style = w.getComputedStyle(at);
      if (!last) { x = whole.left + 12; y = whole.top; }
      else if (style.display.includes('flex') && !style.flexDirection.startsWith('column')) { x = Math.min(last.right + 8, whole.right); y = last.top; }
      else { x = last.left + 12; end = last.right - 12; y = last.bottom; }
    }
    const shown = labels.filter(([label]) => label);
    const el = d.createElement('div');
    el.className = 'jg'; el.title = labels.map(([, full]) => full).join('\\n');
    for (const [label] of shown) el.append(Object.assign(d.createElement('span'), { textContent: label }));
    el.append(d.createElement('i'));
    d.body.append(el);
    const { width, height } = box(el);
    let best = null;
    for (const along of end > x ? [0, .25, .5, .75, 1] : [0]) for (const up of [false, true]) for (const share of [0, .5, 1]) {
      const px = x + along * ((end ?? x) - x);
      const left = Math.max(4, Math.min(px - 12 - share * (width - 24), w.innerWidth - width - 4)), top = up ? y : y - height;
      const spot = { px, up, left, top, right: left + width, bottom: top + height };
      const cost = texts.reduce((sum, t) => sum + covers(spot, t), 0) + (top < 0 || spot.bottom > w.innerHeight ? 1e6 : 0);
      if (!best || cost < best.cost) best = { ...spot, cost };
    }
    el.classList.toggle('up', best.up);
    Object.assign(el.style, { left: best.left + 'px', top: best.top + 'px' });
    el.style.setProperty('--x', Math.max(0, Math.min(best.px - best.left - 6, width - 12)) + 'px');
    texts.push(best);
  }
} catch {} };
const settle = (f) => { try {
  for (const el of scrollers(f)) { const [t, l] = el.getAttribute('data-capture-scroll').split(',').map(Number); el.scrollTop = t; el.scrollLeft = l; }
  const first = f.contentDocument.querySelector('[data-jd],[data-jg-before],[data-jg-end]');
  // scrollIntoView reaches up through the frame into this page: the page is put back where the reader had it.
  if (first) { const x = scrollX, y = scrollY; first.scrollIntoView({ block: 'nearest' }); scrollTo(x, y); }
} catch {} };
const follow = (pair) => { try {
  const frames = [...pair.querySelectorAll('iframe.cap')];
  const lead = frames.find((f) => f.contentDocument.querySelector('[data-jd]'));
  if (!lead) return;
  for (const f of frames) if (f !== lead) scrollers(f).forEach((el, i) => { el.scrollTop = scrollers(lead)[i]?.scrollTop ?? el.scrollTop; });
} catch {} };
for (const f of document.querySelectorAll('iframe.cap')) {
  const done = () => { settle(f); const pair = f.closest('.pair'); if (pair) follow(pair); point(f); f.contentDocument?.addEventListener('scroll', () => point(f), true); };
  f.addEventListener('load', done); done();
}
`;

// ── a feature's spec page ────────────────────────────────────────────────────────────────────────────────

const FEATURES = join(ROOT, FEATURES_FOLDER);
const GENERATED = '<meta name="generator" content="journey-render">';

/**
 * `spec.md` as HTML: its title, the lines under it, then one card per `##` section. A section holds paragraphs
 * and `- ` lists and nothing else: the intent is prose, and what has a structure is declared on the journeys.
 */
function intentOf(file: string): { title: string; lead: string; cards: string } {
  const inline = (t: string) => lite(t).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  // The parser is shared with the plan page (`intent-md.ts`); an item's slug — a rule's name — is drawn as a chip.
  const intent = parseIntent(readFileSync(file, 'utf8'), file);
  return {
    title: intent.title,
    lead: blocksHtml(intent.lead, inline),
    cards: intent.sections.map((sec) => `<section class="card"><h2>${esc(sec.title)}</h2>${blocksHtml(sec.blocks, inline)}</section>`).join(''),
  };
}

/** A feature's spec as data, written beside the page for `comprehension_harness/map.mjs` (`npm run map -- spec <feature>`). */
interface SpecMap {
  feature: string;
  builtAt: string;
  /** Every file the spec was read from, with its modification time: `map.mjs` rebuilds when one moved. */
  inputs: Record<string, number>;
  intent: string;
  journeys: Array<{
    slug: string; name: string; file: string; who: string; wants: string; now: string;
    path: string[];
    changed: Array<{ id: string; why: string; planned: { what: string; mockup: string } | null; todos: Array<{ title: string; line: number }> }>;
    /** The screens the feature adds, each after the screen it is reached from. */
    added: Array<{ id: string; from: string; by: string; line: number; planned: { what: string; mockup: string }; todos: Array<{ title: string; line: number }> }>;
    unreached: Array<{ screen: string; title: string; line: number }>;
  }>;
  rides: {
    narratives: Array<{ slug: string; mechanism: boolean; title: string; at: Array<{ screen: string; to: number[]; from: number[] }>; branches: Array<{ file: string; line: number; fn: string | null; toldBy: string; at: string[] }> }>;
    orphans: Array<{ file: string; line: number; fn: string | null; at: string[] }>;
    silent: Array<{ what: string; at: string[] }>;
    server: Array<{ name: string; method: string; does: string; truth: string; at: string[] }>;
  };
}

/**
 * What a feature's changed screens ride on, read from the run: every case that reaches a changed screen is
 * followed from its opening to that screen, and through the segment that leaves it. Out come the narrative
 * steps crossed, with the branches a narrative's other cases tell (the plan's input); the server steps answered
 * by a stub, where the run saw nothing of the real path; and, drawn only when there is one, what was crossed
 * that no case of any narrative reaches — a `narrate` no narrative test crosses, or an action that crosses no
 * step of a product narrative (the narrate stage's queue).
 * Candidates, all three: a step crossed is not a step the feature changes, and a change with no screen
 * (a migration, a type) is on no list.
 */
class Rides {
  private narratives = new Map<string, {
    narrative: Narrative; page: string; href: Map<number, string>;
    at: Map<string, { to: Set<number>; from: Set<number> }>;
    branches: Map<string, { site: StorySite; told: string; at: Set<string> }>;
  }>();
  private orphans = new Map<string, { site: StorySite; at: Set<string> }>();
  private silent = new Map<string, Set<string>>();
  private server = new Map<string, { call: ServerCall; at: Set<string> }>();

  constructor(private linkOf: (site: StorySite, sentence: string) => StepLink | null) {}

  walk(J: Loaded, id: string): void {
    const address = `${J.slug}#${id}`;
    for (const c of J.cases) {
      const k = c.screens.findIndex((s) => s.id === id);
      if (k < 0) continue;
      c.screens.slice(0, k + 1).forEach((s, i) => { for (const cause of s.before) this.cause(address, 'to', cause, i > 0 ? c.screens[i - 1] : null); });
      for (const cause of c.screens[k + 1]?.before ?? c.after) this.cause(address, 'from', cause, c.screens[k]);
    }
  }

  private cause(address: string, side: 'to' | 'from', cause: Cause, from: ScreenRecord | null): void {
    let product = false;
    for (const step of cause.steps) {
      const link = this.linkOf(step.site, step.sentence);
      if (!link) {
        const key = `${step.site.file}:${step.site.line}`;
        const orphan = this.orphans.get(key) ?? { site: step.site, at: new Set<string>() };
        this.orphans.set(key, orphan);
        orphan.at.add(address);
        continue;
      }
      if (!isMechanism(link.narrative)) product = true;
      const entry = this.narratives.get(link.narrative.slug) ?? { narrative: link.narrative, page: link.href.split('#')[0], href: new Map(), at: new Map(), branches: new Map() };
      this.narratives.set(link.narrative.slug, entry);
      if (link.n === null) {
        const key = `${step.site.file}:${step.site.line}`;
        const branch = entry.branches.get(key) ?? { site: step.site, told: link.branch!, at: new Set<string>() };
        entry.branches.set(key, branch);
        branch.at.add(address);
        continue;
      }
      entry.href.set(link.n, link.href);
      const at = entry.at.get(address) ?? { to: new Set<number>(), from: new Set<number>() };
      entry.at.set(address, at);
      at[side].add(link.n);
    }
    for (const call of cause.server ?? []) {
      const seen = this.server.get(call.name) ?? { call, at: new Set<string>() };
      this.server.set(call.name, seen);
      seen.at.add(address);
    }
    // A cause that crosses no step of a product narrative: what it ran is told nowhere.
    if (!product) {
      const what = `${causeBy(cause)}${causeWhat(cause, from)}`;
      this.silent.set(what, (this.silent.get(what) ?? new Set<string>()).add(`${side === 'to' ? 'before' : 'from'} ${address}`));
    }
  }

  /** The same facts as `html()`, plain: what `npm run map -- spec <feature>` prints for an agent. */
  data(): SpecMap['rides'] {
    const nums = (ns: Set<number>) => [...ns].sort((a, b) => a - b);
    return {
      narratives: [...this.narratives.values()].map((e) => ({
        slug: e.narrative.slug,
        mechanism: isMechanism(e.narrative),
        title: e.narrative.title,
        at: [...e.at].map(([screen, at]) => ({ screen, to: nums(at.to), from: nums(at.from) })),
        branches: [...e.branches.values()].map((b) => ({ file: b.site.file, line: b.site.line, fn: b.site.fn ?? null, toldBy: b.told, at: [...b.at] })),
      })),
      orphans: [...this.orphans.values()].map((o) => ({ file: o.site.file, line: o.site.line, fn: o.site.fn ?? null, at: [...o.at] })),
      silent: [...this.silent].map(([what, at]) => ({ what: what.replace(/<[^>]+>/g, ''), at: [...at] })),
      server: [...this.server.values()].map((v) => ({ name: v.call.name, method: v.call.method, does: v.call.does, truth: v.call.truth, at: [...v.at] })),
    };
  }

  html(): string {
    const steps = (href: Map<number, string>, ns: Set<number>) => [...ns].sort((a, b) => a - b).map((n) => `<a href="${esc(href.get(n)!)}">${n}</a>`).join(' ');
    const code = (xs: Iterable<string>) => [...xs].map((x) => `<code>${esc(x)}</code>`).join(', ');
    const row = (mechanism: boolean) => [...this.narratives.values()].filter((e) => isMechanism(e.narrative) === mechanism).map((e) => `<li><b><a href="${esc(e.page)}#${esc(e.narrative.slug)}">${esc(e.narrative.title)}</a></b>
        <ul>${[...e.at].map(([address, at]) => `<li><code>${esc(address)}</code> — ${[at.to.size ? `to reach it, steps ${steps(e.href, at.to)}` : '', at.from.size ? `from it, steps ${steps(e.href, at.from)}` : ''].filter(Boolean).join('; ')}</li>`).join('')}${
          [...e.branches.values()].map((b) => `<li>the branch at ${src(b.site.file, b.site.line, `${b.site.fn ?? '?'}:${b.site.line}`)}, told by its case “${esc(b.told)}” — at ${code(b.at)}</li>`).join('')}</ul></li>`).join('');
    const product = row(false), mechanisms = row(true);
    const orphans = [...this.orphans.values()].map((o) => `<li><code>${esc(o.site.fn ?? '?')}</code> <small>${src(o.site.file, o.site.line)}</small> — a <code>narrate</code> crossed at ${code(o.at)}, reached by no case of any narrative</li>`).join('');
    const silent = [...this.silent].map(([what, at]) => `<li>${what} <small>— ${esc([...at].join(', '))}</small>: crosses no step of a product narrative</li>`).join('');
    const server = [...this.server.values()].map((v) => `<li><b>${esc(v.call.name)}</b> <small>${esc(v.call.method)}</small> — ${lite(v.call.does)} Pinned by ${src(v.call.truth)}; on the path of ${code(v.at)}</li>`).join('');
    return `<h2 class="part">What the change rides on — read from the run</h2>
<p class="lead">Every case that reaches a changed screen, followed from its opening to that screen and through the segment that leaves it; for a new screen, the one it is reached from. Candidates: a step crossed is not a step the feature changes, and a change with no screen (a migration, a type) is on no list.</p>
<div class="cards rides">
<section class="card"><h2>Narrative steps crossed — the plan's input</h2><ul>${product || '<li>none</li>'}</ul>${mechanisms ? `<p class="lead">Mechanisms ridden</p><ul>${mechanisms}</ul>` : ''}</section>
${orphans || silent ? `<section class="card"><h2>Crossed, told by no narrative — the narrate stage's queue</h2><ul>${orphans}${silent}</ul></section>` : ''}
<section class="card"><h2>Answered by a stub — the run did not see the server</h2><ul>${server || '<li>no server step on these paths</li>'}</ul></section>
</div>`;
  }
}

/**
 * The spec of a feature as a change to the journeys: its `spec.md`, then every journey the feature plans something
 * on — the spine named, the changed screens drawn today against their mockup, the new ones after the screen they are
 * reached from, with the cases to add. Which journeys those are is read from the journey tests (`planned`, `todo`,
 * `plannedScreen`); nothing lists them.
 */
function renderSpec(feature: string, journeys: Loaded[], linkOf: (site: StorySite, sentence: string) => StepLink | null): { html: string; screens: number; cases: number; map: SpecMap } {
  const md = join(FEATURES, feature, 'spec.md');
  const intent = intentOf(md);
  let screens = 0, cases = 0, news = 0;
  const rides = new Rides(linkOf);
  const mapJourneys: SpecMap['journeys'] = [];
  const sections = journeys.map((J) => {
    const spine = J.cases[0];
    const meta = spine.journey;
    const page = `${TO_JOURNEYS}/${J.slug}.html`;
    const base = `${TO_JOURNEYS}/${J.slug}`;
    const mine = (meta.todos ?? []).filter((t) => t.feature === feature);
    const first = spine.screens.filter((s, k) => spine.screens.findIndex((o) => o.id === s.id) === k);
    const changed = first.filter((s) => s.planned?.feature === feature || mine.some((t) => t.screen === s.id));
    const added = newScreensOf(J).filter((n) => n.feature === feature);
    const unreached = mine.filter((t) => !first.some((s) => s.id === t.screen) && !added.some((n) => n.screen === t.screen));
    screens += changed.length + added.length; news += added.length; cases += mine.length;
    // A new screen has crossed nothing yet: what leads to the captured screen it starts from, and leaves it, is what it rides on.
    for (const id of new Set([...changed.map((s) => s.id), ...added.map((n) => trailOf(J, n)[0])])) rides.walk(J, id);
    mapJourneys.push({
      slug: J.slug, name: meta.name, file: meta.file, who: meta.who, wants: meta.wants, now: meta.now,
      path: spine.screens.map((s) => s.id),
      changed: changed.map((s) => ({
        id: s.id, why: s.why,
        planned: s.planned?.feature === feature ? { what: s.planned.what, mockup: s.planned.mockup } : null,
        todos: mine.filter((t) => t.screen === s.id).map((t) => ({ title: t.title, line: t.line })),
      })),
      added: added.map((n) => ({
        id: n.screen, from: n.from, by: n.by, line: n.line, planned: { what: n.what, mockup: n.mockup },
        todos: mine.filter((t) => t.screen === n.screen).map((t) => ({ title: t.title, line: t.line })),
      })),
      unreached: unreached.map((t) => ({ screen: t.screen, title: t.title, line: t.line })),
    });
    /** The journey's path, its screen `at` marked and linked to its cell on the journey page. */
    const path = (at: ScreenRecord | null) => spine.screens.map((s) => (s === at
      ? `<b><a href="${page}#${esc(s.id)}">${esc(s.id)}</a></b>`
      : `${esc(s.id)}${s.returnsTo !== null ? ' ↩' : ''}`)).join(' → ');
    const later = unreached.length === 0 ? '' : `<div class="todos"><b>At a screen this journey does not reach yet</b><ul>${unreached.map((t) => `<li><code>${esc(t.screen)}</code> — ${lite(t.title)} <small>${src(meta.file, t.line, `line ${t.line}`)}</small></li>`).join('')}</ul></div>`;
    /** The way to the last screen of a row: the journey's path up to the screen its trail starts at, then the trail. */
    const pathTo = (row: Row) => {
      const last = row.news.at(-1);
      const trail = last ? trailOf(J, last) : [row.start];
      const at = spine.screens.findIndex((s) => s.id === trail[0]);
      const plans = (id: string) => row.news.some((n) => n.screen === id) || (row.start === id && (row.from === 'changed' || row.news.length === 0));
      return [...spine.screens.slice(0, Math.max(at, 0)).map((s) => s.id), ...trail].map((id) => (plans(id) ? `<b><a href="${page}#${esc(id)}">${esc(id)}</a></b>` : esc(id))).join(' → ');
    };
    const anchor = (screen: string) => `${J.slug}--${screen}`;
    const blocks = rowsOf(J, feature).map((row) => {
      const { html, width } = rowBlock(J, row, feature, base, anchor);
      return { id: row.from === 'changed' || row.from === 'captured' ? row.start : '', path: pathTo(row), html, width };
    });
    if (blocks.length === 0) return `<section class="change"><h3><a href="${page}">${esc(meta.name)}</a> <small>— ${path(null)}</small></h3>${later}</section>`;
    return blocks.map((b, k) => `<section class="change"${b.id ? ` id="${esc(anchor(b.id))}"` : ''}${scaled(meta, b.width)}>
        <h3><a href="${page}">${esc(meta.name)}</a> <small>— ${b.path}</small></h3>
        ${b.html}${k === blocks.length - 1 ? later : ''}</section>`).join('\n');
  }).join('\n');
  const planned = existsSync(join(FEATURES, feature, 'plan.md'));
  const html = `<!doctype html>
<html lang="en"${viewportStyle(journeys[0]?.cases[0].journey ?? {})}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${GENERATED}
<title>${esc(intent.title)} — spec</title>
<style>${STYLE}</style></head><body><main>
<div class="crumb">${homeLink(join(ROOT, featureFolder(feature)))}features / ${esc(feature)} · spec · <b>generated</b> from ${src(`${featureFolder(feature)}/spec.md`, null, 'spec.md')} and ${journeys.map((J) => src(J.cases[0].journey.file, null, J.cases[0].journey.file.split('/').pop())).join(', ')} · ${esc(renderStamp())}</div>
<h1>${esc(intent.title)}</h1>
<div class="lead">${intent.lead}</div>
${planned ? `<p class="lead">How it is built: <a href="${esc(relative(join(FEATURES, feature), join(PLANS_DIR, `${feature}.html`)))}">the plan</a>.</p>` : ''}
<div class="cards">${intent.cards}</div>
<h2 class="part">What changes on screen — ${screens} screen${screens === 1 ? '' : 's'} of ${journeys.length} journey${journeys.length === 1 ? '' : 's'}${news ? ` (${news} new)` : ''}, ${cases} case${cases === 1 ? '' : 's'} to add</h2>
<p class="lead">${[screens > news ? 'Each changed screen today against its mockup, the elements that differ outlined and what is gone pointed at.' : '', news ? 'Each new screen after the one it is reached from, as the feature leaves that one.' : ''].filter(Boolean).join(' ')} A journey's other screens are on its own page.</p>
<div class="changes">
${sections}
</div>
${rides.html()}
</main>
<script>${SCRIPT}</script>
</body></html>
`;
  const inputs: Record<string, number> = {};
  const input = (file: string) => { const abs = join(ROOT, file); if (existsSync(abs)) inputs[file] = statSync(abs).mtimeMs; };
  input(`${featureFolder(feature)}/spec.md`);
  input(SELF);
  for (const J of journeys) {
    input(J.cases[0].journey.file);
    for (const f of readdirSync(join(J.dir, 'cases'))) input(join(JOURNEYS, J.slug, 'cases', f));
  }
  const map: SpecMap = { feature, builtAt: new Date().toISOString(), inputs, intent: readFileSync(md, 'utf8'), journeys: mapJourneys, rides: rides.data() };
  return { html, screens, cases, map };
}

// A checkout no journey test has run on has nothing to draw. That is a cold start, not a failure:
// this script makes no browser run, as the render of the narratives makes no unit run.
if (config.commands.journeys.length === 0) {
  console.log('journey-render: screen journeys are not configured in this repository; nothing to render');
  process.exit(0);
}
const slugs = existsSync(OUT) ? readdirSync(OUT).filter((d) => existsSync(join(OUT, d, 'journey.json'))) : [];
if (slugs.length === 0) {
  console.log(`journey-render: no journey run on this checkout, no page rendered — ${typed(config.commands.journeys)}, then npm run journey:render`);
  process.exit(0);
}
const { linkOf, stories } = narrativeIndex();
if (stories === 0) console.warn(`journey-render: ${NO_STORIES}; narrative steps are listed unlinked`);
for (const slug of slugs) {
  const { html, report } = render(slug, linkOf);
  const out = join(OUT, `${slug}.html`);
  writeFileSync(out, html);
  console.log(`journey-render: ${out} (${(Buffer.byteLength(html) / 1024).toFixed(0)} kB)`);
  for (const line of report) console.log(`  name: ${line}`);
}

// A feature's spec page, for every feature a journey test plans something for.
const loaded = slugs.map(load).filter((J) => J.cases.length > 0);
for (const feature of [...new Set(loaded.flatMap((J) => [...featuresOf(J)]))].sort()) {
  const out = join(FEATURES, feature, 'spec.html');
  if (!existsSync(join(FEATURES, feature, 'spec.md'))) {
    console.warn(`journey-render: a journey plans screens for ${feature}, which has no ${featureFolder(feature)}/spec.md — no spec page`);
    continue;
  }
  if (existsSync(out) && !readFileSync(out, 'utf8').includes(GENERATED)) throw new Error(`journey-render: ${out} is hand-written — remove it before its feature's spec is rendered there`);
  const { html, screens, cases, map } = renderSpec(feature, loaded.filter((J) => featuresOf(J).has(feature)), linkOf);
  writeFileSync(out, html);
  mkdirSync(MAP_DIR, { recursive: true });
  writeFileSync(join(MAP_DIR, `spec-${feature}.json`), JSON.stringify(map));
  console.log(`journey-render: ${out} (${screens} screen${screens === 1 ? '' : 's'}, ${cases} case${cases === 1 ? '' : 's'}, ${(Buffer.byteLength(html) / 1024).toFixed(0)} kB)`);
}

// The index lists the pages this render wrote beside the narratives' and the plans', and names the features
// whose spec page still waits: the journey tests declare cases for them, and no run of those is on disk.
const awaited = specsAwaited(readPlanSources().journeyCases.map((c) => c.feature));
if (awaited.length) console.log(`journey-render: no spec page for ${awaited.join(', ')}, whose journeys have no run on this checkout — ${typed(config.commands.journeys)}, then npm run journey:render`);
writeFileSync(INDEX_PAGE, renderIndexPage(generatedPages(dirname(INDEX_PAGE)), '', { features: awaited }));
