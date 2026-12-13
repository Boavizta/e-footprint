/**
 * json-source — the source index read from a document (`../json-source.ts`), on an index written by hand for a
 * project of three Python files (`fixtures/shop/`).
 *
 * What is worth fencing: that the example is true to its source, since a stack's own index is written to
 * conform to it; that a site read from a document gets the same identity as one read by a compiler; that a
 * name is found in the order the contract gives, and the reason said when it is not; and that a document of
 * another shape is refused, never read in part.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { JsonSource, checkSourceIndex, openJsonSource } from '../json-source';
import { SourceIndex } from '../source-index';
import type { RawSite, SourceIndexDocument, Story } from '../stack';

const SHOP = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/shop');
const INDEX = join(SHOP, 'source-index.json');
const document = () => JSON.parse(readFileSync(INDEX, 'utf8')) as SourceIndexDocument;
const isSource = (file: string) => !file.startsWith('tests/');
const reader = () => new JsonSource(checkSourceIndex(document(), 'the example'), isSource);
const CHECKOUT = 'shop/checkout.py';
const PRICING = 'shop/pricing.py';
const siteAt = (file: string, line: number): RawSite => reader().sites(file).find((s) => s.line === line)!;
const at = (file: string, line: number, column: number) => ({ file, line, column });

describe('the example index', () => {
  it('says where each thing is in the example source, line and column', () => {
    const wrong: string[] = [];
    for (const [file, tables] of Object.entries(document().files)) {
      const lines = readFileSync(join(SHOP, file), 'utf8').split('\n');
      const starts = (x: { line: number; column: number }, word: string, what: string) => {
        if (!(lines[x.line - 1] ?? '').slice(x.column - 1).startsWith(word)) wrong.push(`${file}:${x.line}:${x.column} is not ${what} "${word}"`);
      };
      for (const s of tables.sites) starts(s, `${s.kind === 'step' ? 'narrate' : s.kind}(`, 'the call');
      for (const f of tables.functions) starts(f, f.fn.split('.').pop()!, 'the function');
      for (const d of [...tables.declarations, ...tables.locals]) starts(d, d.name, 'the declaration of');
      for (const u of tables.uses) starts(u, u.name, 'a use of');
      for (const x of [...tables.imports, ...tables.uses]) {
        const declared = readFileSync(join(SHOP, x.at.file), 'utf8').split('\n')[x.at.line - 1] ?? '';
        if (!declared.slice(x.at.column - 1).startsWith(x.name)) wrong.push(`${file}: "${x.name}" is not declared at ${x.at.file}:${x.at.line}:${x.at.column}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('sites read from a document', () => {
  it('get the identity every stack\'s sites get: the function and an ordinal, or the piece for a planned call', () => {
    const index = new SourceIndex(reader());
    expect([...index.sites(CHECKOUT).values()].map((s) => [s.line, s.kind, s.id])).toEqual([
      [18, 'planned', 'planned:gift-cards#deduct-the-card@shop/checkout.py:18'],
      [28, 'planned', 'planned:gift-cards#refund-to-card@shop/checkout.py:28'],
      [11, 'step', 'shop/checkout.py#Basket.total#1'],
      [16, 'event', 'shop/checkout.py#pay#1'],
      [23, 'step', 'shop/checkout.py#charge#1'],
    ]);
    expect(index.plannedSites().map((s) => [s.planned!.slug, s.planned!.place, s.planned!.change, s.planned!.signature, s.planned!.sentence])).toEqual([
      ['deduct-the-card', 'amount-due', 'changed', null, 'The amount due **loses the card\'s balance**.'],
      ['refund-to-card', 'refund', 'added', 'def refund(amount):', 'A refund goes back to the card first.'],
    ]);
    expect(index.sitesUnder(['shop/']).map((s) => s.id)).toEqual(['shop/checkout.py#Basket.total#1', 'shop/checkout.py#charge#1', 'shop/pricing.py#with_tax#1']);
  });

  it('hold an arrival by its name, which takes no ordinal from the steps beside it, and what a step comes after', () => {
    const doc = document();
    const after = { arrivals: ['the-total'], via: 'It is charged.' };
    doc.files[CHECKOUT].sites.push({ kind: 'arrival', line: 22, column: 5, fn: 'charge', sentence: 'The total answers.', arrival: 'the-total' });
    doc.files[CHECKOUT].sites.find((s) => s.line === 23)!.after = after;
    const index = new SourceIndex(new JsonSource(checkSourceIndex(doc, 'x.json'), isSource));
    const [arrival, step] = [22, 23].map((line) => index.sites(CHECKOUT).get(line)!);
    expect([arrival.id, arrival.arrival, step.id, step.after, index.siblings(step)]).toEqual(['arrival:the-total', 'the-total', 'shop/checkout.py#charge#1', after, 1]);
  });

  it('find again, by its sentence, a site a run recorded two lines lower', () => {
    const index = new SourceIndex(reader());
    const story = { hits: [{ kind: 'step', sentence: 'The amount **is charged**.', site: { file: CHECKOUT, line: 25, column: 5, fn: 'charge' } }] } as unknown as Story;
    expect(index.realign([story])).toBe(1);
    expect(index.identity(story.hits[0].site).id).toBe('shop/checkout.py#charge#1');
  });

  it('name the test files a story of which crossed a call that is gone, and none whose calls only moved', () => {
    const index = new SourceIndex(reader());
    const story = (file: string, kind: string, sentence: string, at: string, line: number) => ({ file, hits: [{ kind, sentence, site: { file: at, line, column: 5, fn: 'charge' } }] }) as unknown as Story;
    const stories = [
      story('tests/test_moved.py', 'step', 'The amount **is charged**.', CHECKOUT, 25),
      story('tests/test_call_gone.py', 'planned', 'The total is rounded.', CHECKOUT, 20),
      story('tests/test_file_gone.py', 'step', 'The stock is read.', 'shop/missing.py', 3),
    ];
    index.realign(stories);
    expect(index.olderThanSource(stories)).toEqual(['tests/test_call_gone.py', 'tests/test_file_gone.py']);
  });

  it('place a hit the stack could not map on the one call of its file that says what it said', () => {
    const index = new SourceIndex(reader());
    const unmapped = { file: CHECKOUT, line: 4, column: 31, fn: 'charge', mapped: false as const };
    const story = { file: 'tests/test_checkout.py', test: 'test_pays', hits: [
      { kind: 'step', sentence: 'The amount **is charged**.', site: unmapped },
      { kind: 'planned', sentence: 'The amount due **loses the card\'s balance**.', planned: { feature: 'gift-cards', slug: 'deduct-the-card', place: 'amount-due', change: 'changed' }, site: { ...unmapped, fn: 'pay' } },
    ] } as unknown as Story;
    index.realign([story]);
    expect(story.hits.map((h) => h.site)).toEqual([{ file: CHECKOUT, line: 23, column: 5, fn: 'charge' }, { file: CHECKOUT, line: 18, column: 5, fn: 'pay' }]);
    expect(index.unplaced()).toEqual([]);
  });

  it('say why a hit the stack could not map is placed nowhere, when no call or two calls say it, and leave its story current', () => {
    const doc = document();
    doc.files[CHECKOUT].sites.push({ kind: 'step', line: 24, column: 5, fn: 'charge', sentence: 'The amount **is charged**.' });
    const index = new SourceIndex(new JsonSource(checkSourceIndex(doc, 'x.json'), isSource));
    const hit = (kind: string, sentence: string, extra: object = {}) => ({ kind, sentence, ...extra, site: { file: CHECKOUT, line: 4, column: 31, fn: 'charge', mapped: false } });
    const story = { file: 'tests/test_checkout.py', test: 'test_pays', hits: [
      hit('step', 'The amount **is charged**.'),
      hit('step', 'The amount is refunded.'),
      hit('planned', '', { planned: { feature: 'gift-cards', slug: 'deduct-the-card', place: 'amount-due', change: 'built' } }),
      hit('event', 'The customer presses Pay.'),
    ] } as unknown as Story;
    index.realign([story]);
    expect(index.unplaced()).toEqual([
      `unmapped position ${CHECKOUT}:4 for step "The amount **is charged**.": 2 calls of the file say it (a module mocked with importOriginal?) — crossed by "test_pays" of tests/test_checkout.py`,
      `unmapped position ${CHECKOUT}:4 for step "The amount is refunded.": no call of the file says it (a module mocked with importOriginal?) — crossed by "test_pays" of tests/test_checkout.py`,
      `unmapped position ${CHECKOUT}:4 for built "gift-cards#deduct-the-card:amount-due": no call of the file says it (a module mocked with importOriginal?) — crossed by "test_pays" of tests/test_checkout.py`,
    ]);
    // What could not be placed is out of the story, which is no older than the source for it.
    expect(story.hits.map((h) => [h.kind, h.site.line])).toEqual([['event', 16]]);
    expect(index.olderThanSource([story])).toEqual([]);
    expect(index.sameSayings()).toEqual([`${CHECKOUT}: lines 23, 24 say the same, step "The amount **is charged**." — a hit of one the stack could not map could not be placed`]);
  });

  it('are the product\'s when their file is no test file, and a file the document does not hold is refused', () => {
    expect(reader().sourceFiles()).toEqual([PRICING, CHECKOUT]);
    expect(reader().siteFiles()).toEqual([PRICING, CHECKOUT]);
    expect(reader().sourceFile('pricing.py')).toBe(PRICING);
    expect(reader().sourceFile('shop/checkout.py')).toBe(CHECKOUT);
    expect(reader().sourceFile('test_checkout.py')).toBeNull();
    expect(() => reader().sites('shop/missing.py')).toThrow(/shop\/missing\.py is not in the source index/);
  });
});

describe('a narrative\'s declaration', () => {
  it('is the document\'s: its line, its summary, its first test', () => {
    expect(reader().narrativeTestFiles()).toEqual(['tests/test_checkout.py']);
    expect(reader().declaration('tests/test_checkout.py', 'The customer pays a basket')).toEqual({ line: 5, summary: 'The total is the lines\' sum with the tax, and that is what is charged.', firstTest: 'test_charges_the_total_with_tax' });
    expect(() => reader().declaration('tests/test_checkout.py', 'Another')).toThrow(/declares no narrative titled "Another"/);
  });
});

describe('a name of a sentence', () => {
  const total = () => siteAt(CHECKOUT, 11);

  it('resolves a test description in the test\'s imports and finds its call without a narrated site', () => {
    const doc = document();
    const file = 'tests/test_checkout.py';
    const target = at(CHECKOUT, 15, 5);
    doc.files[file].imports.push({ name: 'submit_payment', at: target });
    doc.files[file].uses.push({ name: 'submit_payment', line: 10, column: 16, at: target });
    const index = new SourceIndex(new JsonSource(checkSourceIndex(doc, 'the example'), isSource));
    const context = { file, line: 9, column: 9, fn: 'TestPay.test_charges_the_total_with_tax' };
    expect(index.resolve(context, 'submit_payment')).toEqual({ linked: true, rule: 1, at: target });
    expect(index.useSite(context, 'submit_payment', target)).toEqual(at(file, 10, 16));
  });

  it('is found in order: an import of the file, a local of the functions around the call, the file, the source', () => {
    expect(reader().resolve(total(), 'with_tax')).toEqual({ linked: true, rule: 1, at: at(PRICING, 6, 5) });
    expect(reader().resolve(total(), 'subtotal')).toEqual({ linked: true, rule: '1b', at: at(CHECKOUT, 10, 9) });
    expect(reader().resolve(total(), 'charge')).toEqual({ linked: true, rule: 2, at: at(CHECKOUT, 22, 5) });
    expect(reader().resolve(siteAt(PRICING, 8), 'rate')).toEqual({ linked: true, rule: '1b', at: at(PRICING, 7, 5) });
    expect(reader().resolve(siteAt(PRICING, 8), 'refund')).toEqual({ linked: true, rule: 3, at: at(CHECKOUT, 27, 5) });
  });

  it('stays plain with the reason: a local of another function, a name declared nowhere, no identifier', () => {
    expect(reader().resolve(total(), 'basket')).toEqual({ linked: false, reason: 'a local of pay, not of Basket.total (shop/checkout.py:15)' });
    expect(reader().resolve(total(), 'nowhere')).toEqual({ linked: false, reason: 'no declaration of that name in the source' });
    expect(reader().resolve(total(), 'basket.total')).toEqual({ linked: false, reason: 'not an identifier' });
  });

  it('is found with no site in the files named beside it, else unique across the source, else near a place', () => {
    expect(reader().resolveUnscoped('charge', [CHECKOUT])).toEqual(at(CHECKOUT, 22, 5));
    expect(reader().resolveUnscoped('with_tax', [CHECKOUT])).toEqual(at(PRICING, 6, 5));
    expect(reader().resolveUnscoped('amount', [CHECKOUT])).toBeNull();
    expect(reader().resolveNear('amount', [{ file: CHECKOUT, line: 23 }])).toEqual(at(CHECKOUT, 22, 12));
    expect(reader().resolveNear('amount', [{ file: CHECKOUT, line: 18 }])).toEqual(at(CHECKOUT, 17, 5));
  });
});

describe('where a function uses a symbol', () => {
  it('is the first reference in it the document places at that declaration', () => {
    expect(reader().useSite(siteAt(CHECKOUT, 11), 'with_tax', at(PRICING, 6, 5))).toEqual(at(CHECKOUT, 12, 28));
    expect(reader().useIn(CHECKOUT, 'pay', 'charge', at(CHECKOUT, 22, 5))).toEqual(at(CHECKOUT, 19, 12));
    expect(reader().useIn(CHECKOUT, 'pay', 'with_tax', at(PRICING, 6, 5))).toBeNull();
    expect(reader().useIn(CHECKOUT, 'no_such_function', 'charge', at(CHECKOUT, 22, 5))).toBeNull();
  });
});

describe('the functions of a file', () => {
  it('are each its name, the line of it and its last line, and none for a file the document does not hold', () => {
    expect(reader().functions(PRICING)).toEqual([{ fn: 'with_tax', line: 6, endLine: 9 }, { fn: 'round_price', line: 12, endLine: 13 }]);
    expect(reader().functions('shop/nowhere.py')).toEqual([]);
  });

  it('give the lines of the one function of a name, and nothing for a name the file does not hold once', () => {
    const index = new SourceIndex(reader());
    expect(index.lines(CHECKOUT, 'pay')).toEqual([15, 19]);
    expect(index.lines(CHECKOUT, 'Basket.total')).toEqual([9, 12]);
    expect(index.lines(CHECKOUT, 'total')).toBeNull();
    expect(index.lines('shop/nowhere.py', 'pay')).toBeNull();
  });
});

describe('the code around a site', () => {
  it('is its function, who refers to it — and who refers to those that hold no narrate — and what it calls', () => {
    expect(reader().around(siteAt(CHECKOUT, 23))).toEqual({
      range: [22, 24],
      callers: [
        { file: CHECKOUT, line: 15, fn: 'pay', narrated: false },
        { file: CHECKOUT, line: 32, fn: 'pay_all', narrated: false, how: 'via pay' },
      ],
      callees: [],
    });
    expect(reader().around(siteAt(CHECKOUT, 11))).toEqual({
      range: [9, 12],
      // `basket.total()` is a call on a value of unknown type: a parser with names alone cannot place it.
      callers: [],
      callees: [
        { file: PRICING, line: 6, fn: 'with_tax', narrated: true },
        { file: PRICING, line: 12, fn: 'round_price', narrated: false },
      ],
    });
    // The walk stops at narrated code: who calls `Basket.total` is told on that step, not on this one.
    expect(reader().around(siteAt(PRICING, 8))!.callers).toEqual([{ file: CHECKOUT, line: 9, fn: 'Basket.total', narrated: true }]);
  });
});

describe('a document of another shape', () => {
  it('is refused, naming the file and the table', () => {
    const noUses = document();
    delete (noUses.files[PRICING] as Partial<SourceIndexDocument['files'][string]>).uses;
    expect(() => checkSourceIndex(noUses, 'x.json')).toThrow(/x\.json — "uses" of shop\/pricing\.py is not a list/);
    const noSentence = document();
    noSentence.files[CHECKOUT].sites[2].sentence = null;
    expect(() => checkSourceIndex(noSentence, 'x.json')).toThrow(/the planned call at shop\/checkout\.py:18 needs a literal sentence/);
    const nameless = document();
    nameless.files[CHECKOUT].sites.push({ kind: 'arrival', line: 22, column: 5, fn: 'charge', sentence: 'The total answers.' });
    expect(() => checkSourceIndex(nameless, 'x.json')).toThrow(/an arrival, and nothing else, has a name .*: shop\/checkout\.py:22/);
    const onACause = document();
    onACause.files[CHECKOUT].sites.find((s) => s.kind === 'event')!.after = { arrivals: ['the-total'], via: 'It is charged.' };
    expect(() => checkSourceIndex(onACause, 'x.json')).toThrow(/"after" at shop\/checkout\.py:16 is a step's/);
    expect(() => checkSourceIndex({ files: {} }, 'x.json')).toThrow(/"narratives" is not a list/);
    expect(() => checkSourceIndex({ ...document(), looksDeclared: undefined }, 'x.json')).toThrow(/x\.json — "looksDeclared" is not the source of a regular expression/);
    expect(() => checkSourceIndex({ ...document(), looksDeclared: '(' }, 'x.json')).toThrow(/"looksDeclared" is not the source of a regular expression/);
  });
});

describe('the shape of a declared name', () => {
  // The example is Python's: a class, a function with the underscores a private one opens with, a constant.
  it.each(['Basket', 'apply_discount', 'apply_discount_2', '_apply_discount', '__basket_id', 'MAX_ITEMS'])(
    'is the stack\'s to say: the example takes `%s` for one', (name) => expect(reader().looksDeclared.test(name)).toBe(true));

  it.each(['total', 'id', '_total', '__init__', 'applyDiscount', 'apply-discount', 'apply_', 'basket.total'])(
    'and does not take `%s` for one', (name) => expect(reader().looksDeclared.test(name)).toBe(false));

  it('reaches the check through the index, as every stack\'s does', () => {
    expect(new SourceIndex(reader()).looksDeclared.test('apply_discount')).toBe(true);
  });
});

describe('a stack\'s command', () => {
  const print = (file: string) => ['node', '-e', `process.stdout.write(require('node:fs').readFileSync(${JSON.stringify(file)}, 'utf8'))`];

  it('prints the document, and is run again for the source as it is now', () => {
    const source = openJsonSource(print(INDEX), SHOP, isSource);
    expect(source.sites(PRICING).map((s) => s.fn)).toEqual(['with_tax']);
    expect(source.fresh().sites(PRICING).map((s) => s.fn)).toEqual(['with_tax']);
  });

  it('is refused when what it prints is not JSON', () => {
    expect(() => openJsonSource(print(join(SHOP, PRICING)), SHOP, isSource)).toThrow(/printed is not JSON/);
  });

  it('is given a text that is not the checkout\'s for the functions of it, once a text', () => {
    const dir = mkdtempSync(join(tmpdir(), 'comprehension-source-'));
    // Here in Node: the document, or after `--functions <file>` a function per line of the text on its input.
    const command = ['node', '-e', `
      const fs = require('node:fs');
      const [asked, file] = process.argv.slice(1);
      if (asked !== '--functions') process.stdout.write(fs.readFileSync(${JSON.stringify(INDEX)}, 'utf8'));
      else {
        fs.appendFileSync('asked', file + '\\n');
        process.stdout.write(JSON.stringify(fs.readFileSync(0, 'utf8').split('\\n').map((fn, i) => ({ fn, line: i + 1, column: 1, endLine: i + 1 }))));
      }`, '--'];
    try {
      const source = openJsonSource(command, dir, isSource);
      expect(source.functions!(PRICING, 'with_tax\nold_price')).toEqual([{ fn: 'with_tax', line: 1, endLine: 1 }, { fn: 'old_price', line: 2, endLine: 2 }]);
      expect(source.functions!(PRICING).map((f) => f.fn)).toEqual(['with_tax', 'round_price']);
      // An older commit's file does not change: the reader of the source as it is now does not ask again.
      expect(source.fresh().functions!(PRICING, 'with_tax\nold_price')).toHaveLength(2);
      expect(readFileSync(join(dir, 'asked'), 'utf8')).toBe(`${PRICING}\n`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
