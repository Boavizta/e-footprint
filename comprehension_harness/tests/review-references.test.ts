import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { UNDRAWN, readReferences, referenceIssues, reviewHtmlWithReferences, type ReviewSettings } from '../review-references';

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
const read = () => readReferences(settings, { read: (file) => files[file] ?? null });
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

  it('links the words listed under _Also_ to their term, whose definition a paragraph links once', () => {
    const find = (terms: string, html = '') => {
      const refs = readReferences({ glossary: 'terms.md', after: { shelf: ['a'] } }, { read: () => `## Language\n\n${terms}` });
      return { issues: refs.issues, html: reviewHtmlWithReferences(html, refs, () => '') };
    };
    const shelf = '**Shelf**: Where books stand.\n_Avoid_: Rack\n_Also_: shelves, book shelf\n\n**Book**: What is read.';
    const { issues, html } = find(shelf, '<p>Shelves, then a shelf.</p><p>One book shelf, two books, a rack.</p>');
    expect(issues).toEqual([]);
    expect([...html.matchAll(/class="review-ref term"[^>]*>([^<]+)</g)].map((m) => m[1])).toEqual(['Shelves', 'book shelf']);
    expect(html.match(/role="dialog"/g)).toHaveLength(1);
    expect(html).toContain('-title">Shelf</strong>');
    expect(find(`${shelf}\n_Also_: shelves, shelf`).issues).toEqual([
      'terms.md — "shelves", under _Also_ of Book, already links a term',
      'terms.md — "shelf", under _Also_ of Book, already links a term',
    ]);
  });

  it('links a definition to the code its _Code_ line names, and refuses one that is not there', () => {
    const find = (code: string) => {
      const refs = readReferences({ glossary: 'terms.md' }, { read: (file) => ({ 'terms.md': `## Language\n\n**Shelf**: Where books stand.\n_Also_: shelves\n_Code_: ${code}`, 'lib/shelf.ts': '// shelf\nexport function shelfOf() {}\nexport function shelf() {}' })[file] ?? null });
      return { issues: refs.issues, readFrom: refs.readFrom, html: reviewHtmlWithReferences('<p>Shelves</p>', refs, (t) => `<a href="${t.file}#L${t.line}">${t.label}</a>`) };
    };
    expect(find('lib/shelf.ts').html).toContain('Where books stand.<p><a href="lib/shelf.ts#L1">shelf.ts</a></p>');
    expect(find('lib/shelf.ts#shelf')).toMatchObject({ issues: [], readFrom: ['lib/shelf.ts'], html: expect.stringContaining('<a href="lib/shelf.ts#L3">shelf</a>') });
    expect(find('lib/shelf.ts#rack').issues).toEqual(['terms.md — _Code_ of Shelf: lib/shelf.ts defines no rack']);
    expect(find('lib/gone.ts').issues).toEqual(['terms.md — _Code_ of Shelf: lib/gone.ts is missing']);
    expect(find('the shelf file').issues).toEqual(['terms.md — _Code_ of Shelf is not <file> or <file>#<name>']);
  });

  it('links a term once in the change stated at a place, and once in each of its halves', () => {
    const html = render('<div><span class="clause"><span class="today">the object library</span><span class="proposed">an object library, the object library</span></span></div><div>Object library</div>');
    expect(html.match(/class="review-ref term"/g)).toHaveLength(2);
    expect(html).toMatch(/>object library<\/button><\/span><span class="proposed">an <button[^>]*>object library<\/button>, the object library</);
    expect(render('<span class="clause">Object library, object library</span>').match(/class="review-ref term"/g)).toHaveLength(1);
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
    const changed = readReferences(settings, { read: (path) => '\n' + files[path].replace('＋ Add', 'New wording') });
    expect(changed.controls.get('ui:add')?.targets[0]).toMatchObject({ label: 'New wording', line: 2 });
    expect(changed.issues).toEqual([]);
  });

  it.each(['', '<button data-action="import">{{ caption }}</button>', files['phone.html'].repeat(2), null])('rejects a broken surface even if the other still resolves (%s)', (phone) => {
    const refs = readReferences(settings, { read: (path) => path === 'phone.html' ? phone : files[path] });
    expect(referenceIssues(refs, 'plan.md', '[[action:import]]').join()).toContain('phone.html');
  });

  it('locates invalid and incomplete references and skips examples in backticks and links', () => {
    const errors = referenceIssues(read(), 'plan.md', '`[[ui:x]]` [link](x) [[ui:add]]\n[[action:unknown]]\n[[ui:add]');
    expect(errors).toEqual(['plan.md:2 — unknown review reference [[action:unknown]]', 'plan.md:3 — incomplete review reference']);
  });

  describe('a screen of a journey', () => {
    const journeys = [{ name: 'Buy a book', slug: 'buy-a-book', file: 'buy.spec.ts', line: 1, column: 1, screens: [{ id: 'empty-basket', line: 4, visits: 1 }, { id: 'receipt', line: 9, visits: 0, plannedBy: 'receipts' }] }];
    const find = (prose: string) => {
      const refs = readReferences({}, { read: () => null, journeys: () => journeys, drawn: (journey, screen) => (screen === 'receipt' ? null : `../${journey}.html#${screen}`) }, prose);
      return { html: reviewHtmlWithReferences(`<p>${prose}</p>`, refs, () => ''), issues: referenceIssues(refs, 'plan.md', prose) };
    };

    it('is called by its id in plain words and links its place on the journey page', () => {
      const { html, issues } = find('Then [[screen:buy-a-book#empty-basket]] shows.');
      expect(issues).toEqual([]);
      expect(html).toContain('href="../buy-a-book.html#empty-basket" target="_blank" rel="noopener">empty basket</a>');
    });

    it('no run has drawn yet is named with no link, and is no finding', () => {
      const { html, issues } = find('[[screen:buy-a-book#receipt]]');
      expect(issues).toEqual([]);
      expect(html).toContain(`<p>receipt <small class="${UNDRAWN}">`);
      expect(html).not.toContain('<a ');
    });

    it('that nothing declares is refused with those that are', () => {
      expect(find('[[screen:buy-a-book#basket]] [[screen:sell#x]] [[screen:buy-a-book]]').issues).toEqual([
        'plan.md:1 — [[screen:buy-a-book#basket]] names no screen of buy-a-book; its screens are empty-basket, receipt',
        'plan.md:1 — [[screen:sell#x]] names no journey; they are buy-a-book',
        'plan.md:1 — [[screen:buy-a-book]] is not [[screen:<journey>#<screen>]]',
      ]);
    });

    it('has the journeys read only when the prose names one', () => {
      expect(() => readReferences({}, { read: () => null, journeys: () => { throw new Error('read'); } }, 'Press [[ui:go]].')).not.toThrow();
    });
  });

  describe('a control the configuration does not list', () => {
    const screens: Record<string, string> = {
      'a.html': '<p>x</p>\n<button id="go">Go</button><button id="twice">One</button>',
      'b.html': '<button id="twice">Two</button><button id="vary">{{ word }}</button>',
      'c.html': '<p>go nowhere</p>',
    };
    const find = (prose: string, controls: ReviewSettings['controls'] = {}) => {
      const parsed: string[] = [];
      const refs = readReferences({ controls }, {
        read: (file) => screens[file] ?? null, files: () => Object.keys(screens),
        controls: (file) => { parsed.push(file); return null; },
      }, prose);
      return { refs, parsed, issues: referenceIssues(refs, 'plan.md', prose) };
    };

    it('is found by its id, reading as a screen only the files that hold it', () => {
      const { refs, parsed, issues } = find('Press [[ui:go]], then [[ui:go]].');
      expect(issues).toEqual([]);
      expect(refs.controls.get('ui:go')).toEqual({ name: 'Go', targets: [{ file: 'a.html', surface: 'Screen', label: 'Go', line: 2, column: 1 }] });
      expect(parsed).toEqual(['a.html', 'c.html']);
      expect(refs.readFrom).toEqual(['a.html']);
    });

    it('is looked for only when the prose names it', () => {
      const { refs, parsed } = find('Press Go.', { 'ui:gone': { name: 'Gone' } });
      expect([refs.issues, parsed, refs.readFrom]).toEqual([[], [], []]);
    });

    it('is refused in several places, until the configuration names one file', () => {
      expect(find('[[ui:twice]]').issues).toEqual(['plan.md:1 — [[ui:twice]] stands in 2 places (a.html:2, b.html:1): name one file under review.controls, or give it an id of its own']);
      const { refs, issues } = find('[[ui:twice]]', { 'ui:twice': { templates: { Phone: 'b.html' } } });
      expect([issues, refs.controls.get('ui:twice')?.name]).toEqual([[], 'Two']);
    });

    it('is refused with no label, until the configuration names it', () => {
      expect(find('[[ui:vary]]').issues[0]).toContain('has no single static label (b.html:1): give its name under review.controls');
      const { refs, issues } = find('[[ui:vary]]', { 'ui:vary': { name: 'Word' } });
      expect([issues, refs.controls.get('ui:vary')?.name]).toEqual([[], 'Word']);
    });

    it('found nowhere is unknown, and any screen may come to hold it', () => {
      const { refs, issues } = find('[[ui:none]]');
      expect(issues).toEqual(['plan.md:1 — unknown review reference [[ui:none]]']);
      expect(refs.readFrom).toEqual(Object.keys(screens));
    });
  });
});
