// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ROOT, config } from '../config';
import type { PlanFeedback } from '../plan';
import { reviewHtml } from '../review-answers';
import { oneAtATime, staleRuns } from '../dev';
import { INDEX_PAGE, renderIndexPage } from '../render';
import { OUTDATED_NOTE, pagesServer, type PagesApp } from '../serve';

// The local app's server over a temporary folder, its render and its answers file in memory; then what keeps
// the app's renders to one at a time.

const ANSWER = { feature: 'gift-cards', key: '0a1b2c3d', unit: '#cut', what: 'The cap is two', verdict: 'approved', note: '' };

let root: string;
let base: string;
let answers: PlanFeedback;
let app: PagesApp;
let served: ReturnType<typeof pagesServer>;

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'pages-'));
  answers = {};
  // The page as its last render left it: with no answer.
  writeFileSync(join(root, 'plan.html'), `<html><body>${reviewHtml('gift-cards', {})}</body></html>`);
  app = {
    root,
    index: () => '<html><body></body></html>',
    outdated: () => false,
    answers: () => answers,
    save: ({ key, unit, what, verdict, note }) => {
      if (verdict === 'refused' && !note) throw new Error('say what should change');
      answers = { ...answers, [key]: { unit, what, verdict: verdict as 'approved' | 'refused', note, at: '' } };
    },
    approve: vi.fn(async () => 'plan.approved.json written'),
    rerender: vi.fn(),
    runJourneys: vi.fn(),
    runTests: vi.fn(),
  };
  served = pagesServer(app);
  await new Promise<void>((listening) => { served.server.listen(0, '127.0.0.1', listening); });
  base = `http://127.0.0.1:${(served.server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  served.server.closeAllConnections();
  await new Promise((closed) => { served.server.close(closed); });
  rmSync(root, { recursive: true });
});

const send = (path: string, body: object, origin = base) => fetch(`${base}${path}`, { method: 'POST', headers: { origin }, body: JSON.stringify(body) });

const answersOnPage = async () => {
  const html = await (await fetch(`${base}/plan.html`)).text();
  return JSON.parse(/id="review-answers"[^>]*>([^<]*)</.exec(html)![1]) as PlanFeedback;
};

/** A page's stream, and a read of it up to what contains `text`. */
async function stream(feature: string, version = 0) {
  const res = await fetch(`${base}/__reload?version=${version}&feature=${feature}`);
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let said = '';
  return async (text: string) => {
    while (!said.includes(text)) {
      const { value, done } = await reader.read();
      if (done) throw new Error(`the stream ended before "${text}", having said ${JSON.stringify(said)}`);
      said += value;
    }
    return said;
  };
}

it('saves an answer without a render or a reload: the page is served with it, and the open pages are told of it', async () => {
  const until = await stream('gift-cards');

  const res = await send('/__feedback', ANSWER);

  expect({ status: res.status, said: await res.text() }).toEqual({ status: 200, said: 'saved' });
  expect(await answersOnPage()).toMatchObject({ [ANSWER.key]: { verdict: 'approved' } });
  const said = await until(ANSWER.key);
  expect(said).toContain('event: review-answer\n');
  expect(said).not.toContain('data: reload');
  expect(app.rerender).not.toHaveBeenCalled();
});

it('sends the answers saved by then to a page whose stream opens after its load', async () => {
  expect(await answersOnPage()).toEqual({});
  await send('/__feedback', ANSWER);

  expect(await (await stream('gift-cards'))(ANSWER.key)).toContain('"verdict":"approved"');
});

it('renders once the plan is approved, and reloads the open pages when told to', async () => {
  const until = await stream('gift-cards');

  expect(await (await send('/__approve', { feature: 'gift-cards' })).text()).toBe('plan.approved.json written');
  expect(app.approve).toHaveBeenCalledWith('gift-cards');
  expect(app.rerender).toHaveBeenCalledWith('plan approved');

  served.reload();
  expect(await until('data: reload')).toContain('data: reload\n\n');
});

/** The page as the server serves it now, run as a browser runs its stream: in view or not, with the addresses of
 *  the streams it holds open. */
async function pageInView(hidden: boolean) {
  const html = await (await fetch(`${base}/plan.html`)).text();
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('EventSource'))!;
  const open: string[] = [];
  let changed = () => {};
  const document = {
    hidden,
    getElementById: () => ({ dataset: { feature: 'gift-cards' } }),
    addEventListener: (event: string, handler: () => void) => { if (event === 'visibilitychange') changed = handler; },
  };
  class EventSource {
    constructor(private url: string) { open.push(url); }
    addEventListener() {}
    close() { open.splice(open.indexOf(this.url), 1); }
  }
  runInNewContext(script, { document, EventSource });
  return { open, show: (inView: boolean) => { document.hidden = !inView; changed(); } };
}

it('holds a stream for a page in view only, so that open tabs do not use up the connections of the browser', async () => {
  const background = await pageInView(true);
  expect(background.open).toEqual([]);

  const { open, show } = await pageInView(false);
  expect(open).toHaveLength(1);
  show(true);
  expect(open).toHaveLength(1);
  show(false);
  expect(open).toEqual([]);
  show(true);
  expect(open).toHaveLength(1);
});

it('reloads a page back in view when the pages were re-rendered since it was loaded, and once only', async () => {
  const { open: [url] } = await pageInView(false);
  const firstOf = async (address: string) => new TextDecoder().decode((await (await fetch(`${base}${address}`)).body!.getReader().read()).value);
  expect(await firstOf(url)).toBe('\n');

  served.reload();
  expect(await firstOf(url)).toContain('data: reload\n\n');
  // Loaded again, it names the version it was served at.
  expect(await firstOf((await pageInView(false)).open[0])).toBe('\n');
});

it('refuses an answer with its reason, and saves nothing', async () => {
  const refused = await send('/__feedback', { ...ANSWER, verdict: 'refused' });
  expect({ status: refused.status, said: await refused.text() }).toEqual({ status: 400, said: 'say what should change' });

  expect((await send('/__feedback', ANSWER, 'http://elsewhere.example')).status).toBe(403);

  app.outdated = () => true;
  expect(await (await send('/__feedback', ANSWER)).text()).toBe(OUTDATED_NOTE);

  expect(answers).toEqual({});
});

it('says why a page fails, and goes on serving', async () => {
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
  const read = app.answers;
  app.answers = () => { throw new Error('the answers file does not parse'); };
  const failed = await fetch(`${base}/plan.html`);
  expect({ status: failed.status, said: await failed.text() }).toEqual({ status: 500, said: 'the answers file does not parse' });
  logged.mockRestore();

  app.answers = read;
  expect((await fetch(`${base}/plan.html`)).status).toBe(200);
});

it('renders once more for all that was saved during a render, with the last reason', () => {
  const started: string[] = [];
  const renders = oneAtATime((reason) => started.push(reason));

  renders.ask('start');
  renders.ask('a save');
  renders.ask('another save');
  expect(started).toEqual(['start']);

  renders.done();
  expect(started).toEqual(['start', 'another save']);

  renders.done();
  renders.ask('a commit');
  expect(started).toEqual(['start', 'another save', 'a commit']);
});

it('runs a stale test file a tool runs, a batch at a time, and once until a save', () => {
  const runs = staleRuns((file) => !file.startsWith('tests/e2e/'));
  const stale = ['tests/e2e/test_browser.py', 'tests/test_a.py', 'tests/test_narrative.py'];
  expect(runs.sort(stale)).toEqual({ awaited: [], again: ['tests/test_a.py', 'tests/test_narrative.py'], left: ['tests/e2e/test_browser.py'] });

  // Its run changes the stories, which asks for a render: the file is waited for, and so is one stale since.
  const ended = runs.start(['tests/test_a.py']);
  expect(runs.sort(['tests/test_a.py', 'tests/test_b.py'])).toEqual({ awaited: ['tests/test_a.py', 'tests/test_b.py'], again: [], left: [] });

  ended();
  expect(runs.sort(['tests/test_a.py', 'tests/test_b.py'])).toEqual({ awaited: [], again: ['tests/test_b.py'], left: ['tests/test_a.py'] });

  runs.saved();
  expect(runs.sort(['tests/test_a.py']).again).toEqual(['tests/test_a.py']);
});

it('runs a stale test file again when a save came during its run', () => {
  const runs = staleRuns(() => true);
  const ended = runs.start(['tests/test_a.py']);
  runs.saved();
  ended();
  expect(runs.sort(['tests/test_a.py'])).toEqual({ awaited: [], again: ['tests/test_a.py'], left: [] });
});

it('waits for the approval of a plan, which the app answers later, and says a refusal with its reason', async () => {
  // The app's answer to the approval, handed over once the server has asked for it.
  const asked = new Promise<(said: string) => void>((ask) => { app.approve = () => new Promise((answer) => { ask(answer); }); });
  const sent = send('/__approve', { feature: 'gift-cards' });
  const answer = await asked;
  // The server answers other requests while the approval is read.
  expect((await fetch(`${base}/plan.html`)).status).toBe(200);
  answer('plan.approved.json written');
  expect(await (await sent).text()).toBe('plan.approved.json written');

  app.approve = () => Promise.reject(new Error('2 items are not approved'));
  const refused = await send('/__approve', { feature: 'gift-cards' });
  expect({ status: refused.status, said: await refused.text() }).toEqual({ status: 400, said: '2 items are not approved' });
  expect(app.rerender).toHaveBeenCalledTimes(1);
});

it('starts a journey run asked from the list of pages, and sends the page back to the list', async () => {
  const asked = await fetch(`${base}/__journeys`, { method: 'POST', headers: { origin: base }, redirect: 'manual' });
  expect({ status: asked.status, to: asked.headers.get('location') }).toEqual({ status: 303, to: '/' });
  expect(app.runJourneys).toHaveBeenCalledTimes(1);

  expect((await fetch(`${base}/__journeys`, { method: 'POST', headers: { origin: 'http://elsewhere.example' } })).status).toBe(403);
  expect(app.runJourneys).toHaveBeenCalledTimes(1);
});

it('starts a run of the tests asked from the list of pages, and sends the page back to the list', async () => {
  const asked = await fetch(`${base}/__tests`, { method: 'POST', headers: { origin: base }, redirect: 'manual' });
  expect({ status: asked.status, to: asked.headers.get('location') }).toEqual({ status: 303, to: '/' });
  expect(app.runTests).toHaveBeenCalledTimes(1);
  expect(app.runJourneys).not.toHaveBeenCalled();

  expect((await fetch(`${base}/__tests`, { method: 'POST', headers: { origin: 'http://elsewhere.example' } })).status).toBe(403);
  expect(app.runTests).toHaveBeenCalledTimes(1);
});

it.runIf(config.hub)('links the list of pages to the hub from where the list is read: its own folder, or the server\'s address', () => {
  const page = config.hub!.page;
  expect(renderIndexPage([])).toContain(`href="${relative(dirname(INDEX_PAGE), join(ROOT, page))}"`);
  expect(renderIndexPage([], '/')).toContain(`href="/${relative(join(ROOT, config.docs), join(ROOT, page))}"`);
});

it('offers on the list of pages a run of the tests where a server can make it, and says one is under way', () => {
  // In the page a render writes: no offer, which nothing would answer.
  expect(renderIndexPage([])).not.toContain('/__tests');
  // A project with no narrative yet has nothing to run.
  expect(renderIndexPage([], '/', { features: [] }, { files: 0, run: 'offered' })).not.toContain('/__tests');

  const offered = renderIndexPage([], '/', { features: [] }, { files: 3, run: 'offered', failure: 'exit 1' });
  expect(offered).toContain('saving a file runs none. 3 test files declare a narrative');
  expect(offered).toContain('<form method="post" action="/__tests"><button>Run the narrative tests</button></form>');
  expect(offered).toContain('The last run ended on exit 1');

  const running = renderIndexPage([], '/', { features: [] }, { files: 1, run: 'running', failure: 'exit 1' });
  expect(running).toContain('Running it: this page loads again when the run ends.');
  expect(running).not.toContain('<button');
  expect(running).not.toContain('The last run ended');
});

it('names on the list of pages the specs that wait for a journey run, and offers the run where a server can make it', () => {
  const drawn = [{ kind: 'Specs', pages: [{ href: 'features/gift-cards/spec.html', title: 'Gift cards' }] }];
  expect(renderIndexPage(drawn)).not.toContain('No spec page yet');

  // In the page a render writes: the commands to type, and no button, which nothing would answer.
  const written = renderIndexPage(drawn, '', { features: ['refunds'] });
  expect(written).toContain('No spec page yet for <code>refunds</code>');
  expect(written).toContain('npm run journey:render');
  expect(written).not.toContain('<button');

  // Under a heading of their own when no spec page is drawn yet.
  const offered = renderIndexPage([], '/', { features: ['refunds'], run: 'offered', failure: 'exit 1' });
  expect(offered).toContain('<h2>Specs</h2>');
  expect(offered).toContain('<form method="post" action="/__journeys"><button>');
  expect(offered).toContain('The last run ended on exit 1');

  const running = renderIndexPage([], '/', { features: ['refunds'], run: 'running' });
  expect(running).toContain('this page loads again');
  expect(running).not.toContain('<button');
});
