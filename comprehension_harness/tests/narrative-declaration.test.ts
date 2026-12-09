import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { JsonSource, checkSourceIndex } from '../json-source';
import { deriveNarratives, renderIndexPage, renderNarrativePage } from '../render';
import { SourceIndex } from '../source-index';
import type { NarrativeTag, SourceIndexDocument, Story } from '../stack';

const TOOLS = dirname(dirname(fileURLToPath(import.meta.url)));
const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

function example(tags: NarrativeTag[]) {
  const doc = JSON.parse(readFileSync(join(TOOLS, 'tests/fixtures/shop/source-index.json'), 'utf8')) as SourceIndexDocument;
  if (tags.length) doc.narratives[0].tags = tags;
  const source = new JsonSource(checkSourceIndex(doc, 'fixture'), (file) => !file.startsWith('tests/'));
  const index = new SourceIndex(source);
  const step = source.sites('shop/checkout.py').find((s) => s.line === 23)!;
  const story: Story = { file: doc.narratives[0].file, test: doc.narratives[0].firstTest!,
    narrative: { title: doc.narratives[0].title }, canonical: true, order: 1, state: 'passed', durationMs: 1,
    hits: [{ kind: 'step', sentence: step.sentence!, site: step, stack: [], watch: null, atMs: 1 }] };
  return { index, stories: [story], narratives: deriveNarratives([story], index) };
}

describe('the tags of a narrative', () => {
  it.each([[['doc']], [['mechanism']], [['mechanism', 'doc']]] as NarrativeTag[][][])('label a narrative tagged %j without changing its steps or what it folds', (tags) => {
    const plain = example([]);
    const tagged = example(tags);
    const [narrative] = tagged.narratives;
    expect(narrative.tags).toEqual(tags);
    expect(narrative.steps).toEqual(plain.narratives[0].steps);
    expect(narrative.siteIds).toEqual(plain.narratives[0].siteIds);
    expect(narrative.folded).toEqual(plain.narratives[0].folded);
    const html = renderNarrativePage(narrative, tagged.stories, tagged.narratives, tagged.index, { entries: [], byKey: new Map() });
    for (const tag of tags) expect(html).toContain(`data-narrative-tag="${tag}">${tag}</span>`);
    const plainHtml = renderNarrativePage(plain.narratives[0], plain.stories, plain.narratives, plain.index, { entries: [], byKey: new Map() });
    expect(plainHtml).not.toContain('data-narrative-tag');
    const index = renderIndexPage([{ kind: 'Narratives', pages: [{ href: 'scenario.html', title: narrative.title, tags: narrative.tags }] }]);
    for (const tag of tags) expect(index).toContain(`data-narrative-tag="${tag}">${tag}</span>`);
  });

  it('refuses a tag that is none of them in a source index', () => {
    const doc = JSON.parse(readFileSync(join(TOOLS, 'tests/fixtures/shop/source-index.json'), 'utf8')) as SourceIndexDocument;
    doc.narratives[0].tags = ['contributor' as NarrativeTag];
    expect(() => checkSourceIndex(doc, 'fixture')).toThrow(/invalid narrative tags/);
  });
});

describe('map narrative', () => {
  function mapOf(narratives: unknown[]) {
    const root = mkdtempSync(join(tmpdir(), 'comprehension-declaration-'));
    dirs.push(root);
    for (const file of ['map.mjs', 'project.mjs', 'map-log.mjs']) copyFileSync(join(TOOLS, file), join(root, file));
    writeFileSync(join(root, 'comprehension.config.json'), JSON.stringify({ cache: 'cache', docs: 'docs',
      commands: { journeys: [], tool: [], tests: [] }, tests: { narrative: [] } }));
    mkdirSync(join(root, 'cache/map'), { recursive: true });
    writeFileSync(join(root, 'cache/map/narratives.json'), JSON.stringify({ inputs: {}, narratives }));
    return (...args: string[]) => spawnSync(process.execPath, ['map.mjs', ...args], { cwd: root, encoding: 'utf8' });
  }
  const base = { tags: [], summary: 'A scenario is converted.', file: 'tests/test_scenario.py', line: 1,
    canonical: 'test_converts', steps: [], arrivals: [], branches: [], ridesOn: [], riddenBy: [], variants: [], editedSince: [] };

  it('lists only the narratives of a tag when one is asked for, and keeps the label in each answer', () => {
    const run = mapOf([
      { ...base, slug: 'scenario', title: 'A scenario is converted', tags: ['doc'] },
      { ...base, slug: 'basket', title: 'A basket is paid' },
    ]);
    const all = run('narrative');
    expect(all.status, all.stderr).toBe(0);
    expect(all.stdout).toContain('narrative  basket\n');
    expect(all.stdout).toContain('narrative  scenario  [doc]');
    const filtered = run('narrative', '--tag', 'doc');
    expect(filtered.status, filtered.stderr).toBe(0);
    expect(filtered.stdout).toContain('scenario  [doc]');
    expect(filtered.stdout).not.toContain('basket');
    const detail = run('narrative', 'scenario');
    expect(detail.status, detail.stderr).toBe(0);
    expect(detail.stdout).toContain('# A scenario is converted  [doc]');
    expect(run('narrative', '--tag', 'contributor').status).toBe(1);
  });

  it('says what a narrative rides on, who rides on it, and the steps it shares with no ride declared', () => {
    const step = { file: 'shop/checkout.py', stops: 1, range: null, reachedBy: { tests: 0, files: [] }, named: [], callers: [], callees: [], cause: null };
    const run = mapOf([
      { ...base, slug: 'pays', title: 'The customer pays', ridesOn: [{ slug: 'tax', title: 'A price gains its tax', hits: 2 }, { slug: 'refund', title: 'A refund is made', hits: 0 }],
        steps: [{ ...step, n: 1, line: 11, fn: 'total', sentence: 'The basket adds its lines.', alsoIn: [{ slug: 'basket', title: 'A basket is assembled', step: 2 }, { slug: 'refund', title: 'A refund is made', step: null }] }] },
      { ...base, slug: 'tax', title: 'A price gains its tax', riddenBy: ['pays'] },
      { ...base, slug: 'planned', title: 'A gift is wrapped', intended: { planned: true, steps: [] }, ridesOn: [{ slug: 'tax', title: 'A price gains its tax', hits: 0 }] },
    ]);
    const asked = run('narrative', 'pays');
    expect(asked.status, asked.stderr).toBe(0);
    expect(asked.stdout).toContain('     ⇄ also a step of basket#2 — no ride declared between them');
    expect(asked.stdout).toContain('Rides on: tax (2 hits), refund (declared, not crossed)');
    expect(asked.stdout).toContain('Shares step 1 with basket#2 (no ride declared)\nShares step 1 with refund (no ride declared)');
    expect(run('narrative', 'tax').stdout).toContain('Ridden by: pays');
    expect(run('narrative', 'planned').stdout).toContain('Rides on: tax (declared, no run yet)');
    expect(run('step', 'pays#1').stdout).toContain('⇄ also a step of basket#2 — no ride declared between them');
  });
});
