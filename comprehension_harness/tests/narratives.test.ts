import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { config } from '../config';
import { JsonSource, checkSourceIndex } from '../json-source';
import { arrivalIssues, arrivalLinks, arrivalOrderIssues, deriveNarratives, derivePlans, entryOf, narrativeFindings, readStories, renderNarrativePage, sectionIssues, storiesOn, titleIssues, untoldFunctions } from '../render';
import { SourceIndex } from '../source-index';
import type { Handing, Location, SourceIndexDocument, Story, StoryFrame, StoryHit } from '../stack';

// The pages drawn here are of an example: the glossary and the controls of the project this runs in are not its own.
vi.mock('../config', async (original) => {
  const real = await original<typeof import('../config')>();
  return { ...real, config: { ...real.config, review: undefined } };
});

const SHOP = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/shop');
const FILE = 'shop/checkout.py';
const TITLE = 'The customer pays a basket';

function example(hasWatch = true) {
  const doc = JSON.parse(readFileSync(join(SHOP, 'source-index.json'), 'utf8')) as SourceIndexDocument;
  doc.files[FILE].sites.find((s) => s.fn === 'charge')!.hasWatch = hasWatch;
  doc.narratives.push({ file: 'tests/test_basket.py', title: 'A basket is assembled', line: 1, summary: '', firstTest: 'test_builds' });
  doc.narratives.find((n) => n.title === TITLE)!.ridesOn = ['A basket is assembled'];
  const source = new JsonSource(checkSourceIndex(doc, 'the example'), (f) => !f.startsWith('tests/'));
  const index = new SourceIndex(source);
  const hit = (line: number, phase: StoryHit['phase'], file = FILE): StoryHit => {
    const site = source.sites(file).find((s) => s.line === line)!;
    return { kind: site.kind, sentence: site.sentence!, site, phase, atMs: 1, stack: [], watch: null };
  };
  const story = (test: string, hits: StoryHit[]): Story => ({ file: 'tests/test_checkout.py', test, hits,
    narrative: { title: TITLE }, canonical: false, order: 1, state: 'passed', durationMs: 2 });
  const ridden: Story = { ...story('test_builds', [hit(23, 'setup'), hit(11, undefined), hit(8, 'teardown', 'shop/pricing.py')]), file: 'tests/test_basket.py',
    narrative: { title: 'A basket is assembled' } };
  const canonical = story('test_charges_the_total_with_tax', [
    hit(16, 'setup'), hit(11, 'setup'), hit(18, 'setup'), hit(28, 'setup'),
    hit(16, 'call'), hit(18, 'call'), hit(23, 'call'),
    hit(16, 'teardown'), hit(8, 'teardown', 'shop/pricing.py'),
  ]);
  canonical.capped = [{ file: FILE, line: 11, phase: 'setup', kept: 50, omitted: 10 }];
  const variant = story('test_builds_then_pays', [hit(8, 'setup', 'shop/pricing.py'), hit(16, 'call'), hit(11, 'call'), hit(23, 'call')]);
  return { index, stories: [ridden, canonical, variant], canonical };
}

describe('the stories set against the source', () => {
  it('leave out a journey\'s that crossed a call that is gone, and name its file; another test\'s stays, to be refused', () => {
    const { index, canonical } = example();
    const gone = (file: string): Story => ({ ...canonical, file, hits: [{ ...canonical.hits[0], sentence: 'A call that is gone.', site: { ...canonical.hits[0].site, line: 3 } }] });
    const { stories, left } = storiesOn(index, [canonical, gone('tests/walk.journey.py'), gone('tests/test_old.py')], (file) => file.includes('.journey.'));
    expect(stories.map((s) => s.file)).toEqual(['tests/test_checkout.py', 'tests/test_old.py']);
    expect(left).toEqual(['tests/walk.journey.py']);
  });
});

describe('a section', () => {
  /** The basket paid in one case, a headline before the charge and one after it. */
  function chaptered(headline: string) {
    const doc = JSON.parse(readFileSync(join(SHOP, 'source-index.json'), 'utf8')) as SourceIndexDocument;
    for (const [line, sentence] of [[22, headline], [24, 'The till closes']] as const) doc.files[FILE].sites.push({ kind: 'section', line, column: 5, fn: 'charge', sentence });
    doc.narratives.push({ file: 'tests/test_twice.py', title: TITLE, line: 1, summary: '', firstTest: null });
    const source = new JsonSource(checkSourceIndex(doc, 'the example'), (f) => !f.startsWith('tests/'));
    const index = new SourceIndex(source);
    const hits = [16, 11, 22, 23, 24].map((line): StoryHit => {
      const site = source.sites(FILE).find((s) => s.line === line)!;
      return { kind: site.kind, sentence: site.sentence!, site, atMs: 1, stack: [], watch: null };
    });
    const story = (file: string): Story => ({ file, test: 'test_charges_the_total_with_tax', hits, narrative: { title: TITLE }, canonical: true, order: 1, state: 'pass', durationMs: 2 });
    const stories = [story('tests/test_checkout.py')];
    const narratives = deriveNarratives(stories, index);
    return { index, narratives, twice: deriveNarratives([...stories, story('tests/test_twice.py')], index), html: renderNarrativePage(narratives[0], stories, narratives, index, { entries: [], byKey: new Map() }) };
  }

  it('heads the steps that follow it, is no step itself, and is not drawn over none', () => {
    const { narratives, html, index } = chaptered('The amount is taken');
    expect(narratives[0].steps.map((s) => s.site.line)).toEqual([11, 23]);
    expect([...html.matchAll(/<h4 class="section">(.*?)<\/h4>/g)].map(([, said]) => said)).toEqual(['The amount is taken']);
    const [before, after] = html.split('<h4 class="section">');
    expect([before.includes('>:11</a>'), before.includes('>:23</a>'), after.includes('>:23</a>')]).toEqual([true, false, true]);
    expect(sectionIssues(index)).toEqual([]);
  });

  it('is refused over eight words, and with a bold', () => {
    expect(sectionIssues(chaptered('The amount that the customer owes is **taken** here').index)).toEqual([
      expect.stringContaining('is 9 words, and a headline is at most 8'), expect.stringContaining('is plain words')]);
  });

  it('two files that tell one title are refused: one page would replace the other\'s', () => {
    const { narratives, twice } = chaptered('The amount is taken');
    expect(titleIssues(narratives)).toEqual([]);
    expect(titleIssues(twice)).toEqual([`"${TITLE}" is told by tests/test_checkout.py and by tests/test_twice.py: one flow is told once`]);
  });
});

describe('narratives scoped to the test body', () => {
  it('links missing and additional steps to their calls with the narration as a plain-text tooltip', () => {
    const { index, stories: allStories } = example();
    const stories = allStories.filter((s) => s.file === 'tests/test_checkout.py');
    const variant = stories.find((s) => s.test === 'test_builds_then_pays')!;
    variant.hits = variant.hits.filter((h) => h.site.fn !== 'charge');
    variant.hits.find((h) => h.site.fn === 'Basket.total')!.sentence = 'The "basket" **adds <its> & lines** before `with_tax`.';
    const narratives = deriveNarratives(stories, index);
    const html = renderNarrativePage(narratives[0], stories, narratives, index, { entries: [], byKey: new Map() });
    const summary = html.match(/<summary>Builds then pays[^]*?<\/summary>/)![0];
    expect(summary).toContain('Not reached: <a class="src" title="The amount is charged."');
    expect(summary).toContain('shop/checkout.py:23:5"');
    expect(summary).toContain('shop/checkout.py#L23:5"');
    expect(summary).toContain('>charge</a>');
    expect(summary).toContain('Additional step reached: <a class="src" title="The &quot;basket&quot; adds &lt;its&gt; &amp; lines before with_tax."');
    expect(summary).toContain('shop/checkout.py:11:9"');
    expect(summary).toContain('shop/checkout.py#L11:9"');
    expect(summary).toContain('>Basket.total</a>');
    expect(summary).not.toContain('beyond the canonical');
  });

  it('gives a step without a declared watch the full text width and keeps its source link', () => {
    const { index, stories } = example(false);
    const narratives = deriveNarratives(stories, index);
    const html = renderNarrativePage(narratives.find((n) => n.title === TITLE)!, stories, narratives, index, { entries: [], byKey: new Map() });
    const rows = html.match(/<div class="step[^]*?\n  <\/div>/g)!;
    expect(rows.length).toBeGreaterThan(1);
    for (const row of rows) {
      expect(row).toContain('without-watch');
      expect(row).toContain('shop/checkout.py:23');
      expect(row).not.toContain('class="watch"');
      expect(row).not.toContain('Stop at');
      expect(row).not.toContain('no watch');
      expect(row).not.toContain(' ms');
    }
  });

  it.each([null, {}, [], { amount: 0 }].map((watch) => ({ watch })))('keeps the watch panel when a declared watch returns $watch', ({ watch }) => {
    const { index, stories } = example();
    for (const story of stories) for (const hit of story.hits) hit.watch = watch;
    const narratives = deriveNarratives(stories, index);
    const html = renderNarrativePage(narratives.find((n) => n.title === TITLE)!, stories, narratives, index, { entries: [], byKey: new Map() });
    const rows = html.match(/<div class="step[^]*?\n  <\/div>/g)!;
    for (const row of rows) {
      expect(row).not.toContain('without-watch');
      expect(row).toContain('class="watch"');
      expect(row).toContain('Stop at');
    }
  });

  it('excludes fixture steps, rides and caps while keeping explicit construction and the original trace', () => {
    const { index, stories, canonical } = example();
    const narratives = deriveNarratives(stories, index);
    const narrative = narratives.find((n) => n.title === TITLE)!;
    expect(narrative.canonical!.hits.map((h) => h.site.fn)).toEqual(['pay', 'pay', 'charge']);
    expect(narrative.canonical!.capped).toEqual([]);
    expect(narrative.steps.map((s) => s.site.fn)).toEqual(['charge']);
    expect(narrative.siteIds.size).toBe(2);
    expect([...narrative.folded.values()].map((n) => n.title)).toEqual(['A basket is assembled']);
    expect(narrative.variants[0].hits.map((h) => h.site.fn)).toEqual(['pay', 'Basket.total', 'charge']);
    expect(canonical.hits).toHaveLength(9);
    expect(canonical.capped).toHaveLength(1);

    const html = renderNarrativePage(narrative, stories, narratives, index, { entries: [], byKey: new Map() });
    const main = html.split('<section class="narr"')[1].split('</section>')[0];
    expect(main).toContain('1 event');
    expect(main).toContain('1 narrative step hit across 1 distinct step');
    expect(main).not.toContain('data-rides-on');
    expect(html).toContain('data-rides-on="a-basket-is-assembled"');
    expect(html).not.toContain('The price');
  });

  it('keeps setup as plan evidence and locates test-body planned hits in the filtered narrative', () => {
    const { index, stories, canonical } = example();
    stories.push({ ...canonical, narrative: null });
    const plans = derivePlans(stories, deriveNarratives(stories, index), index, { statics: [], marks: [], todos: [], journeyCases: [], journeyTests: [] });
    const sites = plans.flatMap((p) => p.pieces.flatMap((piece) => piece.sites));
    const setup = sites.find((s) => s.line === 28)!;
    const body = sites.find((s) => s.line === 18)!;
    expect(setup.reachedBy.flatMap((r) => r.titles)).toContain('test_charges_the_total_with_tax');
    expect(setup.crossedBy).toEqual([]);
    expect(body.crossedBy).toEqual([{ narrative: TITLE, at: 1, step: null }]);
  });
});

describe('what runs untold', () => {
  const ran = (fn: string, complexity: number, tells?: true) => ({ file: FILE, fn, line: 3, complexity, ...(tells ? { tells } : {}) });
  const page = (entered: { ridden?: Story['entered']; canonical?: Story['entered']; variant?: Story['entered'] }) => {
    const { index, stories } = example();
    const [ridden, canonical, variant] = stories;
    Object.assign(ridden, { entered: entered.ridden });
    Object.assign(canonical, { entered: entered.canonical });
    Object.assign(variant, { entered: entered.variant });
    const narratives = deriveNarratives(stories, index);
    const narrative = narratives.find((n) => n.title === TITLE)!;
    return { untold: untoldFunctions(narrative), html: renderNarrativePage(narrative, stories, narratives, index, { entries: [], byKey: new Map() }) };
  };

  it('is what the reference case ran and no step stands in, a variant\'s or a ridden narrative\'s included, the most complex first, the simple ones folded', () => {
    const { untold, html } = page({
      canonical: [ran('charge', 9, true), ran('round', 2), ran('refund', 7), ran('total', 8), ran('tax', 15)],
      variant: [ran('refund', 7, true), ran('elsewhere', 40)],
      ridden: [ran('total', 8, true)],
    });
    expect(untold!.map((f) => [f.fn, f.complexity])).toEqual([['tax', 15], ['round', 2]]);
    const [shown, folded] = html.match(/<div class="narr-list untold">[^]*?<\/div>/)![0].split('<details>');
    expect(shown).toContain('>tax</a>');
    expect(shown).not.toContain('>round</a>');
    expect(folded).toContain('1 other function, 2 of 17 in all');
    expect(folded).toContain('>round</a>');
  });

  it('is not on the page of a stack that does not say what a test entered', () => {
    const { untold, html } = page({});
    expect(untold).toBeNull();
    expect(html).not.toContain('Runs untold');
  });
});

describe('step revisits', () => {
  it('keeps separated visits in order and expands a consecutive group to its own description and watches', () => {
    const { index, stories, canonical } = example();
    const visit = (hit: StoryHit, atMs: number): StoryHit => ({ ...hit, atMs, watch: { amount: atMs } });
    const event = canonical.hits.find((h) => h.kind === 'event' && h.phase === 'call')!;
    const charge = canonical.hits.find((h) => h.site.fn === 'charge' && h.phase === 'call')!;
    const basket = stories.find((s) => s.test === 'test_builds_then_pays')!.hits.find((h) => h.site.fn === 'Basket.total')!;
    charge.sentence = 'The amount **is charged** by `charge`.';
    canonical.hits = [event, visit(charge, 1), basket, visit(charge, 2), visit(charge, 3)];
    const narratives = deriveNarratives([canonical], index);
    const [narrative] = narratives;
    const html = renderNarrativePage(narrative, [canonical], narratives, index, { entries: [], byKey: new Map() });
    const main = html.split('<section class="narr"')[1].split('</section>')[0];
    expect([...main.matchAll(/data-step="([^"]+)"/g)].map((m) => m[1])).toEqual([
      narrative.steps[0].id, narrative.steps[1].id, narrative.steps[0].id,
    ]);
    expect(main.match(new RegExp(`id="${narrative.slug}-step-1"`, 'g'))).toHaveLength(1);
    const revisit = main.match(/<details class="step-revisit"[^]*?<\/details>/)![0];
    const summary = revisit.match(/<summary>.*?<\/summary>/)![0];
    expect(summary).toContain('<span class="revisit-summary"><span class="chain"><b>1</b>');
    expect(summary).toContain('</span><span class="node app">shop/checkout.py</span>');
    expect(summary).toContain('<span class="revisit-description">The amount <b>is charged</b> by <code>charge</code>.</span>');
    expect(summary).toContain('<span class="revisit-number">Visits 2–3</span>');
    expect(summary).not.toContain('<a ');
    expect(revisit.split('</summary>')[1]).toMatch(/The amount <b>is charged<\/b> by <a [^>]+>charge<\/a>/);
    expect(revisit).toContain('stop 2</b> <small>+2 ms</small>');
    expect(revisit).toContain('stop 3</b> <small>+3 ms</small>');
    expect(revisit).toContain('<span class="k">amount</span><code>3</code>');
    expect(revisit).not.toContain('stop 1</b>');
  });

  it('numbers consecutive first visits and a later revisit across events for a step without a watch', () => {
    const { index, canonical } = example(false);
    const event = canonical.hits.find((h) => h.kind === 'event' && h.phase === 'call')!;
    const charge = canonical.hits.find((h) => h.site.fn === 'charge' && h.phase === 'call')!;
    const host = { file: join(config.source.app[0], 'example.py'), line: 12, column: 1, fn: 'submit' };
    const saved = { ...host, line: 26, fn: 'save' };
    canonical.hits = [event, { ...charge, stack: [host] }, { ...charge, stack: [host] }, { ...event }, { ...charge, stack: [saved] }];
    const narratives = deriveNarratives([canonical], index);
    const html = renderNarrativePage(narratives[0], [canonical], narratives, index, { entries: [], byKey: new Map() });
    const main = html.split('<section class="narr"')[1].split('</section>')[0];
    const cells = [...main.matchAll(/<span class="chain">(.*?)<\/span>(?=\n|<span class="node)/g)].map((m) => m[1].replace(/<[^>]*>/g, ''));
    // A cell is the row's number, then its chain. Each event is told in `pay`. The two first visits came through one
    // function; the third through another, which its summary tells in plain text and its opened row with links.
    expect(cells).toEqual(['1pay :16', '1submit :12charge :23', '2pay :16', '1save :26charge :23', '1save :26charge :23']);
    // The chain tells where a row is, so the text beside it names no file: it says which visits the row holds.
    expect(main).not.toContain(' in <code>');
    expect(main.match(/<span class="test">[^<]*<\/span>/g)).toEqual(['<span class="test">+1 ms</span>', '<span class="test">Visits 1–2</span>', '<span class="test">+1 ms</span>']);
    expect(main).toMatch(/<span class="frame" style="--depth:0"><span class="call"><span class="fn">submit<\/span> <a class="src" title="[^"]*example\.py:12"[^]*?Visits 1–2/);
    const summary = main.match(/<details class="step-revisit"[^]*?<\/summary>/)![0];
    expect(summary).toContain('<span class="fn">save</span> :26');
    expect(summary).not.toContain('<a ');
    expect(html).toContain('class="step step-revisit-body without-watch"');
  });

  it('tells one chain for the stops of a row, forked where they differ by one call, and split where they differ by more', () => {
    const { index, canonical } = example(false);
    const event = canonical.hits.find((h) => h.kind === 'event' && h.phase === 'call')!;
    const charge = canonical.hits.find((h) => h.site.fn === 'charge' && h.phase === 'call')!;
    const frame = (fn: string, line: number) => ({ file: join(config.source.app[0], 'example.py'), line, column: 1, fn });
    const test = { file: canonical.file, line: 3, column: 1, fn: 'test_pays' };
    const row = (stacks: StoryFrame[][]) => {
      canonical.hits = [event, ...stacks.map((stack) => ({ ...charge, stack: [...stack, test] }))];
      const narratives = deriveNarratives([canonical], index);
      const html = renderNarrativePage(narratives[0], [canonical], narratives, index, { entries: [], byKey: new Map() });
      return html.match(/<div class="step[^>]*>(<span class="chain">.*?)\n/)![1];
    };
    const text = (cell: string) => cell.replace(/<[^>]*>/g, '');
    // The same functions at other lines: one chain, which lists the lines.
    expect(text(row([[frame('submit', 12)], [frame('submit', 14)]]))).toBe('1submit :12 :14charge :23');
    // Another caller for the third stop, and nothing else: one chain, forked at the caller, each side naming its stops.
    const forked = row([[frame('submit', 12)], [frame('submit', 14)], [frame('save', 26)]]);
    expect(text(forked)).toBe('1submit :12 :14 stops 1–2save :26 stop 3charge :23');
    expect(forked.match(/class="(?:frame|heading)(?: [^"]*)?"/g)).toEqual(['class="frame fork"', 'class="frame fork"', 'class="frame"']);
    expect(forked).not.toContain('test_pays');
    // A path that is longer differs by more than one call: each is told under the stops that took it.
    const split = row([[frame('submit', 12)], [frame('save', 26), frame('retry', 30)], [frame('submit', 12)]]);
    expect(text(split)).toBe('1stops 1, 3submit :12charge :23stop 2retry :30save :26charge :23');
    expect(split.match(/class="(?:frame|heading)(?: [^"]*)?"/g)).toEqual(['class="heading"', 'class="frame"', 'class="frame"', 'class="heading path"', 'class="frame"', 'class="frame"', 'class="frame"']);
  });

  it('folds the calls a chain repeats, line for line, from the chain above it once there are more than two', () => {
    const { index, stories, canonical } = example(false);
    const event = canonical.hits.find((h) => h.kind === 'event' && h.phase === 'call')!;
    const charge = canonical.hits.find((h) => h.site.fn === 'charge' && h.phase === 'call')!;
    const basket = stories.find((s) => s.test === 'test_builds_then_pays')!.hits.find((h) => h.site.fn === 'Basket.total')!;
    const frame = (fn: string, line: number) => ({ file: join(config.source.app[0], 'example.py'), line, column: 1, fn });
    const served = [frame('Shop.serve', 9), frame('route', 5), frame('Middleware.__call__', 2)];
    const cells = (...hits: StoryHit[]) => {
      canonical.hits = [event, ...hits];
      const narratives = deriveNarratives([canonical], index);
      const main = renderNarrativePage(narratives[0], [canonical], narratives, index, { entries: [], byKey: new Map() }).split('<section class="narr"')[1].split('</section>')[0];
      return [...main.matchAll(/<span class="chain">(.*?)<\/span>(?=\n|<span class="node)/g)].slice(1).map((m) => m[1]);
    };
    const rows = [{ ...charge, stack: [frame('submit', 12), ...served] }, { ...basket, stack: [frame('submit', 14), ...served] }];
    const [first, second] = cells(...rows);
    const third = cells(...rows, { ...charge, stack: [frame('submit', 12), frame('Shop.serve', 9), frame('route', 6), frame('Middleware.__call__', 2)] })[2];
    const text = (cell: string) => cell.replace(/<[^>]*>/g, '');
    // The first chain is told whole. The second repeats its three outer calls, and is in `submit` at another line.
    expect(text(first)).toBe('1Middleware.__call__ :2route :5Shop.serve :9submit :12charge :23');
    expect(text(second)).toMatch(/^2⋮ 3 calls as abovesubmit :14Basket\.total :\d+$/);
    expect(second).toContain('title="Middleware.__call__ :2 › route :5 › Shop.serve :9"');
    expect(second).toContain('<span class="frame kept" style="--depth:1"><span class="call"><span class="fn">submit</span>');
    // The third left `route` at another line: one call only is repeated, which is told, the functions kept fainter.
    expect(text(third)).toBe('1Middleware.__call__ :2route :6Shop.serve :9submit :12charge :23');
    expect(third.match(/class="frame(?: [^"]*)?"/g)).toEqual(['class="frame kept"', 'class="frame kept"', 'class="frame kept"', 'class="frame kept"', 'class="frame"']);
  });
});

/**
 * Arrivals: data a step needs, linked to what a run recorded.
 *
 * What is worth fencing: that an arrival is no cause, so it opens no segment and answers for none; that a step
 * is linked to the last answer before it, whatever else came in between; and what the check refuses of the
 * names, and of the order each case recorded. The example is the shop's, whose `pay` is told as if its basket
 * and its card were read first.
 */
const [CAUSE, BASKET, CARD, CHARGE] = [16, 17, 19, 23];

function arriving(edit: (sites: SourceIndexDocument['files'][string]['sites']) => void = () => {}) {
  const doc = JSON.parse(readFileSync(join(SHOP, 'source-index.json'), 'utf8')) as SourceIndexDocument;
  const { sites } = doc.files[FILE];
  sites.push(
    { kind: 'arrival', arrival: 'the-basket', line: BASKET, column: 5, fn: 'pay', sentence: 'The basket answers.', hasWatch: true },
    { kind: 'arrival', arrival: 'the-card', line: CARD, column: 5, fn: 'pay', sentence: 'The card answers.' },
  );
  sites.find((s) => s.line === CHARGE)!.after = { arrivals: ['the-card', 'the-basket'], via: 'Both answers reach `charge`.' };
  edit(sites);
  const index = new SourceIndex(new JsonSource(checkSourceIndex(doc, 'the example'), (f) => !f.startsWith('tests/')));
  const title = doc.narratives[0].title;
  /** A case crossing these lines in order, a millisecond apart, each watch saying which crossing it is. */
  const story = (test: string, ...lines: number[]): Story => ({
    file: 'tests/test_checkout.py', test, narrative: { title }, canonical: test === 'reference', order: 1, state: 'pass', durationMs: 1,
    hits: lines.map((line, i): StoryHit => {
      const { kind, sentence, ...site } = index.sites(FILE).get(line)!;
      return { kind, sentence: sentence!, site, stack: [], watch: { crossing: i }, atMs: i };
    }),
  });
  const told = (...stories: Story[]) => {
    const narratives = deriveNarratives(stories, index);
    const [narrative] = narratives;
    return {
      narrative,
      links: arrivalLinks(narrative.canonical!, narrative.steps[0], index),
      order: arrivalOrderIssues(narrative, index),
      html: renderNarrativePage(narrative, stories, narratives, index, { entries: [], byKey: new Map() }),
    };
  };
  return { index, story, told };
}

describe('how the code of a step was entered', () => {
  const TEST = 'tests/test_checkout.py';
  const frame = (file: string, line: number, fn: string | null): StoryFrame => ({ file, line, column: 5, fn });
  const handing = (fn: string | null, line: number): Handing => ({ fn, how: "handed to signals.connect('paid')", file: FILE, line,
    by: { file: FILE, line: 32, fn: 'pay_all', narrated: false }, from: [{ file: 'shop/pricing.py', line: 12, fn: 'round_price', narrated: false, uses: [14] }] });

  /** The reference case as two steps, `Basket.total` then `charge`, each reached under the frames given, nearest
   *  first, over a source that hands functions on as `handed` says. `charge` is called by `pay`; nothing the
   *  fixture's index can place calls `Basket.total`. */
  function entered(above: { total: StoryFrame[]; charge: StoryFrame[] }, handed: (at: Location) => Handing[], testLine = '', called: (at: Location) => boolean = () => true) {
    const { index, stories, canonical } = example();
    const event = canonical.hits.find((h) => h.kind === 'event' && h.phase === 'call')!;
    const charge = canonical.hits.find((h) => h.site.fn === 'charge' && h.phase === 'call')!;
    const total = stories.find((s) => s.test === 'test_builds_then_pays')!.hits.find((h) => h.site.fn === 'Basket.total')!;
    canonical.hits = [event, { ...total, stack: above.total }, { ...charge, stack: above.charge }];
    const asked = vi.spyOn(index, 'handed').mockImplementation(handed);
    vi.spyOn(index, 'called').mockImplementation(called);
    const narratives = deriveNarratives([canonical], index);
    return { index, canonical, narratives, told: narratives[0].steps.map((step) => entryOf(step.stops[0], canonical, index, () => testLine)), asked: asked.mock.calls.map(([at]) => at.line) };
  }

  /** What the source says, with no caller recorded by the run. */
  const unseen = (fn: string | null, line: number) => [{ ...handing(fn, line), seen: false }];

  it('is where the source hands on a function no code of the source stood above, for every step it is true of', () => {
    const { told, asked } = entered({ total: [], charge: [] }, () => [handing('on_paid', 40)]);
    expect(told).toEqual([unseen('on_paid', 40), unseen('on_paid', 40)]);
    expect(asked).toEqual([11, 23]);
  });

  it('is where an inline callback is handed on when it stands alone above the function, and nothing for a longer chain whose outermost function the source calls: it may have been cut there', () => {
    const callback = frame(FILE, 33, null);
    const { told, asked } = entered({ total: [callback], charge: [frame(FILE, 19, 'pay')] }, (at) => [handing(null, at.line)]);
    expect(told).toEqual([unseen(null, 33), []]);
    expect(asked).toEqual([33]);
    expect(entered({ total: [frame(FILE, 19, 'pay'), callback], charge: [] }, (at) => [handing(null, at.line)]).told).toEqual([[], unseen(null, 23)]);
  });

  it('is where the outermost function of a longer chain is handed on, when nothing in the source calls it', () => {
    const { told, asked } = entered({ total: [], charge: [frame(FILE, 19, 'pay')] }, (at) => [handing('pay', at.line)], '', () => false);
    expect(told).toEqual([unseen('pay', 11), unseen('pay', 19)]);
    expect(asked).toEqual([11, 19]);
  });

  it('is told under a test that calls the function by name, standing in for its caller, unless code of the source calls it too', () => {
    const test = [frame(TEST, 7, 'test_charges_the_total_with_tax')];
    const handed = (at: Location) => [handing(at.line === 11 ? 'Basket.total' : 'charge', 40 + at.line)];
    expect(entered({ total: test, charge: test }, handed, '    signals.send("paid")').told).toEqual([unseen('Basket.total', 51), unseen('charge', 63)]);
    expect(entered({ total: test, charge: test }, handed, '    assert charge(basket.total()) == 12').told).toEqual([unseen('Basket.total', 51), []]);
  });

  it('keeps, of the functions that refer to the one handing it on, those an earlier hit of the run has calling it, at the line they called from', () => {
    const two = () => [{ ...handing('on_paid', 40), from: [...handing(null, 0).from, { file: FILE, line: 50, fn: 'pay_later', narrated: false, uses: [52] }] }];
    const callers = (...above: StoryFrame[]) => entered({ total: above, charge: [] }, two).told[1].map((h) => [h.seen, h.from.map((f) => [f.fn, f.uses])]);
    const payAll = frame(FILE, 40, 'pay_all');
    expect(callers(payAll, frame(FILE, 53, 'pay_later'))).toEqual([[true, [['pay_later', [53]]]]]);
    // A frame no source map placed holds no line of the file: the source's is kept.
    expect(callers(payAll, { ...frame(FILE, 9, 'pay_later'), mapped: false })).toEqual([[true, [['pay_later', [52]]]]]);
    // The caller of another function, and a caller the source does not name, say nothing.
    const all = [[false, [['round_price', [14]], ['pay_later', [52]]]]];
    expect(callers(frame(FILE, 19, 'pay'), frame(FILE, 53, 'pay_later'))).toEqual(all);
    expect(callers(payAll, frame(FILE, 60, 'elsewhere'))).toEqual(all);
  });

  it('is what the run saw start a function that waited before the step: who called it, or where it is handed on', () => {
    const CHARGE = 23;
    const started = (total: StoryFrame[]) => {
      const { index, canonical, narratives } = entered({ total, charge: [] }, (at) => (at.line === 20 ? [handing('charge', 40)] : []));
      vi.spyOn(index, 'resumed').mockImplementation((at) => at.line === CHARGE);
      return entryOf(narratives[0].steps[1].stops[0], canonical, index);
    };
    const charge = frame(FILE, 20, 'charge');
    expect(started([charge, frame(FILE, 19, 'pay')])).toEqual([
      { fn: 'charge', how: 'called before it waited', file: FILE, line: 19, by: { file: FILE, line: 19, fn: 'pay', narrated: false }, from: [], seen: true, resumed: true }]);
    expect(started([charge])).toEqual(unseen('charge', 40));
    expect(started([])).toEqual([]);
  });

  it('is told of an arrival as of a step', () => {
    const { index, story, told } = arriving();
    vi.spyOn(index, 'handed').mockImplementation(() => [handing('pay', 40)]);
    const { html } = told(story('reference', CAUSE, BASKET, CARD, CHARGE));
    const row = html.slice(html.indexOf('data-arrival="the-card"')).split('<div>')[0];
    const text = (cell: string) => cell.replace(/<[^>]+>/g, '');
    expect(text(html.slice(html.indexOf('data-arrival="the-basket"')).split('<div>')[0])).toContain("pay_all :40↪ handed to signals.connect('paid')");
    // The row above was entered the same way: one line says so, and names it on hover.
    expect(text(row)).toContain('⋮ 2 calls as above');
    expect(row).toContain(`title="round_price › pay_all › handed to signals.connect('paid')"`);
    expect(row).not.toContain('frame entry');
  });

  it('is drawn at the head of its step\'s chain, each function linked to the line where it refers to the next, and the chain set in under it', () => {
    const { index, canonical, narratives } = entered({ total: [], charge: [frame(FILE, 19, 'pay')] }, () => [handing('on_paid', 40)]);
    const html = renderNarrativePage(narratives[0], [canonical], narratives, index, { entries: [], byKey: new Map() });
    const text = (row: string) => row.replace(/<[^>]+>/g, '');
    const cells = [...html.matchAll(/data-step="[^"]+"[^>]*><span class="chain">(.*?)<\/span><\/span>\s*<div>/gs)].map(([, cell]) => cell);
    expect(cells).toHaveLength(2);
    const frames = cells[0].split(/<span class="frame(?=[ "])/).slice(1);
    expect(frames.map((f) => text(`<${f}`))).toEqual(['round_price :14', "pay_all :40↪ on_paid handed to signals.connect('paid')", 'Basket.total :11']);
    expect(frames.map((f) => f.match(/--depth:(\d)/)![1])).toEqual(['0', '1', '2']);
    expect(frames[0]).toContain('title="shop/pricing.py:14"');
    expect(frames[1]).toContain(`title="${FILE}:40"`);
    expect(cells[1]).not.toContain('frame entry');
  });

  it('leaves out of a fold the function the next row comes back to, so that both rows show it, each at its line', () => {
    const { index, canonical, narratives } = entered({ total: [], charge: [] }, () => []);
    const [event, total, charge] = canonical.hits;
    const served = [frame(FILE, 9, 'serve'), frame(FILE, 5, 'route'), frame(FILE, 2, 'listen')];
    const deep = [frame(FILE, 30, 'save'), frame(FILE, 19, 'pay'), ...served];
    const chains = (last: StoryFrame[]) => {
      canonical.hits = [event, { ...total, stack: deep }, { ...charge, stack: deep }, { ...total, stack: last }];
      const told = deriveNarratives([canonical], index);
      const html = renderNarrativePage(told[0], [canonical], told, index, { entries: [], byKey: new Map() });
      const main = html.split('<section class="narr"')[1].split('</section>')[0];
      return [...main.matchAll(/<span class="chain">(.*?)<\/span>(?=\n|<span class="node)/g)].slice(1).map(([, cell]) => cell.replace(/<[^>]+>/g, ''));
    };
    expect(narratives).toHaveLength(1);
    // Back in `pay`, at another line: it is told above as well, with what it had called.
    expect(chains([frame(FILE, 20, 'pay'), ...served]).slice(1, 3)).toEqual([expect.stringMatching(/^2⋮ 3 calls as abovepay :19save :30charge :23$/), expect.stringMatching(/^1⋮ 3 calls as abovepay :20Basket\.total :\d+$/)]);
    // Back in nothing the row above was in: the fold is whole.
    expect(chains([frame(FILE, 50, 'elsewhere')])[1]).toBe('2⋮ 5 calls as abovecharge :23');
  });

  it('is folded with the calls repeated from the row above, however few, and counted with them', () => {
    const served = [frame(FILE, 19, 'pay'), frame(FILE, 9, 'serve'), frame(FILE, 5, 'route'), frame(FILE, 2, 'listen')];
    const { index, canonical, narratives } = entered({ total: served, charge: served }, () => [handing('listen', 40)], '', () => false);
    const html = renderNarrativePage(narratives[0], [canonical], narratives, index, { entries: [], byKey: new Map() });
    const [first, second] = [...html.matchAll(/data-step="[^"]+"[^>]*><span class="chain">(.*?)<\/span><\/span>\s*<div>/gs)].map(([, cell]) => cell);
    expect(first).toContain('frame entry');
    expect(second.replace(/<[^>]+>/g, '')).toBe('2⋮ 6 calls as abovecharge :23');
    expect(second).toMatch(/title="round_price › pay_all › handed to [^"]* › listen :2 › /);
    // One call alone is repeated here, which without the entry would be told.
    const few = (line: number) => [frame(FILE, line, 'route'), frame(FILE, 2, 'listen')];
    const other = entered({ total: few(5), charge: few(6) }, () => [handing('listen', 40)], '', () => false);
    const page = renderNarrativePage(other.narratives[0], [other.canonical], other.narratives, other.index, { entries: [], byKey: new Map() });
    expect(page.replace(/<[^>]+>/g, '')).toContain('2⋮ 3 calls as aboveroute :6charge :23');
  });
});

describe('what the check fails on in one narrative', () => {
  const findings = (stories: Story[], index: SourceIndex) => narrativeFindings(deriveNarratives(stories, index)[0], index);

  it('is nothing for a case whose cause is answered and whose sentences are in budget', () => {
    const { index, story } = arriving();
    expect(findings([story('reference', CAUSE, BASKET, CARD, CHARGE)], index)).toEqual([]);
  });

  // A name in the bold is a symbol as any other: it links, or the check says it did not.
  it('is a sentence over its budget, a name in its bold that nothing declares, a cause no step answers and an arrival that came late, each once', () => {
    const long = `The amount ${'is '.repeat(60)}charged, **by \`charge_card\` alone**.`;
    const { index, story } = arriving((sites) => { sites.find((s) => s.line === CHARGE)!.sentence = long; });
    expect(findings([story('reference', CAUSE, BASKET, CARD, CHARGE), story('pressed twice', CAUSE, CHARGE, BASKET, CARD, CAUSE)], index)).toEqual([
      'The customer pays a basket, step 1 `charge_card` — no declaration of that name in the source',
      'dead action: no step after "The customer presses Pay." in "pressed twice"',
      `The customer pays a basket: the step at ${FILE}:${CHARGE} needs the arrival the-card, and "pressed twice" crosses it only after the step`,
      `The customer pays a basket: the step at ${FILE}:${CHARGE} needs the arrival the-basket, and "pressed twice" crosses it only after the step`,
      `sentence: ${FILE}:${CHARGE} in charge tells its step in 66 words, and the budget is 60 — a step tells its own line, and a branch is its test's`,
    ]);
  });
});

describe('a symbol named in the bold of a sentence', () => {
  it('links to its declaration, as one named outside it', () => {
    const { story, told } = arriving((sites) => { sites.find((s) => s.line === CHARGE)!.sentence = 'The amount **is taxed by `with_tax`**.'; });
    expect(told(story('reference', CAUSE, BASKET, CARD, CHARGE)).html).toMatch(/<b>is taxed by <a class="src"[^>]*>with_tax<\/a><\/b>/);
  });
});

describe('the arrivals a step needs', () => {
  it('are each linked to the last answer before the step, in the order they came, with no step of their own', () => {
    const { story, told } = arriving();
    const { narrative, links, order } = told(story('reference', CAUSE, BASKET, CARD, BASKET, CHARGE, CARD));
    expect(links.map((l) => [l.name, l.hit?.atMs, l.nth, l.late])).toEqual([['the-card', 2, 1, false], ['the-basket', 3, 2, false]]);
    expect(narrative.steps.map((s) => [s.n, s.site.fn])).toEqual([[1, 'charge']]);
    expect(order).toEqual([]);
  });

  it('are drawn at every crossing, where it came, under the cause that was open, the one a step is linked to plain', () => {
    const { story, told } = arriving();
    const { html } = told(story('reference', CAUSE, BASKET, CARD, BASKET, CHARGE));
    expect(html.match(/<div class="event"/g)).toHaveLength(1);
    const rows = [...html.matchAll(/<div class="arrival([^"]*)" data-arrival="([^"]+)" id="([^"]+)"/g)].map((m) => [m[2], m[1].includes('unlinked')]);
    expect(rows).toEqual([['the-basket', true], ['the-card', false], ['the-basket', false]]);
    expect(html).toContain('answer 1 of 2 · no step is linked to this answer');
    expect(html).toContain('answer 2 of 2');
    expect(html).toMatch(/#[a-z-]+-arrival-the-basket-2"><code>the-basket<\/code><\/a> <small>\+3 ms, the last to come in this run/);
    expect(html).toMatch(/class="via">Both answers reach .*charge/);
  });

  it('are not drawn when no step of the story needs them', () => {
    const { story, told } = arriving((sites) => { delete sites.find((s) => s.line === CHARGE)!.after; });
    expect(told(story('reference', CAUSE, BASKET, CHARGE)).html).not.toContain('data-arrival');
  });

  it('say in another case that a read did not come there', () => {
    const { story, told } = arriving();
    const { html } = told(story('reference', CAUSE, BASKET, CARD, CHARGE), story('no card', CAUSE, BASKET, CHARGE));
    expect(html).toContain('<code>the-card</code> <small>did not come in this case</small>');
  });
});

describe('an arrival is no cause', () => {
  it('answers for no cause, and before any cause it is no gap', () => {
    const { story, told } = arriving();
    expect(told(story('reference', CAUSE, BASKET, CARD, CHARGE), story('silent', BASKET, CAUSE, CARD)).html).toContain('dead action: no step followed');
    expect(told(story('reference', BASKET, CAUSE, BASKET, CARD, CHARGE)).html).not.toContain('before any event');
  });
});

describe('what the check refuses', () => {
  it.each([
    ['nowhere', [CAUSE, BASKET, CHARGE]],
    ['only after the step', [CAUSE, BASKET, CHARGE, CARD]],
  ])('a reference case that crosses an arrival %s', (where, lines) => {
    const { story, told } = arriving();
    expect(told(story('reference', ...lines)).order).toEqual([expect.stringMatching(new RegExp(`needs the arrival the-card, and "reference" crosses it ${where}$`))]);
  });

  it('another case that crosses one only after the step, and not one a read does not apply to', () => {
    const { story, told } = arriving();
    const reference = story('reference', CAUSE, BASKET, CARD, CHARGE);
    expect(told(reference, story('no card', CAUSE, BASKET, CHARGE)).order).toEqual([]);
    expect(told(reference, story('late', CAUSE, BASKET, CHARGE, CARD)).order).toEqual([expect.stringContaining('"late" crosses it only after the step')]);
  });

  it('nothing of names that each have one call and one step that needs them', () => {
    expect(arrivalIssues(arriving().index)).toEqual([]);
  });

  it('a name two calls carry, a name none carries, and an arrival no step needs', () => {
    expect(arrivalIssues(arriving((sites) => { sites.find((s) => s.line === CARD)!.arrival = 'the-basket'; }).index)).toEqual([
      `arrival the-basket at ${FILE}:${CARD} is also the name of ${FILE}:${BASKET}`,
      `the step at ${FILE}:${CHARGE} needs the arrival the-card, and no call carries that name`,
    ]);
    expect(arrivalIssues(arriving((sites) => { sites.find((s) => s.line === CHARGE)!.after!.arrivals = ['the-card']; }).index)).toEqual([
      expect.stringContaining(`no step needs the arrival the-basket at ${FILE}:${BASKET}`),
    ]);
  });

  it('a sentence or a via over its budget', () => {
    const { index } = arriving((sites) => {
      sites.find((s) => s.line === CARD)!.sentence = 'The **card** answers.';
      sites.find((s) => s.line === CHARGE)!.after!.via = 'word '.repeat(41);
    });
    expect(arrivalIssues(index)).toEqual([expect.stringContaining('its sentence holds a bold'), expect.stringContaining('its via takes 41 words')]);
  });
});

describe('the stories of a test file that is gone', () => {
  it('are removed from the cache as they are read, and said that once; a story older than the source whose test file is there is read, and named', () => {
    const { index, canonical } = example();
    const root = mkdtempSync(join(tmpdir(), 'comprehension-stories-'));
    const dir = join(root, 'cache/stories');
    mkdirSync(join(root, 'tests'), { recursive: true });
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(root, 'tests/test_checkout.py'), '');
    // Each crossed a call that is gone since: no run of a test file that is gone would record its story again.
    const older = (file: string): Story => ({ ...canonical, file, hits: [{ ...canonical.hits[0], sentence: 'A call taken off since.', site: { ...canonical.hits[0].site, line: 99 } }] });
    writeFileSync(join(dir, 'tests__test_checkout.py.json'), JSON.stringify([older('tests/test_checkout.py')]));
    writeFileSync(join(dir, 'tests__test_merged_away.py.json'), JSON.stringify([older('tests/test_merged_away.py')]));
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const stories = readStories(dir, root);
      expect(stories.map((story) => story.file)).toEqual(['tests/test_checkout.py']);
      expect(index.olderThanSource(stories)).toEqual(['tests/test_checkout.py']);
      expect(readdirSync(dir)).toEqual(['tests__test_checkout.py.json']);
      readStories(dir, root);
      expect(said.mock.calls).toEqual([['comprehension-render: removed cache/stories/tests__test_merged_away.py.json: its test file, tests/test_merged_away.py, is gone']]);
    } finally {
      said.mockRestore();
      rmSync(root, { recursive: true, force: true });
    }
  });
});
