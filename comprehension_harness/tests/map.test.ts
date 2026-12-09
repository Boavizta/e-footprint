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

  it('removes the story file of a test file that is gone, runs nothing for it, and says so that once', () => {
    const { root, story, ask, ran } = stale([{ file: 'tests/test_gone.py', command: record }]);
    const first = ask();
    expect(first.status, first.stderr).toBe(0);
    expect(first.stderr).toBe('map: removed cache/stories/tests__test_gone.py.json: its test file, tests/test_gone.py, is gone\n');
    expect(existsSync(join(root, story('tests/test_gone.py')))).toBe(false);
    expect(ran()).toEqual(['build', 'build']);
    expect(ask().stderr).toBe('');
    expect(ran()).toHaveLength(2);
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
