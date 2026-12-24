import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JsonSource, checkSourceIndex } from '../json-source';
import { parseIntent } from '../intent-md';
import { deriveNarratives, renderPlanPage, specRefHtml } from '../render';
import { assemblePlans, findings, idsToKeep, siteLineOf, BESIDE, UNPLANNED, type PlanSite, type PlanTodo, type StaticSite } from '../plan';
import { SourceIndex } from '../source-index';
import type { SourceIndexDocument, Story } from '../stack';
import { LAYOUT } from './layout';

// The pages drawn here are of an example: the glossary and the controls of the project this runs in are not its own.
vi.mock('../config', async (original) => {
  const real = await original<typeof import('../config')>();
  return { ...real, config: { ...real.config, review: undefined } };
});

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

/** The rows a decision lists under its words: the kind of each. */
const rowsOf = (html: string) => [...html.matchAll(/<div class="dl \w+"><span class="sign">[^<]*<\/span><span class="facet"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1]);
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

describe('the spec of a plan', () => {
  it('is linked from the top of its page, as that of the spec once that is drawn, and not named when there is none', () => {
    const { index, plan } = example();
    expect(renderPlanPage(plan, [], [], index)).not.toContain('>the spec</a>');
    plan.rulesFile = 'specs/features/gift-cards/spec.md';
    expect(renderPlanPage(plan, [], [], index).split('<h2')[0]).toMatch(/<a [^>]*specs\/features\/gift-cards\/spec\.md[^>]*>the spec<\/a>/);
    expect(specRefHtml(plan, true)).toBe('<a href="../../features/gift-cards/spec.html">the spec</a>');
  });
});

describe('the commit a plan was written on', () => {
  it('is named on the pages of the plan, for the diff their source links offer from it, and on no page without one', () => {
    const { index, plan } = example();
    expect(renderPlanPage(plan, [], [], index)).not.toContain('data-review-plan-base');
    plan.beforePlan = '0123456789abcdef0123456789abcdef01234567';
    expect(renderPlanPage(plan, [], [], index)).toContain('<body data-review-plan-base="0123456789abcdef0123456789abcdef01234567">');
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

it('shows a planned extension and its note as one changed test', () => {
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
  const rows = [...html.matchAll(/<div class="(?:lrow|pline)"[^>]*>[^]*?<\/div>/g)].map((match) => match[0]);
  const testRows = rows.filter((row) => row.includes(test.title) || row.includes(note));
  expect(testRows).toHaveLength(1);
  expect(testRows[0]).toContain('<span class="mark">change</span>');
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
    expect(renderPlanPage(awaiting, [], [], index)).toContain('>Approve the delivery</button>');
    expect(renderPlanPage(awaiting, [], [], index)).toContain('--approve gift-cards</code>');
    const approved = renderPlanPage(build(md(delivery), awaiting), [], [], index);
    expect(approved).not.toContain('id="approve-plan"');
    expect(approved).not.toContain('Approve from the terminal');
  });
});

describe('the step a plan is at', () => {
  const deliver = (lots: string) => `\n## Delivery\n\n${lots}\n`;
  const one = deliver('- **cards** #deduct-the-card #refund-to-card — one lot');
  const build = (delivery: string, baseline?: ReturnType<typeof assemblePlans>[number], built = false) => assemblePlans({
    sites: example().plan.pieces.flatMap((p) => p.sites).map((s, n) => ({ ...s, place: `place-${n}`, ...(built ? { change: 'built' as const, sentence: '' } : {}) })), statics: [], todos: [], narratives: [], layout: LAYOUT,
    docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(`# Gift cards\n\n## Bug: The balance is lost\n\nThe card keeps nothing.\n\n## #deduct-the-card\n\nDeduct the balance.\n\n## #refund-to-card\n\nReturn the amount.\n${delivery}`, 'plan.md') },
      ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot, ids: Object.fromEntries(baseline.pieces.map((p) => [p.slug, idsToKeep(p)])) } } } : {}),
    }),
  })[0];

  it('is read from its approval, its lots and what they owe, and said in the heading of its one page', () => {
    const { index } = example();
    const steps = [build(''), build('', build('')), build(one, build('')), build(one, build(one)), build(one, build(one), true)];
    expect(steps.map((plan) => /<h1>.* data-plan-step="([^"]+)"/.exec(renderPlanPage(plan, [], [], index))![1]))
      .toEqual(['draft', 'approved', 'delivery to approve', 'in delivery', 'delivered']);
  });

  it('orders the cards by lot once there are some, and tells a bug whose fix is in two lots above the first alone', () => {
    const { index } = example();
    const order = (delivery: string) => [...renderPlanPage(build(delivery), [], [], index).matchAll(/ id="(lot-[^"]+|piece-[^"]+|bug-[^"]+)"|class="abug (again)"/g)].map((m) => m[1] ?? m[2]);
    expect(order('')).toEqual(['bug-the-balance-is-lost', 'piece-deduct-the-card', 'piece-refund-to-card']);
    const split = deliver('- **refunds** #refund-to-card — first\n- **cards** #deduct-the-card — then');
    expect(order(split)).toEqual(['lot-refunds', 'bug-the-balance-is-lost', 'piece-refund-to-card', 'lot-cards', 'again', 'piece-deduct-the-card']);
    const notice = expect.stringContaining('the fix of the bug "The balance is lost" is still to build in 2 lots, "refunds" and "cards"');
    expect(findings(build(split)).info).toContainEqual(notice);
    expect(findings(build(one)).info).not.toContainEqual(notice);
    expect(findings(build(split, build(split), true)).info).not.toContainEqual(notice);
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
    const html = renderPlanPage(current, [], [], index);
    expect(html).toContain('Pending work relocated, unchanged');
    expect(html).toContain('nothing to approve');
    expect(html).toContain('id="change-gift-cards#deduct-the-card:shared-sections"');
    expect(html.replace(/<[^>]+>/g, '')).not.toContain('shared-sections');
    expect(html).toContain('build_system');
    expect(html).toContain('(module)');
    expect(html).not.toContain('data-act="approve"');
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
    const html = renderPlanPage(current, [], [], index);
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
      return;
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
  });
});

describe('the context a plan in delivery gives its reviewer', () => {
  const build = (md: string, sites: PlanSite[], baseline?: ReturnType<typeof assemblePlans>[number]) => assemblePlans({
    sites, statics: [], todos: [], narratives: [], layout: LAYOUT,
    docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(md, 'plan.md') },
      ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot, ids: Object.fromEntries(baseline.pieces.map((p) => [p.slug, idsToKeep(p)])) } } } : {}),
    }),
  })[0];
  const md = (lead: string, reason: string, changed = '') => `# Gift cards\n\n${lead}## #cards\n\nDeduct the balance.\n\n${reason}${changed}## Delivery\n\n- **cards** #cards — one lot\n`;

  const charge = (): PlanSite => ({ ...example().plan.pieces[0].sites[0], slug: 'cards', place: 'charge', sentence: 'Charge the card.' });

  it('opens with the introduction of the plan, and folds the reason of each piece once the delivery is approved', () => {
    const { index } = example();
    const text = md('A customer pays with a card.\n\n', 'Refused: a second balance.\n\n');
    const draft = build(text, [charge()]);
    const reasonOf = (plan: typeof draft) => /<details class="pfold reason"( open)?>.*Refused: a second balance\./.exec(renderPlanPage(plan, [], [], index))!;
    const html = renderPlanPage(draft, [], [], index);
    expect(html.indexOf('A customer pays with a card.')).toBeLessThan(html.indexOf('id="answers"'));
    expect(reasonOf(draft)[1]).toBe(' open');
    expect(reasonOf(build(text, [charge()], draft))[1]).toBeUndefined();
    expect(renderPlanPage(build(md('', ''), [charge()]), [], [], index)).not.toContain('class="pfold reason"');
  });

  it('adds nothing to answer when the introduction is rewritten', () => {
    const approved = build(md('A customer pays.\n\n', ''), [charge()]);
    expect(build(md('A worked example.\n\n', ''), [charge()], approved).delta).toEqual([]);
  });

  it('says of a built place that its line is the approved one, and not that its behavior is unchanged', () => {
    const { index } = example();
    const site = charge();
    const changed = 'Changed: **The card is charged later.** Why. → affects #cards:charge\n\n';
    const reworded = md('', '', changed).replace('Deduct the balance.', 'Deduct the balance later.');
    const page = (now: PlanSite) => renderPlanPage(build(reworded, [now], build(md('', ''), [site])), [], [], index);
    const built = page({ ...site, change: 'built', sentence: '' });
    expect(built).toContain('<b>As approved; the decision says what differs:</b> Charge the card.');
    expect(built).not.toContain('Planned behavior unchanged:');
    expect(page(site)).toContain('<b>Planned behavior unchanged:</b> Charge the card.');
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
    const html = renderPlanPage(plan, [], [], index);
    const work = html.slice(html.indexOf('class="affected-work"'));
    const item = work.slice(0, work.indexOf('</table>'));
    expect(item).toContain('journey case');
    expect(item).toContain('class="badge">removed</span>');
    expect(item).toContain('<span class="slug">@balance</span> · lot 1 · cards');
    expect(item).toContain('a second card replaces the first');
    expect(item).toContain('<span class="note">Not planned</span>');
    expect(html).toContain('Explained, and answered, under <a class="slug" href="#piece-deduct-the-card">#deduct-the-card</a>.');
    expect(html).not.toContain('no <code>Changed:</code> of plan.md names it');
  });

  it('says that a Changed: is owed while none names it', () => {
    const { plan, index } = build(text(), [], approved);
    const html = renderPlanPage(plan, [], [], index);
    expect(html).toContain('no <code>Changed:</code> of plan.md names it');
    expect(html).not.toContain('Explained, and answered, under');
  });
});

describe('a narrative not as approved', () => {
  const page = (story: { planned: boolean; pieces: string[] }) => {
    const { plan, index } = example();
    const facets = [{ facet: 'steps', added: ['pay — The amount is deducted twice.'], removed: [] }];
    plan.approved = { file: 'specs/features/gift-cards/plan.approved.json', base: 'abc12345', approvedOn: '2026-01-01' };
    plan.delta = [{ kind: 'story', name: story.planned ? 'Intended narrative — The basket' : 'The basket', state: 'changed', facets, reason: 'none', edits: [],
      unclaimed: [{ facet: 'steps', sign: '+', text: facets[0].added[0] }], story }];
    const html = renderPlanPage(plan, [], [], index);
    const lot = html.indexOf('id="lot-renderers"');
    return { top: html.slice(html.indexOf('id="since"'), lot), card: html.slice(html.indexOf('id="piece-deduct-the-card"')).split('</section>')[0], cards: html.slice(lot) };
  };

  it('is one line that links the card of its piece while it is still planned', () => {
    const { top, cards } = page({ planned: true, pieces: ['deduct-the-card'] });
    expect(top).toContain('href="#piece-deduct-the-card"');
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
  it('link the named row by the decision\'s words, and a test merely grouped with it by its badge alone', () => {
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
    const page = renderPlanPage(current, [], [], index);
    const ledger = page.slice(page.indexOf('class="pbox ledger"'), page.indexOf('<p class="chg">'));
    const named = ledger.slice(ledger.indexOf('a copied value is rejected')).split('</div>')[0];
    expect(named).toContain('↳ Cover copies');
    expect(named).toContain('<span class="badge">new since approval</span>');
    const grouped = ledger.slice(ledger.indexOf('an unnamed extra case')).split('</div>')[0];
    expect(grouped).toMatch(/<a class="badge decision-link" id="[^"]+" data-origin="an unnamed extra case" href="#edit-/);
    expect(grouped).not.toContain('↳');
    expect(rowsOf(page.slice(page.indexOf('<p class="chg">')))).toEqual([]);
  });
});

describe('plan wording reworded since the approval', () => {
  function revision(beforeWords: string, afterWords: string, annotationOnly = false, decision = false): string {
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
    return renderPlanPage(after, [], [], index);
  }

  it.each([
    ['', 'Start with <primary> & preserve relationships.', 'added'],
    ['Compare the original inputs.', 'Compare inputs and relationships.', 'revised'],
    ['Keep the obsolete comparison rule.', '', 'removed'],
  ])('shows %s → %s where it stands, open, and not again under its decision (%s)', (before, after, kind) => {
    const html = revision(before, after);
    const card = html.slice(html.indexOf('id="piece-')).split('</section>')[0];
    const [plan, decision] = card.split('<h3 class="decisions-head">');
    const reason = /<details class="pfold reason" open>([\s\S]*?)<\/details>/.exec(plan)![1];
    const now = after.replace('<primary> &', '&lt;primary&gt; &amp;');
    const badge = '<a class="badge decision-link"';
    if (kind === 'added') expect(reason).toContain(`<p>${now} ${badge}`);
    else if (kind === 'revised') expect(reason).toContain(`<p><span class="was"><b>Was</b> ${before}</span>${now} ${badge}`);
    else expect(reason).toContain(`<p class="was gone"><b>Taken out</b> ${before} ${badge}`);
    // The badge opens the decision, which lists the row and does not say the words again.
    const [, id, href] = /id="(since-[^"]+)" data-origin="the reason[^"]*" href="#(edit-[^"]+)"/.exec(reason)!;
    expect(decision).toContain(`id="${href}"`);
    expect(decision).toContain(`<a href="#${id}">the reason`);
    for (const words of [before, now].filter(Boolean)) expect(decision).not.toContain(words);
    expect(rowsOf(decision)).toEqual([]);
  });

  it('marks the text of a decision across pieces where it stands', () => {
    const html = revision('', 'Start the shared comparison with the first example.', false, true);
    const card = html.slice(html.indexOf('id="decision-comparison-coverage"')).split('</section>')[0];
    expect(card).toMatch(/<p>Start the shared comparison with the first example\. <a class="badge decision-link"/);
    expect(card.split('Start the shared comparison')).toHaveLength(2);
    expect(rowsOf(card)).toEqual([]);
  });

  it('keeps the piece as approved, whole and folded, on the card of a piece that changed alone', () => {
    const html = revision('Compare the original inputs.', 'Compare inputs and relationships.');
    const cards = html.split('<section class="piece').slice(1).map((card) => card.split('</section>')[0]);
    const folds = cards.map((card) => /<details class="pfold approved"><summary>As approved on 2026-01-01<\/summary>([\s\S]*?)<\/details>/.exec(card)?.[1]);
    expect(folds.filter(Boolean)).toHaveLength(1);
    const fold = folds.find(Boolean)!;
    expect(fold).toContain('<p>Keep the existing plan.</p><p>Compare the original inputs.</p>');
    expect(fold).toContain('<span class="mark changed">changed</span>');
    expect(fold).not.toContain('Compare inputs and relationships.');
  });

  it('answers a decision\'s edit under its card, its Changed: said once', () => {
    const plan = revision('', 'Start the shared comparison with the first example.', false, true);
    const start = plan.indexOf('id="decision-comparison-coverage"');
    const card = plan.slice(start, plan.indexOf('</section>', start));
    expect(card).toContain('<div class="verdict" data-key=');
    expect(card).toContain('data-unit="Comparison coverage"');
    expect(card.match(/Keep it aligned with the example/g)).toHaveLength(1);
    expect(plan.match(/<div class="verdict"/g)).toHaveLength(Number(/<b>(\d+) items? to answer<\/b>/.exec(plan)![1]));
  });

  it('preserves lists and piece links in added plan wording', () => {
    const html = revision('', '- Include #deduct-the-card.\n- Retain input relationships.');
    expect(html).toMatch(/<ul><li>Include <a class="slug" href="#piece-deduct-the-card">#deduct-the-card<\/a>\. <a class="badge [^>]+>new since approval ↓<\/a><\/li><li>Retain input relationships\. <a class="badge /);
  });

  it('shows a reworded place on its row, the approved words above it, and folds the reason that did not move', () => {
    const html = revision('Keep the current coverage.', 'Keep the current coverage.', true);
    const card = html.slice(html.indexOf('id="piece-')).split('</section>')[0];
    expect(card).toMatch(/<span class="clause"><span class="was"><b>Was<\/b> [\s\S]*?<\/span>Read the updated amount\. <a class="badge decision-link"/);
    expect(card).toMatch(/Read the updated amount\. <a class="badge [^>]+>reworded since approval ↓<\/a>/);
    expect(card.split('Read the updated amount.')).toHaveLength(2);
    expect(card).toContain('<details class="pfold reason"><summary>');
  });
});

describe('explicit piece splits on review pages', () => {
  it('names the source, whose card holds what was approved beside what is left', () => {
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
    const html = renderPlanPage(current, [], [], index);
    const card = (slug: string) => html.slice(html.indexOf(`id="piece-${slug}"`)).split('</section>')[0];
    const [website, tools] = [card('website'), card('tools')];
    expect(tools).toMatch(/Separate generation from publication\.<\/b>[\s\S]*?<\/p><p class="note">Extracted from <a class="slug" href="#piece-website">#website<\/a>/);
    for (const words of ['Generate the artifacts independently.', 'Use a fresh runtime for the pilot.']) expect(html.split(words)).toHaveLength(2);
    expect(website).toMatch(/<span class="was"><b>Was<\/b> Construct artifacts &amp; publish them\.<\/span>Publish the generated artifacts\./);
    expect(website).toMatch(/<span class="was"><b>Was<\/b> Keep the &lt;original&gt; publication rule\.<\/span>Connect them to the website build\./);
    expect(html).not.toContain('<original>');
  });
});

describe('the lots of a delivery', () => {
  const page = (delivery: string, changed = '') => {
    const { plan: source, index } = example();
    const md = `# Gift cards\n\n## #deduct-the-card\n\nDeduct the balance.\n\n${changed}## #refund-to-card\n\nReturn the amount.\n\n## Delivery\n\n${delivery}\n`;
    const plan = assemblePlans({
      sites: source.pieces.flatMap((p) => p.sites), statics: [], todos: [], narratives: [], layout: LAYOUT,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(md, 'plan.md') } }),
    })[0];
    return renderPlanPage(plan, [], [], index);
  };
  const overview = (html: string) => /<nav class="pbox lots"[^]*?<\/nav>/.exec(html)![0];
  const headOf = (html: string, lot: string) => html.slice(html.indexOf(`<section class="lot" id="lot-${lot}">`)).split('</header>')[0];
  const TWO = '- **cards** #deduct-the-card — first\n- **refunds** #refund-to-card — then';

  it('are listed on top, each with its pieces, and a piece with the decisions it waits for', () => {
    const top = overview(page(TWO, 'To confirm: **Keep the cents.** They are dropped today.\n\n'));
    expect([...top.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(['#lot-cards', '#piece-deduct-the-card', '#lot-refunds', '#piece-refund-to-card']);
    expect(top.match(/class="to-answer" data-decisions="[0-9a-f]{8}"/g)).toHaveLength(1);
    expect(top).toMatch(/#deduct-the-card<\/a><a class="to-answer"/);
    expect(top).not.toContain('Built at the same time');
  });

  it('name what they owe and nothing they do not, and lead to the lots before and after', () => {
    const html = page(TWO);
    const [first, last] = [headOf(html, 'cards'), headOf(html, 'refunds')];
    expect(first).toMatch(/Lot 1 — cards <small>\d+ places? to go<\/small>/);
    expect([first, last].map((h) => [...h.matchAll(/rel="(\w+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]))).toEqual([[['next', '#lot-refunds']], [['prev', '#lot-cards']]]);
  });

  it('stand together on top when they are built at the same time, and a piece of no lot last', () => {
    expect(overview(page('- **cards** #deduct-the-card — first\n- **refunds** (easy, parallel) #refund-to-card — beside'))).toMatch(/Built at the same time<\/small>.*#lot-cards.*#lot-refunds/);
    expect(overview(page('- **cards** #deduct-the-card — first'))).toMatch(/href="#loose">In no lot<.*#piece-refund-to-card/);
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

  it('prints no second copy of its card', () => {
    const { plan, index } = joined();
    const html = card(renderPlanPage(plan, [], [], index));
    expect(html).toContain('<b>new since your approval</b>');
    expect(rowsOf(html)).toEqual([]);
    for (const text of ['Return the amount to the card.', 'The customer keeps one balance.', REPRODUCED, TO_WRITE, 'The override goes.', 'The page tells the refund.', 'It also reads the balance.']) expect(html.split(text), text).toHaveLength(2);
  });

  it('keeps its own edit and the answer to it, without the lines of the card', () => {
    const { plan, index } = joined({ bug: false, changed: 'Changed: **Refunds join the plan.** Customers asked.\n' });
    const html = card(renderPlanPage(plan, [], [], index));
    const since = html.slice(html.indexOf('class="decisions-head"'));
    expect(since).toContain('Refunds join the plan');
    expect(since).toContain('class="verdict"');
    expect(since).not.toContain('class="plan-update"');
    expect(rowsOf(since)).toEqual([]);
  });

  it('says that a Changed: is owed', () => {
    const { plan, index } = joined({ bug: false });
    expect(card(renderPlanPage(plan, [], [], index))).toContain('says no <code>Changed:</code>');
  });

  it('labels the lot links and keeps approval instructions in a disclosure', () => {
    const { plan, index } = joined();
    const html = renderPlanPage(plan, [], [], index);
    expect(html).toContain('<a class="lot-link" href="#lot-cards">1 · cards</a>');
    expect(html).toContain('<p class="legend">Approved on 2026-01-01 at <code>abc12345</code>.</p>');
    expect(html).toMatch(/<details><summary>Approve from the terminal<\/summary><code>[^<]+ --approve gift-cards<\/code><\/details>/);
    expect(html).not.toContain('Affected work shows explicitly referenced annotations');
    expect(html).not.toContain('one implementer and one review a lot');
  });

  it('keeps what its commits did beyond the plan', () => {
    const { plan, index, delta } = joined();
    plan.commits.push({ sha: '1111111122', subject: 'refund lands', pieces: ['refund-to-card'], sinceApproval: true, files: [{ file: 'shop/other.py', added: 2, removed: 1, line: 7 }], untagged: [], deleted: [], planned: [] });
    delta.unclaimed.push({ facet: UNPLANNED, sign: '+', text: 'file shop/other.py — changed by 11111111, and no place of the plan names it' });
    const delivery = card(renderPlanPage(plan, [], [], index));
    expect(delivery).toContain('<span class="place-outside">File outside the plan</span>');
    expect(rowsOf(delivery)).not.toContain('file');
    // The commit it names opens what that commit changed in the file.
    expect(delivery).toContain('changed by <a class="csha" href="vscode://local.plan-review-links/commit?sha=1111111122&amp;file=shop%2Fother.py&amp;line=7"');
  });

  it('groups implementation changes by file, with links from the decision that claims them', () => {
    const { plan, index, delta } = joined({ bug: false, changed: 'Changed: **Refunds join the plan.** Customers asked.\n' });
    const extra = { facet: BESIDE, sign: '+' as const, text: `function ${FILE} in charge — changed, and no place of the plan names it` };
    const other = { facet: BESIDE, sign: '+' as const, text: 'function shop/pricing.py in total — changed, and no place of the plan names it' };
    delta.edits[0].change.claims.push({ kind: 'code', fragment: 'in charge' });
    delta.edits[0].lines.push(extra);
    delta.unclaimed.push(other);
    const delivery = card(renderPlanPage(plan, [], [], index));
    const groups = delivery.slice(delivery.indexOf('class="plines place-groups"'), delivery.indexOf('class="pbox ledger"'));
    expect(groups.match(/>checkout.py</g)).toHaveLength(1);
    expect(groups.match(/<strong>shop\/<\/strong><\/span>/g)).toHaveLength(1);
    expect(groups).toMatch(/>checkout.py<[\s\S]*class="artifact">[\s\S]*>def refund\(amount\):<\/a>[\s\S]*>Also changed<[\s\S]*>charge<\/a>[\s\S]*>pricing.py<[\s\S]*>File outside the plan</);
    const observed = /id="(observed-refund-to-card-\d+)"/.exec(groups)![1];
    expect(delivery).toContain(`href="#${observed}">checkout.py · charge</a>`);
    expect(delivery).toContain('class="verdict"');
  });

  it('keeps a class together across the additional changes, including local helpers', () => {
    const { plan, index, delta } = joined({ bug: false, changed: 'Changed: **Refunds join the plan.** Customers asked.\n' });
    const piece = plan.pieces.find((p) => p.slug === 'refund-to-card')!;
    piece.sites = [{ ...piece.sites[0], fn: 'Card.refund', signature: null }];
    delta.unclaimed.push({ facet: BESIDE, sign: '+', text: `function ${FILE} in Card.save.<locals>.update — changed` });
    const delivery = card(renderPlanPage(plan, [], [], index));
    expect(delivery.match(/class="place-class"/g)).toHaveLength(1);
    expect(delivery).toMatch(/<code>Card<\/code>.*>refund<\/a>.*>Also changed<.*>save\.&lt;locals&gt;\.update<\/code>/);
  });

  it('keeps the lines that several edits leave unnamed', () => {
    const { plan, index, delta } = joined({ bug: false, changed: 'Changed: **Refunds join the plan.** Customers asked. → code "Return the amount"\n\nChanged: **One balance is kept.** Two confused them. → reason "keeps one balance"\n' });
    expect(delta.edits).toHaveLength(2);
    expect(delta.unclaimed.length).toBeGreaterThan(0);
    const page = renderPlanPage(plan, [], [], index);
    const flagged = card(page).split('Lines no edit names:')[1];
    expect(rowsOf(flagged)).toHaveLength(delta.unclaimed.length);
  });

  it('lists its tests in its card, and tells its reproduction, with the comment on it, in the block of the bug', () => {
    const { plan, index } = joined();
    const piece = card(renderPlanPage(plan, [], [], index));
    const [before, ledger] = piece.split('class="pbox ledger"');
    const bug = before.slice(before.indexOf('<div class="bug">'), before.indexOf('class="fix-head"'));
    for (const text of [REPRODUCED, 'It also reads the balance.']) expect(bug).toContain(text);
    for (const text of [TO_WRITE, 'The override goes.']) expect(ledger).toContain(text);
    // A new piece is new whole: none of its lines says it again.
    expect(ledger).not.toContain('since approval');
  });

  // Two files and a test changed in one commit. A paragraph's explicit scope must prevent
  // fallback on the other rows, even when it is the only decision naming the commit.
  function sameCommit(claim: string, second = '') {
    const changed = `Changed: **Adjust refunds.** Handle returns. → ${claim ? claim + '; ' : ''}commit 12345678\n${second}`;
    const { plan, index, delta } = joined({ bug: false, changed });
    const piece = plan.pieces.find((p) => p.slug === 'refund-to-card')!;
    const files = ['shop/refunds.py', 'shop/other.py', TESTS];
    const c = { sha: '12345678'.repeat(5), subject: 'Handle returns', pieces: [piece.slug], sinceApproval: true,
      files: files.map((file) => ({ file, added: 1, removed: 1, line: 2 })),
      introducedTests: [{ file: TESTS, title: TO_WRITE }], deleted: [], untagged: [], planned: [] };
    plan.commits = piece.commits = [c];
    plan.history = [{ sha: c.sha, files }];
    for (const file of files.slice(0, 2)) delta.edits[0].lines.push({
      facet: UNPLANNED, sign: '+', text: `file ${file} — changed by 12345678, and no place of the plan names it`,
    });
    const html = card(renderPlanPage(plan, [], [], index));
    const [context, decisions] = html.split('<h3 class="decisions-head">');
    const [edits, history] = decisions.split('class="commits piece-history"');
    const related = [...edits.matchAll(/<details class="related-rows">([\s\S]*?)<\/details>/g)].map((m) => m[1]);
    return { context, edits, history, related };
  }

  it.each([
    ['code refunds.py', 'refunds.py · File change'],
    ['test "refused twice"', TO_WRITE],
    ['affects #refund-to-card "refused twice"', TO_WRITE],
  ])('limits links in both directions to the explicit artifact in %s', (claim, label) => {
    const { context, history, related } = sameCommit(claim);
    expect(context.match(/class="row-decision"/g)).toHaveLength(1);
    expect(context).toContain(`data-origin="${label}"`);
    expect(related).toHaveLength(1);
    expect(related[0]).toContain('Related rows (1)');
    expect(related[0]).toContain(`>${label}</a>`);
    expect(history).toContain('other.py:2');
    expect(history).not.toContain('other.py · File change');
    expect(context + history).not.toContain('(inferred)');
  });

  it('labels unambiguous commit evidence on the row, the return link and the history', () => {
    const { context, related, history, edits } = sameCommit('');
    expect(context).toContain('↳ Adjust refunds (inferred)</a>');
    expect(context).toContain('data-origin="refunds.py · File change (inferred)"');
    expect(related[0]).toContain('refunds.py · File change (inferred)</a>');
    expect(related[0].match(/<li><a [^>]+>[^<]+<\/a><\/li>/g)).toHaveLength(3);
    expect(related[0]).not.toContain('</a> · <a');
    expect(history).toContain('refunds.py · File change (inferred)</a>');
    expect(edits).toContain('Highlight in history · #1');
  });

  it.each(['', 'code refunds.py'])('does not infer from a shared commit even when one decision has explicit scope (%s)', (claim) => {
    const { context, history, edits } = sameCommit(claim, '\nChanged: **Another decision.** Same commit. → commit 12345678\n');
    expect(context + history + edits).not.toContain('(inferred)');
    expect(context).not.toContain('data-origin="other.py · File change"');
    expect(history.match(/data-origin="commit #1"/g)).toHaveLength(2);
  });

  it('uses one chronological history with independent whole-piece and overlapping decision scopes', () => {
    const { plan, index, delta } = joined({ bug: false, changed: 'Changed: **First decision.** One. → commit 33333333; commit 11111111; commit 44444444\n\nChanged: **Second decision.** Two. → commit 33333333\n' });
    const piece = plan.pieces.find((p) => p.slug === 'refund-to-card')!;
    const commits = ['1', '2', '3', '4'].map((digit, n) => ({
      sha: digit.repeat(40), subject: `Work ${digit}`, pieces: [n === 3 ? 'deduct-the-card' : piece.slug],
      sinceApproval: true, files: [{ file: `shop/${digit}.py`, added: 1, removed: 0, line: 9 }], deleted: [], untagged: [], planned: [],
    }));
    plan.commits = commits;
    piece.commits = commits.slice(0, 3);
    plan.history = commits.map((c) => ({ sha: c.sha, files: c.files.map((f) => f.file) }));
    const html = card(renderPlanPage(plan, [], [], index));
    expect([...html.matchAll(/class="crow" id="commit-refund-to-card-([a-f0-9]+)"/g)].map((m) => m[1])).toEqual(commits.map((c) => c.sha));
    expect(html).toContain('Referenced only · outside piece diff');
    expect(html).toContain('shas=111111111111,333333333333,444444444444&amp;title=');
    expect(html).toContain('shas=111111111111,222222222222,333333333333&amp;title=');
    expect(html).toContain('View all 3 commits as one diff');
    expect(html).not.toContain('class="history-group"');
    expect(html).toContain('View commit 33333333');
    expect(html).toContain('Highlight in history · #1, #3, #4');
    expect(html).toContain('Highlight in history · #3<');
    expect(html.indexOf('class="pbox ledger"')).toBeLessThan(html.indexOf('class="edit"'));
    expect(html.lastIndexOf('class="verdict"')).toBeLessThan(html.indexOf('class="commits piece-history"'));
    expect(html.match(/data-origin="commit #3"/g)).toHaveLength(2);
    expect(html).not.toContain('data-origin="commit #2"');
    // An intervening touch to the same file splits only the subset which skipped it.
    for (const c of commits.slice(0, 3)) c.files[0].file = FILE;
    for (const c of plan.history.slice(0, 3)) c.files = [FILE];
    const split = card(renderPlanPage(plan, [], [], index));
    expect(split).toContain('Part 1 of 2 · View commit 11111111');
    expect(split).toContain('Not one diff');
    expect(split).toContain('View all 3 commits as one diff');
    expect(split).not.toContain('shas=111111111111,333333333333');
    expect(delta.edits[0].change.commits).toEqual(['33333333', '11111111', '44444444']);
  });

  it('interleaves each split explanation and part heading with just its own rows', () => {
    const { plan, index } = joined({ bug: false, changed: 'Changed: **Handle refunds.** Use the new rule. → commit 44444444; commit 55555555\n' });
    const piece = plan.pieces.find((p) => p.slug === 'refund-to-card')!;
    const make = (digit: string, file: string) => ({
      sha: digit.repeat(40), subject: `Work ${digit}`, pieces: [piece.slug], sinceApproval: true,
      files: [{ file, added: 1, removed: 0, line: 9 }], deleted: [], untagged: [], planned: [],
    });
    const own = ['1', '2', '3', '4', '5'].map((digit) => make(digit, FILE));
    const blockers = ['a', 'b', 'c'].map((digit) => make(digit, FILE));
    const touch = (c: typeof own[number]) => ({ sha: c.sha, files: c.files.map((f) => f.file) });
    piece.commits = plan.commits = own;
    plan.history = own.flatMap((c, i) => blockers[i] ? [touch(c), touch(blockers[i])] : [touch(c)]);
    const history = () => card(renderPlanPage(plan, [], [], index)).split('class="commits piece-history"')[1];
    const order = (html: string) => [...html.matchAll(/<p class="cpart">|<h4><a [^>]+>Part (\d+) of 4|data-number="(\d+)"/g)]
      .map(([, part, row]) => part ? `part ${part}` : row ? `#${row}` : 'split');
    const html = history();
    expect(order(html)).toEqual(['part 1', '#1', 'split', 'part 2', '#2', 'split', 'part 3', '#3', 'split', 'part 4', '#4', '#5']);
    expect(html).toContain('shas=444444444444,555555555555&amp;title=');
    expect(html).not.toContain('View all 5');
    // A cited commit between two members of a safe diff stays in the timeline but outside that group.
    const extra = { ...make('6', 'shop/elsewhere.py'), pieces: ['deduct-the-card'] };
    plan.commits = [...own.slice(0, 4), extra, own[4]];
    plan.history.splice(-1, 0, touch(extra));
    plan.delta!.find((d) => d.name === '#refund-to-card')!.edits[0].change.commits.push('66666666');
    const interrupted = history();
    expect(interrupted.match(/class="crow"/g)).toHaveLength(6);
    expect(interrupted).toMatch(/data-number="4"[\s\S]*?<\/div><div class="crow" id="commit-refund-to-card-6+" data-number="5"[\s\S]*?Referenced only · outside piece diff[\s\S]*?<h4>Part 4 of 4 · continued<\/h4><div class="crow" [^>]*data-number="6"/);
    expect(interrupted).toContain('shas=444444444444,555555555555&amp;title=');
    expect(interrupted).not.toContain('shas=444444444444,666666666666');
  });

  it('links a removed title to its historical hunk, leaves the current test at source and never infers a replacement', () => {
    const { plan, index, delta } = joined({ bug: false, changed: 'Changed: **Retire the old test.** It no longer applies. → test "old refund"; commit 12345678\n' });
    const piece = plan.pieces.find((p) => p.slug === 'refund-to-card')!;
    const lost = { title: 'old refund', file: TESTS };
    const c = { sha: '12345678'.repeat(5), subject: 'Remove old test', pieces: [piece.slug], sinceApproval: true,
      files: [{ file: TESTS, added: 1, removed: 1, line: 2 }], deleted: [lost], removals: [{ ...lost, oldLine: 18, line: 74 }], untagged: [], planned: [] };
    plan.commits = piece.commits = [c];
    plan.history = [{ sha: c.sha, files: [TESTS] }];
    delta.edits[0].lines.push({ facet: UNPLANNED, sign: '+', text: `test ${TESTS} — deleted, and the plan removed no such test: old refund` });
    const html = card(renderPlanPage(plan, [], [], index));
    const removal = html.split('class="lrow go removed-test"')[1].split('</div>')[0];
    expect(removal).toContain('Removed outside the approved plan');
    expect(removal).toContain('old refund');
    expect(removal).toContain(`commit?sha=${c.sha}&amp;file=tests%2Ftest_checkout.py&amp;line=74"`);
    expect(removal).not.toContain('vscode://file');
    expect(removal).toContain('class="decision-link"');
    expect(html).toContain('test_checkout.py#L9:1');
    expect(html.split('a refund is refused twice')[1].split('</div>')[0]).not.toContain('decision-link');
    expect(html).not.toContain('deleted, and the plan removed no such test');
    expect(html.match(/class="crow"/g)).toHaveLength(1);
    expect(html).not.toContain('replaced by');
  });
});

describe('a reproduction whose fixture was edited since the approval', () => {
  it('says which part of it was edited, on its row, with the decision that says why', () => {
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
    const html = renderPlanPage(plan, [], [], index);
    const [row, edit] = /<section[^>]*id="piece-refund-to-card"[\s\S]*?<\/section>/.exec(html)![0].split('class="edit"');
    expect(row.match(/edited since your approval: .*?<\/small>/g)!.map((t) => t.replace(/<[^>]+>/g, ''))).toEqual(['edited since your approval: basket']);
    expect(row).toMatch(/edited since your approval: [^\n]*<a class="badge decision-link"/);
    expect(edit).toContain('The basket holds a second book');
    expect(rowsOf(edit)).toEqual([]);
  });
});

describe('what the approval holds and the plan no longer does', () => {
  it('stays on the card, a place in its file and a test among the tests, each linking the decision that dropped it', () => {
    const { plan: source, index } = example(true);
    const [kept, dropped] = source.pieces.flatMap((p) => p.sites);
    const todo = (title: string, line: number): PlanTodo => ({ feature: 'gift-cards', slug: kept.slug, file: 'tests/test_checkout.py', line, column: 1, title, rule: null, tier: 'unit', written: false, reproduction: false, run: null, body: null });
    const comment: StaticSite = { feature: 'gift-cards', slug: kept.slug, file: 'docs/refunds.md', line: 1, column: 1, text: 'The page tells the refund.', removes: false, on: null };
    const build = (all: boolean, changed: string, baseline?: ReturnType<typeof assemblePlans>[number]) => assemblePlans({
      sites: all ? [kept, dropped] : [kept], statics: all ? [comment] : [], todos: all ? [todo('a refund is refused twice', 4), todo('a refund is logged', 9)] : [], narratives: [], layout: LAYOUT,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(`# Gift cards\n\n## #${kept.slug}\n\nDeduct the balance.\n${changed}\n## Delivery\n\n- **cards** #${kept.slug} — one lot\n`, 'plan.md') },
        ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot } } } : {}),
      }),
    })[0];
    const plan = build(false, '\nChanged: **Refunds leave the plan.** Nobody asks for one.\n', build(true, ''));
    // The approval kept no commit of these places, so nothing says they were built: they were dropped.
    const [piece] = plan.pieces;
    piece.built = { sites: [], comments: [] };
    const lines = [{ facet: 'sites', text: siteLineOf(dropped) }, { facet: 'comments', text: 'changes docs/refunds.md — The page tells the refund.' }];
    for (const l of lines) if (!plan.delta![0].edits[0].lines.some((x) => x.text === l.text)) plan.delta![0].edits[0].lines.push({ ...l, sign: '−' });
    const html = renderPlanPage(plan, [], [], index);
    const [card, decision] = html.slice(html.indexOf(`id="piece-${kept.slug}"`)).split('</section>')[0].split('<h3 class="decisions-head">');
    const places = [...card.matchAll(/<div class="pline gone"><span class="mark removed"[^>]*>(\w+)<\/span>[\s\S]*?<\/div>/g)];
    expect(places.map((m) => m[1])).toEqual(['dropped', 'dropped']);
    for (const [row] of places) expect(row).toContain('class="badge decision-link"');
    expect(card.split('No longer planned — 2')[1].match(/<div class="lrow gone">/g)).toHaveLength(2);
    expect(decision).toContain('Related rows (4)');
    expect(rowsOf(decision)).toEqual([]);
  });
});

describe('a place an edit takes back', () => {
  it.each([['undone', true], ['dropped', false]])('reads "%s" when a commit of its piece changed its file: %s', (mark, committed) => {
    const { plan: source, index } = example(true);
    const [kept, back] = source.pieces.flatMap((p) => p.sites);
    const build = (sites: PlanSite[], changed: string, baseline?: ReturnType<typeof assemblePlans>[number]) => assemblePlans({
      sites, statics: [], todos: [], narratives: [], layout: LAYOUT,
      docs: () => ({ folderExists: true, spec: null, plan: { file: 'specs/features/gift-cards/plan.md', intent: parseIntent(`# Gift cards\n\n## #${kept.slug}\n\nDeduct the balance.\n${changed}\n## Delivery\n\n- **cards** #${kept.slug} — one lot\n`, 'plan.md') },
        ...(baseline ? { approved: { file: 'specs/features/gift-cards/plan.approved.json', baseline: { feature: 'gift-cards', base: 'abc12345', approvedOn: '2026-01-01', ...baseline.snapshot } } } : {}),
      }),
    })[0];
    const plan = build([kept], `\nChanged: **Refunds leave.** Nobody asks for one. → unbuilt "${back.sentence.slice(0, 12)}"\n`, build([kept, back], ''));
    const [piece] = plan.pieces;
    expect(piece.takenBack.sites).toEqual([siteLineOf(back)]);
    if (committed) piece.commits = [{ sha: '1111111122', subject: 'cards', pieces: [piece.slug], sinceApproval: false, files: [{ file: back.file, added: 3, removed: 0, line: 1 }], untagged: [], deleted: [], planned: [] }];
    const html = renderPlanPage(plan, [], [], index);
    expect(/<div class="pline gone"><span class="mark removed"[^>]*>(\w+)<\/span>/.exec(html)![1]).toBe(mark);
  });
});

describe('references to declarations introduced by a plan', () => {
  it('labels refactoring on its card without presenting its marker as prose', () => {
    const { plan, index } = example(false, true);
    const html = renderPlanPage(plan, [], [], index);
    const header = html.match(/<section[^>]*id="piece-deduct-the-card"[^>]*>\s*<header>([\s\S]*?)<\/header>/)![1];
    expect(header).toContain('<span class="badge">Refactoring</span>');
    expect(html).not.toContain('Kind: refactoring');
    const unmarked = html.match(/<section[^>]*id="piece-refund-to-card"[^>]*>\s*<header>([\s\S]*?)<\/header>/)![1];
    expect(unmarked).not.toContain('Refactoring');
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

  it('links a statement\'s markdown link', () => {
    const { plan, index } = example();
    plan.pieces.find((p) => p.slug === 'deduct-the-card')!.doc!.what = 'Use the [card guide](../../../docs/cards.md) and [the API](https://example.org/a?b&c).';
    const html = renderPlanPage(plan, [], [], index);
    const what = /<section[^>]*id="piece-deduct-the-card"[\s\S]*?<p class="what">([\s\S]*?)<\/p>/.exec(html)![1];
    expect(what).toContain('<a href="../../../docs/cards.md">card guide</a>');
    expect(what).toContain('<a href="https://example.org/a?b&amp;c">the API</a>');
    expect(what).not.toContain('](');
  });

  it('uses the resolved declaration rather than matching the symbol name', () => {
    const { plan, index } = example();
    const site = plan.pieces.flatMap((p) => p.sites).find((s) => s.change === 'changed')!;
    site.file = 'shop/pricing.py';
    site.line = 8;
    site.sentence = 'Use `refund`.';
    expect(markers(renderPlanPage(plan, [], [], index))).toEqual([]);
  });

  it('keeps an introduced declaration marked once built', () => {
    const { plan, index } = example();
    const added = plan.pieces.find((p) => p.sites.some((s) => s.change === 'added'))!;
    added.sites = [];
    added.built.sites = [`added ${FILE} in refund — Return the amount.`];
    const caller = plan.pieces.find((p) => p !== added)!;
    caller.doc!.what = 'Use `refund` and `charge`.';
    const html = renderPlanPage(plan, [], [], index);
    expect(markers(html).length).toBeGreaterThan(0);
    expect(html).toContain(`class="pline built" data-declaration="${FILE}#refund"`);
    expect(html).not.toMatch(/>charge<\/a> <button/);
  });

  it('draws a built place as its clause: what it expected is the frozen chain\'s to tell, against what was seen', () => {
    const { plan, index } = example();
    const piece = plan.pieces.find((p) => p.slug === 'deduct-the-card')!;
    const place = { change: 'changed' as const, file: FILE, fn: 'pay', sentence: 'The amount due loses the balance.', expect: "{'due': 6}", distinct: [] };
    piece.sites = [];
    piece.built.sites = [`changed ${FILE} in pay — The amount due loses the balance. ⇒ {'due': 6}`];
    piece.frozen = [{ file: 'tests/test_checkout.py', title: 'the amount due loses the balance', failure: null, crossed: [{ ...place, crossings: [{ watch: { due: 10 }, expect: { due: 6 } }] }] }];
    const html = renderPlanPage(plan, [], [], index);
    expect(html).toContain('<span class="pair wrong"><span class="k">due</span> <code>10</code> <span class="should">should be <code>6</code></span></span>');
    expect(html).toMatch(/<div class="pline built"[^>]*><span class="mark done">built<\/span><span class="where">.*?<\/span><span class="clause">The amount due loses the balance\.<\/span><\/div>/);
  });

  it('links a grouped class to its declaration only in the file that owns it', () => {
    const { plan, index } = example();
    const piece = plan.pieces.find((p) => p.slug === 'deduct-the-card')!;
    piece.sites = [];
    // Only checkout.py declares Basket. The other file must not link to it by name.
    piece.built.sites = [FILE, 'shop/pricing.py'].flatMap((file) => [
      `changed ${file} in Basket.__init__ — Keep the lines.`,
      `changed ${file} in Basket.total — Add the amounts.`,
    ]);
    const html = renderPlanPage(plan, [], [], index);
    const headings = [...html.matchAll(/<div class="place-class"><code>(.*?)<\/code><\/div>/g)].map((m) => m[1]);
    expect(headings).toHaveLength(2);
    expect(headings[0]).toMatch(/href="vscode:\/\/file\/[^"]*shop\/checkout.py:5:7" data-review-source-href="[^"]*shop\/checkout.py#L5:7">Basket<\/a>/);
    expect(headings[1]).toBe('Basket');
    expect(html).toMatch(/checkout.py:6:1"[^>]*>__init__<\/a>/);
    expect(html).toMatch(/checkout.py:9:1"[^>]*>total<\/a>/);
  });

  it('groups consecutive qualified members without merging accessors or losing their source locations', () => {
    const { plan, index } = example();
    const piece = plan.pieces.find((p) => p.slug === 'deduct-the-card')!;
    const site = piece.sites[0];
    const fn = 'Outer.Card.balance';
    piece.sites = [
      { ...site, fn: 'Card.pay', place: 'pay' },
      { ...site, fn: 'local.<locals>.helper', place: 'helper' },
      { ...site, fn, line: 18, column: 5, place: 'read', sentence: 'Read the balance.' },
    ];
    const line = `added ${FILE} in ${fn} — Set the balance.`;
    piece.built.sites = [line];
    piece.ids = { set: line };
    piece.marks = [{ ...site, change: 'built', fn, line: 25, column: 9, place: 'set' }];
    const html = renderPlanPage(plan, [], [], index);
    const group = html.split('id="piece-deduct-the-card"')[1].split('</section>')[0];
    expect(group.match(/class="place-class"/g)).toHaveLength(1);
    expect(group).toMatch(/>Card\.pay<\/a>.*>local\.&lt;locals&gt;\.helper<\/a>.*<code>Outer\.Card<\/code>/);
    expect(group.match(/>balance<\/a>/g)).toHaveLength(2);
    expect(group).toMatch(/:read".*checkout.py:18:5"[^>]*>balance<\/a>.*Read the balance\..*:set".*checkout.py:25:9"[^>]*>balance<\/a>.*>new function<.*Set the balance\./);
    expect(group).toContain(`data-declaration="${FILE}#${fn}"`);
    expect(group.replace(/<[^>]+>/g, '')).not.toMatch(/:read|:set|Outer\.Card\.balance/);
  });

  it('keeps a comment’s place id only in the anchor and opens the built call once built', () => {
    const { plan, index } = example();
    const piece = plan.pieces.find((p) => p.slug === 'deduct-the-card')!;
    const hook: StaticSite = { feature: 'gift-cards', slug: piece.slug, place: 'spent-card', file: FILE, line: 20, column: 7, text: 'A hook refuses a spent card.', removes: false, on: null };
    piece.statics = [hook];
    expect(renderPlanPage(plan, [], [], index)).toMatch(/<div class="pline" id="change-gift-cards#deduct-the-card:spent-card"><span class="mark changed uncrossed" title="[^"]*nothing runs at a comment[^"]*">changed<\/span><span class="where"><code class="artifact"><a [^>]*checkout.py:20:7"[^>]*>Line 20<\/a><\/code><\/span>/);
    // Built: the comment is gone, and its line as approved finds the call by the id the approval kept.
    const HOOK = `changes ${FILE} — A hook refuses a spent card.`;
    piece.statics = [];
    piece.built.comments = [HOOK, 'changes docs/balances.md — Explain balances.'];
    piece.ids = { ...piece.ids, 'spent-card': HOOK };
    piece.marks = [{ ...piece.sites[0], change: 'built', place: 'spent-card', line: 21, column: 5, fn: 'refuse_spent', sentence: '' }];
    const html = renderPlanPage(plan, [], [], index);
    expect(html).toMatch(/<div class="pline built" id="change-gift-cards#deduct-the-card:spent-card"><span class="mark done">built<\/span><span class="where"><code class="artifact"><a [^>]*checkout.py:21:5"[^>]*>refuse_spent<\/a><\/code><\/span>/);
    expect(html).toContain('<div class="place-file-head"><code>balances.md</code></div>');
    expect(html).toContain('<code class="artifact">File content</code></span><span class="clause">Explain balances.</span>');
  });
});

describe('what a changed place does today', () => {
  it('stands above the clause, each under its name, its symbols linked, and is no line of the approval', () => {
    const { plan, index } = example();
    const site = plan.pieces.flatMap((p) => p.sites).find((s) => s.change === 'changed')!;
    const line = siteLineOf(site);
    site.today = 'The whole amount goes to `charge`.';
    const html = renderPlanPage(plan, [], [], index);
    expect(html.match(/<span class="today">/g)).toHaveLength(1);
    expect(html.match(/<span class="proposed">/g)).toHaveLength(1);
    expect(html).toMatch(/<span class="clause"><span class="today"><b>Today<\/b> The whole amount goes to <a [^>]*>charge<\/a>\.<\/span><span class="proposed"><b>Proposed change<\/b> Use /);
    expect(siteLineOf(site)).toBe(line);
  });
});

describe('the card of a piece that fixes a bug', () => {
  /** The piece of the amount due, its reproduction crossing the changed place and, when asked, evidence beside it. */
  function card(evidence: boolean, state: Partial<PlanSite> = {}, cases?: Array<{ name: string; watch: unknown; expect: unknown }>) {
    const { plan, index } = example(true);
    const [piece] = plan.pieces;
    const todo: PlanTodo = { feature: 'gift-cards', slug: piece.slug, file: 'tests/test_checkout.py', line: 4, column: 1, title: 'the card pays first', rule: null, tier: 'unit', written: true, reproduction: true, body: 'abcdef123456', run: { state: 'failed', failure: { message: 'expected 5 to be 0', file: null, line: 6 }, ...(cases ? { cases } : {}) } };
    const seen = (at: number, watch: unknown) => [{ file: todo.file, test: `gift-cards#${piece.slug}: ${todo.title}`, at, crossings: cases ? cases.map((c) => ({ watch, expect: null, case: c.name })) : [{ watch, expect: null }] }];
    const changed = piece.sites.find((s) => s.change === 'changed')!;
    Object.assign(changed, { seenBy: seen(0, { due: 5 }) }, state);
    if (evidence) piece.sites.push({ ...changed, id: 'evidence', change: 'evidence', place: undefined, expect: null, seenBy: seen(1, { balance: 9 }) });
    piece.todos = [todo];
    const html = renderPlanPage(plan, [], [], index);
    const own = html.slice(html.indexOf(`id="piece-${piece.slug}"`)).split('</section>')[0];
    const [bug, fix] = own.split('<p class="fix-head">');
    return { bug: bug.slice(bug.indexOf('<div class="bug">')), fix };
  }

  it('says which cases went wrong and with what, and folds those that hold today with what they crossed', () => {
    const { bug, fix } = card(true, {}, [{ name: 'an empty card', watch: { charged: 5 }, expect: { charged: 0 } }, { name: 'a full card', watch: { charged: 0 }, expect: { charged: 0 } }]);
    const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const [shown] = bug.split('<div class="failure">');
    const open = text(shown.replace(/<details[\s\S]*?<\/details>/g, ''));
    expect(open).toContain('1 of 2 cases an empty card charged 5 should be 0');
    expect(open).toContain('an empty card balance 9');
    expect(open).not.toContain('a full card');
    const folds = [...shown.matchAll(/<details class="pfold">[\s\S]*?<\/details>/g)].map((m) => text(m[0]).trim());
    expect(folds).toEqual(['1 other case saw what it should a full card charged 0', '1 crossing in cases that saw what they should a full card balance 9']);
    // The fix's own list tells a value once, whatever the cases it was seen in.
    expect(text(fix)).toContain('×2 due 5');
  });

  it.each([['context', {}], ['evidence', { expect: '{ balance: 0 }' }]])('calls evidence "%s" according to whether it says what it should see', (mark, said) => {
    const { plan, index } = example(true);
    const [piece] = plan.pieces;
    piece.sites.push({ ...piece.sites[0], id: 'evidence', change: 'evidence', place: undefined, expect: null, ...said });
    expect(renderPlanPage(plan, [], [], index)).toMatch(new RegExp(`<span class="mark evidence"[^>]*>${mark}</span>`));
  });

  it('says what is wrong in the bug, and every change in the fix, those the failing test crosses included', () => {
    const { bug, fix } = card(true);
    expect(bug.match(/<span class="mark (\w+)"/g)).toEqual(['<span class="mark failing"', '<span class="mark evidence"']);
    expect(bug).toContain('balance');
    expect(bug).toContain('expected 5 to be 0');
    expect(bug).not.toContain('due');
    expect(fix).toContain('<span class="mark changed">changed</span>');
    expect(fix).toContain('<span class="mark added">new</span>');
    expect(fix).toMatch(/<details class="pfold passes"><summary>the failing test passes here<\/summary>.*due/);
    expect(fix).not.toContain('mark evidence');
  });

  it.each([
    ['its reproduction crosses no evidence', false, {}],
    ['it says what it should see', true, { expect: '{ due: 0 }' }],
  ])('shows in the bug what was seen at a place the fix changes, without its change, when %s', (_, evidence, state) => {
    const { bug, fix } = card(evidence, state);
    expect(bug).toContain('what the test saw here; the fix changes this place');
    expect(bug).toContain('due');
    // The evidence of the example stands on the same call, and keeps its clause.
    expect(bug.split('>seen</span>')[1].split('<div class="seen">')[0]).not.toContain('refund_later');
    expect(fix).toContain('<small class="passes">the failing test passes here</small>');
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
