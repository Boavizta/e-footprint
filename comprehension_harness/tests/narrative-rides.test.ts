import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { JsonSource, checkSourceIndex } from '../json-source';
import { deriveNarratives, renderNarrativePage, rideIssues, sharedSteps } from '../render';
import { SourceIndex } from '../source-index';
import type { PlannedChange, SourceIndexDocument, Story, StoryHit } from '../stack';

const SHOP = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/shop');
const PAYS = 'The customer pays a basket';
const BASKET = 'A basket is assembled';
const TAX = 'A price gains its tax';
const CHARGE = 'An amount is charged';
/** The sites of the shop: its steps, by the function that holds each, its event and the two places of its plan. */
const SITES = { total: ['shop/checkout.py', 11], tax: ['shop/pricing.py', 8], pay: ['shop/checkout.py', 16], charge: ['shop/checkout.py', 23],
  card: ['shop/checkout.py', 18], refund: ['shop/checkout.py', 28] } as const;
type Site = keyof typeof SITES;

/** Narratives of the shop, each with what it rides on and the sites its cases cross, the reference case first. A
 *  narrative given no case has no run yet. `refund` is what the place of that name says of its change. */
function shop(declared: Array<{ title: string; ridesOn?: string[]; journey?: { name: string; slug: string }; cases?: Site[][] }>, refund: PlannedChange = 'added') {
  const doc = JSON.parse(readFileSync(join(SHOP, 'source-index.json'), 'utf8')) as SourceIndexDocument;
  doc.files['shop/checkout.py'].sites.find((s) => s.fn === 'refund')!.planned!.change = refund;
  const file = (title: string) => `tests/test_${declared.findIndex((d) => d.title === title)}.py`;
  doc.narratives = declared.map(({ title, ridesOn, journey, cases }) => ({ file: file(title), title, line: 1, summary: '', firstTest: 'case 1',
    ...(ridesOn ? { ridesOn } : {}), ...(journey ? { journey } : {}), ...(cases ? {} : { intended: { steps: ['shop:planned'], planned: true, test: 'case 1' } }) }));
  const source = new JsonSource(checkSourceIndex(doc, 'the example'), (f) => !f.startsWith('tests/'));
  const index = new SourceIndex(source);
  const hit = (name: Site, atMs: number): StoryHit => {
    const [path, line] = SITES[name];
    const site = source.sites(path).find((s) => s.line === line)!;
    return { kind: site.kind, sentence: site.sentence!, site, atMs, stack: [], watch: null };
  };
  const stories = declared.flatMap(({ title, cases }) => (cases ?? []).map((sites, k): Story => ({ file: file(title), test: `case ${k + 1}`,
    narrative: { title }, canonical: false, order: k + 1, state: 'passed', durationMs: 1, hits: sites.map((name, at) => hit(name, at + 1)) })));
  const narratives = deriveNarratives(stories, index);
  const of = (title: string) => narratives.find((n) => n.title === title)!;
  const page = (title: string) => renderNarrativePage(of(title), stories, narratives, index, { entries: [], byKey: new Map() });
  const steps = (title: string) => of(title).steps.map((s) => s.site.fn);
  return { index, narratives, of, page, steps };
}

const pays = { title: PAYS, cases: [['pay', 'total', 'tax', 'charge']] as Site[][] };
const basket = { title: BASKET, cases: [['total', 'tax']] as Site[][] };

describe('a ride a narrative declares', () => {
  it('folds the steps of the narrative it rides on into one row, and is listed on that narrative\'s page', () => {
    const { steps, of, page } = shop([{ ...pays, ridesOn: [BASKET] }, basket]);
    expect(steps(PAYS)).toEqual(['charge']);
    expect(steps(BASKET)).toEqual(['Basket.total', 'with_tax']);
    expect([...of(PAYS).siteIds]).toHaveLength(3);
    const html = page(PAYS);
    expect(html.match(/data-rides-on="a-basket-is-assembled"/g)).toHaveLength(1);
    expect(html).toContain('<a href="a-basket-is-assembled.html#a-basket-is-assembled-step-1">step 1</a>');
    expect(html).toContain('<li><a href="a-basket-is-assembled.html">A basket is assembled</a></li>');
    expect(html).toContain('2 step hits of <a href="a-basket-is-assembled.html">A basket is assembled</a>');
    expect(html).not.toContain('data-also-in');
    const ridden = page(BASKET);
    expect(ridden).toContain('Ridden by');
    expect(ridden).toContain('1 of 1 story crosses steps 1, 2 of this narrative');
    expect(ridden).toContain('It rides on no other narrative.');
    expect(ridden).not.toContain('data-also-in');
  });

  it('gives a step two ridden narratives reach to the one the other rides on', () => {
    const { steps, of } = shop([{ ...pays, ridesOn: [BASKET] }, { ...basket, ridesOn: [TAX] }, { title: TAX, cases: [['tax']] }]);
    expect(steps(PAYS)).toEqual(['charge']);
    expect(steps(BASKET)).toEqual(['Basket.total']);
    expect(of(PAYS).rides.map((n) => n.title)).toEqual([BASKET, TAX]);
    expect([...of(PAYS).folded.values()].map((n) => n.title).sort()).toEqual([BASKET, TAX]);
  });

  it('folds what a variant of the ridden narrative alone reaches', () => {
    const { steps, page } = shop([{ ...pays, ridesOn: [BASKET] }, { title: BASKET, cases: [['total'], ['total', 'tax']] }]);
    expect(steps(PAYS)).toEqual(['charge']);
    expect(page(PAYS)).toContain('beyond its canonical: <code>with_tax</code>');
  });

  it('leaves a small narrative that crosses one step of a larger one with no step of that one', () => {
    const { steps } = shop([{ title: PAYS, cases: [['pay', 'total', 'tax', 'charge']] }, { title: CHARGE, ridesOn: [PAYS], cases: [['charge']] }]);
    expect(steps(PAYS)).toEqual(['Basket.total', 'with_tax', 'charge']);
    expect(steps(CHARGE)).toEqual([]);
  });

  it('is shown before any run, on the page of a narrative that has none', () => {
    const { page } = shop([{ title: PAYS, ridesOn: [BASKET] }, basket]);
    expect(page(PAYS)).toContain('<li><a href="a-basket-is-assembled.html">A basket is assembled</a> <small>declared; no run yet</small></li>');
  });
});

describe('a ride read off the run of a journey', () => {
  const shopping = { name: 'Buy a basket', slug: 'buy-a-basket' };
  const journey = { ...pays, journey: shopping };

  it('is every narrative another test tells whose steps its cases cross, folded and listed as a declared one', () => {
    const { steps, of, page } = shop([journey, { ...basket, ridesOn: [TAX] }, { title: TAX, cases: [['tax']] }, { title: CHARGE, cases: [['refund']] }]);
    expect(of(PAYS).rides.map((n) => n.title).sort()).toEqual([BASKET, TAX]);
    expect(steps(PAYS)).toEqual(['charge']);
    expect(page(PAYS)).toContain('data-rides-on="a-basket-is-assembled"');
    expect(page(BASKET)).toContain('Ridden by');
  });

  it('is never of another journey: what both cross is told by both', () => {
    const { steps, of, narratives } = shop([journey, { ...basket, journey: shopping }]);
    expect(of(PAYS).rides).toEqual([]);
    expect(steps(PAYS)).toEqual(['Basket.total', 'with_tax', 'charge']);
    expect(rideIssues(narratives)).toEqual([]);
  });
});

describe('the places of a plan a narrative crosses', () => {
  const folds = (html: string) => [...html.matchAll(/<details class="planned-changes">[^]*?\n  <\/details>/g)].map(([fold]) => ({
    says: fold.match(/<summary>(.*?)<\/summary>/)![1].replace(/<[^>]+>/g, ''),
    places: [...fold.matchAll(/data-planned="([^"]+)"/g)].map(([, id]) => id),
  }));
  const [CARD, REFUND] = ['planned:gift-cards#deduct-the-card@shop/checkout.py:18', 'planned:gift-cards#refund-to-card@shop/checkout.py:28'];

  it('are one closed line under the cause that reached them, which names their feature and counts a place once', () => {
    const html = shop([{ title: PAYS, cases: [['pay', 'card', 'refund', 'card', 'charge', 'pay', 'card']] }]).page(PAYS);
    expect(folds(html)).toEqual([
      { says: '2 planned changes: gift-cards', places: [CARD, REFUND] },
      { says: '1 planned change: gift-cards', places: [CARD] },
    ]);
    expect(html.match(/data-planned=/g)).toHaveLength(3);
    expect(html).toContain('3 planned changes crossed');
  });

  it('part no stops of a step', () => {
    const rows = (sites: Site[]) => shop([{ title: PAYS, cases: [sites] }]).page(PAYS).match(/<div class="step[ "]/g);
    expect(rows(['pay', 'charge', 'card', 'charge'])).toEqual(rows(['pay', 'charge', 'charge']));
  });

  it('are left to the page of the narrative it rides on when that one crosses them', () => {
    const { page } = shop([{ title: PAYS, ridesOn: [BASKET], cases: [['pay', 'total', 'refund', 'card', 'charge']] }, { title: BASKET, cases: [['pay', 'total'], ['total', 'refund']] }]);
    expect(folds(page(PAYS))).toEqual([{ says: '1 planned change: gift-cards', places: [CARD] }]);
    expect(folds(page(BASKET)).flatMap((f) => f.places)).toEqual([REFUND]);
  });

  it.each(['evidence', 'built'] as const)('are not drawn when they are %s: nothing is to come there', (change) => {
    const html = shop([{ title: PAYS, cases: [['pay', 'refund', 'charge']] }], change).page(PAYS);
    expect(folds(html)).toEqual([]);
    expect(html).not.toContain('data-planned=');
    expect(html).not.toContain('crossed</li>');
  });
});

describe('a step two narratives tell with no ride between them', () => {
  it('is a step of each, and each row names the other', () => {
    const { steps, page, narratives, index } = shop([pays, basket]);
    expect(steps(PAYS)).toEqual(['Basket.total', 'with_tax', 'charge']);
    expect(steps(BASKET)).toEqual(['Basket.total', 'with_tax']);
    const html = page(PAYS);
    expect(html).not.toContain('data-rides-on');
    expect(html.match(/data-also-in/g)).toHaveLength(2);
    expect(html).toContain('also in <a href="a-basket-is-assembled.html#a-basket-is-assembled-step-2">A basket is assembled</a>');
    expect(page(BASKET)).toContain('also in <a href="the-customer-pays-a-basket.html#the-customer-pays-a-basket-step-1">The customer pays a basket</a>');
    expect(sharedSteps(narratives, index).map(({ site, tellers }) => [site.fn, tellers.map((n) => n.title)])).toEqual([
      ['Basket.total', [BASKET, PAYS]], ['with_tax', [BASKET, PAYS]],
    ]);
    expect(rideIssues(narratives)).toEqual([]);
  });

  it('counts a step only a variant of the other reaches, and links its page', () => {
    const { page } = shop([pays, { title: CHARGE, cases: [['pay'], ['charge']] }]);
    const html = page(PAYS);
    expect(html.match(/data-also-in/g)).toHaveLength(1);
    expect(html).toContain('also in <a href="an-amount-is-charged.html">An amount is charged</a>');
  });

  it('names no narrative that folds the step itself', () => {
    const { page } = shop([pays, { ...basket, ridesOn: [TAX] }, { title: TAX, cases: [['tax']] }]);
    const html = page(PAYS);
    expect(html).toContain('also in <a href="a-price-gains-its-tax.html#a-price-gains-its-tax-step-1">A price gains its tax</a>');
    expect(html).not.toContain('a-basket-is-assembled.html#a-basket-is-assembled-step-2');
  });
});

describe('what the check refuses of a ride', () => {
  const issues = (...declared: Parameters<typeof shop>[0]) => rideIssues(shop(declared).narratives);

  it('a title no narrative has', () => {
    expect(issues({ ...pays, ridesOn: ['A basket is built'] })).toEqual([`${PAYS}: it rides on "A basket is built", and no narrative has that title`]);
  });

  it('a ride on itself, and a ride on a narrative that rides back', () => {
    expect(issues({ ...pays, ridesOn: [PAYS] })).toEqual([`${PAYS}: it rides on itself`]);
    expect(issues({ ...pays, ridesOn: [BASKET] }, { ...basket, ridesOn: [PAYS] })).toEqual([
      `${BASKET}: it rides on "${PAYS}", which rides on it — a ride goes one way`,
      `${PAYS}: it rides on "${BASKET}", which rides on it — a ride goes one way`,
    ]);
  });

  it('a ride on a narrative a journey tells', () => {
    expect(issues({ ...pays, ridesOn: [BASKET] }, { ...basket, journey: { name: 'Fill a basket', slug: 'fill-a-basket' } })).toEqual([
      `${PAYS}: it rides on "${BASKET}", which a journey tells — a narrative a journey rides on cannot stand on one`]);
  });

  it('a ride no case exercises, unless one of the two has no run yet', () => {
    const charge = { title: CHARGE, cases: [['charge']] as Site[][] };
    expect(issues({ ...basket, ridesOn: [CHARGE] }, charge)).toEqual([`${BASKET}: it rides on "${CHARGE}", and none of its cases crosses a step that narrative tells`]);
    expect(issues({ title: BASKET, ridesOn: [CHARGE] }, charge)).toEqual([]);
    expect(issues({ ...basket, ridesOn: [CHARGE] }, { title: CHARGE })).toEqual([]);
  });
});
