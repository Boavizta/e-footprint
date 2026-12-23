import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
    tests: { roots: ['tests/'], journeys: '^tests/journeys/', narrative: [] },
  }));
  const intent = '# Example\n\n## The change\n\nBuild a model.\n';
  put('docs/features/example/spec.md', intent);
  const run = (feature = 'example') => spawnSync(process.execPath, ['map.mjs', 'spec', feature], { cwd: root, encoding: 'utf8' });
  return { root, put, intent, run };
}

describe('map journeys', () => {
  it('lists each journey with the address of its screens, and says which no run drew and which are planned', () => {
    const { root, put } = repository(['npx', 'walk']);
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [], journeys: [
      { name: 'Buy a book', slug: 'buy-a-book', who: 'A buyer.', file: 'tests/journeys/buy.ts', line: 3, screens: [{ id: 'basket', line: 5, visits: 2 }, { id: 'paid', line: 8, visits: 1 }, { id: 'receipt', line: 9, visits: 0, plannedBy: 'receipts' }] },
      { name: 'Sell', slug: 'sell', file: 'tests/journeys/sell.ts', line: 1, screens: [] },
    ] }));
    put('docs/design/journeys-generated/buy-a-book.html', '<section id="basket">');
    const ask = (...args: string[]) => spawnSync(process.execPath, ['map.mjs', 'journeys', ...args], { cwd: root, encoding: 'utf8' });
    const { stdout } = ask('buy');
    expect(stdout).toContain(['buy-a-book — Buy a book  tests/journeys/buy.ts:3', '  who:   A buyer.', '    #basket  :5  ×2', '    #paid  :8  · not drawn', '    #receipt  :9  · planned by receipts', '', 'Not drawn: no run on this checkout has reached it — npx walk'].join('\n'));
    expect(stdout).not.toContain('sell');
    expect(ask('lend').stderr).toContain('"lend" names no journey. The journeys: buy-a-book, sell');
  });
});

describe('map narrative, step and where', () => {
  it('print an arrival where it came, and under a step what it comes after', () => {
    const { root, put } = repository();
    const site = { file: 'src/list.ts', stops: 1, range: null, reachedBy: { tests: 0, files: [] }, named: [], callers: [], callees: [], alsoIn: [], cause: 'The buyer opens the list.' };
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [{
      slug: 'the-list-opens', tags: [], title: 'The list opens', summary: '', file: 'tests/list.test.ts', line: 1, canonical: 'opens', variants: [],
      steps: [{ ...site, n: 1, line: 3, fn: 'List', sentence: 'It is empty.' }, { ...site, n: 2, line: 9, fn: 'List', sentence: 'It is shown.', after: { arrivals: ['the-rows'], via: 'The answer renders the list.' } }],
      arrivals: [{ name: 'the-rows', file: 'src/read.ts', line: 5, fn: 'readRows', sentence: 'The read answers.', before: 2 }],
      branches: [], ridesOn: [], riddenBy: [], editedSince: [],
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

  it('list a declared order beside the run where the run leaves it or a plan changes it, and say the rest in one line', () => {
    const { root, put } = repository();
    const at = { file: 'src/list.ts', line: 3, fn: 'List', sentence: 'It is empty.' };
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    const ask = (declared: { changed: boolean; ranAsDeclared: boolean }) => {
      put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [{
        slug: 'the-list-opens', tags: [], title: 'The list opens', summary: '', file: 'tests/list.test.ts', line: 1, canonical: 'opens', variants: [],
        intended: { planned: false, ...declared, steps: [{ ...at, id: 'list:empty', n: 1, change: 'kept', changes: [], planned: false }] },
        steps: [{ ...at, n: 1, stops: 1, range: null, reachedBy: { tests: 0, files: [] }, named: [], callers: [], callees: [], alsoIn: [], cause: null }],
        arrivals: [], branches: [], ridesOn: [], riddenBy: [], editedSince: [],
      }] }));
      const asked = spawnSync(process.execPath, ['map.mjs', 'narrative', 'the-list-opens'], { cwd: root, encoding: 'utf8' });
      expect(asked.status, asked.stderr).toBe(0);
      return asked.stdout;
    };
    const followed = ask({ changed: false, ranAsDeclared: true });
    expect(followed).toContain('The reference run follows the order its test declares, 1 step.');
    expect(followed.split('It is empty.')).toHaveLength(2);
    expect(ask({ changed: false, ranAsDeclared: false })).toContain('Declared reference sequence:');
    expect(ask({ changed: true, ranAsDeclared: true })).toContain('CHANGED BY A PLAN');
  });

  it('print a chapter\'s headline above its first step, once, and no further than its cause', () => {
    const { root, put } = repository();
    const site = { file: 'src/list.ts', fn: 'List', stops: 1, range: null, reachedBy: { tests: 0, files: [] }, named: [], callers: [], callees: [], alsoIn: [] };
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [{
      slug: 'the-list-opens', tags: [], title: 'The list opens', summary: '', file: 'tests/list.test.ts', line: 1, canonical: 'opens', variants: [],
      steps: [
        { ...site, n: 1, line: 3, sentence: 'It asks.', cause: 'The buyer opens the list.' },
        { ...site, n: 2, line: 4, sentence: 'It is answered.', cause: 'The buyer opens the list.', section: 'The rows come' },
        { ...site, n: 3, line: 5, sentence: 'It is shown.', cause: 'The buyer opens the list.', section: 'The rows come' },
        { ...site, n: 4, line: 6, sentence: 'It leaves.', cause: 'The buyer goes back.' },
      ],
      arrivals: [], branches: [], ridesOn: [], riddenBy: [], editedSince: [],
    }] }));
    const asked = spawnSync(process.execPath, ['map.mjs', 'narrative', 'the-list-opens'], { cwd: root, encoding: 'utf8' });
    expect(asked.stdout.split('\n').filter((line) => /^(▸|  — |  \d)/.test(line))).toEqual([
      '▸ The buyer opens the list.', '  1. It asks.', '  — The rows come —', '  2. It is answered.', '  3. It is shown.', '▸ The buyer goes back.', '  4. It leaves.']);
  });

  it('print how a step\'s code was entered above the step: where the source hands it on, by whom, set up from where', () => {
    const { root, put } = repository();
    const site = { file: 'src/list.ts', stops: 1, range: null, reachedBy: { tests: 0, files: [] }, named: [], callers: [], callees: [], alsoIn: [], cause: 'The buyer comes back to the list.' };
    const fn = (name: string, file: string, line: number) => ({ file, line, fn: name, narrated: false });
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [{
      slug: 'the-list-refreshes', tags: [], title: 'The list refreshes', summary: '', file: 'tests/list.test.ts', line: 1, canonical: 'refreshes', variants: [],
      steps: [
        { ...site, n: 1, line: 3, fn: 'onVisible', sentence: 'The page is visible again.', entry: [
          { fn: 'onVisible', how: "handed to document.addEventListener('visibilitychange')", file: 'src/list.ts', line: 20, by: fn('useRefresh', 'src/list.ts', 12), from: [{ ...fn('App', 'src/app.ts', 4), uses: [6] }] },
          { fn: null, how: 'handed to setTimeout', file: 'src/timer.ts', line: 7, from: [] },
        ] },
        { ...site, n: 2, line: 9, fn: 'refresh', sentence: 'It asks for the rows.' },
      ],
      arrivals: [], branches: [], ridesOn: [], riddenBy: [], editedSince: [],
    }] }));
    const ask = (...args: string[]) => {
      const asked = spawnSync(process.execPath, ['map.mjs', ...args], { cwd: root, encoding: 'utf8' });
      expect(asked.status, asked.stderr).toBe(0);
      return asked.stdout;
    };
    expect(ask('narrative', 'the-list-refreshes')).toContain(['▸ The buyer comes back to the list.',
      "  ↪ entered from outside the code: onVisible is handed to document.addEventListener('visibilitychange') by useRefresh  src/list.ts:20",
      '     useRefresh is referred to by App  src/app.ts:6',
      '  ↪ entered from outside the code: an inline callback is handed to setTimeout  src/timer.ts:7',
      '  1. The page is visible again.', '     src/list.ts:3  in onVisible', '  2. It asks for the rows.'].join('\n'));
    expect(ask('step', 'the-list-refreshes#1')).toContain(['cause: The buyer comes back to the list.',
      "↪ entered from outside the code: onVisible is handed to document.addEventListener('visibilitychange') by useRefresh  src/list.ts:20",
      '   useRefresh is referred to by App  src/app.ts:6'].join('\n'));
    expect(ask('step', 'the-list-refreshes#2')).not.toContain('↪');
  });
});

describe('map and the stories its snapshot leaves out', () => {
  /** A repository whose build and whose test runs are scripts, each writing a line of `ran`. A build lists as
   *  stale the entries of `stale.json` whose story file is there; a test run takes the files it is given off
   *  that list, as a run that records them again, and fails when told to. */
  function stale(entries: Array<{ file: string; command: string[] | null }>) {
    const made = repository();
    const story = (file: string) => `cache/stories/${file.replace(/\//g, '__')}.json`;
    made.put('comprehension.config.json', JSON.stringify({ cache: 'cache', docs: 'docs',
      commands: { journeys: [], tool: [process.execPath, 'build.mjs'], tests: [] }, tests: { roots: ['tests/'], journeys: '^tests/journeys/', narrative: [] } }));
    made.put('build.mjs', `import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
      appendFileSync('ran', 'build\\n');
      const stories = readdirSync('cache/stories').map((f) => 'cache/stories/' + f);
      mkdirSync('cache/map', { recursive: true });
      writeFileSync('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', narratives: [], plans: [],
        inputs: Object.fromEntries(stories.map((f) => [f, statSync(f).mtimeMs])), stale: JSON.parse(readFileSync('stale.json', 'utf8')).filter((s) => existsSync(s.story)) }));`);
    made.put('record.mjs', `import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
      const files = process.argv.slice(2).filter((arg) => arg !== '--fail');
      appendFileSync('ran', 'tests ' + files.join(' ') + '\\n');
      writeFileSync('stale.json', JSON.stringify(JSON.parse(readFileSync('stale.json', 'utf8')).filter((s) => !files.includes(s.file))));
      if (files.length < process.argv.length - 2) process.exit(1);`);
    made.put('stale.json', JSON.stringify(entries.map((entry) => ({ ...entry, story: story(entry.file) }))));
    for (const { file } of entries) made.put(story(file), '[]');
    const ask = () => spawnSync(process.execPath, ['map.mjs'], { cwd: made.root, encoding: 'utf8' });
    return { ...made, story, ask, ran: () => readFileSync(join(made.root, 'ran'), 'utf8').trim().split('\n') };
  }
  const record = [process.execPath, 'record.mjs'];

  it('has the test file of a story that crossed a call now gone run again, then builds once more; a story no tool runs is named', () => {
    const { put, ask, ran } = stale([{ file: 'tests/test_read.py', command: record }, { file: 'tests/test_draw.py', command: [...record, '--fail'] }, { file: 'tests/browser/test_page.py', command: null }]);
    for (const file of ['tests/test_read.py', 'tests/test_draw.py', 'tests/browser/test_page.py']) put(file, '');
    const first = ask();
    expect(first.status, first.stderr).toBe(0);
    expect(ran()).toEqual(['build', 'tests tests/test_read.py', 'tests tests/test_draw.py', 'build']);
    expect(first.stderr).toContain(`map: tests/test_read.py crossed a call that is gone — running ${record.join(' ')} tests/test_read.py`);
    expect(first.stderr).toContain('map: that run failed: its stories are those of tests that fail');
    expect(first.stderr).toContain('map: tests/browser/test_page.py crossed a call that is gone, and its stories are left out — no tool runs it: run it, then ask again');
    expect(first.stderr).not.toContain('did not record it again');
    // The snapshot is then as fresh as its stories: the next question runs nothing.
    expect(ask().stderr).toBe('');
    expect(ran()).toHaveLength(4);
  });

});

describe('map and the narratives no story tells', () => {
  /** A repository with no story, whose build and whose test runs are scripts, each writing a line of `ran`. A
   *  build lists as unrecorded the entries of `unrecorded.json`; a test run writes a story for each file it is
   *  given and takes it off that list, unless told to record none. */
  function cold(entries: Array<{ file: string; command: string[] | null }>) {
    const made = repository();
    made.put('comprehension.config.json', JSON.stringify({ cache: 'cache', docs: 'docs',
      commands: { journeys: [], tool: [process.execPath, 'build.mjs'], tests: [] }, tests: { roots: ['tests/'], journeys: '^tests/journeys/', narrative: [] } }));
    made.put('build.mjs', `import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
      appendFileSync('ran', 'build\\n');
      const stories = existsSync('cache/stories') ? readdirSync('cache/stories').map((f) => 'cache/stories/' + f) : [];
      mkdirSync('cache/map', { recursive: true });
      writeFileSync('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', narratives: [], plans: [], stale: [],
        inputs: Object.fromEntries(stories.map((f) => [f, statSync(f).mtimeMs])), unrecorded: JSON.parse(readFileSync('unrecorded.json', 'utf8')) }));`);
    made.put('record.mjs', `import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
      const files = process.argv.slice(2).filter((arg) => arg !== '--none');
      appendFileSync('ran', 'tests ' + files.join(' ') + '\\n');
      if (files.length === process.argv.length - 2) {
        mkdirSync('cache/stories', { recursive: true });
        for (const file of files) writeFileSync('cache/stories/' + file.replace(/\\//g, '__') + '.json', '[]');
        writeFileSync('unrecorded.json', JSON.stringify(JSON.parse(readFileSync('unrecorded.json', 'utf8')).filter((s) => !files.includes(s.file))));
      }`);
    made.put('unrecorded.json', JSON.stringify(entries));
    const ask = () => spawnSync(process.execPath, ['map.mjs'], { cwd: made.root, encoding: 'utf8' });
    return { ...made, ask, ran: () => readFileSync(join(made.root, 'ran'), 'utf8').trim().split('\n') };
  }
  const record = [process.execPath, 'record.mjs'];

  it('has each test file that declares one run, wherever it stands, then builds once more; one whose run records none is named, and not run again', () => {
    const { ask, ran } = cold([{ file: 'tests/narratives/test_list.py', command: record }, { file: 'src/test_log.py', command: record },
      { file: 'tests/test_idle.py', command: [...record, '--none'] }, { file: 'tests/browser/test_page.py', command: null }]);
    const first = ask();
    expect(first.status, first.stderr).toBe(0);
    expect(ran()).toEqual(['build', 'tests tests/narratives/test_list.py src/test_log.py', 'tests tests/test_idle.py', 'build']);
    expect(first.stderr).toContain(`map: tests/narratives/test_list.py, src/test_log.py has no story yet — running ${record.join(' ')} tests/narratives/test_list.py src/test_log.py`);
    expect(first.stderr).toContain(`map: tests/test_idle.py declares a narrative no story tells, and the map leaves it out — its run recorded none: ${record.join(' ')} --none tests/test_idle.py`);
    expect(first.stderr).toContain('map: tests/browser/test_page.py declares a narrative no story tells, and the map leaves it out — no tool runs it: run it, then ask again');
    expect(first.stderr).not.toContain('test_list.py declares');
    // The snapshot is then as fresh as its stories: the next question runs nothing.
    expect(ask().stderr).toBe('');
    expect(ran()).toHaveLength(4);
  });
});

describe('map check-narrative', () => {
  /** A repository whose build writes the narrative with the findings of `findings.json`, and whose test run
   *  writes that file from `after-run.json`, as a run that records the sentences as they now stand. Each writes
   *  a line of `ran`. */
  function worded(before: string[], afterRun: string[], command: string[] | null = [process.execPath, 'record.mjs']) {
    const made = repository();
    made.put('comprehension.config.json', JSON.stringify({ cache: 'cache', docs: 'docs',
      commands: { journeys: [], tool: [process.execPath, 'build.mjs'], tests: [] }, tests: { roots: ['tests/'], journeys: '^tests/journeys/', narrative: [] } }));
    const narrative = { slug: 'the-list-opens', tags: [], title: 'The list opens', summary: '', file: 'tests/list.test.ts', line: 1, command, canonical: 'opens', variants: ['stays shut'],
      steps: [], arrivals: [], branches: [], ridesOn: [], riddenBy: [], editedSince: [] };
    made.put('build.mjs', `import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
      appendFileSync('ran', 'build\\n');
      mkdirSync('cache/map', { recursive: true });
      writeFileSync('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, plans: [], stale: [], narrativeIssues: JSON.parse(readFileSync('between.json', 'utf8')),
        narratives: [{ ...${JSON.stringify(narrative)}, findings: JSON.parse(readFileSync('findings.json', 'utf8')) }] }));`);
    made.put('record.mjs', `import { appendFileSync, copyFileSync } from 'node:fs';
      appendFileSync('ran', 'tests ' + process.argv.slice(2).join(' ') + '\\n');
      if (process.argv.includes('--fail')) process.exit(1);
      copyFileSync('after-run.json', 'findings.json');`);
    made.put('findings.json', JSON.stringify(before));
    made.put('after-run.json', JSON.stringify(afterRun));
    made.put('between.json', '[]');
    mkdirSync(join(made.root, 'cache/stories'), { recursive: true });
    made.put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, plans: [], stale: [], narratives: [{ ...narrative, findings: before }] }));
    const ask = (...args: string[]) => spawnSync(process.execPath, ['map.mjs', ...args], { cwd: made.root, encoding: 'utf8' });
    return { ...made, ask, ran: () => readFileSync(join(made.root, 'ran'), 'utf8').trim().split('\n') };
  }
  const OVER = 'sentence: src/list.ts:3 in List tells its step in 63 words, and the budget is 60';

  it('runs the narrative\'s test file, builds once, and says what the run left failing, with what stands between narratives', () => {
    const { put, ask, ran } = worded([], [OVER]);
    put('between.json', JSON.stringify(['The list opens: it rides on itself']));
    const asked = ask('check-narrative', 'list');
    expect(asked.status).toBe(1);
    expect(ran()).toEqual(['tests tests/list.test.ts', 'build']);
    expect(asked.stdout).toBe(`check-narrative the-list-opens: 2 failures\n  ${OVER}\n  The list opens: it rides on itself\n`);
  });

  it('passes on what the run recorded, whatever the snapshot held before it', () => {
    const { ask, ran } = worded([OVER], []);
    const asked = ask('check-narrative', 'the-list-opens');
    expect(asked.status, asked.stderr).toBe(0);
    expect(ran()).toEqual(['tests tests/list.test.ts', 'build']);
    expect(asked.stdout).toContain('check-narrative the-list-opens: it passes — 0 steps, 0 branches told by 1 other case.');
  });

  it('stops on a test run that fails, and on a narrative no tool runs, before any build', () => {
    const failing = worded([], [], [process.execPath, 'record.mjs', '--fail']);
    const asked = failing.ask('check-narrative', 'list');
    expect(asked.status).toBe(1);
    expect(asked.stderr).toContain('map: the narrative\'s tests fail, and a failing narrative has no steps to check');
    expect(failing.ran()).toEqual(['tests --fail tests/list.test.ts']);
    const unrun = worded([], [], null).ask('check-narrative', 'list');
    expect(unrun.status).toBe(1);
    expect(unrun.stderr).toContain('map: tests/list.test.ts — no tool runs it');
  });

  // A step a plan restates is a sentence under the same budget: the plan's check in a screen holds it.
  it('is part of the check of a plan that changes the narrative, and of no other plan\'s', () => {
    const { put, ask } = worded([OVER], []);
    const plan = (feature: string) => ({ feature, pieces: [], doc: null, approved: null, info: [], failures: [] });
    const step = { id: 'list:open', n: 1, change: 'restated', file: 'src/list.ts', line: 3, fn: 'List', sentence: 'It opens.', changes: ['example#rows:first'], planned: true };
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, stale: [], plans: [plan('example'), plan('other')], narratives: [{
      slug: 'the-list-opens', tags: [], title: 'The list opens', summary: '', file: 'tests/list.test.ts', line: 1, command: null, canonical: 'opens', variants: [],
      steps: [], arrivals: [], branches: [], ridesOn: [], riddenBy: [], editedSince: [], findings: [OVER], intended: { planned: false, changed: true, steps: [step] } }] }));
    const changed = ask('check', 'example');
    expect(changed.status).toBe(1);
    expect(changed.stdout).toContain(`check example: 1 failure\n  ${OVER}`);
    expect(ask('check', 'other').stdout).toContain('check other: the plan passes.');
  });

  it('is said at the end of the narrative itself, from the snapshot as it stands', () => {
    const { ask } = worded([OVER], []);
    expect(ask('narrative', 'list', '--stale-ok').stdout).toContain(`Fails the check:\n  ${OVER}`);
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
        path: ['basket'], unreached: [], added: [{ id: 'paid', from: 'basket', by: 'taps "Pay"', line: 20, planned: { what: 'The receipt', mockup: 'paid.html' }, todos: [{ title: 'The receipt names the card', line: 21 }] }], changed: [{ id: 'basket', why: 'Review',
          planned: { what: 'Show the total', mockup: 'total.html' }, todos: [{ title: 'Total includes tax', line: 12 }] }] }],
      rides: { narratives: [], orphans: [], silent: [], server: [] },
    };
    put('cache/map/spec-example.json', JSON.stringify(spec));
    const result = run();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('planned: Show the total');
    expect(result.stdout).toContain('Total includes tax');
    expect(result.stdout).toContain('mockup:  total.html');
    expect(result.stdout).toMatch(/checkout#paid — new screen, from basket: the \S+ taps "Pay" {2}tests\/journeys\/pay\.ts:20\n {4}planned: The receipt\n {4}mockup: {2}paid\.html\n.*\n {6}:21 {2}The receipt names the card/);
    // Configured journeys must still demand fresh captures after their test changes.
    put('cache/map/spec-example.json', JSON.stringify({ ...spec, inputs: { 'tests/journeys/pay.ts': 0 } }));
    const stale = run();
    expect(stale.status).toBe(1);
    expect(stale.stderr).toContain('changed since its captures were taken — run-journeys');
  });
});

describe('map brief of a built piece', () => {
  it('prints a place that is code as its clause, without what its planned call expected', () => {
    const { root, put } = repository();
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [], plans: [{
      feature: 'example', approved: { approvedOn: '2026-01-01', base: 'abc12345', file: 'docs/features/example/plan.approved.json' },
      doc: { file: 'docs/features/example/plan.md', title: 'Example', lead: [], lots: [], sections: [] }, groups: [], rules: [], moves: [], failures: [], delta: [],
      pieces: [{
        slug: 'cut', doc: { what: 'Cuts.', why: [], notes: [] }, bug: null, decidedIn: [], sites: [], statics: [], todos: [], sql: [], commits: [],
        built: {
          sites: ["changed src/due.ts in due — The amount due loses the card. ⇒ {'due': 6} ⇒ distinct id", "evidence src/due.ts in due — The card is not deducted. ⇒ {'due': total - card}"],
          comments: ['changes docs/due.md — The page says a card ⇒ a deduction.'],
        },
      }],
    }] }));
    const asked = spawnSync(process.execPath, ['map.mjs', 'brief', 'example#cut'], { cwd: root, encoding: 'utf8' });
    expect(asked.status, asked.stderr).toBe(0);
    expect(asked.stdout).toContain(['    built       src/due.ts in due — The amount due loses the card.', '    built       docs/due.md — The page says a card ⇒ a deduction.',
      "    evidence    src/due.ts in due — The card is not deducted. ⇒ {'due': total - card}  · gone with the fix"].join('\n'));
  });
});


describe('map brief', () => {
  it('tells the place a comment named by its id while it is planned, and by the function of its built call once it is code', () => {
    const { root, put } = repository();
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    put('src/hooks.py', 'class Member:\n    # the comment that announces the hook\n\n    def pre_delete(self):\n        pass\n');
    put('static/panel.js', '(function () {\n    const ACTION = "filter-entries";\n    // the comment that announces the filter\n})();\n');
    const piece = (slug: string, over: object) => ({ slug, sites: [], statics: [], todos: [], sql: [], doc: null, bug: null, decidedIn: [], built: { sites: [], comments: [] }, takenBack: { sites: [], comments: [] }, reproduced: [], marks: [], ids: {}, commits: [], ...over });
    const HOOK = 'changes src/hooks.py — A can_delete hook names the holders that block.';
    const DOC = 'changes docs/deletion.md — The page says which holders block.';
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [], plans: [{
      feature: 'example', approved: null, doc: null, groups: [], rules: [], moves: [], failures: [], delta: null, builtByComment: ['static/panel.js'],
      pieces: [
        piece('filter-planned', { statics: [{ feature: 'example', slug: 'filter-planned', place: 'the-filter', file: 'static/panel.js', line: 3, column: 8, text: 'A listener hides the entries the filter does not name.', removes: false, on: null }] }),
        piece('hook-planned', { statics: [{ feature: 'example', slug: 'hook-planned', place: 'the-hook', file: 'src/hooks.py', line: 2, column: 7, text: 'A can_delete hook names the holders that block.', removes: false, on: null }] }),
        piece('hook-built', { built: { sites: [], comments: [HOOK, DOC] }, ids: { 'the-hook': HOOK }, marks: [{ place: 'the-hook', file: 'src/member.py', line: 4, column: 9, fn: 'Member.can_delete' }] }),
      ],
    }] }));
    const brief = (slug: string) => { const asked = spawnSync(process.execPath, ['map.mjs', 'brief', `example#${slug}`], { cwd: root, encoding: 'utf8' }); expect(asked.status, asked.stderr).toBe(0); return asked.stdout; };
    const planned = brief('hook-planned');
    expect(planned).toContain('  static   src/hooks.py:2  :the-hook — A can_delete hook names the holders that block.');
    expect(planned).toContain("    once it is code: built('example#hook-planned:the-hook') stands where the change is");
    // In a file the stack reads no call in, what stands for the place is a comment.
    expect(brief('filter-planned')).toContain('    once it is code: the comment @built example#filter-planned:the-filter stands above the change');
    const built = brief('hook-built');
    // The call says where the code is, the file included: the hook may stand elsewhere than its comment did.
    expect(built).toContain('    built       src/member.py in Member.can_delete — A can_delete hook names the holders that block.');
    // A comment that named no place is its file, as before.
    expect(built).toContain('    built       docs/deletion.md — The page says which holders block.');
  });
});

/** A repository whose snapshot holds one plan, `example`, and what a verb of the map answers of it. */
function planned(plan: Record<string, unknown>) {
  const made = repository();
  mkdirSync(join(made.root, 'cache/stories'), { recursive: true });
  made.put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [], plans: [{
    feature: 'example', approved: { approvedOn: '2026-01-01', base: 'abc12345', file: 'docs/features/example/plan.approved.json' },
    doc: { file: 'docs/features/example/plan.md', title: 'Example', lead: [], lots: [], sections: [] }, pieces: [], groups: [], rules: [], moves: [], failures: [], delta: [], ...plan,
  }] }));
  const ask = (...args: string[]) => {
    const asked = spawnSync(process.execPath, ['map.mjs', ...args], { cwd: made.root, encoding: 'utf8' });
    expect(asked.status, asked.stderr).toBe(0);
    return asked.stdout;
  };
  return { ...made, ask };
}

describe('map reach', () => {
  it('lists the tests that cross a built place through its `built` call, and names the built places that hold none', () => {
    const site = (line: number, titles: string[]) => ({ file: 'src/read.ts', line, fn: 'read', reachedBy: [{ file: 'tests/test_read.py', tests: titles.length, titles }] });
    const built = 'changed src/read.ts in read — Skip plots.';
    const { ask } = planned({ pieces: [{
      slug: 'skip-plots', sites: [site(9, ['reads a row'])], marks: [{ ...site(4, ['reads a row', 'skips a plot']), place: 'select' }], ids: { select: built }, statics: [], todos: [],
      built: { sites: [built, 'removed src/draw.ts in draw — The plot goes.', 'evidence src/read.ts in read — A plot is read.'], comments: ['changes src/types.ts — The row loses its plot.', 'removes tests/test_draw.py — Its test goes.'] },
    }] });
    expect(ask('reach', 'example#skip-plots')).toBe([
      '#skip-plots — 2 tests in 1 file reach its 2 sites today   (the number after a title: how many of the 2 it reaches)', '',
      'tests/test_read.py — 2', '    reads a row  · 2', '    skips a plot  · 1', '',
      'NOT LISTED ABOVE — the tests of 2 built places that hold no `built` call: crossed by no run, so find them by the symbol', '    removed src/draw.ts in draw', '    changes src/types.ts', '', '',
    ].join('\n'));
  });
});

describe('map plan and its delivery', () => {
  it('lists under the lots the files the commits of two pieces or more changed, with the pieces', () => {
    const piece = (slug: string, ...files: string[]) => ({ slug, commits: [{ sha: `${slug}0000`, files: files.map((file) => ({ file })) }] });
    const { ask } = planned({
      doc: { file: 'docs/features/example/plan.md', title: 'Example', lead: [], sections: [], lots: [{ slug: 'rows', difficulty: 'easy', pieces: ['read', 'draw', 'sort'], screens: [], reason: 'One screen.' }] },
      lotsLeft: { rows: { sites: 0, tests: 0, cases: 0 } },
      pieces: [piece('read', 'src/read.ts', 'src/rows.ts'), piece('draw', 'src/rows.ts', 'src/draw.ts'), piece('sort', 'src/sort.ts', 'CHANGELOG.md', 'src/rows.ts'), piece('wrap', 'CHANGELOG.md')],
    });
    expect(ask('plan', 'example')).toContain(['  lot rows (easy) — delivered: #read #draw #sort', '    One screen.',
      '  Files the commits of two pieces or more changed — 2:', '    CHANGELOG.md — #sort #wrap', '    src/rows.ts — #read #draw #sort', ''].join('\n'));
  });

  it('says which lots are built at the same time, on the plan and in the brief of each', () => {
    const lot = (slug: string, parallel: boolean) => ({ slug, difficulty: 'standard', parallel, pieces: [], screens: [], reason: `Why ${slug}.` });
    const left = { sites: 1, tests: 0, cases: 0 };
    const { ask } = planned({
      doc: { file: 'docs/features/example/plan.md', title: 'Example', lead: [], sections: [], lots: [lot('rows', false), lot('columns', true), lot('totals', false)] },
      lotsLeft: { rows: left, columns: left, totals: left },
    });
    expect(ask('plan', 'example')).toContain(['  lot columns (standard, parallel) — 1 site, 0 tests, 0 journey cases to go: ', '    Why columns.',
      '  lot totals (standard) — 1 site, 0 tests, 0 journey cases to go: ', '    Why totals.', '  built at the same time, a checkout each: rows + columns', ''].join('\n'));
    expect(ask('brief', 'example/rows')).toContain('  Built at the same time as columns, in a checkout of its own: it shares no file with it and stands on nothing it builds.');
    expect(ask('brief', 'example/totals')).not.toContain('Built at the same time');
  });
});

describe('map affected work', () => {
  it('marks as named by no edit the lines that owe one, below the note and the lines beside, which owe none', () => {
    const edit = (what: string) => ({ change: { what, why: 'Why.', commits: [] }, lines: [] });
    const unit = (name: string, ...unclaimed: Array<{ facet: string; text: string }>) => ({ kind: 'piece', name, state: 'changed', reason: 'given', facets: [],
      edits: [edit('One'), edit('Two')], unclaimed: unclaimed.map((l) => ({ sign: '+', ...l })) });
    const note = { facet: 'notes', text: 'The trial runs on a copy.' };
    const beside = { facet: 'beside', text: 'function src/read.ts in read — changed, and no place of the plan names it' };
    const { ask } = planned({ delta: [unit('#listed', note, beside), unit('#owed', { facet: 'sites', text: 'changed src/read.ts in read — Skip plots.' }, note)] });
    const [listed, owed] = ask('plan', 'example').split('changed piece #owed');
    expect(listed).toContain(['    + notes: The trial runs on a copy.', `    + beside: ${beside.text}`].join('\n'));
    expect(listed).not.toContain('NAMED BY NO EDIT');
    expect(owed).toContain(['    + notes: The trial runs on a copy.', '    NAMED BY NO EDIT:', '      + sites: changed src/read.ts in read — Skip plots.'].join('\n'));
  });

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
