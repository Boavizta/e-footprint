import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { readReferences, referenceIssues, reviewHtmlWithReferences, type ReviewSettings } from '../review-references';

const settings: ReviewSettings = {
  glossary: 'terms.md',
  after: { modeling: ['a', 'second'] },
  controls: {
    'ui:add': { templates: { Desktop: 'menu.html' } },
    'action:import': { name: 'Import a second modeling', templates: { Desktop: 'menu.html', Mobile: 'phone.html' } },
  },
};
const files: Record<string, string> = {
  'terms.md': `# Context
## Language

**Modeling**: A user's description.
_Avoid_: Model

**Object library**: A collection for a **modeling**.

**Object library file**: A library on its own.

## Other

**Extra**: Ignored.`,
  'menu.html': '<button id="add">＋ Add</button>\n  <button\n data-action="import">Import &amp; compare</button>',
  'phone.html': '<button data-action="import"><span>⬆</span><span>Open…</span><span hidden>Skip</span></button>',
};
const read = () => readReferences(settings, (file) => files[file] ?? null);
const render = (html: string) => reviewHtmlWithReferences(html, read(), (t) => `<a href="${t.file}#L${t.line}:${t.column}">${t.label}</a>`);

describe('plan and delivery references', () => {
  it('uses the longest whole term once per paragraph and qualifies ambiguous words', () => {
    const html = render('<p>Object library file. Object library file. <b>Object library.</b> A modeling.</p><p>Object library.</p>');
    expect(html.match(/class="review-ref term"/g)).toHaveLength(4);
    expect(html.match(/role="dialog"/g)).toHaveLength(3);
    expect(html).toContain('>Object library file</button>');
    expect(html).toContain('A collection for a modeling.');
    expect(html).not.toContain('_Avoid_');
    const plain = '<p>Modeling actions, edge modeling, remodeling, object library_key, object library-like, Extra.</p>';
    expect(render(plain)).toBe(plain);
  });

  it('links no term in the words of the harness, and a control there all the same', () => {
    const own = '<div class="pbox review"><details><p>Object library.</p></details></div><p class="note red">Object library.</p>';
    expect(render(own)).toBe(own);
    expect(render('<p class="legend">Object library: [[ui:add]].</p><p>Object library.</p>').match(/class="review-ref term"|menu.html#L1/g)).toEqual(['menu.html#L1', 'class="review-ref term"']);
  });

  it('centers a definition on its opener, flips below wrapped text and keeps its pointer aligned at the edge', () => {
    const html = render('<p>Object library</p><p>Object library</p>');
    const style: Record<string, string> = {};
    const panel = {
      style: { setProperty: (key: string, value: string) => { style[key] = value; } },
      offsetHeight: 110, offsetWidth: 200, matches: () => true, dataset: { side: '' },
      lastElementChild: { offsetHeight: 80, scrollHeight: 80, style: {} },
    };
    const listeners: Record<string, (event?: unknown) => void> = {};
    const events = { addEventListener: (key: string, handler: () => void) => { listeners[key] = handler; } };
    runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)![1], {
      document: { ...events, documentElement: { clientWidth: 600, clientHeight: 400 } },
      window: events, requestAnimationFrame: (fn: () => void) => fn(),
    });
    const open = (left: number, top: number, bottom: number) => {
      const term = { popoverTargetElement: panel, getBoundingClientRect: () => ({ left, right: left + 60, top, bottom }) };
      listeners.click({ target: { closest: () => term } });
    };
    open(270, 300, 322);
    expect(panel.dataset.side).toBe('top');
    expect(panel.style).toMatchObject({ left: '200px', top: '184px' });
    expect(style['--pointer']).toBe('100px');
    open(520, 20, 64);
    expect(panel.dataset.side).toBe('bottom');
    expect(panel.style).toMatchObject({ left: '392px', top: '70px' });
    expect(style['--pointer']).toBe('158px');
  });

  it('keeps links, code, attributes, scripts and existing controls intact', () => {
    const html = '<p title="object library"><a href="x"><b>Object library</b></a><code>[[ui:add]]</code><button>Object library</button></p><script>[[action:import]]</script>';
    expect(render(html)).toBe(html);
  });

  it('shows the control and both action labels with the opening tags’ locations, following template edits', () => {
    const prose = '<p>[[ui:add]] and [[action:import]]</p>';
    const html = render(prose);
    expect(html).toContain('menu.html#L1:1">＋ Add</a>');
    expect(html).toContain('Desktop · <a href="menu.html#L2:3">Import & compare</a>');
    expect(html).toContain('Mobile · <a href="phone.html#L1:1">⬆ Open…</a>');
    expect(html).toContain('popovertarget="review-ref-0" aria-haspopup="dialog">Import a second modeling</button>');
    expect(html).toContain('id="review-ref-0" popover role="dialog"');
    const changed = readReferences(settings, (path) => '\n' + files[path].replace('＋ Add', 'New wording'));
    expect(changed.controls.get('ui:add')?.targets[0]).toMatchObject({ label: 'New wording', line: 2 });
    expect(changed.issues).toEqual([]);
  });

  it.each(['', '<button data-action="import">{{ caption }}</button>', files['phone.html'].repeat(2), null])('rejects a broken surface even if the other still resolves (%s)', (phone) => {
    const refs = readReferences(settings, (path) => path === 'phone.html' ? phone : files[path]);
    expect(referenceIssues(refs, 'plan.md', '[[action:import]]').join()).toContain('phone.html');
  });

  it('locates invalid and incomplete references and skips examples in backticks and links', () => {
    const errors = referenceIssues(read(), 'plan.md', '`[[ui:x]]` [link](x) [[ui:add]]\n[[action:unknown]]\n[[ui:add]');
    expect(errors).toEqual(['plan.md:2 — unknown review reference [[action:unknown]]', 'plan.md:3 — incomplete review reference']);
  });
});
