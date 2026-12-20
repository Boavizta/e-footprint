import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JsonSource, checkSourceIndex } from '../json-source';
import { parseIntent } from '../intent-md';
import { deriveNarratives, renderDeliveryPage, renderPlanPage } from '../render';
import { assemblePlans, idsToKeep, UNPLANNED, type PlanSite, type PlanTodo, type StaticSite } from '../plan';
import { SourceIndex } from '../source-index';
import type { SourceIndexDocument, Story } from '../stack';
import { LAYOUT } from './layout';

const FILE = 'shop/checkout.py';
const SHOP = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/shop');

function example(samePiece = false, refactoring = false) {
  const doc = JSON.parse(readFileSync(join(SHOP, 'source-index.json'), 'utf8')) as SourceIndexDocument;
  const target = { file: FILE, line: 27, column: 5 };
  doc.files[FILE].imports.push({ name: 'refund_later', at: target });
  doc.files['shop/pricing.py'].imports.push({ name: 'refund', at: { file: FILE, line: 22, column: 5 } });
  const index = new SourceIndex(new JsonSource(checkSourceIndex(doc, 'the example'), (f) => !f.startsWith('tests/')));
  const sites: PlanSite[] = index.plannedSites().map((site) => ({
    ...site, ...site.planned!, sentence: site.planned!.change === 'added' ? 'Return the amount.' : 'Use `refund` or `refund_later`, then `charge`.',
    signature: site.planned!.signature, crossedBy: [], reachedBy: [], seenBy: [], expect: null, distinct: [],
    slug: samePiece ? 'deduct-the-card' : site.planned!.slug,
  }));
  const [plan] = assemblePlans({
    sites, statics: [], todos: [], narratives: [], layout: LAYOUT,
    docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(`# Gift cards\n\n## #deduct-the-card\n\n${refactoring ? 'Kind: refactoring\n\n' : ''}Deduct the balance.\n\n## #refund-to-card\n\nReturn the amount.\n`, 'plan.md') } }),
  });
  plan.doc!.lots = [{ slug: 'renderers', difficulty: 'standard', parallel: false, pieces: plan.pieces.map((p) => p.slug), screens: [], reason: 'Shared reference rendering.', line: 12 }];
  return { index, plan };
}

const markers = (html: string) => [...html.matchAll(/<button[^>]*data-new-declaration="([^"]+)"[^>]*>/g)].map((m) => m[1]);

describe('plan review order', () => {
  it.each([false, true])('follows authored sections across source locations and narrative membership (with a flow: %s)', (withFlow) => {
    const { index, plan: sourcePlan } = example();
    const sites = sourcePlan.pieces.flatMap((p) => p.sites).map((s) => ({ ...s, sentence: 'Update the balance.' }));
    const step = index.sites(FILE).get(23)!;
    const story: Story = {
      file: 'tests/test_checkout.py', test: 'test_charges_the_total_with_tax',
      narrative: { title: 'The customer pays a basket' },
      canonical: true, order: 1, state: 'passed', durationMs: 1,
      hits: [{ kind: 'step', site: step, sentence: step.sentence!, watch: null, stack: [], atMs: 1 }],
    };
    const narratives = deriveNarratives(withFlow ? [story] : [], index);
    if (withFlow) sites.find((s) => s.slug === 'deduct-the-card')!.crossedBy = [
      { narrative: narratives[0].title, at: 0, step: { n: narratives[0].steps[0].n, label: 'charge', how: 'via' } },
    ];
    const order = withFlow ? ['deduct-the-card', 'refund-to-card', 'explain-balances'] : ['explain-balances', 'refund-to-card', 'deduct-the-card'];
    const [plan] = assemblePlans({
      sites, todos: [], narratives: narratives.map(({ title, tags }) => ({ title, tags })), layout: LAYOUT,
      statics: [{ feature: 'gift-cards', slug: 'explain-balances', file: 'docs/balances.md', line: 1, column: 1, text: 'Explain balances.', removes: false, on: null }],
      docs: () => ({ folderExists: true, spec: null, plan: {
        file: 'specs/features/gift-cards/plan.md',
        intent: parseIntent(`# Gift cards\n\n${order.map((slug) => `## #${slug}\n\nDescribe the change.\n`).join('\n')}`, 'plan.md'),
      } }),
    });
    const html = renderPlanPage(plan, withFlow ? [story] : [], narratives, index);
    expect([...html.matchAll(/<section[^>]*id="piece-([^"]+)"/g)].map((m) => m[1])).toEqual(order);
    // A crossing is a position in the card's header, and no section of its own.
    expect(html).not.toContain('id="flows"');
    if (withFlow) expect(html).toContain('crossed by The customer pays a basket, near step <a href="../narratives/the-customer-pays-a-basket.html#the-customer-pays-a-basket-step-1">1</a>');
  });
});

describe('the commit a plan was written on', () => {
  it('is named on the pages of the plan, for the diff their source links offer from it, and on no page without one', () => {
    const { index, plan } = example();
    for (const html of [renderPlanPage(plan, [], [], index), renderDeliveryPage(plan, [], index)]) expect(html).not.toContain('data-review-plan-base');
    plan.beforePlan = '0123456789abcdef0123456789abcdef01234567';
    for (const html of [renderPlanPage(plan, [], [], index), renderDeliveryPage(plan, [], index)]) expect(html).toContain('<body data-review-plan-base="0123456789abcdef0123456789abcdef01234567">');
  });
});

describe('optional behavioral requirements', () => {
  it('omits an empty ownership panel without hiding undeclared rule claims', () => {
    const { index, plan } = example();
    plan.rulesFile = 'specs/features/gift-cards/spec.md';
    expect(renderPlanPage(plan, [], [], index)).not.toContain('id="rules"');
    plan.unknownRules = [{
      feature: plan.feature, slug: plan.pieces[0].slug, file: 'tests/test_checkout.py',
      line: 1, column: 1, title: 'Preserve a balance', rule: 'missing-rule',
      tier: 'unit', written: false, body: null, reproduction: false, run: null,
    }];
    const html = renderPlanPage(plan, [], [], index);
    expect(html).toContain('id="rules"');
    expect(html).toContain('[missing-rule]');
    expect(html).toContain('is no rule of spec.md');
  });
});

it('shows a planned extension and its note as one changed test on the plan page', () => {
  const { index, plan } = example();
  const piece = plan.pieces[0];
  const test: PlanTodo = {
    feature: plan.feature, slug: piece.slug, file: 'tests/test_checkout.py', line: 12, column: 1,
    title: 'Deduct exactly the available balance', rule: 'deduct-balance',
    tier: 'unit', written: false, body: null, reproduction: false, run: null,
  };
  const note = 'Extend the checkout test above (no case is added).';
  piece.todos.push(test);
  piece.statics.push({
    feature: test.feature, slug: test.slug, file: test.file, line: 11, column: 1,
    text: note, removes: false, on: `test "${test.feature}#${test.slug}: ${test.title} [${test.rule}]"`,
  });
  plan.rules.push({ slug: test.rule!, text: 'Deduct the available balance.', line: 5, owners: [test], waiver: null });
  const html = renderPlanPage(plan, [], [], index);
  const rows = [...html.matchAll(/<div class="pline"[^>]*>[^]*?<\/div>/g)].map((match) => match[0]);
  const testRows = rows.filter((row) => row.includes(test.title) || row.includes(note));
  expect(testRows).toHaveLength(1);
  expect(testRows[0]).toContain('<span class="mark changed">changed</span>');
  expect(testRows[0]).toContain(note);
  expect(testRows[0]).toContain('href="#rule-deduct-balance"');
});

describe('the approval of a delivery', () => {
  it('is offered for a delivery that edits nothing of the approved plan, until it is given', () => {
    const { plan: source, index } = example();
    const md = (delivery: string) => `# Gift cards\n\n## #deduct-the-card\n\nDeduct the balance.\n\n## #refund-to-card\n\nReturn the amount.\n${delivery}`;
    const build = (text: string, baseline?: ReturnType<typeof assemblePlans>[number]) => assemblePlans({
      sites: source.pieces.flatMap((p) => p.sites), statics: [], todos: [], narratives: [], layout: LAYOUT,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(text, 'plan.md') },
        ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot, ids: Object.fromEntries(baseline.pieces.map((p) => [p.slug, idsToKeep(p)])) } } } : {}),
      }),
    })[0];
    const delivery = '\n## Delivery\n\n- **cards** #deduct-the-card #refund-to-card — one lot\n';
    const awaiting = build(md(delivery), build(md('')));
    expect(awaiting.delta).toEqual([]);
    for (const html of [renderPlanPage(awaiting, [], [], index), renderDeliveryPage(awaiting, [], index)]) expect(html).toContain('>Approve the delivery</button>');
    expect(renderDeliveryPage(awaiting, [], index)).toContain('--approve gift-cards</code>');
    const approved = renderDeliveryPage(build(md(delivery), awaiting), [], index);
    expect(approved).not.toContain('id="approve-plan"');
    expect(approved).not.toContain('Approve from the terminal');
  });
});

describe('affected work on review pages', () => {
  it('shows an unchanged pending relocation without a plan-change card or approval buttons', () => {
    const { plan: source, index } = example();
    const site = { ...source.pieces[0].sites[0], place: 'shared-sections', fn: 'build_system' };
    const md = `# Gift cards\n\n## #${site.slug}\n\nExplain the scenario.\n\n## Delivery\n\n- **guides** #${site.slug} — later\n`;
    const build = (sites: PlanSite[], baseline?: ReturnType<typeof assemblePlans>[number]) => assemblePlans({
      sites, statics: [], todos: [], narratives: [], layout: LAYOUT,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(md, 'plan.md') },
        ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot, ids: Object.fromEntries(baseline.pieces.map((p) => [p.slug, idsToKeep(p)])) } } } : {}),
      }),
    })[0];
    const approved = build([site]);
    const current = build([{ ...site, fn: '(module)' }], approved);
    for (const html of [renderPlanPage(current, [], [], index), renderDeliveryPage(current, [], index)]) {
      expect(html).toContain('Pending work relocated, unchanged');
      expect(html).toContain('nothing to approve');
      expect(html).toContain('shared-sections');
      expect(html).toContain('build_system');
      expect(html).toContain('(module)');
      expect(html).not.toContain('data-act="approve"');
    }
  });

  it.each(['moved', 'changed', 'context-only'])('shows actual changes before collapsed context, regardless of reference order (%s)', (mode) => {
    const { plan: source, index } = example();
    const sites = source.pieces.flatMap((p) => p.sites);
    const generation = { ...sites[0], slug: 'website', place: 'convert', sentence: 'Convert notebook sources.' };
    const integration = { ...sites[1], slug: 'website', place: 'hook', sentence: 'Connect the website.' };
    const beforeText = '# Examples\n\n## #website\n\nPublish examples.\n';
    const build = (sites: PlanSite[], md: string, baseline?: ReturnType<typeof assemblePlans>[number]) => assemblePlans({
      sites, statics: [], todos: [], narratives: [], layout: LAYOUT,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(md, 'plan.md') },
        ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot, ids: Object.fromEntries(baseline.pieces.map((p) => [p.slug, idsToKeep(p)])) } } } : {}),
      }),
    })[0];
    const before = build([generation, integration], beforeText);
    const md = mode === 'context-only'
      ? `${beforeText.replace('Publish examples.', 'Publish curated examples.')}\nChanged: **Clarify publication.** Review its output first. → affects #website:hook; affects #website:convert\n\n## Delivery\n\n- **publication** #website — last\n`
      : `${beforeText}\n## #tools\n\nGenerate before publication.\n\nChanged: **Generate first.** Review its output first. → affects #website:hook; affects #tools:convert\n\n## Delivery\n\n- **tools** #tools — first\n- **publication** #website — last\n`;
    const current = build([{ ...generation, slug: mode === 'context-only' ? 'website' : 'tools', sentence: mode === 'changed' ? 'Convert sources without <setup> & outputs.' : generation.sentence }, integration], md, before);
    for (const html of [renderPlanPage(current, [], [], index), renderDeliveryPage(current, [], index)]) {
      const contextStart = html.indexOf('<details class="unchanged-context">');
      expect(contextStart).toBeGreaterThan(-1); // No open attribute: context is collapsed by default.
      const context = html.slice(contextStart, html.indexOf('</details>', contextStart));
      expect(context).toContain(`Unchanged context (${mode === 'context-only' ? 2 : 1})`);
      expect(context).toContain('#website:hook');
      expect(context).toContain(`lot ${mode === 'context-only' ? 1 : 2} · publication`);
      expect(context).toContain('Connect the website.');
      expect(context.split('Connect the website.')).toHaveLength(2);
      expect(/<table>([\s\S]*?)<\/table>/.exec(context)![1]).not.toContain('Connect the website.');
      expect(context).toContain('<b>Planned behavior unchanged:</b> Connect the website.');
      expect(context).toContain('vscode://');
      if (mode === 'context-only') {
        expect(html).not.toContain('<h4>Changed work</h4>');
        expect(context).toContain('#website:convert');
        continue;
      }
      const changedStart = html.indexOf('class="affected-work"');
      expect(changedStart).toBeGreaterThan(-1);
      expect(changedStart).toBeLessThan(contextStart);
      const actual = html.slice(changedStart, contextStart);
      expect(actual).toContain('<h4>Changed work</h4>');
      expect(actual).toContain('>Approved</th>');
      expect(actual).toContain('>Proposed</th>');
      expect(actual).toContain('lot 1 · tools');
      expect(actual).toContain('Convert notebook sources.');
      expect(actual).toContain('vscode://');
      expect(actual).not.toContain('#website:hook');
      expect(actual.includes('Planned behavior unchanged:')).toBe(mode === 'moved');
      const behaviorRows = /<table>([\s\S]*?)<\/table>/.exec(actual)![1];
      expect(behaviorRows.includes('Convert notebook sources.')).toBe(mode === 'changed');
      expect(actual.split('Convert notebook sources.')).toHaveLength(2);
      expect(actual.indexOf('Planned behavior unchanged:') > actual.indexOf('</table>')).toBe(mode === 'moved');
      expect(actual).toContain(`class="badge">${mode}</span>`);
      if (mode === 'changed') {
        expect(actual).toContain('&lt;setup&gt; &amp; outputs.');
        expect(actual).not.toContain('<setup>');
      }
    }
  });
});

describe('a journey case of the spec that went', () => {
  const theCase = { feature: 'gift-cards', journey: 'Pay with a card', screen: 'balance', title: 'a second card replaces the first', file: 'tests/e2e/journeys/pay.journey.spec.ts', line: 9, column: 3 };
  const text = (changed = '') => `# Gift cards\n\n## #deduct-the-card\n\nDeduct the balance.\n${changed}\n## #refund-to-card\n\nReturn the amount.\n\n## Delivery\n\n- **cards** #deduct-the-card #refund-to-card @balance — together\n`;
  const build = (md: string, journeyCases: typeof theCase[], baseline?: ReturnType<typeof assemblePlans>[number]) => {
    const { plan: source, index } = example();
    const [plan] = assemblePlans({
      sites: source.pieces.flatMap((p) => p.sites), statics: [], todos: [], narratives: [], layout: LAYOUT, journeyCases,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(md, 'plan.md') },
        ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot, ids: Object.fromEntries(baseline.pieces.map((p) => [p.slug, idsToKeep(p)])) } } } : {}),
      }),
    });
    return { plan, index };
  };
  const approved = build(text(), [theCase]).plan;

  it('is drawn as removed under the Changed: that names it, and its own block says where it is answered', () => {
    const { plan, index } = build(text('\nChanged: **The case leaves the journey.** A test of the view holds it. → affects @balance "a second card"\n'), [], approved);
    for (const html of [renderPlanPage(plan, [], [], index), renderDeliveryPage(plan, [], index)]) {
      const work = html.slice(html.indexOf('class="affected-work"'));
      const item = work.slice(0, work.indexOf('</table>'));
      expect(item).toContain('journey case');
      expect(item).toContain('class="badge">removed</span>');
      expect(item).toContain('<span class="slug">@balance</span> · lot 1 · cards');
      expect(item).toContain('a second card replaces the first');
      expect(item).toContain('<span class="note">Not planned</span>');
      expect(html).toContain('Explained, and answered, under <a class="slug" href="#piece-deduct-the-card">#deduct-the-card</a>.');
      expect(html).not.toContain('no <code>Changed:</code> of plan.md names it');
    }
  });

  it('says on both pages that a Changed: is owed while none names it', () => {
    const { plan, index } = build(text(), [], approved);
    for (const html of [renderPlanPage(plan, [], [], index), renderDeliveryPage(plan, [], index)]) {
      expect(html).toContain('no <code>Changed:</code> of plan.md names it');
      expect(html).not.toContain('Explained, and answered, under');
    }
  });
});

describe('a narrative not as approved, on the delivery page', () => {
  const page = (story: { planned: boolean; pieces: string[] }) => {
    const { plan, index } = example();
    const facets = [{ facet: 'steps', added: ['pay — The amount is deducted twice.'], removed: [] }];
    plan.approved = { file: 'specs/features/gift-cards/plan.approved.json', base: 'abc12345', approvedOn: '2026-01-01' };
    plan.delta = [{ kind: 'story', name: story.planned ? 'Intended narrative — The basket' : 'The basket', state: 'changed', facets, reason: 'none', edits: [],
      unclaimed: [{ facet: 'steps', sign: '+', text: facets[0].added[0] }], story }];
    const html = renderDeliveryPage(plan, [], index);
    const lot = html.indexOf('id="lot-renderers"');
    return { top: html.slice(html.indexOf('id="since"'), lot), card: html.slice(html.indexOf('id="piece-deduct-the-card"')).split('</section>')[0], cards: html.slice(lot) };
  };

  it('is one line that links the plan page while it is still planned', () => {
    const { top, cards } = page({ planned: true, pieces: ['deduct-the-card'] });
    expect(top).toContain('href="gift-cards.html#piece-deduct-the-card"');
    expect(`${top}${cards}`).not.toContain('The amount is deducted twice.');
  });

  it('shows the steps that differ on the card of the one piece that answers for it, else on top', () => {
    const owned = page({ planned: false, pieces: ['deduct-the-card'] });
    expect(owned.card).toContain('The amount is deducted twice.');
    expect(owned.card).toContain('a narrative not told as approved');
    expect(owned.card).not.toContain('· as approved');
    expect(owned.top).not.toContain('The amount is deducted twice.');
    for (const pieces of [[], ['deduct-the-card', 'refund-to-card']]) {
      const { top, cards } = page({ planned: false, pieces });
      expect(top).toContain('The amount is deducted twice.');
      expect(cards).not.toContain('The amount is deducted twice.');
      for (const slug of pieces) expect(top).toContain(`href="#piece-${slug}"`);
    }
  });
});

describe('lines a Changed paragraph names', () => {
  it('stand open beside its affected work, and the lines it only holds fold', () => {
    const { plan: source, index } = example();
    const sites = source.pieces.flatMap((p) => p.sites);
    const [hook, convert] = [{ ...sites[0], slug: 'website', place: 'hook' }, { ...sites[1], slug: 'website', place: 'convert' }];
    const todo = (title: string, line: number): PlanTodo => ({ feature: 'gift-cards', slug: 'website', file: 'tests/test_checkout.py', line, column: 1, title, rule: null, tier: 'unit', written: true, reproduction: false, run: null, body: null });
    const md = (changed: string) => `# Examples\n\n## #website\n\nPublish examples.\n${changed}\n## Delivery\n\n- **publication** #website — last\n`;
    const build = (todos: PlanTodo[], text: string, baseline?: ReturnType<typeof assemblePlans>[number]) => assemblePlans({
      sites: [hook, convert], statics: [], todos, narratives: [], layout: LAYOUT,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(text, 'plan.md') },
        ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot, ids: Object.fromEntries(baseline.pieces.map((p) => [p.slug, idsToKeep(p)])) } } } : {}),
      }),
    })[0];
    const before = build([], md(''));
    const current = build([todo('a copied value is rejected', 4), todo('an unnamed extra case', 9)], md('\nChanged: **Cover copies.** Copies bypassed the check. → test "a copied value"; affects #website:hook\n'), before);
    // The edit alone: the piece's tests below it list every test of the piece.
    const page = renderDeliveryPage(current, [], index);
    const html = page.slice(page.indexOf('<p class="chg">'), page.indexOf('class="pbox ledger"'));
    const fold = html.indexOf('<summary>Additional changes</summary>');
    const named = html.indexOf('a copied value is rejected');
    expect(fold).toBeGreaterThan(-1);
    expect(named).toBeGreaterThan(-1);
    expect(named).toBeLessThan(fold);
    expect(html.indexOf('an unnamed extra case')).toBeGreaterThan(fold);
  });
});

describe('written updates beside Changed explanations', () => {
  function revision(beforeWords: string, afterWords: string, annotationOnly = false, decision = false) {
    const { plan: source, index } = example();
    const sites = source.pieces.flatMap((p) => p.sites);
    const md = (words: string, explain: boolean) => {
      const update = `${words}\n\n${explain ? 'Changed: **Revise comparison coverage.** Keep it aligned with the example.\n' : ''}`;
      return `# Examples\n\n${source.pieces.map((p, i) => `## #${p.slug}\n\nKeep the existing plan.\n\n${i === 0 && !decision ? update : ''}`).join('\n')}${decision ? `\n## Comparison coverage\n\n${update}` : ''}\n## Delivery\n\n- **examples** ${source.pieces.map((p) => `#${p.slug}`).join(' ')} — together\n`;
    };
    const build = (sites: PlanSite[], text: string, baseline?: ReturnType<typeof assemblePlans>[number]) => assemblePlans({
      sites, statics: [], todos: [], narratives: [], layout: LAYOUT,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(text, 'plan.md') },
        ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot, ids: Object.fromEntries(baseline.pieces.map((p) => [p.slug, idsToKeep(p)])) } } } : {}),
      }),
    })[0];
    const before = build(sites, md(beforeWords, false));
    const text = annotationOnly
      ? md(beforeWords, false).replace('Keep the existing plan.', 'Keep the existing plan.\n\nChanged: **Read the new input.** It supplies the updated amount.')
      : md(afterWords, true);
    const after = build(annotationOnly ? sites.map((s, i) => i === 0 ? { ...s, sentence: 'Read the updated amount.' } : s) : sites, text, before);
    return [renderPlanPage(after, [], [], index), renderDeliveryPage(after, [], index)];
  }

  it.each([
    ['', 'Start with <primary> & preserve relationships.', 'added'],
    ['Compare the original inputs.', 'Compare inputs and relationships.', 'revised'],
    ['Keep the obsolete comparison rule.', '', 'removed'],
  ])('shows %s → %s as direct readable plan wording (%s)', (before, after, kind) => {
    for (const html of revision(before, after)) {
      expect(html).toMatch(/<p class="chg">[\s\S]*?<\/p><div class="plan-update"><h4>Plan update<\/h4>/);
      const start = html.indexOf('<div class="plan-update">');
      const update = html.slice(start, html.indexOf('<div class="verdict"', start));
      expect(update).not.toContain('class="dl');
      expect(update).not.toContain('class="sign"');
      expect(update).not.toContain('Other plan changes');
      expect(update).not.toContain('Previously approved');
      expect(update).not.toContain('Proposed split');
      if (kind === 'added') {
        expect(update).toContain('<p>Start with &lt;primary&gt; &amp; preserve relationships.</p>');
        expect(update).not.toContain('Approved wording');
        expect(update).not.toContain('Proposed wording');
      } else if (kind === 'revised') {
        expect(update).toContain('Approved wording');
        expect(update).toContain(`<p>${before}</p>`);
        expect(update).toContain('Proposed wording');
        expect(update).toContain(`<p>${after}</p>`);
      } else {
        expect(update).toContain('Removed wording');
        expect(update).toContain(`<p>${before}</p>`);
        expect(update).not.toContain('Proposed wording');
      }
    }
  });

  it('shows added cross-piece decision text directly after its Changed box on both pages', () => {
    for (const html of revision('', 'Start the shared comparison with the first example.', false, true)) {
      expect(html).toMatch(/<p class="chg">[\s\S]*?<\/p><div class="plan-update"><h4>Plan update<\/h4><p>Start the shared comparison with the first example\.<\/p>/);
      const start = html.indexOf('<div class="plan-update">');
      expect(html.slice(start, html.indexOf('<div class="verdict"', start))).not.toContain('class="dl');
    }
  });

  it('answers a decision\'s edit on the plan page under its card, its Changed: said once', () => {
    const [plan] = revision('', 'Start the shared comparison with the first example.', false, true);
    const start = plan.indexOf('id="decision-comparison-coverage"');
    const card = plan.slice(start, plan.indexOf('</section>', start));
    expect(card).toContain('<div class="verdict" data-key=');
    expect(card).toContain('data-unit="Comparison coverage"');
    expect(card.match(/Keep it aligned with the example/g)).toHaveLength(1);
    expect(plan.match(/<div class="verdict"/g)).toHaveLength(Number(/<b>(\d+) items? to answer<\/b>/.exec(plan)![1]));
  });

  it('preserves lists and piece links in added plan wording', () => {
    for (const html of revision('', '- Include #deduct-the-card.\n- Retain input relationships.')) {
      expect(html).toContain('<ul><li>Include <a class="slug" href="#piece-deduct-the-card">#deduct-the-card</a>.</li><li>Retain input relationships.</li></ul>');
    }
  });

  it('omits the Plan update section when only an annotation changes', () => {
    for (const html of revision('Keep the current coverage.', 'Keep the current coverage.', true)) {
      expect(html).toContain('Read the new input');
      expect(html).toContain('Read the updated amount.');
      expect(html).not.toContain('class="plan-update"');
    }
  });
});

describe('explicit piece splits on review pages', () => {
  it('shows the approved source and both complete proposed scopes directly after the split explanation', () => {
    const { plan: source, index } = example();
    const sites = source.pieces.flatMap((p) => p.sites);
    const generation = { ...sites[0], slug: 'website', place: 'convert', sentence: 'Generate the artifacts.' };
    const integration = { ...sites[1], slug: 'website', place: 'hook', sentence: 'Publish the artifacts.' };
    const beforeText = '# Examples\n\n## #website\n\nConstruct artifacts & publish them.\n\nKeep the <original> publication rule.\n';
    const build = (sites: PlanSite[], md: string, baseline?: ReturnType<typeof assemblePlans>[number]) => assemblePlans({
      sites, statics: [], todos: [], narratives: [], layout: LAYOUT,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(md, 'plan.md') },
        ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot, ids: Object.fromEntries(baseline.pieces.map((p) => [p.slug, idsToKeep(p)])) } } } : {}),
      }),
    })[0];
    const approved = build([generation, integration], beforeText);
    const md = '# Examples\n\n## #website\n\nPublish the generated artifacts.\n\nConnect them to the website build.\n\nChanged: **Keep publication here.** Generation is extracted.\n\n## #tools\n\nGenerate the artifacts independently.\n\nUse a fresh runtime for the pilot.\n\nChanged: **Separate generation from publication.** Review the pilot first. → split-from #website; affects #tools:convert; affects #website:hook\n\n## Delivery\n\n- **tools** #tools — first\n- **publication** #website — last\n';
    const current = build([{ ...generation, slug: 'tools' }, integration], md, approved);
    for (const html of [renderPlanPage(current, [], [], index), renderDeliveryPage(current, [], index)]) {
      expect(html).toMatch(/Separate generation from publication\.<\/b>[\s\S]*?<\/p><div class="plan-update split-update">/);
      const start = html.indexOf('<div class="plan-update split-update">');
      const split = html.slice(start, html.indexOf('<div class="affected-work">', start));
      expect(split).toContain('Previously approved');
      expect(split).toContain('Construct artifacts &amp; publish them.');
      expect(split).toContain('Keep the &lt;original&gt; publication rule.');
      expect(split).toContain('Proposed split');
      expect(split).toContain('Extracted into');
      expect(split).toContain('Generate the artifacts independently.');
      expect(split).toContain('Use a fresh runtime for the pilot.');
      expect(split).toContain('Remaining in');
      expect(split).toContain('Publish the generated artifacts.');
      expect(split).toContain('Connect them to the website build.');
      expect(split.indexOf('Previously approved')).toBeLessThan(split.indexOf('Extracted into'));
      expect(split.indexOf('Extracted into')).toBeLessThan(split.indexOf('Remaining in'));
      expect(split).toContain('href="#piece-website"');
      expect(split).toContain('href="#piece-tools"');
      expect(split).not.toContain('class="dl');
      expect(split).not.toContain('<original>');
    }
  });
});

describe('a piece that is new since the approval', () => {
  const TESTS = 'tests/test_checkout.py';
  const REPRODUCED = 'a refund reaches the card';
  const TO_WRITE = 'a refund is refused twice';

  /** The approval holds `#deduct-the-card`, and not `#refund-to-card`: a reproduction, a test to write, a test
   *  that goes, a comment on the reproduction, a document. `changed` is what its section says after its reason. */
  function joined({ changed = '', bug = true } = {}) {
    const { plan: source, index } = example();
    const sites = source.pieces.flatMap((p) => p.sites).map((s) => ({ ...s, sentence: s.slug === 'refund-to-card' ? 'Return the amount.' : 'Deduct the amount.' }));
    const tag = { feature: 'gift-cards', slug: 'refund-to-card', column: 1 };
    const todo: PlanTodo = { ...tag, file: TESTS, line: 4, title: REPRODUCED, rule: null, tier: 'unit', written: true, reproduction: true, body: 'abcdef123456', run: null };
    const todos: PlanTodo[] = [todo, { ...todo, line: 9, title: TO_WRITE, written: false, reproduction: false, body: null }];
    const statics: StaticSite[] = [
      { ...tag, file: TESTS, line: 20, text: 'The override goes.', removes: true, on: 'test "an old refund"' },
      { ...tag, file: TESTS, line: 3, text: 'It also reads the balance.', removes: false, on: `test "gift-cards#refund-to-card: ${REPRODUCED}"` },
      { ...tag, file: 'docs/refunds.md', line: 1, text: 'The page tells the refund.', removes: false, on: null },
    ];
    const deduct = '# Gift cards\n\n## #deduct-the-card\n\nDeduct the balance.\n';
    const build = (all: boolean, md: string, baseline?: ReturnType<typeof assemblePlans>[number]) => assemblePlans({
      sites: all ? sites : sites.filter((s) => s.slug === 'deduct-the-card'), statics: all ? statics : [], todos: all ? todos : [], narratives: [], layout: LAYOUT,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(md, 'plan.md') },
        ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot, ids: Object.fromEntries(baseline.pieces.map((p) => [p.slug, idsToKeep(p)])) } } } : {}),
      }),
    })[0];
    const lots = (slugs: string) => `\n## Delivery\n\n- **cards** ${slugs} — together\n`;
    const before = build(false, `${deduct}${lots('#deduct-the-card')}`);
    const section = `## #refund-to-card\n\nReturn the amount to the card.\n\nThe customer keeps one balance.\n\n${changed}`;
    const plan = build(true, `${deduct}\n${bug ? '## Bug: A refund is lost\n\nThe card stays empty.\n\nChanged: **The refund bug joins the plan.** It was found on the way.\n\n' : ''}${section}${lots('#deduct-the-card #refund-to-card')}`, before);
    const delta = plan.delta!.find((d) => d.name === '#refund-to-card')!;
    expect(delta.state).toBe('new');
    return { plan, index, delta };
  }

  const card = (html: string) => /<section[^>]*id="piece-refund-to-card"[\s\S]*?<\/section>/.exec(html)![0];
  const rows = (html: string) => [...html.matchAll(/<div class="dl \w+"><span class="sign">[^<]*<\/span><span class="facet"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1]);

  it('prints no second copy of its card on the plan page', () => {
    const { plan, index } = joined();
    const html = card(renderPlanPage(plan, [], [], index));
    expect(html).toContain('new since your approval</a>');
    expect(html).not.toContain('class="pfold since"');
    for (const text of ['Return the amount to the card.', 'The customer keeps one balance.', REPRODUCED, TO_WRITE, 'The override goes.', 'The page tells the refund.']) expect(html).toContain(text);
  });

  it('keeps its own edit and the answer to it on the plan page, without the lines of the card', () => {
    const { plan, index } = joined({ bug: false, changed: 'Changed: **Refunds join the plan.** Customers asked.\n' });
    const html = card(renderPlanPage(plan, [], [], index));
    const since = html.slice(html.indexOf('class="pfold since"'));
    expect(since).toContain('Refunds join the plan');
    expect(since).toContain('class="verdict"');
    expect(since).not.toContain('class="plan-update"');
    expect(since).not.toContain('class="legend"');
    expect(rows(since)).toEqual([]);
  });

  it('says on both pages that a Changed: is owed', () => {
    const { plan, index } = joined({ bug: false });
    for (const html of [renderPlanPage(plan, [], [], index), renderDeliveryPage(plan, [], index)]) expect(card(html)).toContain('says no <code>Changed:</code>');
  });

  it('labels the lot links and keeps approval instructions in a disclosure on the delivery page', () => {
    const { plan, index } = joined();
    const html = renderDeliveryPage(plan, [], index);
    expect(html).toContain('The design is on <a href="gift-cards.html">the plan page</a>. Lots: <a href="#lot-cards">1 · cards</a>');
    expect(html).toContain('<p class="legend">Approved on 2026-01-01 at <code>abc12345</code>.</p>');
    expect(html).toMatch(/<details><summary>Approve from the terminal<\/summary><code>[^<]+ --approve gift-cards<\/code><\/details>/);
    expect(html).not.toContain('Affected work shows explicitly referenced annotations');
    expect(html).not.toContain('one implementer and one review a lot');
  });

  it('keeps on both pages what its commits did beyond the plan', () => {
    const { plan, index, delta } = joined();
    plan.commits.push({ sha: '1111111122', subject: 'refund lands', pieces: ['refund-to-card'], sinceApproval: true, files: [{ file: 'shop/other.py', added: 2, removed: 1, line: 7 }], untagged: [], deleted: [], planned: [] });
    delta.unclaimed.push({ facet: UNPLANNED, sign: '+', text: 'file shop/other.py — changed by 11111111, and no place of the plan names it' });
    expect(rows(card(renderPlanPage(plan, [], [], index)))).toEqual(['file']);
    const delivery = card(renderDeliveryPage(plan, [], index));
    expect(rows(delivery)).toContain('file');
    // The commit it names opens what that commit changed in the file.
    expect(delivery).toContain('changed by <a class="csha" href="vscode://local.plan-review-links/commit?sha=1111111122&amp;file=shop%2Fother.py&amp;line=7"');
  });

  it('keeps on both pages the lines that several edits leave unnamed', () => {
    const { plan, index, delta } = joined({ bug: false, changed: 'Changed: **Refunds join the plan.** Customers asked. → code "Return the amount"\n\nChanged: **One balance is kept.** Two confused them. → reason "keeps one balance"\n' });
    expect(delta.edits).toHaveLength(2);
    expect(delta.unclaimed.length).toBeGreaterThan(0);
    for (const page of [renderPlanPage(plan, [], [], index), renderDeliveryPage(plan, [], index)]) {
      const flagged = card(page).split('Lines no edit names:')[1];
      expect(rows(flagged)).toHaveLength(delta.unclaimed.length);
    }
  });

  it('lists its tests in its card, and leaves them and its statement out of its delivery rows', () => {
    const { plan, index } = joined();
    const html = renderDeliveryPage(plan, [], index);
    const piece = card(html);
    expect(piece.split('Return the amount to the card.')).toHaveLength(2);
    expect(piece).toContain('The customer keeps one balance.');
    expect(piece).toContain('Return the amount.');
    expect(piece).toContain('The page tells the refund.');
    expect(html.indexOf('class="pbox ledger"')).toBeGreaterThan(html.indexOf('id="piece-refund-to-card"'));
    const ledger = piece.slice(piece.indexOf('class="pbox ledger"'));
    const delta = piece.slice(0, piece.indexOf('class="pbox ledger"'));
    for (const text of [REPRODUCED, TO_WRITE, 'The override goes.']) expect(ledger).toContain(text);
    for (const text of [TO_WRITE, 'The override goes.']) expect(delta).not.toContain(text);
    // The tests draw no comment that stands on a reproduction: the delta keeps it, with the reproduction's title.
    const kinds = rows(piece);
    expect(kinds.filter((k) => ['statement', 'reproduction', 'test written', 'test to write', 'test goes'].includes(k))).toEqual([]);
    expect(kinds.filter((k) => k === 'test changes')).toHaveLength(1);
    expect(ledger).not.toContain('It also reads the balance.');
    expect(delta).toContain('It also reads the balance.');
  });

  it('keeps the lines of its own edit beside the answer on the delivery page', () => {
    const { plan, index } = joined({ bug: false, changed: 'Changed: **Refunds join the plan.** Customers asked.\n' });
    const piece = card(renderDeliveryPage(plan, [], index));
    const edit = piece.slice(piece.indexOf('class="edit"'), piece.indexOf('class="verdict"'));
    for (const text of [REPRODUCED, TO_WRITE, 'The override goes.']) expect(edit).toContain(text);
  });
});

describe('a reproduction whose fixture was edited since the approval', () => {
  it('draws on the delivery page the helper as approved and as it stands, under the edit that says why', () => {
    const { plan: source, index } = example();
    const sites = source.pieces.flatMap((p) => p.sites);
    const reproduction = (basket: string): PlanTodo => ({ feature: 'gift-cards', slug: 'refund-to-card', column: 1, file: 'tests/test_checkout.py', line: 4, title: 'a refund reaches the card', rule: null, tier: 'unit', written: true, reproduction: true, body: 'abcdef123456', run: null, helpers: [{ name: 'basket', hash: basket }, { name: 'RATES', hash: 'r1' }] });
    const build = (basket: string, changed: string, baseline?: ReturnType<typeof assemblePlans>[number]) => assemblePlans({
      sites, statics: [], todos: [reproduction(basket)], narratives: [], layout: LAYOUT,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(`# Gift cards\n\n## #deduct-the-card\n\nDeduct the balance.\n\n## #refund-to-card\n\nReturn the amount.\n${changed}\n## Delivery\n\n- **cards** #deduct-the-card #refund-to-card — together\n`, 'plan.md') },
        ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot, ids: Object.fromEntries(baseline.pieces.map((p) => [p.slug, idsToKeep(p)])) } } } : {}),
      }),
    })[0];
    const plan = build('b2', '\nChanged: **The basket holds a second book.** No test held two.\n', build('b1', ''));
    const html = renderDeliveryPage(plan, [], index);
    const edit = /<section[^>]*id="piece-refund-to-card"[\s\S]*?<\/section>/.exec(html)![0].split('class="edit"')[1];
    const rows = [...edit.matchAll(/<div class="dl \w+"><span class="sign">([^<]*)<\/span><span class="facet"[^>]*>([^<]*)<\/span><span>([\s\S]*?)<\/span><\/div>/g)].map((m) => `${m[1]} ${m[2]} ${m[3].replace(/<[^>]+>/g, '')}`);
    expect(rows).toEqual([
      'was reproduction test_checkout.py:4 — a refund reaches the card basket, which it rests on, as approved: b1',
      'now reproduction test_checkout.py:4 — a refund reaches the card basket, which it rests on, as it stands: b2',
    ]);
  });
});

describe('references to declarations introduced by a plan', () => {
  it('labels refactoring on plan and delivery cards without presenting its marker as prose', () => {
    const { plan, index } = example(false, true);
    for (const html of [renderPlanPage(plan, [], [], index), renderDeliveryPage(plan, [], index)]) {
      const header = html.match(/<section[^>]*id="piece-deduct-the-card"[^>]*>\s*<header>([\s\S]*?)<\/header>/)![1];
      expect(header).toContain('<span class="badge">Refactoring</span>');
      expect(html).not.toContain('Kind: refactoring');
      const unmarked = html.match(/<section[^>]*id="piece-refund-to-card"[^>]*>\s*<header>([\s\S]*?)<\/header>/)![1];
      expect(unmarked).not.toContain('Refactoring');
    }
  });

  it.each([false, true])('marks references and aliases, with the declaration in the same piece: %s', (samePiece) => {
    const { plan, index } = example(samePiece);
    const html = renderPlanPage(plan, [], [], index);
    expect(markers(html)).toEqual([`${FILE}#refund`, `${FILE}#refund`]);
    expect(html).toContain(`data-declaration="${FILE}#refund"`);
    expect(html).toMatch(/href="vscode:[^"]*checkout.py:27:5"[^>]*>refund<\/a> <button/);
    expect(html).not.toMatch(/>charge<\/a> <button/);
    expect(html).not.toMatch(/>checkout.py:28<\/a> <button/);
  });

  it('links a statement\'s markdown link on plan and delivery pages', () => {
    const { plan, index } = example();
    plan.pieces.find((p) => p.slug === 'deduct-the-card')!.doc!.what = 'Use the [card guide](../../../docs/cards.md) and [the API](https://example.org/a?b&c).';
    for (const html of [renderPlanPage(plan, [], [], index), renderDeliveryPage(plan, [], index)]) {
      const what = /<section[^>]*id="piece-deduct-the-card"[\s\S]*?<p class="what">([\s\S]*?)<\/p>/.exec(html)![1];
      expect(what).toContain('<a href="../../../docs/cards.md">card guide</a>');
      expect(what).toContain('<a href="https://example.org/a?b&amp;c">the API</a>');
      expect(what).not.toContain('](');
    }
  });

  it('uses the resolved declaration rather than matching the symbol name', () => {
    const { plan, index } = example();
    const site = plan.pieces.flatMap((p) => p.sites).find((s) => s.change === 'changed')!;
    site.file = 'shop/pricing.py';
    site.line = 8;
    site.sentence = 'Use `refund`.';
    expect(markers(renderPlanPage(plan, [], [], index))).toEqual([]);
  });

  it('keeps an introduced declaration marked once built, on plan and delivery pages', () => {
    const { plan, index } = example();
    const added = plan.pieces.find((p) => p.sites.some((s) => s.change === 'added'))!;
    added.sites = [];
    added.built.sites = [`added ${FILE} in refund — Return the amount.`];
    const caller = plan.pieces.find((p) => p !== added)!;
    caller.doc!.what = 'Use `refund` and `charge`.';
    for (const html of [renderPlanPage(plan, [], [], index), renderDeliveryPage(plan, [], index)]) {
      expect(markers(html).length).toBeGreaterThan(0);
      expect(html).toContain(`class="pline built" data-declaration="${FILE}#refund"`);
      expect(html).not.toMatch(/>charge<\/a> <button/);
    }
  });

  it('draws a built place as its clause: what it expected is the frozen chain\'s to tell, against what was seen', () => {
    const { plan, index } = example();
    const piece = plan.pieces.find((p) => p.slug === 'deduct-the-card')!;
    const place = { change: 'changed' as const, file: FILE, fn: 'pay', sentence: 'The amount due loses the balance.', expect: "{'due': 6}", distinct: [] };
    piece.sites = [];
    piece.built.sites = [`changed ${FILE} in pay — The amount due loses the balance. ⇒ {'due': 6}`];
    piece.frozen = [{ file: 'tests/test_checkout.py', title: 'the amount due loses the balance', failure: null, crossed: [{ ...place, crossings: [{ watch: { due: 10 }, expect: { due: 6 } }] }] }];
    for (const html of [renderPlanPage(plan, [], [], index), renderDeliveryPage(plan, [], index)]) {
      expect(html).toContain('<span class="pair wrong"><span class="k">due</span> <code>10</code> <span class="should">should be <code>6</code></span></span>');
      expect(html).toMatch(/<div class="pline built"[^>]*><span class="mark done">built<\/span><span class="where">.*?<\/span><span class="clause">The amount due loses the balance\.<\/span><\/div>/);
    }
  });

  it('draws the place a comment named with its id, and once built opens it where its built call stands', () => {
    const { plan, index } = example();
    const piece = plan.pieces.find((p) => p.slug === 'deduct-the-card')!;
    const hook: StaticSite = { feature: 'gift-cards', slug: piece.slug, place: 'spent-card', file: FILE, line: 20, column: 7, text: 'A hook refuses a spent card.', removes: false, on: null };
    piece.statics = [hook];
    expect(renderPlanPage(plan, [], [], index)).toMatch(/<div class="pline" id="change-gift-cards#deduct-the-card:spent-card"><span class="mark changed uncrossed" title="[^"]*nothing runs at a comment[^"]*">changed<\/span><span class="where"><a [^>]*>checkout.py:20<\/a> <small [^>]*>:spent-card<\/small><\/span>/);
    // Built: the comment is gone, and its line as approved finds the call by the id the approval kept.
    const HOOK = `changes ${FILE} — A hook refuses a spent card.`;
    piece.statics = [];
    piece.built.comments = [HOOK, 'changes docs/balances.md — Explain balances.'];
    piece.ids = { ...piece.ids, 'spent-card': HOOK };
    piece.marks = [{ ...piece.sites[0], change: 'built', place: 'spent-card', line: 21, column: 5, fn: 'refuse_spent', sentence: '' }];
    for (const html of [renderPlanPage(plan, [], [], index), renderDeliveryPage(plan, [], index)]) {
      expect(html).toMatch(/<div class="pline built" id="change-gift-cards#deduct-the-card:spent-card"><span class="mark done">built<\/span><span class="where"><a [^>]*checkout.py:21:5"[^>]*>checkout.py:21<\/a> <code>refuse_spent<\/code> <small [^>]*>:spent-card<\/small><\/span>/);
      // A comment that named no place is its file, as before.
      expect(html).toMatch(/<div class="pline built"><span class="mark done">built<\/span><span class="where"><[^>]*>balances.md</);
    }
  });

  it('does not add inert markers when the delivery has no declaration row yet', () => {
    const { plan, index } = example();
    plan.pieces[0].doc!.what = 'Use `refund`.';
    expect(markers(renderDeliveryPage(plan, [], index))).toEqual([]);
  });
});

describe('highlighting an introduced declaration', () => {
  afterEach(() => vi.useRealTimers());

  function interaction(bounds: Array<[number, number]>) {
    vi.useFakeTimers();
    const { plan, index } = example();
    const html = renderPlanPage(plan, [], [], index);
    const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find((m) => m[1].includes('data-new-declaration'))![1];
    const rows = bounds.map(([top, bottom]) => ({
      dataset: { declaration: `${FILE}#refund` },
      getBoundingClientRect: () => ({ top, bottom, height: bottom - top }),
      classList: { add: vi.fn(), remove: vi.fn() },
      scrollIntoView: vi.fn(),
    }));
    let click: (event: unknown) => void;
    runInNewContext(script, {
      document: { addEventListener: (_: string, handler: typeof click) => { click = handler; }, querySelectorAll: () => rows },
      window: { innerHeight: 800, matchMedia: () => ({ matches: false }) },
      setTimeout, clearTimeout,
    });
    const press = () => click({ target: { closest: () => ({ dataset: { newDeclaration: `${FILE}#refund` } }) } });
    return { rows, press };
  }

  it('highlights a visible row without scrolling and clears the highlight after two seconds', () => {
    const { rows: [row], press } = interaction([[100, 150]]);
    press();
    expect(row.classList.add).toHaveBeenCalledWith('declaration-highlight');
    expect(row.scrollIntoView).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1999);
    expect(row.classList.remove).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(row.classList.remove).toHaveBeenCalledWith('declaration-highlight');
  });

  it.each([[-100, -50], [780, 830], [900, 950]])('scrolls an offscreen or clipped row into view: %s to %s', (top, bottom) => {
    const { rows: [row], press } = interaction([[top, bottom]]);
    press();
    expect(row.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    expect(row.classList.add).toHaveBeenCalledWith('declaration-highlight');
  });

  it('highlights a visible declaration when both its flow and piece card draw a row', () => {
    const { rows, press } = interaction([[-100, -50], [100, 150]]);
    press();
    expect(rows[0].classList.add).not.toHaveBeenCalled();
    expect(rows[1].classList.add).toHaveBeenCalledWith('declaration-highlight');
    expect(rows.every((row) => row.scrollIntoView.mock.calls.length === 0)).toBe(true);
  });

  it('restarts the highlight duration when pressed again', () => {
    const { rows: [row], press } = interaction([[100, 150]]);
    press();
    vi.advanceTimersByTime(1500);
    press();
    row.classList.remove.mockClear();
    vi.advanceTimersByTime(500);
    expect(row.classList.remove).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1500);
    expect(row.classList.remove).toHaveBeenCalledOnce();
  });
});
