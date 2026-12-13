/**
 * The local app's server (`dev.ts` starts it): the generated pages, the stream that keeps the open ones current,
 * and the reviewer's answers.
 *
 * **Nothing here holds the process.** A page asked for while the server is busy does not open, so what takes
 * seconds is asked of the app and answered later: a render (`rerender`), and the approval of a plan (`approve`),
 * which reads the source.
 *
 * **Saving an answer renders nothing.** A render takes seconds, and an answer changes no page:
 * it is data each page is served with (`review-answers.ts`). The open pages are told of it on the stream and
 * draw it themselves. A page whose stream opens is first sent the answers saved by then: one saved between
 * the page's load and its stream would otherwise not show on it. Approving the plan does render: it rewrites
 * `plan.md` and the approval.
 *
 * **A run is asked for and not awaited.** The list of pages offers two (`renderIndexPage`): of the journeys while
 * a spec page is missing (`runJourneys`), and of the test files the narratives and the plans' reproductions are
 * read from (`runTests`). The request starts the run and is sent back to the list, which loads again when the
 * run ended and its pages are drawn.
 *
 * **Only a page in view holds a stream.** A browser opens six connections at most to one address, over all its
 * tabs: with one a tab, six open pages would leave none for an answer, which would wait unsent. A page names
 * the version of the pages it was loaded at when it opens its stream, and is told to load again when they were
 * re-rendered since.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize } from 'node:path';
import type { PlanFeedback } from './plan';
import { ANSWER_EVENT, withCurrentAnswers, type SentAnswer } from './review-answers';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

/** A page's stream: opened while the page is in view, closed while it is not. */
const streamSnippet = (version: number) => `<script>(function () {
  var review = document.getElementById('review-answers'), stream = null;
  function follow() {
    if (document.hidden) {
      if (stream) stream.close();
      stream = null;
    } else if (!stream) {
      stream = new EventSource('/__reload?version=${version}' + (review ? '&feature=' + review.dataset.feature : ''));
      stream.onmessage = function () { location.reload(); };
      stream.addEventListener('${ANSWER_EVENT}', function (ev) { document.dispatchEvent(new CustomEvent('${ANSWER_EVENT}', { detail: JSON.parse(ev.data) })); });
    }
  }
  document.addEventListener('visibilitychange', follow);
  follow();
})();</script>`;

const RELOAD = 'data: reload\n\n';

export const OUTDATED_NOTE = 'This app is older than its renderer: the pages it serves may be out of date. Stop it (Ctrl-C) and run `npm run comprehension` again.';
const OUTDATED_BANNER = `<div style="position:sticky;top:0;z-index:9;background:#b91c1c;color:#fff;font:600 14px/1.5 system-ui,sans-serif;padding:.4rem .8rem">${OUTDATED_NOTE.replace(/`([^`]+)`/g, '<code>$1</code>')}</div>`;

/** What the server asks of the app around it. */
export interface PagesApp {
  /** The folder it serves. */
  root: string;
  /** The page at its own address. */
  index(): string;
  /** Whether a source of the renderer was edited since the app started. */
  outdated(): boolean;
  answers(feature: string): PlanFeedback;
  /** Throws, saying why, on an answer it refuses. */
  save(answer: SentAnswer): void;
  /** Approves the plan and says what it wrote; rejects, saying why, when it refuses. */
  approve(feature: string): Promise<string>;
  /** Asks for a render, and does not wait for it. */
  rerender(reason: string): void;
  /** Starts a run of the journeys unless one is under way, and does not wait for it. */
  runJourneys(): void;
  /** Starts a run of the narrative tests and the reproductions unless one is under way, and does not wait for it. */
  runTests(): void;
}

/** The server, not listening yet, and what tells every open page to load again. */
export function pagesServer(app: PagesApp): { server: Server; reload(): void } {
  const clients = new Set<ServerResponse>();
  /** Of the pages: one more each time the open ones are told to load again. */
  let version = 0;
  const answerEvent = (answer: object) => `event: ${ANSWER_EVENT}\ndata: ${JSON.stringify(answer)}\n\n`;
  const tell = (event: string) => { for (const c of clients) c.write(event); };
  const page = (html: string) => {
    const current = withCurrentAnswers(html, app.answers).replace('</body>', () => `${streamSnippet(version)}</body>`);
    return app.outdated() ? current.replace(/<body[^>]*>/, (tag) => `${tag}${OUTDATED_BANNER}`) : current;
  };

  /** One request of a page that answers; what it says back. */
  async function answered(path: string, body: string): Promise<string> {
    if (app.outdated()) throw new Error(OUTDATED_NOTE);
    const sent = JSON.parse(body) as SentAnswer;
    if (path === '/__approve') return app.approve(sent.feature);
    app.save(sent);
    return 'saved';
  }

  function handle(req: IncomingMessage, res: ServerResponse): void {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/__reload') {
      const feature = url.searchParams.get('feature');
      const saved = feature !== null && /^[a-z0-9-]+$/.test(feature) ? Object.entries(app.answers(feature)) : [];
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write(url.searchParams.get('version') === String(version) ? '\n' : RELOAD);
      for (const [key, answer] of saved) res.write(answerEvent({ ...answer, feature, key }));
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (req.method === 'POST' && (url.pathname === '/__feedback' || url.pathname === '/__approve' || url.pathname === '/__journeys' || url.pathname === '/__tests')) {
      // Only a page this server served may answer: the browser names the page's origin.
      if (req.headers.origin !== `http://${req.headers.host}`) {
        res.writeHead(403).end('answers come from a page of this server');
        return;
      }
      if (url.pathname === '/__journeys' || url.pathname === '/__tests') {
        // A run and the drawing of the journeys' pages are processes of their own: an app older than its renderer
        // starts them too. The stories a test run writes then wait for the app that renders them.
        if (url.pathname === '/__journeys') app.runJourneys();
        else app.runTests();
        // Back to the list, which says the run is under way.
        res.writeHead(303, { Location: '/' }).end();
        return;
      }
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        answered(url.pathname, body).then((said) => {
          res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end(said);
          if (url.pathname === '/__approve') app.rerender('plan approved');
          else tell(answerEvent(JSON.parse(body) as SentAnswer));
        }, (err: unknown) => {
          res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }).end(err instanceof Error ? err.message : String(err));
        });
      });
      return;
    }
    if (url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' }).end(page(app.index()));
      return;
    }
    const file = normalize(join(app.root, decodeURIComponent(url.pathname)));
    if (!file.startsWith(app.root) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404).end('not found');
      return;
    }
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    const content = type.startsWith('text/html') ? page(readFileSync(file, 'utf8')) : readFileSync(file);
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(content);
  }

  const server = createServer((req, res) => {
    // A request that fails, on an answers file that does not parse for one, is said to its page and does not
    // stop the app.
    try {
      handle(req, res);
    } catch (err) {
      console.error(`[comprehension] ${req.url ?? ''} failed:`, err);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(err instanceof Error ? err.message : String(err));
    }
  });

  const reload = () => {
    version += 1;
    tell(RELOAD);
  };
  return { server, reload };
}
