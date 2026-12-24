/**
 * commits.ts — the commits that deliver a plan's pieces, read from git.
 *
 * A commit delivers a piece when its message holds the line `Piece: <feature>#<slug>`: once for a piece's own
 * commit and for a fix of it, once per piece for a lot's closing commit. Nothing else ties a commit to the plan,
 * so a commit of the same branch that names no piece is other work and is not read. A line `Review: in person`
 * beside it asks the reviewer to glance at the commit's diff (`reviewedInPerson`, `comprehension_harness/plan.ts`).
 *
 * For each such commit: the files it touched, and what it did to the tests of each test file it touched, read
 * against the plan that file carried before it (`testChanges`, `comprehension_harness/plan.ts`): what it deleted or
 * changed as a comment said, kept with the commit for the page.
 *
 * What a lot did beyond the plan is judged on what the lot comes to, not on each commit's own steps: each test
 * file a commit made since the approval touched is read once, from the approved code to the file as it stands,
 * against the comments the approved code held. So a later commit that tags a test or restores one settles it; a
 * fix that renames a test an earlier commit added is neither an addition nor a deletion; and a test retitled in
 * a fix, after the commit that made the change its comment planned, is still a planned retitle. Each title so
 * found goes to the last commit that moved it.
 *
 * `base` is the commit of the approval on file. A commit made after it is what the lot check reads
 * (`PieceCommit.sinceApproval`); an earlier one is only listed with its piece. A base that is not in the
 * history of `HEAD` — the branch was rebuilt — tells no commit to come after it.
 *
 * Beside them, every commit of the branch from the oldest of them on, with the files it changed (`history`):
 * a commit that names no piece is not read as a delivery, and still tells that a piece's file moved between
 * two of the piece's commits, which then do not read as one diff (`commitBlocks`, `comprehension_harness/plan.ts`).
 *
 * What a commit did never changes: it is read once per process and kept by its hash. What the working tree
 * holds does change: a file's difference from the approval to it (`hunkReader`) is kept for one render only.
 *
 * A git process costs some 30 ms whatever it is asked, and a plan has a hundred commits: what is read of many
 * commits is asked of one process (`readChanges`, `textsAt`). The trace of a function's lines is the one read
 * that is slow by itself, so it is kept on disk (`lineTracer`).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Layout } from './layout';
import { KEBAB, type TitleReader } from './stack';
import { testChanges, type CommitTouch, type Hunk, type PieceCommit } from './plan';

const IN_PERSON = /^Review:[ \t]*in person[ \t]*$/m;

/** What a commit did, as git tells it: `came` and `gone` are every test title it brought in and took out. */
type Read = Omit<PieceCommit, 'sinceApproval' | 'untagged' | 'deleted'> & { feature: string; came: PieceCommit['untagged']; gone: PieceCommit['deleted'] };
const read = new Map<string, Read>();

/** What `git show` tells of a commit: its files, each with the first line it changed, and the hunks of each. */
interface Changes { files: Map<string, PieceCommit['files'][number]>; hunks: Map<string, Array<{ old: number; count: number; start: number; added: number }>> }

/** What each of `shas` changed, read by two git processes: the counts are asked apart from the hunks, since git
 *  can pair the lines otherwise, and count one more or less, where it is asked for no context. */
function readChanges(shas: string[], cwd: string): Map<string, Changes> {
  const out = new Map<string, Changes>(shas.map((sha) => [sha, { files: new Map(), hunks: new Map() }]));
  if (shas.length === 0) return out;
  /** Each line git shows of the commits, with the commit it is of. */
  const shown = (as: string, each: (row: string, of: Changes) => void) => {
    const text = execFileSync('git', ['show', '--format=%x1e%H', as, '--no-renames', '--stdin'], { cwd, input: `${shas.join('\n')}\n`, encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024, stdio: ['pipe', 'pipe', 'ignore'] });
    let of: Changes | undefined;
    for (const row of text.split('\n')) {
      // A line of a diff opens with a sign, a space or a word of git's, never with the separator.
      if (row.startsWith('\x1e')) of = out.get(row.slice(1));
      else if (of) each(row, of);
    }
  };
  shown('--numstat', (row, of) => {
    const m = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(row);
    if (m) of.files.set(m[3], { file: m[3], added: Number(m[1]) || 0, removed: Number(m[2]) || 0, line: null });
  });
  let current: string | null = null;
  shown('--unified=0', (row, of) => {
    if (row.startsWith('+++ ')) current = row === '+++ /dev/null' ? null : row.slice(6);
    const hunk = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(row);
    const file = current === null ? undefined : of.files.get(current);
    if (!hunk || !file) return;
    // A hunk that only deletes names the line before the gap.
    const start = Math.max(1, Number(hunk[3]) + (hunk[4] === '0' ? 1 : 0));
    file.line ??= start;
    if (!of.hunks.has(file.file)) of.hunks.set(file.file, []);
    of.hunks.get(file.file)!.push({ old: Number(hunk[1]), count: Number(hunk[2] ?? 1), start, added: Number(hunk[4] ?? 1) });
  });
  return out;
}

/** The text of each `<commit>:<file>` of `names`, read by one git process; a name git finds no file under is left out. */
function textsAt(names: string[], cwd: string): Map<string, string> {
  const out = new Map<string, string>();
  if (names.length === 0) return out;
  const told = execFileSync('git', ['cat-file', '--batch'], { cwd, input: `${names.join('\n')}\n`, maxBuffer: 1024 * 1024 * 1024, stdio: ['pipe', 'pipe', 'ignore'] });
  // An answer a name, in their order: a line that says the size, then the text and a line end; or a line that says it is missing.
  let at = 0;
  for (const name of names) {
    const end = told.indexOf(10, at);
    if (end < 0) throw new Error(`git cat-file answered nothing for ${name}`);
    const found = /^[0-9a-f]{40,64} (\w+) (\d+)$/.exec(told.toString('utf8', at, end));
    at = end + 1;
    if (!found) continue;
    if (found[1] === 'blob') out.set(name, told.toString('utf8', at, at + Number(found[2])));
    at += Number(found[2]) + 1;
  }
  return out;
}

/** The commits of `HEAD`'s history that name a piece of `feature`, oldest first, and every commit from the
 *  oldest of them on, oldest first, with the files it changed. */
export function readPieceCommits(feature: string, base: string | null, cwd: string, titles: TitleReader, layout: Layout): { list: PieceCommit[]; baseKnown: boolean; history: CommitTouch[] } {
  const git = (...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  const tried = (...args: string[]) => { try { return git(...args); } catch { return null; } };
  const names = new RegExp(`^Piece:[ \\t]*${feature}#(${KEBAB})[ \\t]*$`, 'gm');
  const log = tried('log', '--reverse', '--no-merges', '-E', `--grep=^Piece: *${feature}#`, '--format=%H%x1f%s%x1f%b%x1e') ?? '';
  const found = log.split('\x1e').map((entry) => entry.replace(/^\n/, '').split('\x1f')).filter((parts) => parts.length === 3);
  const baseKnown = base !== null && tried('merge-base', '--is-ancestor', base, 'HEAD') !== null;
  const after = new Set(baseKnown ? git('rev-list', `${base}..HEAD`).split('\n').filter(Boolean) : []);
  // Read anew at each call: the branch grows. The oldest commit that has no parent is the root, read from there.
  const touches = ['log', '--topo-order', '--reverse', '--no-renames', '--name-only', '--format=%x1e%H'];
  const history: CommitTouch[] = found.length === 0 ? [] : (tried(...touches, `${found[0][0]}^..HEAD`) ?? git(...touches, 'HEAD'))
    .split('\x1e').map((entry) => entry.split('\n').filter(Boolean)).filter((rows) => rows.length > 0).map(([sha, ...files]) => ({ sha, files }));

  const unread = found.map(([sha]) => sha).filter((sha) => !read.has(`${feature} ${sha}`));
  const changed = readChanges(unread, cwd);
  const testsOf = (sha: string) => [...(changed.get(sha)?.files.keys() ?? [])].filter((f) => layout.isTestFile(f));
  const texts = textsAt(unread.flatMap((sha) => testsOf(sha).flatMap((file) => [`${sha}^:${file}`, `${sha}:${file}`])), cwd);

  const list = found.map(([sha, subject, body]): Read => {
    const key = `${feature} ${sha}`;
    let commit = read.get(key);
    if (!commit) {
      const pieces = [...new Set([...`${subject}\n${body}`.matchAll(names)].map((m) => m[1]))];
      const { files, hunks: changes } = changed.get(sha)!;
      const came: Read['came'] = [];
      const gone: Read['gone'] = [];
      const removals: NonNullable<PieceCommit['removals']> = [];
      const introducedTests: NonNullable<PieceCommit['introducedTests']> = [];
      const planned: PieceCommit['planned'] = [];
      const edited: NonNullable<PieceCommit['edited']> = [];
      const rewritten: string[] = [];
      for (const file of testsOf(sha)) {
        const before = texts.get(`${sha}^:${file}`) ?? '';
        const afterText = texts.get(`${sha}:${file}`) ?? '';
        const did = testChanges(feature, file, before, afterText, titles);
        if (did.came.length) {
          const written = titles.read(file, afterText).tests.filter((t) => !t.planned);
          for (const title of did.came) if (written.filter((t) => t.title === title).length === 1) introducedTests.push({ file, title });
        }
        // VS Code selects the right side. Project the old declaration into its own hunk,
        // never the first edit of the file or a guessed replacement test.
        if (did.gone.length) {
          const tests = titles.read(file, before).tests.filter((t) => !t.planned);
          for (const title of did.gone) {
            const matches = tests.filter((t) => t.title === title);
            const oldLine = matches.length === 1 ? matches[0].line : undefined;
            const hunk = oldLine && changes.get(file)?.find((h) => oldLine >= h.old && oldLine < h.old + h.count);
            const line = hunk && oldLine ? hunk.start + Math.min(oldLine - hunk.old, Math.max(0, hunk.added - 1)) : undefined;
            removals.push({ file, title, oldLine, line });
          }
        }
        came.push(...did.came.map((title) => ({ file, title })));
        gone.push(...did.gone.map((title) => ({ file, title })));
        planned.push(...did.planned.map((p) => ({ file, ...p })));
        edited.push(...did.edited);
        rewritten.push(...did.rewritten);
      }
      commit = { feature, sha, subject, pieces, files: [...files.values()], planned, rewritten, came, gone, edited, removals, introducedTests, ...(IN_PERSON.test(body) ? { inPerson: true } : {}) };
      read.set(key, commit);
    }
    return commit;
  });

  // What the lot comes to, a test file at a time, from the approved code to the file as it stands; each title
  // found goes to the last commit made since the approval that moved it, else to the last that touched the file.
  const since = list.filter((c) => after.has(c.sha));
  const untagged = new Map<string, PieceCommit['untagged']>();
  const deleted = new Map<string, PieceCommit['deleted']>();
  const moved = [...new Set(since.flatMap((c) => c.files.map((f) => f.file)).filter((f) => layout.isTestFile(f)))];
  const approved = textsAt(moved.map((file) => `${base}:${file}`), cwd);
  for (const file of moved) {
    const now = existsSync(join(cwd, file)) ? readFileSync(join(cwd, file), 'utf8') : '';
    const lot = testChanges(feature, file, approved.get(`${base}:${file}`) ?? '', now, titles);
    const give = (to: Map<string, Array<{ file: string; title: string }>>, title: string, did: (c: Read) => Array<{ file: string; title: string }>) => {
      const touched = since.filter((c) => c.files.some((f) => f.file === file));
      const by = [...touched].reverse().find((c) => did(c).some((t) => t.file === file && t.title === title)) ?? touched[touched.length - 1];
      to.set(by.sha, [...(to.get(by.sha) ?? []), { file, title }]);
    };
    for (const title of lot.untagged) give(untagged, title, (c) => c.came);
    for (const title of lot.deleted) give(deleted, title, (c) => c.gone);
  }
  return {
    list: list.map(({ came: _came, gone: _gone, feature: _feature, ...rest }): PieceCommit => ({ ...rest, sinceApproval: after.has(rest.sha), untagged: untagged.get(rest.sha) ?? [], deleted: deleted.get(rest.sha) ?? [] })),
    baseKnown,
    history,
  };
}

/** A file's text as `commit` held it; null where it held no such file, and where git cannot read that commit. */
export function textAt(commit: string, file: string, cwd: string): string | null {
  try {
    return execFileSync('git', ['show', `${commit}:${file}`], { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

/** Git's own log of `HEAD`, which moves at each commit, checkout and merge: what tells that the history a page or
 *  the map was read from is another. A linked worktree has its own, outside its folder. Null where git keeps none. */
export function headLog(cwd: string): string | null {
  try {
    const log = resolve(cwd, execFileSync('git', ['rev-parse', '--git-path', 'logs/HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim());
    return existsSync(log) ? log : null;
  } catch {
    return null;
  }
}

/**
 * The commit a plan was written on: the parent of the oldest commit of `HEAD`'s history that added `planFile`,
 * and `HEAD` while no commit holds the file yet. A file's difference from it to the working tree is everything
 * the feature did to the file, its planned marks included, and nothing of the other work main does not hold yet.
 * Null where the plan came with the root commit, and where git cannot tell.
 */
export function commitBeforePlan(planFile: string, cwd: string): string | null {
  const git = (...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    const added = git('log', '--diff-filter=A', '--format=%H', '--', planFile).split('\n').filter(Boolean);
    return git('rev-parse', '--verify', '--quiet', added.length ? `${added[added.length - 1]}^` : 'HEAD');
  } catch {
    return null;
  }
}

/** A file's difference from the commit of an approval to the working tree; null where git cannot read that commit. */
export type HunkReader = (file: string) => Hunk[] | null;

/**
 * A reader of a file's difference from `base`, the commit of an approval, to the working tree, a stretch at a
 * time (`Hunk`): what the lot check reads a place and a change into. Null where git cannot read `base`.
 *
 * A reader is made for one render and reads each file once in it, however many places ask. It is never kept
 * between two renders: the working tree moves, and an old difference laid over the functions as they now stand
 * puts a change in a function it never touched.
 */
export function hunkReader(base: string, cwd: string): HunkReader {
  const read = new Map<string, Hunk[] | null>();
  return (file) => {
    if (read.has(file)) return read.get(file)!;
    let hunks: Hunk[] | null = null;
    try {
      const diff = execFileSync('git', ['diff', '--unified=0', '--no-renames', base, '--', file], { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
      hunks = [];
      for (const row of diff.split('\n')) {
        const head = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(row);
        const last = hunks[hunks.length - 1];
        if (head) {
          const [oldAt, oldN, nowAt, nowN] = [Number(head[1]), Number(head[2] ?? 1), Number(head[3]), Number(head[4] ?? 1)];
          hunks.push({ was: oldN ? [oldAt, oldAt + oldN - 1] : null, now: nowN ? [nowAt, nowAt + nowN - 1] : null, at: { old: oldAt, now: nowAt }, removed: [], added: [] });
        } else if (last && row.startsWith('-') && !row.startsWith('---')) last.removed.push(row.slice(1));
        else if (last && row.startsWith('+') && !row.startsWith('+++')) last.added.push(row.slice(1));
      }
    } catch { hunks = null; }
    read.set(file, hunks);
    return hunks;
  };
}

/** The commits that changed the lines `from` to `to` of `file`, oldest first, among those from `since` on. Null
 *  when the working tree's file is not `HEAD`'s, since the lines asked about are then other lines, and where git
 *  cannot tell. */
export type LineTracer = (file: string, from: number, to: number, since: string) => string[] | null;

/** The traces on disk, by the commit they start from and the file: each file's, as of one state of its history. */
type KeptTraces = Record<string, { state: string; lines: Record<string, string[]> }>;

/**
 * A reader of what `git log -L` traces back from a file's lines as `HEAD` holds them.
 *
 * A trace walks the branch, some 300 ms a function, and gives the same answer until the file's history moves:
 * each is kept in `keptIn` with the state it was read at, the file's text in `HEAD` and the commits from `since`
 * on that changed it. A commit to another file leaves it standing; a commit to this one drops the file's traces.
 *
 * Like a `hunkReader`, a tracer is made for one render: it asks git once which files are edited and what the
 * branch holds, and both move between two renders.
 */
export function lineTracer(cwd: string, keptIn: string): LineTracer {
  const git = (...args: string[]) => execFileSync('git', ['-c', 'core.quotePath=false', ...args], { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  const once = <T>(make: () => T) => { let made: { value: T } | null = null; return () => (made ??= { value: make() }).value; };
  const edited = once(() => new Set(git('diff', '--name-only', '--no-renames', 'HEAD').split('\n')));
  const blobs = once(() => new Map(git('ls-tree', '-r', 'HEAD').split('\n').filter(Boolean).map((row): [string, string] => {
    const [about, file] = row.split('\t');
    return [file, about.split(' ')[2]];
  })));
  // By starting commit, then by file: the commits that changed it, a merge that changed it by itself (`-c`) too.
  const touched = new Map<string, Map<string, string[]>>();
  const commitsOn = (file: string, since: string) => {
    if (!touched.has(since)) {
      const by = new Map<string, string[]>();
      for (const entry of git('log', '-c', '--no-renames', '--name-only', '--format=%x1e%H', `${since}^..HEAD`).split('\x1e').slice(1)) {
        const [sha, ...files] = entry.split('\n').filter(Boolean);
        for (const f of files) by.set(f, [...(by.get(f) ?? []), sha]);
      }
      touched.set(since, by);
    }
    return touched.get(since)!.get(file) ?? [];
  };
  const kept = once((): KeptTraces => { try { return JSON.parse(readFileSync(keptIn, 'utf8')) as KeptTraces; } catch { return {}; } });

  return (file, from, to, since) => {
    try {
      if (edited().has(file)) return null;
      const state = createHash('sha1').update([blobs().get(file) ?? '', ...commitsOn(file, since).sort()].join('\n')).digest('hex');
      const key = `${since} ${file}`;
      const known = kept()[key];
      const lines = known?.state === state ? known.lines : {};
      const at = `${from}-${to}`;
      if (!lines[at]) {
        lines[at] = git('log', '--format=%x1e%H', `-L${from},${to}:${file}`, `${since}^..HEAD`).split('\x1e').slice(1).map((entry) => entry.slice(0, 40)).reverse();
        kept()[key] = { state, lines };
        // Written beside, then moved into place: another process may be reading it.
        mkdirSync(dirname(keptIn), { recursive: true });
        writeFileSync(`${keptIn}.${process.pid}`, JSON.stringify(kept()));
        renameSync(`${keptIn}.${process.pid}`, keptIn);
      }
      return [...lines[at]];
    } catch {
      return null;
    }
  };
}
