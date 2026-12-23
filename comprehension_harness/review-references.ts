/** Optional vocabulary, static template controls and journey screens for plan and delivery prose. */
import { parseFragment, type DefaultTreeAdapterTypes as Html } from 'parse5';
import type { JourneyDeclaration, ScreenControl } from './stack';

export interface ReviewSettings {
  glossary?: string;
  /** A term that also names an activity can require a preceding word. */
  after?: Record<string, string[]>;
  /** What the source does not settle. `name`: what a shared action is called, or what a control with no single label
   *  is shown by. `templates`: the files of an action, or the file of a `ui:` control whose id stands in several. */
  controls?: Record<string, { name?: string; templates?: Record<string, string> }>;
}

/** The files the configuration names. */
export const reviewFiles = (settings: ReviewSettings) => [
  ...(settings.glossary ? [settings.glossary] : []),
  ...Object.values(settings.controls ?? {}).flatMap((control) => Object.values(control.templates ?? {})),
];

type Target = { surface: string; label: string; file: string; line: number; column: number };
type Control = { name: string; targets: Target[] };
type Term = { name: string; definition: string; after?: string[]; code?: Target };
/** The line a name is defined at, whatever the language; 0 when nothing defines it. */
const definedAt = (text: string, name: string) => text.split('\n').findIndex((line) => new RegExp(`\\b(?:function\\*?|class|const|let|def|type|interface|enum)\\s+${name.replace(/\$/g, '\\$&')}(?![\\w$])`).test(line)) + 1;
const attr = (element: Html.Element, name: string) => element.attrs.find((a) => a.name === name)?.value;
const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function* elements(node: Html.ParentNode): Generator<Html.Element> {
  for (const child of node.childNodes) if ('tagName' in child) {
    yield child;
    yield* elements(child);
  }
}

function labelOf(node: Html.ChildNode): string {
  if ('value' in node) return node.value;
  if (!('tagName' in node) || ['script', 'style', 'template'].includes(node.tagName) || attr(node, 'hidden') !== undefined) return '';
  return node.childNodes.map(labelOf).join(' ');
}

function htmlControls(html: string): ScreenControl[] {
  return [...elements(parseFragment(html, { sourceCodeLocationInfo: true }))].flatMap((element) => {
    const at = element.sourceCodeLocation?.startTag;
    const id = attr(element, 'id'), action = attr(element, 'data-action');
    if (!at || (id === undefined && action === undefined)) return [];
    const text = labelOf(element).replace(/\s+/g, ' ').trim();
    const label = !text || /\{[{%#]/.test(text) || attr(element, 'aria-hidden') === 'true' ? null : text;
    return [{ ids: id === undefined ? [] : [id], action, label, texts: label === null ? [] : [label], line: at.startLine, column: at.startCol }];
  });
}

/** The screens' sources, as the references ask for them. */
export interface ReviewSources {
  read(file: string): string | null;
  /** The stack's reading of a file (`Stack.controls`); null for one that is not the stack's. */
  controls?(file: string, text: string): ScreenControl[] | null;
  /** The files a `ui:` control is looked for in, when the configuration names none for it. */
  files?(): string[];
  /** The journeys the tests declare, asked for once a `screen:` is named. */
  journeys?(): JourneyDeclaration[];
  /** The page that draws a screen, as a link from the page being written; null while no run drew it. */
  drawn?(journey: string, screen: string): string | null;
}

/** Marks a screen a page names and could not link: the local app draws the page again once the journeys are drawn. */
export const UNDRAWN = 'undrawn-screen';

const TOKEN = /\[\[((?:ui|action|screen):[^\]\n]*)\]\]/g;
const quoted = (texts: string[]) => texts.map((text) => JSON.stringify(text)).join(', ');

/**
 * Read fresh on each render. `prose` is what may name a control: a `ui:` one is looked for in the sources, by its
 * id, when it is named there. A configured surface must resolve even when another still works, named or not.
 */
export function readReferences(settings: ReviewSettings, sources: ReviewSources, prose = '') {
  const issues: string[] = [];
  const controls = new Map<string, Control>();
  /** Why a control the prose names is not shown, by its key. */
  const refused = new Map<string, string>();
  /** What the answers were read from, beside `reviewFiles`: a change of one of these can change them. */
  const readFrom = new Set<string>();
  const terms = new Map<string, Term>();
  /** The other words a term is linked by, each with the key of its term. */
  const variants = new Map<string, string>();
  /** The screens the prose names, by their key: what each is called, and the page that draws it. */
  const screens = new Map<string, { name: string; href: string | null }>();
  const parsed = new Map<string, ScreenControl[]>();
  const elementsOf = (file: string, text: string) => {
    const known = parsed.get(file);
    if (known) return known;
    const found = sources.controls?.(file, text) ?? (/\.html?$/.test(file) ? htmlControls(text) : []);
    parsed.set(file, found);
    return found;
  };
  /** What an element is shown by; else, as `why`, what keeps it from having a label. A name is held to the
   *  element's texts, when its source writes any. */
  const shownBy = ({ label, texts }: ScreenControl, name?: string): { label: string } | { why: string } => {
    const its = texts.length ? `; its texts: ${quoted(texts)}` : '';
    if (name === undefined) return label ? { label } : { why: `has no single static label${its}` };
    return name.trim() && (!texts.length || texts.includes(name)) ? { label: name } : { why: `never shows ${JSON.stringify(name)}${its}` };
  };

  for (const [key, { name, templates }] of Object.entries(settings.controls ?? {})) {
    const targets: Target[] = [];
    const [kind, id] = key.split(':');
    const files = Object.entries(templates ?? {});
    if (!/^(ui|action):[\w-]+$/.test(key) || (kind === 'ui' ? files.length > 1 || (!files.length && !name?.trim()) : !files.length || !name?.trim())) {
      issues.push(`Invalid review control ${key} (expected ui:<id> with a name, a template or both, or a named action:<data-action> with templates)`);
      continue;
    }
    for (const [surface, file] of files) {
      const text = sources.read(file);
      if (text === null) {
        issues.push(`${file} — missing review template`);
        continue;
      }
      const matches = elementsOf(file, text).filter((e) => kind === 'ui' ? e.ids.includes(id) : e.action === id);
      if (matches.length !== 1) {
        issues.push(`${file} — [[${key}]] (${surface}) needs one element, found ${matches.length}`);
        continue;
      }
      const shown = shownBy(matches[0], kind === 'ui' ? name : undefined);
      if ('why' in shown) issues.push(`${file} — [[${key}]] (${surface}) ${shown.why}`);
      else targets.push({ file, surface, label: shown.label, line: matches[0].line, column: matches[0].column });
    }
    if (targets.length) controls.set(key, { name: kind === 'ui' ? targets[0].label : name!, targets });
  }

  let texts: Array<[file: string, text: string]> | null = null;
  for (const key of new Set([...prose.matchAll(TOKEN)].map((m) => m[1]))) {
    const id = /^ui:([\w-]+)$/.exec(key)?.[1];
    if (!id || settings.controls?.[key]?.templates) continue;
    texts ??= (sources.files?.() ?? []).flatMap((file): Array<[string, string]> => { const text = sources.read(file); return text === null ? [] : [[file, text]]; });
    // Only a file that holds the id is parsed: that is what keeps the search cheap.
    const found = texts.filter(([, text]) => text.includes(id)).flatMap(([file, text]) => elementsOf(file, text).filter((e) => e.ids.includes(id)).map((element) => ({ file, element })));
    // An id found nowhere may be written in any of them.
    for (const file of found.length ? found.map((f) => f.file) : texts.map(([file]) => file)) readFrom.add(file);
    const places = found.map(({ file, element }) => `${file}:${element.line}`).join(', ');
    if (found.length !== 1) {
      refused.set(key, found.length ? `[[${key}]] stands in ${found.length} places (${places}): name one file under review.controls, or give it an id of its own` : `unknown review reference [[${key}]]`);
      continue;
    }
    const [{ file, element }] = found;
    const shown = shownBy(element, settings.controls?.[key]?.name);
    if ('why' in shown) refused.set(key, `[[${key}]] ${shown.why} (${places}): give its name under review.controls`);
    else controls.set(key, { name: shown.label, targets: [{ file, surface: 'Screen', label: shown.label, line: element.line, column: element.column }] });
  }

  let declared: JourneyDeclaration[] | null = null;
  for (const key of new Set([...prose.matchAll(TOKEN)].map((m) => m[1]))) {
    if (!key.startsWith('screen:')) continue;
    declared ??= sources.journeys?.() ?? [];
    const [slug, id, ...more] = key.slice('screen:'.length).split('#');
    const journey = declared.find((j) => j.slug === slug);
    if (!id || more.length) refused.set(key, `[[${key}]] is not [[screen:<journey>#<screen>]]`);
    else if (!journey) refused.set(key, `[[${key}]] names no journey${declared.length ? `; they are ${declared.map((j) => j.slug).join(', ')}` : ': none is declared, or the stack does not read them'}`);
    else if (!journey.screens.some((s) => s.id === id)) refused.set(key, `[[${key}]] names no screen of ${slug}; its screens are ${journey.screens.map((s) => s.id).join(', ')}`);
    else screens.set(key, { name: id.replaceAll('-', ' '), href: sources.drawn?.(slug, id) ?? null });
  }

  if (settings.glossary) {
    const language = sources.read(settings.glossary)?.split(/^## Language\s*$/m)[1]?.split(/^## /m)[0] ?? '';
    const variantLines: Array<[key: string, words: string]> = [];
    for (const [, name, definition, beside] of language.matchAll(/^\*\*([^*\n]+)\*\*:[ \t]+(.+)((?:\n+_.+)*)/gm)) {
      const key = name.toLowerCase();
      if (terms.has(key)) issues.push(`${settings.glossary} — duplicate term ${name}`);
      terms.set(key, { name, definition: definition.replaceAll('**', ''), after: settings.after?.[key] });
      for (const [, words] of beside.matchAll(/^_Also_:[ \t]+(.+)$/gm)) variantLines.push([key, words]);
      const at = /^_Code_:[ \t]+(\S+)[ \t]*$/m.exec(beside)?.[1];
      if (at === undefined) {
        if (/^_Code_:/m.test(beside)) issues.push(`${settings.glossary} — _Code_ of ${name} is not <file> or <file>#<name>`);
        continue;
      }
      const [file, symbol] = at.split('#');
      const text = sources.read(file);
      const line = text === null ? 0 : symbol ? definedAt(text, symbol) : 1;
      readFrom.add(file);
      if (!line) issues.push(`${settings.glossary} — _Code_ of ${name}: ${text === null ? `${file} is missing` : `${file} defines no ${symbol}`}`);
      else terms.get(key)!.code = { file, surface: 'Code', label: symbol || file.split('/').at(-1)!, line, column: 1 };
    }
    for (const [key, words] of variantLines) for (const word of words.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean)) {
      if (terms.has(word) || variants.has(word)) issues.push(`${settings.glossary} — "${word}", under _Also_ of ${terms.get(key)!.name}, already links a term`);
      else variants.set(word, key);
    }
    if (!terms.size) issues.push(`${settings.glossary} — expected **Term**: definition under ## Language`);
  }
  return { issues, controls, screens, refused, readFrom: [...readFrom], terms, variants };
}

type References = ReturnType<typeof readReferences>;
export function referenceIssues(refs: References, file: string, markdown: string): string[] {
  const issues = [...refs.issues];
  markdown.split('\n').forEach((line, i) => {
    const prose = line.replace(/`[^`]+`|\[[^\]]+\]\([^)\s]+\)/g, '');
    for (const [raw, key] of prose.matchAll(TOKEN)) {
      if (!refs.controls.has(key) && !refs.screens.has(key)) issues.push(`${file}:${i + 1} — ${refs.refused.get(key) ?? `unknown review reference ${raw}`}`);
    }
    if (/\[\[(?:ui|action|screen):/.test(prose.replace(TOKEN, ''))) issues.push(`${file}:${i + 1} — incomplete review reference`);
  });
  return issues;
}

/** The classes of what a page says in the harness's own words (its legends, notes, headings of evidence and the
 *  approval bar): the glossary defines the project's, so no term is looked for there. */
const OWN_WORDS = ['legend', 'note', 'fine', 'also', 'bug-head', 'fix-head', 'review'];
const classesOf = (element: Html.Element) => (attr(element, 'class') ?? '').split(/\s+/);
const isOwnWords = (element: Html.Element) => classesOf(element).some((c) => OWN_WORDS.includes(c));
/** What is read as one paragraph, where a term is linked once: the change stated at a place is one too, and so is
 *  each of its two halves, "Today" and "Proposed change", drawn one above the other. */
const PARAGRAPHS = ['clause', 'today', 'proposed'];
const isParagraph = (element: Html.Element) => ['p', 'li'].includes(element.tagName) || classesOf(element).some((c) => PARAGRAPHS.includes(c));

/** Patch text ranges only. In particular, keep the page's markup, source links and saved answers byte-for-byte. */
export function reviewHtmlWithReferences(html: string, refs: References, source: (target: Target) => string): string {
  const panels = new Map<string, { id: string; html: string }>();
  const edits: { start: number; end: number; replacement: string }[] = [];
  const names = [...refs.terms.keys(), ...refs.variants.keys()].sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const boundary = '[\\p{L}\\p{N}_-]';
  const pattern = new RegExp(TOKEN.source + (names.length ? `|(?<!${boundary})(?:${names.join('|')})(?!${boundary})` : ''), 'giu');

  function button(key: string, shown: string, title: string, content: string, kind: string) {
    if (!panels.has(key)) {
      const id = `review-ref-${panels.size}`;
      panels.set(key, { id, html: `<div class="ref-panel${kind === 'term' ? ' definition' : ''}" id="${id}" popover role="dialog" aria-labelledby="${id}-title" aria-describedby="${id}-text"><button type="button" autofocus popovertarget="${id}" popovertargetaction="hide" aria-label="Close">×</button><strong id="${id}-title">${esc(title)}</strong><div id="${id}-text">${content}</div></div>` });
    }
    return `<button type="button" class="review-ref ${kind}" popovertarget="${panels.get(key)!.id}" aria-haspopup="dialog">${esc(shown)}</button>`;
  }

  function visit(node: Html.ParentNode, seen?: Set<string>, summary = false, own = false) {
    for (const child of node.childNodes) {
      if ('tagName' in child) {
        const tag = child.tagName;
        const row = tag === 'a' && attr(child, 'class') === 'rwhat';
        if (!row && ['a', 'button', 'script', 'style', 'textarea', 'pre', 'code', 'summary'].includes(tag)) continue;
        const ours = own || isOwnWords(child);
        visit(child, ours ? undefined : isParagraph(child) ? new Set() : seen, summary || row, ours);
      } else if ('value' in child && child.sourceCodeLocation) {
        const { startOffset: start, endOffset: end } = child.sourceCodeLocation;
        const text = html.slice(start, end);
        if (!seen && !text.includes('[[')) continue;
        const replacement = text.replace(pattern, (match, ref: string | undefined, at: number) => {
          if (ref !== undefined) {
            const screen = refs.screens.get(ref);
            if (screen) return summary ? esc(screen.name) : screen.href === null ? `${esc(screen.name)} <small class="${UNDRAWN}">(no journey run drew it here yet)</small>`
              : `<a class="review-ref screen" href="${esc(screen.href)}" target="_blank" rel="noopener">${esc(screen.name)}</a>`;
            const control = refs.controls.get(ref);
            if (!control) return `<span class="flag">${match}</span>`;
            if (summary) return esc(control.name);
            if (ref.startsWith('ui:')) return source(control.targets[0]);
            const links = control.targets.map((t) => `<p>${esc(t.surface)} · ${source(t)}</p>`).join('');
            return button(ref, control.name, control.name, links, 'action');
          }
          const word = match.toLowerCase();
          const key = refs.variants.get(word) ?? word;
          if (!seen || seen.has(key) || summary) return match;
          const term = refs.terms.get(key);
          if (!term) return match;
          if (key === word && term.after && !term.after.includes(text.slice(0, at).trimEnd().split(/\s+/).at(-1)!.toLowerCase())) return match;
          seen.add(key);
          return button(key, match, term.name, esc(term.definition) + (term.code ? `<p>${source(term.code)}</p>` : ''), 'term');
        });
        if (replacement !== text) edits.push({ start, end, replacement });
      }
    }
  }
  visit(parseFragment(html, { sourceCodeLocationInfo: true }));
  const parts: string[] = [];
  let from = 0;
  for (const { start, end, replacement } of edits.sort((a, b) => a.start - b.start)) {
    parts.push(html.slice(from, start), replacement);
    from = end;
  }
  const definitions = [...panels.keys()].some((key) => refs.terms.has(key));
  return parts.join('') + html.slice(from) + [...panels.values()].map((p) => p.html).join('') + (definitions ? DEFINITION_SCRIPT : '');
}

// Many occurrences share a definition. Track the button that opened it, including keyboard clicks.
// Native popovers still own focus, light dismissal and Escape.
const DEFINITION_SCRIPT = `<script>
(function () {
  let active;
  function place() {
    if (!active) return;
    const panel = active.popoverTargetElement;
    if (!panel.matches(':popover-open')) { active = null; return; }
    const word = active.getBoundingClientRect();
    const width = document.documentElement.clientWidth, height = document.documentElement.clientHeight;
    if (word.bottom <= 0 || word.top >= height || word.right <= 0 || word.left >= width) {
      panel.hidePopover();
      return;
    }
    const gap = 6, edge = 8;
    const center = (word.left + word.right) / 2;
    const left = Math.max(edge, Math.min(center - panel.offsetWidth / 2, width - panel.offsetWidth - edge));
    const above = word.top - gap - edge, below = height - word.bottom - gap - edge;
    const text = panel.lastElementChild;
    const header = panel.offsetHeight - text.offsetHeight;
    const top = header + text.scrollHeight <= above || above > below;
    text.style.maxHeight = Math.max(0, (top ? above : below) - header) + 'px';
    panel.dataset.side = top ? 'top' : 'bottom';
    panel.style.setProperty('--pointer', (center - left) + 'px');
    panel.style.left = left + 'px';
    panel.style.top = (top ? word.top - gap - panel.offsetHeight : word.bottom + gap) + 'px';
  }
  document.addEventListener('click', function (event) {
    const term = event.target.closest('.review-ref.term');
    if (!term) return;
    active = term;
    requestAnimationFrame(place);
  });
  document.addEventListener('scroll', place, true);
  window.addEventListener('resize', place);
})();
</script>`;
