import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const TOOLS = dirname(dirname(fileURLToPath(import.meta.url)));
const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

function repository(journeys: string[] = []) {
  const root = mkdtempSync(join(tmpdir(), 'comprehension-map-'));
  dirs.push(root);
  const put = (file: string, text: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  for (const file of ['map.mjs', 'project.mjs', 'map-log.mjs']) copyFileSync(join(TOOLS, file), join(root, file));
  put('comprehension.config.json', JSON.stringify({
    cache: 'cache', docs: 'docs',
    commands: { journeys, tool: [process.execPath, '-e', 'require("node:fs").writeFileSync("unexpected-run", "tool")'], tests: [] },
    tests: { journeys: '^tests/journeys/', narrative: [] },
  }));
  const intent = '# Example\n\n## The change\n\nBuild a model.\n';
  put('docs/features/example/spec.md', intent);
  const run = (feature = 'example') => spawnSync(process.execPath, ['map.mjs', 'spec', feature], { cwd: root, encoding: 'utf8' });
  return { root, put, intent, run };
}

describe('map narrative, step and where', () => {
  it('print an arrival where it came, and under a step what it comes after', () => {
    const { root, put } = repository();
    const site = { file: 'src/list.ts', stops: 1, range: null, reachedBy: { tests: 0, files: [] }, named: [], callers: [], callees: [], cause: 'The buyer opens the list.' };
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [{
      slug: 'the-list-opens', kind: 'product', title: 'The list opens', summary: '', file: 'tests/list.test.ts', line: 1, canonical: 'opens', variants: [],
      steps: [{ ...site, n: 1, line: 3, fn: 'List', sentence: 'It is empty.' }, { ...site, n: 2, line: 9, fn: 'List', sentence: 'It is shown.', after: { arrivals: ['the-rows'], via: 'The answer renders the list.' } }],
      arrivals: [{ name: 'the-rows', file: 'src/read.ts', line: 5, fn: 'readRows', sentence: 'The read answers.', before: 2 }],
      branches: [], ridesOn: [], exercisedBy: [], editedSince: [],
    }] }));
    const ask = (...args: string[]) => {
      const asked = spawnSync(process.execPath, ['map.mjs', ...args], { cwd: root, encoding: 'utf8' });
      expect(asked.status, asked.stderr).toBe(0);
      return asked.stdout;
    };
    expect(ask('narrative', 'the-list-opens')).toContain(['  1. It is empty.', '     src/list.ts:3  in List', '  ◆ the-rows: The read answers.', '     src/read.ts:5  in readRows',
      '  2. It is shown.', '     src/list.ts:9  in List', '     ↳ after the-rows — The answer renders the list.'].join('\n'));
    expect(ask('step', 'the-list-opens#2')).toContain('↳ after the-rows — The answer renders the list.');
    expect(ask('where', 'readRows')).toContain('arrival the-rows of the-list-opens, needed by step 2  src/read.ts:5  in readRows');
  });
});

describe('map spec and optional screen journeys', () => {
  it('reads the current spec without snapshots or tool runs when journeys are disabled', () => {
    const { root, put, intent, run } = repository();
    // Even a leftover journey snapshot must not substitute its older text for the spec.
    put('cache/map/spec-example.json', JSON.stringify({ intent: 'Old text' }));
    const result = run();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(intent.trim());
    expect(result.stdout).not.toContain('Old text');
    expect(existsSync(join(root, 'unexpected-run'))).toBe(false);
    expect(existsSync(join(root, 'cache/map/narratives.json'))).toBe(false);
    const missing = run('missing');
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('no spec docs/features/missing/spec.md');
  });

  it('retains planned screens and cases from snapshots when journeys are configured', () => {
    const { root, put, intent, run } = repository(['run-journeys']);
    const builtAt = '2026-01-01T00:00:00.000Z';
    put('cache/map/narratives.json', JSON.stringify({ builtAt, inputs: {}, narratives: [] }));
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    const spec = {
      builtAt, inputs: {}, intent,
      journeys: [{ slug: 'checkout', name: 'Pay', file: 'tests/journeys/pay.ts', who: 'buyer', wants: 'pay', now: 'a basket',
        path: ['basket'], unreached: [], changed: [{ id: 'basket', why: 'Review',
          planned: { what: 'Show the total', mockup: 'total.html' }, todos: [{ title: 'Total includes tax', line: 12 }] }] }],
      rides: { narratives: [], orphans: [], silent: [], server: [] },
    };
    put('cache/map/spec-example.json', JSON.stringify(spec));
    const result = run();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('planned: Show the total');
    expect(result.stdout).toContain('Total includes tax');
    expect(result.stdout).toContain('mockup:  total.html');
    // Configured journeys must still demand fresh captures after their test changes.
    put('cache/map/spec-example.json', JSON.stringify({ ...spec, inputs: { 'tests/journeys/pay.ts': 0 } }));
    const stale = run();
    expect(stale.status).toBe(1);
    expect(stale.stderr).toContain('changed since its captures were taken — run-journeys');
  });
});


describe('map affected work', () => {
  it('prints affected annotations and complete split scopes with their approved and proposed behavior', () => {
    const { root, put } = repository();
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    const version = { piece: '#old', facet: 'sites', text: 'changed src/read.ts in read — Skip plots.', file: 'src/read.ts', fn: 'read', places: ['select'], lot: null };
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [], plans: [{
      feature: 'example', approved: { approvedOn: '2026-01-01', base: 'abc12345', file: 'docs/features/example/plan.approved.json' },
      doc: { file: 'docs/features/example/plan.md', title: 'Example', lead: [], lots: [], sections: [] }, pieces: [], groups: [], rules: [], moves: [], failures: [],
      delta: [{ kind: 'piece', name: '#new', state: 'changed', reason: 'given', facets: [], unclaimed: [], edits: [{
        change: { what: 'Skip setup', why: 'Scripts do not need it.', commits: [] }, lines: [], invalidAffects: [],
        split: {
          approved: { piece: '#old', statement: 'Generate and publish.', reason: ['Keep the approved assumptions.'] },
          extracted: { piece: '#new', statement: 'Generate independently.', reason: ['Review before publication.'] },
          remaining: { piece: '#old', statement: 'Publish generated artifacts.', reason: ['Keep the existing website build.'] },
        },
        affected: [{ reference: '#new:select', status: 'changed', before: version,
          after: { ...version, piece: '#new', lot: '1 · tools', text: 'changed src/read.ts in read — Skip plots and setup.', line: 10 } }],
      }] }],
    }] }));
    const asked = spawnSync(process.execPath, ['map.mjs', 'plan', 'example'], { cwd: root, encoding: 'utf8' });
    expect(asked.status, asked.stderr).toBe(0);
    expect(asked.stdout).toContain('split from #old');
    expect(asked.stdout).toContain('previously approved #old: Generate and publish.');
    expect(asked.stdout).toContain('Keep the approved assumptions.');
    expect(asked.stdout).toContain('extracted into #new: Generate independently.');
    expect(asked.stdout).toContain('remaining in #old: Publish generated artifacts.');
    expect(asked.stdout).toContain('affects #new:select — changed');
    expect(asked.stdout).toContain('approved: #old · no delivery recorded · changed src/read.ts in read — Skip plots.');
    expect(asked.stdout).toContain('proposed: #new · lot 1 · tools · changed src/read.ts in read — Skip plots and setup. (src/read.ts:10)');
  });
});
