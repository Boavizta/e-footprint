/**
 * dev.ts — `npm run comprehension`: the narrative page kept live.
 *
 * One command, two processes of this file, and the tests' watcher:
 *  - **the app** (`app`) serves and watches, and does nothing that holds it: a static server over `specs/` on a
 *    free port, whose own address lists every generated page and is said again at each render, and which
 *    reloads the open pages when they were re-rendered (`serve.ts`). It also takes the reviewer's answers from
 *    a plan's pages: `POST /__feedback` writes one to `specs/features/<feature>/plan-feedback.json` and renders
 *    nothing, `POST /__approve` approves the plan once every item is approved, and re-renders. Its watchers
 *    ask for a render: one on the stories folder (under the project's cache), when a test file's stories land
 *    (debounced, since one run writes one file per test file), and one on what a plan is read from — the
 *    feature folders, the test files, `src/`, and git's log of `HEAD` — so an edit of `plan.md`, of a unit
 *    title or of a `@planned` comment shows without a test run, and a commit that delivers a piece shows under it;
 *  - **the renders** (`renders`), which the app starts as a second process of this file. A render reads the
 *    whole source and takes seconds, during which its process answers nothing: in the app's own, no page would
 *    open meanwhile. A page asked for during a render is served as the last one left it, and loads again when
 *    this one ends. The renders hold the source reader, so the approval of a plan, which reads the source, is
 *    theirs too;
 *  - the tests' watch command on every test file that declares a narrative (found in the source,
 *    `SourceReader.narrativeTestFiles`), so every save of a narrated file or of a test re-runs it and the
 *    collector rewrites its stories.
 *
 * Both processes hold the renderer as it was when they started: once one of the renderer's own sources is saved,
 * the app asks for no render and says so on every page, until it is started again.
 *
 * Ctrl-C stops all three.
 */
import { fork, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, watch } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FEATURES, PAGES, ROOT, STORIES_DIR, config } from './config';
import { openSource, toolSources } from './project-stack';
import { approveFromPage, generatedPages, planDbDiffs, readFeedback, readPlanSources, render, renderIndexPage, reproductionFiles, saveFeedback, SCANNED } from './render';
import { OUTDATED_NOTE, pagesServer } from './serve';

/** What the app asks of the renders. An approval carries a number its answer says again. */
type Asked = { kind: 'render'; reason: string } | { kind: 'approve'; id: number; feature: string };

/** What the renders say to the app. `ready` comes once, first, with the test files to keep running. */
type Said =
  | { kind: 'ready'; tests: string[] }
  | { kind: 'rendered'; reason: string; stories: number; pages: number }
  /** `stale`: a story older than the source, which its test's run in progress replaces. */
  | { kind: 'failed'; reason: string; stale: boolean; error: string }
  | { kind: 'approved'; id: number; said: string }
  | { kind: 'refused'; id: number; why: string };

/** The argument that makes a process of this file the renders. */
const RENDERS = '--renders';

/**
 * Keeps the renders to one at a time, and to one waiting: `start` is called for a reason when none runs, and a
 * reason asked for during a run waits for `done`, the last one asked replacing those before it. Ten saves during
 * one render are one render more, of the source as the last save left it.
 */
export function oneAtATime(start: (reason: string) => void): { ask(reason: string): void; done(): void } {
  let running = false;
  let waiting: string | null = null;
  const ask = (reason: string) => {
    if (running) {
      waiting = reason;
      return;
    }
    running = true;
    start(reason);
  };
  const done = () => {
    running = false;
    if (waiting === null) return;
    const reason = waiting;
    waiting = null;
    ask(reason);
  };
  return { ask, done };
}

/** The renders: the process that holds the source reader, and answers what the app asks, one thing at a time. */
function renders(): void {
  const say = (said: Said) => { process.send!(said); };
  // The source reader is kept between renders: `fresh()` re-reads only what changed, so a re-render after one
  // save does not read the whole source again. The first render takes the reader as the start opened it.
  let source = openSource();
  let opened = true;

  async function rendered(reason: string): Promise<Said> {
    try {
      if (!opened) source = source.fresh();
      opened = false;
      // The database diff of a plan's proposed migration is drawn once per SQL text, so a re-render pays nothing for it.
      const sources = readPlanSources();
      const { stories, pages } = render(source, await planDbDiffs(sources), sources);
      return { kind: 'rendered', reason, stories, pages: pages.length };
    } catch (err) {
      const stale = err instanceof Error && err.message.includes('older than the source');
      return { kind: 'failed', reason, stale, error: err instanceof Error ? err.stack ?? err.message : String(err) };
    }
  }

  function approved(id: number, feature: string): Said {
    try {
      return { kind: 'approved', id, said: `${approveFromPage(feature, source).file} written` };
    } catch (err) {
      return { kind: 'refused', id, why: err instanceof Error ? err.message : String(err) };
    }
  }

  // What is asked during a render waits for its end: an approval reads the source the render reads.
  let last = Promise.resolve();
  process.on('message', (asked: Asked) => {
    last = last.then(async () => say(asked.kind === 'render' ? await rendered(asked.reason) : approved(asked.id, asked.feature)));
  });
  // The app says when to stop, by ending: a Ctrl-C reaches both processes, and the app is the one that answers it.
  process.on('SIGINT', () => {});
  process.on('disconnect', () => process.exit(0));

  // The test files to keep running: every one that declares a narrative, found in the source, and every one that
  // holds a reproduction of a plan and that `commands.tests` runs, whose page shows what it sees now. A reproduction
  // another command runs (`commands.testsUnder`) is not run at each save: its page shows what the last render's run
  // of it saw.
  say({ kind: 'ready', tests: [...new Set([...source.narrativeTestFiles(), ...reproductionFiles(readPlanSources()).filter((r) => r.command === config.commands.tests).map((r) => r.file)])] });
}

/** The app: the server, the watchers, the tests' watcher, and the renders it starts and asks. */
function app(): void {
  const SERVE_ROOT = join(ROOT, config.docs);

  // The two processes hold the renderer as it was when they started. Once one of its sources is edited, a render
  // would overwrite the pages with what the old code draws: the app asks for none and says so, on the terminal
  // and on every page it serves, until it is started again.
  const STARTED = Date.now();
  const RENDERER = toolSources().map((f) => join(ROOT, f));
  const outdated = () => RENDERER.some((f) => existsSync(f) && statSync(f).mtimeMs > STARTED);
  let warned = false;

  /** The address of the pages' list, once the server listens. */
  let base = '';
  let stopping = false;

  // The same file, run as this one was: the options that let Node read TypeScript are passed on.
  const renderer = fork(fileURLToPath(import.meta.url), [RENDERS], { cwd: ROOT });
  // Nothing is sent before the renders say they are ready: a message that arrives before they listen is lost.
  let early: Asked[] | null = [];
  const ask = (asked: Asked) => {
    if (early) early.push(asked);
    else renderer.send(asked);
  };
  const queue = oneAtATime((reason) => ask({ kind: 'render', reason }));
  /** The approvals asked and not answered yet, by their number. */
  const approvals = new Map<number, { resolve(said: string): void; reject(why: Error): void }>();
  let asked = 0;

  function rerender(reason: string): void {
    if (outdated()) {
      if (!warned) console.error(`[comprehension] ${OUTDATED_NOTE}`);
      warned = true;
      reload();
      return;
    }
    queue.ask(reason);
  }

  const { server, reload } = pagesServer({
    root: SERVE_ROOT,
    // The page at the server's own address: the index the render writes, its paths from the served folder.
    index: () => renderIndexPage(generatedPages(SERVE_ROOT), '/'),
    outdated,
    answers: readFeedback,
    save: (answer) => saveFeedback(answer.feature, answer),
    approve: (feature) => new Promise((resolve, reject) => {
      asked += 1;
      approvals.set(asked, { resolve, reject });
      ask({ kind: 'approve', id: asked, feature });
    }),
    rerender,
  });

  /** Starts the watch command of the configuration on the test files: one that keeps running with no TTY, or the
   *  app would stop at once. */
  let tests: ReturnType<typeof spawn> | null = null;
  function watchTests(files: string[]): void {
    const [watcher, ...watcherArgs] = config.commands.watch;
    tests = spawn(watcher, [...watcherArgs, ...files], { cwd: ROOT, stdio: 'inherit' });
    tests.on('exit', (code) => {
      console.log(`[comprehension] the tests' watcher exited (${code ?? 'signal'}); stopping`);
      stop(code ?? 0);
    });
  }

  function stop(code: number): never {
    stopping = true;
    renderer.kill();
    server.close();
    process.exit(code);
  }

  renderer.on('message', (said: Said) => {
    switch (said.kind) {
      case 'ready':
        for (const waited of early ?? []) renderer.send(waited);
        early = null;
        watchTests(said.tests);
        return;
      case 'rendered':
        // The address is said again at each render: the tests' watcher redraws the terminal under its own lines,
        // and what this process printed while it ran can be erased with them.
        console.log(`[comprehension] rendered ${said.stories} stories → ${said.pages} pages (${said.reason})${base ? ` · ${base}` : ''}`);
        reload();
        queue.done();
        return;
      case 'failed':
        // A source file saved a moment ago: its tests are re-running, and their stories bring the next render.
        if (said.stale) console.log(`[comprehension] not rendered yet (${said.reason}): the narrative tests are re-running`);
        else console.error(`[comprehension] render failed: ${said.error}`);
        queue.done();
        return;
      case 'approved':
      case 'refused': {
        const approval = approvals.get(said.id);
        if (!approval) throw new Error(`[comprehension] the renders answered the approval ${said.id}, which nobody asked`);
        approvals.delete(said.id);
        if (said.kind === 'approved') approval.resolve(said.said);
        else approval.reject(new Error(said.why));
        return;
      }
      default:
        throw new Error(`[comprehension] the renders said what the app does not know: ${JSON.stringify(said satisfies never)}`);
    }
  });
  renderer.on('exit', (code, signal) => {
    if (stopping) return;
    console.error(`[comprehension] the renders stopped (${code ?? signal}); stopping`);
    tests?.kill('SIGINT');
    stop(1);
  });

  mkdirSync(STORIES_DIR, { recursive: true });
  rerender('start');

  let pending: NodeJS.Timeout | null = null;
  const soon = (reason: string) => {
    if (pending) clearTimeout(pending);
    pending = setTimeout(() => rerender(reason), 400);
  };
  watch(STORIES_DIR, { recursive: true }, () => soon('stories changed'));
  // What a plan is read from beside the stories: its markdown, its approval and its proposed migration; the test
  // files, for a title to write and a comment on a test; the source, for a `@planned` comment. The reviewer's
  // answers are not watched: a page is served with them, and no render draws them.
  const PLAN_INPUTS: Array<[folder: string, reads: RegExp]> = [
    [FEATURES, /(?:^|\/)(?:plan\.md|spec\.md|plan\.approved\.json|[^/]+\.sql)$/],
    ...[...config.tests.roots, ...config.source.app].map((folder): [string, RegExp] => [folder.replace(/\/$/, ''), SCANNED]),
  ];
  for (const [folder, reads] of PLAN_INPUTS) {
    watch(join(ROOT, folder), { recursive: true }, (_event, file) => {
      if (file && reads.test(file.toString())) soon(`${folder}/${file.toString()} changed`);
    });
  }

  // A commit moves no file the watchers above see, and a piece lists its commits: git's own log of `HEAD` says one
  // was made. A checkout with no such file (a linked worktree keeps it elsewhere) renders at the next save.
  const HEAD_LOG = join(ROOT, '.git/logs/HEAD');
  if (existsSync(HEAD_LOG)) watch(HEAD_LOG, () => soon('a commit'));

  server.listen(0, '127.0.0.1', () => {
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    base = `http://127.0.0.1:${port}/`;
    console.log(`[comprehension] every page: ${base}`);
    // A plan's two pages, where the reviewer answers: the design, then the delivery and what moved since the approval.
    const plans = join(ROOT, PAGES, 'plans');
    for (const f of existsSync(plans) ? readdirSync(plans).filter((x) => x.endsWith('.html')).sort() : []) {
      console.log(`[comprehension] ${f.endsWith('-delivery.html') ? 'delivery' : 'plan'}: http://127.0.0.1:${port}/${relative(SERVE_ROOT, join(plans, f))}`);
    }
  });

  // The tests' watcher ends on it, and the app with the watcher; with no watcher yet, the app ends here.
  process.on('SIGINT', () => {
    stopping = true;
    if (tests) tests.kill('SIGINT');
    else stop(130);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes(RENDERS)) renders();
  else app();
}
