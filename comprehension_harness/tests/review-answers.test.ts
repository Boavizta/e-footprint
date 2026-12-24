import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import type { PlanFeedback } from '../plan';
import { ANSWER_EVENT, reviewHtml, withCurrentAnswers } from '../review-answers';

const given = (verdict: 'approved' | 'refused', note = ''): PlanFeedback[string] => ({ unit: '#cut', what: 'The cap', verdict, note, at: '' });

describe('the answers a page is served with', () => {
  it('are those of now, and not those of its render', () => {
    const page = `<body>${reviewHtml('gift-cards', { aa: given('approved') })}</body>`;
    expect(withCurrentAnswers(page, (feature) => ({ bb: given('refused', feature) }))).toBe(`<body>${reviewHtml('gift-cards', { bb: given('refused', 'gift-cards') })}</body>`);
    expect(withCurrentAnswers('<body></body>', () => { throw new Error('not read'); })).toBe('<body></body>');
  });

  it('hold whatever a note says', () => {
    const answers = { aa: given('refused', 'close </script> here, and keep $& and $1') };
    const html = withCurrentAnswers(reviewHtml('gift-cards', {}), () => answers);
    expect(html).not.toContain('close </script>');
    expect(JSON.parse(/id="review-answers"[^>]*>([^<]*)</.exec(html)![1])).toEqual(answers);
  });
});

describe('what the page draws of them', () => {
  /** The elements the script reads, of a page with an item per key, and the requests it sent. */
  function open(keys: string[], answers: PlanFeedback = {}, { protocol = 'http:', routine = [] as string[] } = {}) {
    const fold = { open: false };
    const listed = [...keys, ...routine].map((key) => ({ dataset: { answer: key, none: routine.includes(key) ? 'covered' : 'to answer', at: `#edit-${key}`, state: '' }, textContent: '' }));
    const boxes = [...keys, ...routine].map((key) => {
      const button = (act: string) => ({ dataset: { act }, disabled: false, closest() { return this; } });
      const buttons = { approve: button('approve'), open: button('open'), send: button('send') };
      const area = { value: '', focus: vi.fn() };
      const next = { hidden: true, textContent: '', href: '' };
      const parts: Record<string, unknown> = { '.vform': { hidden: true, querySelector: () => area }, '.vstate': { textContent: '' }, '.vhint': { hidden: true }, '.next-answer': next };
      let click: (ev: unknown) => void = () => {};
      return {
        dataset: { key, unit: '#cut', what: 'The cap', state: '' }, buttons, area, next,
        closest: () => (routine.includes(key) ? fold : null),
        querySelector: (selector: string) => parts[selector],
        querySelectorAll: () => Object.values(buttons),
        addEventListener: (_: string, handler: typeof click) => { click = handler; },
        press: (act: keyof typeof buttons) => click({ target: buttons[act] }),
        shown: () => (parts['.vstate'] as { textContent: string }).textContent,
      };
    });
    const pending = { dataset: { decisions: [...keys, ...routine].join(' ') }, href: '', textContent: '' };
    const mark = { dataset: { decisions: keys.join(' ') }, hidden: true, href: '', textContent: '' };
    let approve = () => {};
    const byId = {
      'review-answers': { dataset: { feature: 'gift-cards' }, textContent: JSON.stringify(answers) },
      'review-bar': { dataset: { keys: keys.join(' '), routine: routine.join(' ') } },
      'review-count': { textContent: '' },
      'review-blocked': { hidden: false },
      'review-next': { hidden: true, href: '' },
      'approve-plan': { disabled: true, addEventListener: (_: string, handler: () => void) => { approve = handler; } },
      'approve-state': { textContent: '' },
    };
    let told: (ev: unknown) => void = () => {};
    const requests: Array<{ path: string; body: Record<string, string>; reply(ok: boolean, text: string): Promise<void>; fail(message: string): Promise<void> }> = [];
    const settled = () => new Promise<void>((done) => { setTimeout(done, 0); });
    const script = /<script>([\s\S]*)<\/script>/.exec(reviewHtml('gift-cards', {}))![1];
    runInNewContext(script, {
      location: { protocol },
      document: {
        getElementById: (id: keyof typeof byId) => byId[id],
        querySelector: (selector: string) => listed.find((row) => selector === `[data-answer="${row.dataset.answer}"]`),
        querySelectorAll: (selector: string) => selector === '[data-answer]' ? listed : selector === '.verdict' ? boxes : selector === '.piece-pending' ? [pending] : selector === '.to-answer' ? [mark] : [],
        addEventListener: (event: string, handler: typeof told) => { if (event === ANSWER_EVENT) told = handler; },
      },
      fetch: (path: string, init: { body: string }) => new Promise((resolve, reject) => {
        requests.push({
          path, body: JSON.parse(init.body) as Record<string, string>,
          reply: (ok, text) => { resolve({ ok, text: () => Promise.resolve(text) }); return settled(); },
          fail: (message) => { reject(new Error(message)); return settled(); },
        });
      }),
    });
    return { boxes, byId, fold, listed, mark, pending, requests, approve: () => approve(), tell: (detail: object) => told({ detail }) };
  }

  it('says it is saving at once, sends one request however often it is clicked, and says "approved" once it is saved', async () => {
    const { boxes: [box], byId, requests } = open(['aa']);

    box.press('approve');
    box.press('approve');
    expect({ shown: box.shown(), off: box.buttons.approve.disabled, sent: requests.map((r) => [r.path, r.body.key, r.body.verdict]) })
      .toEqual({ shown: 'saving…', off: true, sent: [['/__feedback', 'aa', 'approved']] });

    await requests[0].reply(true, 'saved');
    expect({ shown: box.shown(), off: box.buttons.approve.disabled, count: byId['review-count'].textContent, approvable: !byId['approve-plan'].disabled, blocked: !byId['review-blocked'].hidden })
      .toEqual({ shown: 'approved', off: false, count: '1 of 1 approved', approvable: true, blocked: false });
  });

  it.each([
    ['the app refuses it', (r: ReturnType<typeof open>['requests'][number]) => r.reply(false, 'no plan')],
    ['the request fails', (r: ReturnType<typeof open>['requests'][number]) => r.fail('no plan')],
  ])('says an answer is not saved when %s, and can be sent again', async (_, end) => {
    const { boxes: [box], byId, requests } = open(['aa']);
    box.press('approve');
    await end(requests[0]);
    expect({ shown: box.shown(), off: box.buttons.approve.disabled, count: byId['review-count'].textContent })
      .toEqual({ shown: 'not saved: no plan', off: false, count: '0 of 1 approved' });

    box.press('approve');
    expect(box.shown()).toBe('saving…');
    await requests[1].reply(true, 'saved');
    expect(box.shown()).toBe('approved');
  });

  it('answers one item while another is being saved, and approves the plan only once both are', async () => {
    const { boxes: [first, second], byId, requests } = open(['aa', 'bb']);
    first.press('approve');
    second.press('approve');
    await requests[1].reply(true, 'saved');
    expect([first.shown(), second.shown(), byId['approve-plan'].disabled]).toEqual(['saving…', 'approved', true]);
    await requests[0].reply(true, 'saved');
    expect([first.shown(), second.shown(), byId['approve-plan'].disabled]).toEqual(['approved', 'approved', false]);
  });

  it('keeps the pending count and first pending link current, including a refused routine edit', () => {
    const { pending, tell } = open(['aa', 'bb'], { aa: given('approved') }, { routine: ['cc'] });
    expect(pending).toMatchObject({ href: '#edit-bb', textContent: '1 decision pending · 3 total' });
    tell({ feature: 'gift-cards', key: 'cc', verdict: 'refused', note: 'Read this too.' });
    expect(pending.textContent).toBe('2 decisions pending · 3 total');
    tell({ feature: 'gift-cards', key: 'bb', verdict: 'approved', note: '' });
    expect(pending.href).toBe('#edit-cc');
  });

  it('draws the answers it was served with at every place of an item, then one saved from another page of the plan', () => {
    const { boxes, byId, tell } = open(['aa', 'bb', 'aa'], { aa: given('refused', 'Three.') });
    expect(boxes.map((b) => [b.shown(), b.dataset.state, b.area.value])).toEqual([
      ['not approved: Three.', 'refused', 'Three.'], ['', '', ''], ['not approved: Three.', 'refused', 'Three.'],
    ]);

    tell({ feature: 'another-plan', key: 'bb', verdict: 'approved', note: '' });
    expect(boxes[1].shown()).toBe('');
    tell({ feature: 'gift-cards', key: 'aa', verdict: 'approved', note: '' });
    tell({ feature: 'gift-cards', key: 'bb', verdict: 'approved', note: '' });
    expect(boxes.map((b) => b.shown())).toEqual(['approved', 'approved', 'approved']);
    expect(byId['approve-plan'].disabled).toBe(false);
  });

  // A question is an item like another: answered "Yes, as proposed", the approval writes it into plan.md itself.
  it('does not offer to approve the plan while an item is not approved, nor anything on a page opened as a file', () => {
    const answers = { aa: given('approved') };
    const refusing = open(['aa', 'bb'], { ...answers, bb: given('refused', 'Not this.') });
    expect([refusing.byId['approve-plan'].disabled, refusing.byId['review-blocked'].hidden]).toEqual([true, false]);
    const approved = open(['aa'], answers);
    expect([approved.byId['approve-plan'].disabled, approved.byId['review-blocked'].hidden]).toEqual([false, true]);

    const file = open(['aa'], answers, { protocol: 'file:' });
    expect([file.boxes[0].shown(), file.boxes[0].buttons.approve.disabled, file.byId['approve-plan'].disabled]).toEqual(['approved', true, true]);
  });

  it('waits for no answer on a routine item, and for a refused one to be settled', async () => {
    const { boxes: [, routine], byId, fold, listed, requests } = open(['aa'], { aa: given('approved') }, { routine: ['rr'] });
    expect([byId['review-count'].textContent, byId['approve-plan'].disabled, fold.open]).toEqual(['1 of 1 approved', false, false]);

    routine.area.value = 'This changes what a reader sees.';
    routine.press('send');
    await requests[0].reply(true, 'saved');
    expect([byId['approve-plan'].disabled, byId['review-blocked'].hidden, fold.open]).toEqual([true, false, true]);
    expect(listed.map((l) => l.textContent)).toEqual(['approved', 'not approved']);
  });

  it('lists where each answer stands, and links to the first item that still keeps the plan from being approved', async () => {
    const { boxes: [, second], byId, listed, requests } = open(['aa', 'bb'], { aa: given('approved') }, { routine: ['rr'] });
    expect(listed.map((l) => l.textContent)).toEqual(['approved', 'to answer', 'covered']);
    expect(byId['review-next']).toEqual({ hidden: false, href: '#edit-bb' });
    second.press('approve');
    await requests[0].reply(true, 'saved');
    expect(byId['review-next'].hidden).toBe(true);
    expect(open(['aa'], { aa: given('approved'), rr: given('refused', 'No.') }, { routine: ['rr'] }).byId['review-next']).toEqual({ hidden: false, href: '#edit-rr' });
  });

  it('leads from each item to the next one down the page that has no answer, then round, and to the approval after the last', () => {
    const { boxes, mark, tell } = open(['aa', 'bb', 'cc', 'dd'], { bb: given('refused', 'No.') }, { routine: ['rr'] });
    const [a, b, c, d, routine] = boxes.map((box) => box.next);
    expect([a, b]).toEqual([
      { hidden: false, textContent: 'Next to answer ↓ · 2 left', href: '#edit-cc' },
      { hidden: false, textContent: 'Next to answer ↓ · 3 left', href: '#edit-cc' },
    ]);
    expect([d, routine].map((n) => [n.textContent, n.href])).toEqual([['Next to answer ↑ · 2 left', '#edit-aa'], ['Next to answer ↑ · 3 left', '#edit-aa']]);
    expect(mark).toMatchObject({ hidden: false, textContent: '3 to answer', href: '#edit-aa' });

    for (const key of ['aa', 'dd']) tell({ feature: 'gift-cards', key, verdict: 'approved', note: '' });
    expect([a.href, c.hidden, mark.textContent]).toEqual(['#edit-cc', true, '1 to answer']);
    tell({ feature: 'gift-cards', key: 'cc', verdict: 'refused', note: 'No.' });
    expect(c).toEqual({ hidden: false, textContent: 'All answered, back to the approval ↑', href: '#review-bar' });
    expect(mark.hidden).toBe(true);
  });

  it('leads from an item drawn twice to another item, and nowhere when only routine changes stand', () => {
    const { boxes: [first, , again] } = open(['aa', 'bb', 'aa']);
    expect([first.next.href, again.next.href]).toEqual(['#edit-bb', '#edit-bb']);
    expect(open([], {}, { routine: ['rr'] }).boxes[0].next.hidden).toBe(true);
  });

  it('says the plan is being approved, and why when it is not', async () => {
    const { byId, requests, approve } = open([]);
    approve();
    expect([byId['approve-state'].textContent, byId['approve-plan'].disabled]).toEqual([' approving…', true]);
    await requests[0].reply(false, 'the plan does not pass');
    expect([byId['approve-state'].textContent, byId['approve-plan'].disabled]).toEqual([' not approved: the plan does not pass', false]);
  });
});
