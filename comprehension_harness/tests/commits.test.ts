/**
 * commits — the commits that deliver a plan's pieces, read from git (`../commits.ts`).
 *
 * What is worth fencing: that only a commit naming a piece is read, that a commit made before the approval is
 * told from one made after it, and that a test added or deleted beyond the plan stops counting once a later
 * commit settles it; that the history beside them holds every commit from the oldest of them on, those that name
 * no piece too, since one of those is what parts a piece's commits; and that a file's difference from the approval is read anew at each render, since the
 * working tree moves under a process that renders for hours. The repository is a throwaway one, built here. The tag word is spelled through `TAG` so
 * that no fixture of this file is itself a site when the renderer scans `tests/`.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as commits from '../commits';
import { LAYOUT } from './layout';
import { hashingTitles, lineTitles } from './titles';

// The commits' test files are read by this folder's own title reader.
const readPieceCommits = (feature: string, base: string | null, cwd: string) => commits.readPieceCommits(feature, base, cwd, lineTitles, LAYOUT);

const TAG = `@${'planned'}`;
const TEST = 'tests/x.test.ts';

describe('readPieceCommits', () => {
  let repo = '';
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const write = (file: string, text: string) => {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), text);
  };
  const commit = (message: string) => {
    git('add', '-A');
    git('commit', '-q', '--allow-empty', '-m', message);
    return git('rev-parse', 'HEAD');
  };
  const tests = (...lines: string[]) => `describe('x', () => {\n${lines.join('\n')}\n});\n`;
  let base = '';

  beforeAll(() => {
    repo = mkdtempSync(join(tmpdir(), 'comprehension-commits-'));
    git('init', '-q');
    write('src/reader.ts', 'export const cut = 1;\n');
    write(TEST, tests(`// ${TAG}.remove demo#cut held by the reference case`, `it('old cut', () => {});`, `it('goes quietly', () => {});`, `it.todo('demo#cut: lists two');`));
    commit('before the approval\n\nPiece: demo#column');
    base = commit('the plan is approved');
    write('src/reader.ts', 'export const cut = 1;\nexport const cap = 2;\n');
    write('src/other.ts', 'export const other = 1;\n');
    write(TEST, tests(`it('demo#cut: lists two', () => {});`, `it('one more belt', () => {});`));
    commit('the reader cuts\n\nSome words.\n\nPiece: demo#cut\nPiece: demo#save');
    write('README.md', 'other work\n');
    commit('other work, naming no piece');
  });
  afterAll(() => rmSync(repo, { recursive: true, force: true }));

  it('reads the commits that name a piece, oldest first, and tells those made since the approval', () => {
    const { list, baseKnown } = readPieceCommits('demo', base, repo);
    expect(baseKnown).toBe(true);
    expect(list.map((c) => [c.subject, c.pieces, c.sinceApproval])).toEqual([['before the approval', ['column'], false], ['the reader cuts', ['cut', 'save'], true]]);
    expect(readPieceCommits('other-feature', base, repo).list).toEqual([]);
  });

  it('reads beside them every commit from the oldest of them on, with its files, a commit that names no piece too', () => {
    // The oldest commit of `demo` is the root: the history is read from there.
    const { list, history } = readPieceCommits('demo', base, repo);
    expect(history.map((touch) => touch.files)).toEqual([['src/reader.ts', TEST], [], ['src/other.ts', 'src/reader.ts', TEST], ['README.md']]);
    expect([history[0].sha, history[1].sha, history[2].sha]).toEqual([list[0].sha, base, list[1].sha]);
    expect(readPieceCommits('other-feature', base, repo).history).toEqual([]);
    // A feature whose first commit comes later is read from that commit, not from the root.
    write('src/late.ts', 'export const late = 1;\n');
    const late = commit('a late feature starts\n\nPiece: late#row');
    write('src/late.ts', 'export const late = 2;\n');
    const other = commit('other work on its file');
    expect(readPieceCommits('late', null, repo).history).toEqual([{ sha: late, files: ['src/late.ts'] }, { sha: other, files: ['src/late.ts'] }]);
  });

  it('reads what a commit touched, with the first line it changed, and what it did to the tests', () => {
    const cut = readPieceCommits('demo', base, repo).list[1];
    expect(cut.files).toEqual([
      { file: 'src/other.ts', added: 1, removed: 0, line: 1 },
      { file: 'src/reader.ts', added: 1, removed: 0, line: 2 },
      { file: TEST, added: 2, removed: 4, line: 2 },
    ]);
    expect(cut.planned).toEqual([{ file: TEST, title: 'old cut', removes: true, text: 'held by the reference case' }]);
    expect(cut.deleted).toEqual([{ file: TEST, title: 'goes quietly' }]);
    expect(cut.untagged).toEqual([{ file: TEST, title: 'one more belt' }]);
  });

  it('stops counting a test once the file settles it, and tells no commit to follow a base it does not know', () => {
    write(TEST, tests(`it('demo#cut: lists two', () => {});`, `it('demo#cut: one more belt', () => {});`, `it('goes quietly', () => {});`));
    const cut = readPieceCommits('demo', base, repo).list[1];
    expect([cut.untagged, cut.deleted]).toEqual([[], []]);
    const unknown = readPieceCommits('demo', '0000000000000000000000000000000000000000', repo);
    expect([unknown.baseKnown, unknown.list.map((c) => c.sinceApproval)]).toEqual([false, [false, false]]);
  });

  it('reads what the lot comes to: a fix that renames a test the lot added neither adds nor deletes one', () => {
    write(TEST, tests(`it('demo#cut: lists two', () => {});`, `it('one more belt, renamed', () => {});`));
    commit('a fix\n\nPiece: demo#cut');
    const [, cut, fix] = readPieceCommits('demo', base, repo).list;
    expect([cut.untagged, cut.deleted]).toEqual([[], [{ file: TEST, title: 'goes quietly' }]]);
    expect([fix.untagged, fix.deleted]).toEqual([[{ file: TEST, title: 'one more belt, renamed' }], []]);
  });

  it('still reads as planned a retitle made in a fix, after the commit that made the change its comment planned', () => {
    const other = 'tests/y.test.ts';
    write(other, tests(`// ${TAG} demo#cut the case below also reads the cap`, `it('reads the three figures', () => {});`));
    const approved = commit('approved again');
    write(other, tests(`it('reads the three figures', () => { /* and the cap */ });`));
    commit('the case reads the cap\n\nPiece: demo#cut');
    write(other, tests(`it('reads the rule\'s figures', () => { /* and the cap */ });`));
    commit('its title no longer counts them\n\nPiece: demo#cut');
    const since = readPieceCommits('demo', approved, repo).list.filter((c) => c.sinceApproval);
    expect(since.map((c) => [c.untagged, c.deleted])).toEqual([[[], []], [[], []]]);
  });

  it('tells which commit edited a written test of the feature, and which the helper it rests on', () => {
    const held = 'tests/z.test.ts';
    const text = (basket: number, cut: string) => `const basket = ${basket};\n${tests(`it('demo#cut: holds the cap', () => { ${cut} });`)}`;
    write(held, text(1, 'a'));
    commit('the test is written\n\nPiece: demo#cut');
    write(held, text(1, 'b'));
    commit('a fix asserts more\n\nPiece: demo#cut');
    write(held, text(2, 'b'));
    commit('another fills its basket\n\nPiece: demo#save');
    // Read by a stack that hashes a test's lines and its helpers'.
    const [written, fix, basket] = commits.readPieceCommits('demo', base, repo, hashingTitles, LAYOUT).list.slice(-3);
    const edited = (helper: string | null) => [{ slug: 'cut', key: `${held} — holds the cap`, helper }];
    expect([written.edited, fix.edited, basket.edited]).toEqual([[], edited(null), edited('basket')]);
  });

  it('maps each removed declaration to its own diff hunk and gives a duplicate title no guessed line', () => {
    const file = 'tests/separate.test.ts';
    write(file, tests('const setup = 1;', '// unchanged', "it('removed', () => {});", '// kept', "it('twin', () => {});", "it('twin', () => {});"));
    const approved = commit('before removal');
    write(file, tests('const setup = 2;', 'const extra = 1;', '// unchanged', "it('new title', () => {});", '// kept'));
    commit('separate edits\n\nPiece: split#cut');
    const [change] = readPieceCommits('split', approved, repo).list;
    expect(change.files[0].line).toBe(2);
    expect(change.introducedTests).toEqual([{ file, title: 'new title' }]);
    expect(change.removals).toContainEqual({ file, title: 'removed', oldLine: 4, line: 5 });
    expect(change.removals?.find((r) => r.title === 'twin')?.line).toBeUndefined();
  });

  it('reads a commit by its own lines: a removed line that looks like a count is no file, and a new test file had no text before', () => {
    const [table, fresh] = ['src/table.txt', 'tests/fresh.test.ts'];
    write(table, '\t3\tnowhere.ts\nkept\n');
    const approved = commit('a table');
    write(table, 'kept\n');
    write(fresh, tests(`it('sorts → 排', () => {});`));
    commit('two files at once\n\nPiece: rows#cut');
    write(fresh, tests(`it('sorts → 排', () => {});`, `it('a second', () => {});`));
    commit('the next commit\n\nPiece: rows#cut');
    const [first, second] = readPieceCommits('rows', approved, repo).list;
    expect(first.files).toEqual([{ file: table, added: 0, removed: 1, line: 1 }, { file: fresh, added: 3, removed: 0, line: 1 }]);
    expect([first.introducedTests, second.introducedTests]).toEqual([[{ file: fresh, title: 'sorts → 排' }], [{ file: fresh, title: 'a second' }]]);
  });

  it('reads a commit whose message says "Review: in person", and no other, as reviewed in person', () => {
    write('src/reader.ts', 'export const read = 3;\n');
    commit('the rename\n\nPiece: demo#cut\nReview: in person');
    write('src/reader.ts', 'export const read = 4;\n');
    commit('a fix, reviewing in person the rest\n\nPiece: demo#cut');
    const [rename, fix] = readPieceCommits('demo', base, repo).list.slice(-2);
    expect([rename.inPerson, fix.inPerson]).toEqual([true, undefined]);
  });
});

describe('commitBeforePlan', () => {
  let repo = '';
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const PLAN = 'specs/features/demo/plan.md';
  const commit = (file: string, text: string, message: string) => {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), text);
    git('add', '-A');
    git('commit', '-q', '-m', message);
    return git('rev-parse', 'HEAD');
  };

  beforeAll(() => {
    repo = mkdtempSync(join(tmpdir(), 'comprehension-before-plan-'));
    git('init', '-q');
  });
  afterAll(() => rmSync(repo, { recursive: true, force: true }));

  it('names the last commit before the one that added the plan, and HEAD while no commit holds the plan', () => {
    commit('src/reader.ts', 'export const cut = 1;\n', 'other work');
    const before = commit('specs/features/demo/spec.md', '# Demo\n', 'the spec');
    // The plan is written and not committed yet: what it adds is what the working tree holds beyond HEAD.
    expect(commits.commitBeforePlan(PLAN, repo)).toBe(before);
    commit(PLAN, '# Demo\n', 'the plan');
    commit(PLAN, '# Demo\n\n## #cut\n', 'the plan, edited');
    commit('src/reader.ts', 'export const cut = 2;\n', 'the piece is built');
    expect(commits.commitBeforePlan(PLAN, repo)).toBe(before);
  });

  it('names none where the plan came with the root commit, and where there is no repository', () => {
    const root = mkdtempSync(join(tmpdir(), 'comprehension-before-plan-root-'));
    try {
      expect(commits.commitBeforePlan(PLAN, root)).toBeNull();
      execFileSync('git', ['init', '-q'], { cwd: root });
      mkdirSync(dirname(join(root, PLAN)), { recursive: true });
      writeFileSync(join(root, PLAN), '# Demo\n');
      execFileSync('git', ['add', '-A'], { cwd: root });
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'the plan'], { cwd: root });
      expect(commits.commitBeforePlan(PLAN, root)).toBeNull();
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});

describe('headLog', () => {
  it('names the log a commit moves, in a linked worktree its own, and none where there is no repository', () => {
    const root = mkdtempSync(join(tmpdir(), 'comprehension-head-log-'));
    try {
      const [main, linked, bare] = ['main', 'linked', 'bare'].map((name) => join(root, name));
      mkdirSync(main);
      mkdirSync(bare);
      const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd, stdio: 'ignore' });
      git(main, 'init', '-q');
      git(main, 'commit', '-q', '--allow-empty', '-m', 'the root');
      git(main, 'worktree', 'add', '-q', '-b', 'side', linked);
      const entries = () => [main, linked].map((cwd) => readFileSync(commits.headLog(cwd)!, 'utf8').trim().split('\n').length);
      const [ofMain, ofLinked] = entries();
      git(linked, 'commit', '-q', '--allow-empty', '-m', 'on the side');
      expect(entries()).toEqual([ofMain, ofLinked + 1]);
      expect(commits.headLog(bare)).toBeNull();
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});

describe('hunkReader', () => {
  let repo = '';
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const FILE = 'reader.ts';
  const write = (...lines: string[]) => writeFileSync(join(repo, FILE), `${lines.join('\n')}\n`);
  let base = '';

  beforeAll(() => {
    repo = mkdtempSync(join(tmpdir(), 'comprehension-hunks-'));
    git('init', '-q');
    write('one', 'two', 'three');
    git('add', '-A');
    git('commit', '-q', '-m', 'the plan is approved');
    base = git('rev-parse', 'HEAD');
  });
  afterAll(() => rmSync(repo, { recursive: true, force: true }));

  it('reads a file\'s difference once a render: a reader made for the next render sees what moved since', () => {
    write('one', 'two', 'cut', 'three');
    const first = commits.hunkReader(base, repo);
    const cut = [{ was: null, now: [3, 3], at: { old: 2, now: 3 }, removed: [], added: ['cut'] }];
    expect(first(FILE)).toEqual(cut);
    // The file moves on: a line above, so the same change now stands one line lower.
    write('zero', 'one', 'two', 'cut', 'three');
    expect(first(FILE)).toEqual(cut);
    expect(commits.hunkReader(base, repo)(FILE)).toEqual([
      { was: null, now: [1, 1], at: { old: 0, now: 1 }, removed: [], added: ['zero'] },
      { was: null, now: [4, 4], at: { old: 2, now: 4 }, removed: [], added: ['cut'] },
    ]);
    // A stretch that replaces lines, and a base git does not know.
    write('zero', 'one', 'cap', 'three');
    expect(commits.hunkReader(base, repo)(FILE)![1]).toEqual({ was: [2, 2], now: [3, 3], at: { old: 2, now: 3 }, removed: ['two'], added: ['cap'] });
    expect(commits.hunkReader('0000000000000000000000000000000000000000', repo)(FILE)).toBeNull();
    // The file as the approval's commit held it, which a line taken off is read into; none where it held none.
    expect(commits.textAt(base, FILE, repo)).toBe('one\ntwo\nthree\n');
    expect(commits.textAt(base, 'nowhere.ts', repo)).toBeNull();
  });
});

describe('lineTracer', () => {
  let repo = '';
  let kept = '';
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const FILE = 'reader.ts';
  const write = (...lines: string[]) => writeFileSync(join(repo, FILE), `${lines.join('\n')}\n`);
  const commit = (message: string) => {
    git('add', '-A');
    git('commit', '-q', '-m', message);
    return git('rev-parse', 'HEAD');
  };
  // A render: a tracer is made for one.
  const trace = (from: number, to: number, since: string) => commits.lineTracer(repo, kept)(FILE, from, to, since);
  let [approved, cut] = ['', ''];

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'comprehension-traces-'));
    kept = join(repo, '.git', 'cache', 'traces.json');
    git('init', '-q');
    write('one', 'two', 'three', 'four', 'five');
    commit('the root');
    write('one', 'two', 'three', 'four', 'FIVE');
    approved = commit('the plan is approved');
    write('one', 'TWO', 'three', 'four', 'FIVE');
    cut = commit('the second line');
  });
  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  it('names the commits that changed the lines, oldest first, and none for a file being edited or a commit git does not know', () => {
    expect([trace(2, 2, approved), trace(5, 5, approved), trace(1, 5, approved), trace(3, 3, approved)]).toEqual([[cut], [approved], [approved, cut], []]);
    expect(trace(2, 2, '0000000000000000000000000000000000000000')).toBeNull();
    write('zero', 'one', 'TWO', 'three', 'four', 'FIVE');
    expect(trace(2, 2, approved)).toBeNull();
  });

  it('answers from the disk while other files move, and traces again once a commit changes the file', () => {
    trace(2, 2, approved);
    // What is kept is replaced by an answer git would not give, so that one read from it is seen.
    const mark = () => writeFileSync(kept, readFileSync(kept, 'utf8').replaceAll(cut, 'kept'));
    mark();
    writeFileSync(join(repo, 'other.ts'), 'other\n');
    commit('another file');
    expect(trace(2, 2, approved)).toEqual(['kept']);
    write('one', 'two again', 'three', 'four', 'FIVE');
    const again = commit('the second line, again');
    expect(trace(2, 2, approved)).toEqual([cut, again]);
    // A file that is not JSON is a cache that was lost.
    writeFileSync(kept, '{');
    expect(trace(2, 2, approved)).toEqual([cut, again]);
  });

  it('traces again when a merge brings in the commits that changed the file', () => {
    git('checkout', '-q', '-b', 'side');
    write('one', 'TWO', 'three', 'four', 'FIVE', 'six');
    commit('a sixth line');
    write('one', 'TWO, aside', 'three', 'four', 'FIVE', 'six');
    const aside = commit('the second line, on the side');
    git('checkout', '-q', '-');
    writeFileSync(join(repo, 'other.ts'), 'other\n');
    commit('another file');
    expect(trace(2, 2, approved)).toEqual([cut]);
    git('merge', '-q', '--no-ff', '-m', 'the side comes back', 'side');
    expect(trace(2, 2, approved)).toEqual([cut, aside]);
  });
});
