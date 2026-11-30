import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JsonSource, checkSourceIndex } from '../json-source';
import { parseIntent } from '../intent-md';
import { deriveNarratives, renderDeliveryPage, renderPlanPage } from '../render';
import { assemblePlans, idsToKeep, type PlanSite } from '../plan';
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
  plan.doc!.lots = [{ slug: 'renderers', difficulty: 'standard', pieces: plan.pieces.map((p) => p.slug), screens: [], reason: 'Shared reference rendering.', line: 12 }];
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
      narrative: { title: 'The customer pays a basket', kind: 'product' },
      canonical: true, order: 1, state: 'passed', durationMs: 1,
      hits: [{ kind: 'step', site: step, sentence: step.sentence!, watch: null, stack: [], atMs: 1 }],
    };
    const narratives = deriveNarratives(withFlow ? [story] : [], index);
    if (withFlow) sites.find((s) => s.slug === 'deduct-the-card')!.crossedBy = [
      { narrative: narratives[0].title, at: 0, step: { n: narratives[0].steps[0].n, label: 'charge', how: 'via' } },
    ];
    const order = withFlow ? ['deduct-the-card', 'refund-to-card', 'explain-balances'] : ['explain-balances', 'refund-to-card', 'deduct-the-card'];
    const [plan] = assemblePlans({
      sites, todos: [], narratives: narratives.map(({ title, kind }) => ({ title, kind })), layout: LAYOUT,
      statics: [{ feature: 'gift-cards', slug: 'explain-balances', file: 'docs/balances.md', line: 1, column: 1, text: 'Explain balances.', removes: false, on: null }],
      docs: () => ({ folderExists: true, spec: null, plan: {
        file: 'specs/features/gift-cards/plan.md',
        intent: parseIntent(`# Gift cards\n\n${order.map((slug) => `## #${slug}\n\nDescribe the change.\n`).join('\n')}`, 'plan.md'),
      } }),
    });
    const html = renderPlanPage(plan, withFlow ? [story] : [], narratives, index);
    expect([...html.matchAll(/<section[^>]*id="piece-([^"]+)"/g)].map((m) => m[1])).toEqual(order);
    if (withFlow) expect(html).toContain('id="flows"');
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
    return decision ? [renderDeliveryPage(after, [], index)] : [renderPlanPage(after, [], [], index), renderDeliveryPage(after, [], index)];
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

  it('shows added cross-piece decision text directly after its Changed box on the delivery page', () => {
    for (const html of revision('', 'Start the shared comparison with the first example.', false, true)) {
      expect(html).toMatch(/<p class="chg">[\s\S]*?<\/p><div class="plan-update"><h4>Plan update<\/h4><p>Start the shared comparison with the first example\.<\/p>/);
      const start = html.indexOf('<div class="plan-update">');
      expect(html.slice(start, html.indexOf('<div class="verdict"', start))).not.toContain('class="dl');
    }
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
