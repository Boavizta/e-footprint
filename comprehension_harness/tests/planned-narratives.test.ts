import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { JsonSource, checkSourceIndex } from '../json-source';
import { SourceIndex } from '../source-index';
import { deriveNarratives, derivePlans, narrativePlanIssues, renderNarrativePage, renderPlanPage } from '../render';
import type { SourceIndexDocument, Story } from '../stack';

const SHOP = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/shop');
const FILE = 'shop/checkout.py';
const TEST = 'tests/test_checkout.py';

function example() {
  const doc = JSON.parse(readFileSync(join(SHOP, 'source-index.json'), 'utf8')) as SourceIndexDocument;
  doc.narratives = [{ file: TEST, title: 'The customer receives a refund', summary: 'The card receives the refunded amount.',
    line: 5, firstTest: 'gift-cards#refund-to-card: A refund goes to the card',
    intended: { test: 'gift-cards#refund-to-card: A refund goes to the card', steps: ['refund:read', 'refund:write'], planned: true } }];
  doc.files[FILE].sites.push(
    { kind: 'step', fn: 'refund', line: 27, column: 5, sentence: 'The amount is **read**.', narration: { id: 'refund:read', planned: true, changes: [] } },
    { kind: 'step', fn: 'refund', line: 29, column: 5, sentence: 'The card **receives the refund**.', narration: { id: 'refund:write', planned: true, changes: ['gift-cards#refund-to-card:refund'] } },
  );
  const build = () => {
    const index = new SourceIndex(new JsonSource(checkSourceIndex(doc, 'the example'), (f) => !f.startsWith('tests/')));
    return { index, narratives: deriveNarratives([], index) };
  };
  return { doc, build, ...build() };
}

describe('intended narrative sequences', () => {
  it('shows the doc tag and the rides it declares on intended narrative and plan pages before any run exists', () => {
    const { doc, build } = example();
    doc.narratives[0].tags = ['doc'];
    doc.narratives[0].ridesOn = ['A basket is assembled'];
    const { index, narratives } = build();
    const [n] = narratives;
    expect(n.tags).toEqual(['doc']);
    expect(n.canonical).toBeNull();
    const html = renderNarrativePage(n, [], narratives, index, { entries: [], byKey: new Map() });
    expect(html).toContain('data-narrative-tag="doc">doc</span>');
    expect(html).toContain('intended order, not an observed run');
    expect(html).toContain('Rides on “A basket is assembled”.');
    expect(html).toContain('<li>A basket is assembled <small>declared; no narrative has that title</small></li>');
    const [plan] = derivePlans([], narratives, index, { statics: [], marks: [], todos: [], journeyCases: [], journeyTests: [] });
    expect(renderPlanPage(plan, [], narratives, index)).toContain('data-narrative-tag="doc">doc</span>');
  });

  it('derives a source-only narrative without inventing observed steps, crossings or ownership', () => {
    const { index, narratives } = example();
    expect(narratives).toHaveLength(1);
    const [n] = narratives;
    expect(n.canonical).toBeNull();
    expect(n.steps).toEqual([]);
    expect([...n.siteIds]).toEqual([]);
    expect(n.intended!.steps.map((s) => [s.id, s.change])).toEqual([['refund:read', 'added'], ['refund:write', 'added']]);
    expect(narrativePlanIssues(narratives, index)).toEqual([]);
    const html = renderNarrativePage(n, [], narratives, index, { entries: [], byKey: new Map() });
    expect(html).toContain('intended order, not an observed run');
    expect(html).toContain('source declarations (intended, not observed)');
    expect(html).toContain('../plans/gift-cards.html#change-gift-cards%23refund-to-card%3Arefund');
    expect(html.indexOf('The amount is <b>read</b>')).toBeLessThan(html.indexOf('The card <b>receives the refund</b>'));
    expect(html).not.toContain('no story yet for its canonical');
  });

  it('draws planned sequences on the feature plan and holds their order in its approval snapshot', () => {
    const { index, narratives } = example();
    const [plan] = derivePlans([], narratives, index, { statics: [], marks: [], todos: [], journeyCases: [], journeyTests: [] });
    const html = renderPlanPage(plan, [], narratives, index);
    expect(html).toContain('Narratives after this plan — 1 narrative');
    expect(html).toContain('href="#change-gift-cards%23refund-to-card%3Arefund" title="Linked change place"');
    expect(html).toContain('id="change-gift-cards#refund-to-card:refund"');
    expect(plan.snapshot.units.find((u) => u.name === 'Intended narrative — The customer receives a refund')!.facets.steps).toEqual([
      'refund:read — The amount is **read**.', 'refund:write — The card **receives the refund**.',
    ]);
    expect(plan.pieces.flatMap((p) => p.sites).every((s) => s.crossedBy.length === 0)).toBe(true);
  });

  it.each([
    ['missing declaration', (doc: SourceIndexDocument) => { doc.narratives[0].intended!.steps.push('refund:missing'); }, 'no declaration for intended step refund:missing'],
    ['broken change link', (doc: SourceIndexDocument) => { doc.files[FILE].sites.at(-1)!.narration!.changes = ['gift-cards#refund-to-card:missing']; }, 'links to unknown change place'],
    ['orphan step', (doc: SourceIndexDocument) => { doc.narratives[0].intended!.steps.pop(); }, 'named by no reference sequence'],
    ['duplicate step id', (doc: SourceIndexDocument) => { doc.files[FILE].sites.at(-1)!.narration!.id = 'refund:read'; }, 'duplicate narrative step refund:read'],
  ] as const)('rejects a %s', (_, edit, message) => {
    const { doc, build } = example();
    edit(doc);
    const { narratives, index } = build();
    expect(narrativePlanIssues(narratives, index).join('\n')).toContain(message);
  });

  it('validates promoted steps against the reference run and keeps their stable identities', () => {
    const { doc, build } = example();
    doc.narratives[0].intended!.planned = false;
    for (const site of doc.files[FILE].sites) if (site.narration) site.narration = { ...site.narration, planned: false, changes: [] };
    const { index } = build();
    const sites = index.namedSteps();
    const story: Story = { file: TEST, test: doc.narratives[0].intended!.test, narrative: { title: doc.narratives[0].title },
      canonical: true, order: 1, state: 'passed', durationMs: 1,
      hits: sites.map((site) => ({ kind: 'step', step: site.id, sentence: site.sentence!, site, watch: null, stack: [], atMs: 1 })) };
    const narratives = deriveNarratives([story], index);
    expect(narratives[0].steps.map((s) => s.id)).toEqual(['refund:read', 'refund:write']);
    expect(narrativePlanIssues(narratives, index)).toEqual([]);
    delete story.hits[0].step;
    expect(narrativePlanIssues(deriveNarratives([story], index), index).join('\n')).toContain('reference sequence differs');
    story.hits[0].step = 'refund:read';
    story.hits.reverse();
    expect(narrativePlanIssues(deriveNarratives([story], index), index).join('\n')).toContain('reference sequence differs');
    story.hits = [];
    expect(narrativePlanIssues(deriveNarratives([story], index), index).join('\n')).toContain('no run');
  });

  it('does not shift the identity of existing observed steps when planning a step in their function', () => {
    const { doc, build } = example();
    doc.files[FILE].sites.push({ kind: 'step', fn: 'charge', line: 21, column: 5, sentence: 'The charge is checked.',
      narration: { id: 'charge:check', planned: true, changes: [] } });
    const { index } = build();
    expect(index.sites(FILE).get(23)!.id).toBe(`${FILE}#charge#1`);
    expect(index.sites(FILE).get(21)!.ordinal).toBe(0);
  });

  it('rejects malformed sequence and step metadata from a stack', () => {
    const { doc } = example();
    doc.narratives[0].intended!.steps.push('refund:read');
    expect(() => checkSourceIndex(doc, 'the example')).toThrow('invalid intended reference sequence');
    doc.narratives[0].intended!.steps.pop();
    doc.files[FILE].sites.at(-1)!.narration!.changes = null as never;
    expect(() => checkSourceIndex(doc, 'the example')).toThrow('invalid narrative step');
  });

  it('takes a built comment for the mark of its place where the stack reads no call, and refuses one where it does', () => {
    const { index, narratives } = example();
    const mark = (file: string) => ({ feature: 'gift-cards', slug: 'refund-to-card', place: 'the-receipt', file, line: 4, column: 4 });
    const [plan] = derivePlans([], narratives, index, { statics: [], marks: [mark('static/receipt.js')], todos: [], journeyCases: [], journeyTests: [] });
    expect(plan.pieces.find((piece) => piece.slug === 'refund-to-card')!.marks).toEqual([expect.objectContaining({ file: 'static/receipt.js', line: 4, place: 'the-receipt', change: 'built' })]);
    expect(() => derivePlans([], narratives, index, { statics: [], marks: [mark(FILE)], todos: [], journeyCases: [], journeyTests: [] }))
      .toThrow('shop/checkout.py:4 — a `@built` comment in a file the stack reads calls in: the place gift-cards#refund-to-card:the-receipt takes its `built` call');
  });
});

/** The fixture's narrative, which runs, with an id on each of its steps and a plan that changes it: a step added,
 *  one reworded, one removed, and four that stay after them. */
function changed() {
  const doc = JSON.parse(readFileSync(join(SHOP, 'source-index.json'), 'utf8')) as SourceIndexDocument;
  const PRICING = 'shop/pricing.py';
  const live: Array<[string, number, string]> = [[FILE, 11, 'pay:total'], [PRICING, 8, 'pay:tax'], [FILE, 23, 'pay:charge']];
  for (const [file, line, id] of live) doc.files[file].sites.find((s) => s.line === line)!.narration = { id, planned: false, changes: [] };
  const later = ['pay:receipt', 'pay:stock', 'pay:mail', 'pay:done'];
  later.forEach((id, i) => doc.files[FILE].sites.push({ kind: 'step', fn: 'pay', line: 40 + i, column: 5, sentence: `Later step ${i + 1}.`, narration: { id, planned: false, changes: [] } }));
  doc.files[FILE].sites.push(
    { kind: 'step', fn: 'pay', line: 19, column: 5, sentence: 'The card **pays first**.', narration: { id: 'pay:deduct', planned: true, changes: ['gift-cards#deduct-the-card:amount-due'] } },
    { kind: 'step', fn: 'charge', line: 24, column: 5, sentence: 'The amount due **is charged**.', narration: { id: 'pay:charge', planned: true, changes: ['gift-cards#deduct-the-card'] } },
  );
  doc.files[PRICING].sites.push({ kind: 'step', fn: 'with_tax', line: 9, column: 5, sentence: '', narration: { id: 'pay:tax', planned: true, removes: true, changes: ['gift-cards#deduct-the-card:amount-due'] } });
  const today = [...live.map(([, , id]) => id), ...later];
  doc.narratives[0].intended = { test: 'test_charges_the_total_with_tax', planned: false, steps: today,
    plannedSteps: ['pay:total', 'pay:deduct', 'pay:charge', ...later] };
  const build = () => {
    const index = new SourceIndex(new JsonSource(checkSourceIndex(doc, 'the example'), (f) => !f.startsWith('tests/')));
    const sites = index.namedSteps().filter((site) => !site.narration!.planned);
    const story: Story = { file: TEST, test: 'test_charges_the_total_with_tax', narrative: { title: doc.narratives[0].title },
      canonical: true, order: 1, state: 'passed', durationMs: 1,
      hits: today.map((id) => sites.find((site) => site.id === id)!).map((site) => ({ kind: 'step', step: site.id, sentence: site.sentence!, site, watch: null, stack: [], atMs: 1 })) };
    return { index, story, narratives: deriveNarratives([story], index) };
  };
  return { doc, build };
}

describe('a plan that changes a narrative that runs', () => {
  it('reads each step as kept, added, restated or removed, in the planned order with a removed step where it stood', () => {
    const { narratives, index } = changed().build();
    const [n] = narratives;
    expect(n.intended!.steps.map((step) => [step.id, step.change])).toEqual([
      ['pay:total', 'kept'], ['pay:tax', 'removed'], ['pay:deduct', 'added'], ['pay:charge', 'restated'],
      ['pay:receipt', 'kept'], ['pay:stock', 'kept'], ['pay:mail', 'kept'], ['pay:done', 'kept'],
    ]);
    // The steps the run crosses are today's: the planned order is read from the source alone.
    expect(n.steps.map((step) => step.id)).toEqual(n.intended!.ids);
    expect(narrativePlanIssues(narratives, index)).toEqual([]);
  });

  it('draws the sequence on top of the plan, each change linked both ways with the place or the piece that makes it', () => {
    const { narratives, index, story } = changed().build();
    const [plan] = derivePlans([story], narratives, index, { statics: [], marks: [], todos: [], journeyCases: [], journeyTests: [] });
    const html = renderPlanPage(plan, [story], narratives, index);
    expect(html).toContain('Narratives after this plan — 1 narrative');
    expect(html).toContain('Changed by a plan · 1 new, 1 restated, 1 removed, 5 unchanged');
    expect(html.indexOf('id="narratives"')).toBeLessThan(html.indexOf('id="plan"'));
    expect(html).not.toContain('id="flows"');
    expect(html).not.toContain('Outside the narratives');
    const row = (id: string) => html.slice(html.indexOf(`data-step="${id}"`)).split('</div>')[0];
    expect(row('pay:deduct')).toContain('<span class="mark added">2 · new</span>');
    expect(row('pay:deduct')).toContain('href="#change-gift-cards%23deduct-the-card%3Aamount-due" title="Linked change place"');
    expect(row('pay:tax')).toContain('<span class="mark removed">removed</span>');
    expect(row('pay:tax')).toContain('<del>The price <b>gains the tax</b>');
    expect(row('pay:charge')).toContain('<span class="mark changed">3 · reworded</span>');
    expect(row('pay:charge')).toContain('<del>The amount <b>is charged</b>.</del><br>The amount due <b>is charged</b>.');
    expect(row('pay:charge')).toContain('href="#piece-deduct-the-card" title="Linked change piece"');
    // The step next to a change is drawn, and the run of those that stay after it is one row.
    expect(row('pay:receipt')).toContain('<span class="mark ">4</span>');
    expect(html).toContain('… 3 steps unchanged');
    expect(html).not.toContain('data-step="pay:stock"');
    // The place's line and the piece's header carry the step, and a place no step links carries none.
    const place = html.slice(html.indexOf('id="change-gift-cards#deduct-the-card:amount-due"')).split('</div>')[0];
    expect(place).toContain('<a class="slug nstep added" href="#nstep-pay%3Adeduct" title="The customer pays a basket — step new">+ pay:deduct</a>');
    expect(place).toContain('<a class="slug nstep removed" href="#nstep-pay%3Atax" title="The customer pays a basket — step removed">− pay:tax</a>');
    const header = html.slice(html.indexOf('id="piece-deduct-the-card"')).split('</header>')[0];
    expect(header).toContain('<a class="slug nstep restated" href="#nstep-pay%3Acharge" title="The customer pays a basket — step reworded">~ pay:charge</a>');
    expect(html.slice(html.indexOf('id="change-gift-cards#refund-to-card:refund"')).split('</div>')[0]).not.toContain('nstep');
    expect(plan.snapshot.units.find((u) => u.name === 'Intended narrative — The customer pays a basket')!.facets.steps.slice(0, 4)).toEqual([
      'pay:total — The basket **adds its lines** before `with_tax`.', 'removed pay:tax', 'pay:deduct — The card **pays first**.', 'pay:charge — The amount due **is charged**.',
    ]);
  });

  it('draws the same sequence on the narrative\'s page, above its recorded run, linked to the plan', () => {
    const { narratives, index, story } = changed().build();
    const html = renderNarrativePage(narratives[0], [story], narratives, index, { entries: [], byKey: new Map() });
    expect(html).toContain('Changed by a plan · 1 new, 1 restated, 1 removed, 5 unchanged');
    expect(html).toContain('../plans/gift-cards.html#piece-deduct-the-card');
  });

  it.each([
    ['a step left out that no removal marks', (doc: SourceIndexDocument) => { doc.files['shop/pricing.py'].sites.pop(); }, 'the planned order leaves out pay:tax, which no narrate.planned.remove marks'],
    ['a removal of a step the planned order keeps', (doc: SourceIndexDocument) => { doc.narratives[0].intended!.plannedSteps!.push('pay:tax'); }, 'pay:tax is marked removed and is in the planned order'],
    ['a change that links nothing', (doc: SourceIndexDocument) => { doc.files[FILE].sites.at(-2)!.narration!.changes = []; }, 'the planned change of pay:deduct links no place or piece of a plan'],
    ['a link to a piece no site names', (doc: SourceIndexDocument) => { doc.files[FILE].sites.at(-1)!.narration!.changes = ['gift-cards#nope']; }, 'pay:charge links to unknown change piece gift-cards#nope'],
    ['an added step with no declaration', (doc: SourceIndexDocument) => { doc.narratives[0].intended!.plannedSteps!.push('pay:thanks'); }, 'no declaration for intended step pay:thanks'],
    ['declarations left once the order is taken off', (doc: SourceIndexDocument) => { delete doc.narratives[0].intended!.plannedSteps; }, 'written reference still names planned step pay:charge'],
    ['a planned order that changes nothing', (doc: SourceIndexDocument) => {
      doc.narratives[0].intended!.plannedSteps = [...doc.narratives[0].intended!.steps];
      for (const file of Object.values(doc.files)) file.sites = file.sites.filter((site) => !site.narration?.planned);
    }, 'the planned order is the one that runs and no step is declared changed'],
  ] as const)('rejects %s', (_, edit, message) => {
    const { doc, build } = changed();
    edit(doc);
    const { narratives, index } = build();
    expect(narrativePlanIssues(narratives, index).join('\n')).toContain(message);
  });

  it('takes a piece a comment or a test title alone names for one a step may link', () => {
    const { doc, build } = changed();
    doc.files[FILE].sites.at(-1)!.narration!.changes = ['gift-cards#explain-balances'];
    const { narratives, index } = build();
    expect(narrativePlanIssues(narratives, index).join('\n')).toContain('unknown change piece gift-cards#explain-balances');
    expect(narrativePlanIssues(narratives, index, new Set(['gift-cards#explain-balances']))).toEqual([]);
  });

  it('refuses a planned order beside a reference test that is to write, and a removal that is no planned declaration', () => {
    const { doc } = changed();
    doc.narratives[0].intended!.planned = true;
    expect(() => checkSourceIndex(doc, 'the example')).toThrow('invalid intended reference sequence');
    doc.narratives[0].intended!.planned = false;
    doc.files['shop/pricing.py'].sites.at(-1)!.narration!.planned = false;
    expect(() => checkSourceIndex(doc, 'the example')).toThrow('invalid narrative step');
  });
});
