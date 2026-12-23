/** Optional vocabulary and static template controls for plan and delivery prose. */
import { parseFragment, type DefaultTreeAdapterTypes as Html } from 'parse5';

export interface ReviewSettings {
  glossary?: string;
  /** A term that also names an activity can require a preceding word. */
  after?: Record<string, string[]>;
  controls?: Record<string, { name?: string; templates: Record<string, string> }>;
}

export const reviewFiles = (settings: ReviewSettings) => [
  ...(settings.glossary ? [settings.glossary] : []),
  ...Object.values(settings.controls ?? {}).flatMap((control) => Object.values(control.templates)),
];

type Target = { surface: string; label: string; file: string; line: number; column: number };
type Control = { name: string; targets: Target[] };
type Term = { name: string; definition: string; after?: string[] };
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

/** Read fresh on each render. A configured surface must resolve even when another surface still works. */
export function readReferences(settings: ReviewSettings, read: (file: string) => string | null) {
  const issues: string[] = [];
  const controls = new Map<string, Control>();
  const terms = new Map<string, Term>();
  const templates = new Map<string, Html.Element[]>();
  for (const [key, { name, templates: files }] of Object.entries(settings.controls ?? {})) {
    const targets: Target[] = [];
    const [kind, id] = key.split(':');
    const count = Object.keys(files).length;
    if (!/^(ui|action):[\w-]+$/.test(key) || (kind === 'ui' ? count !== 1 : !count || !name?.trim())) {
      issues.push(`Invalid review control ${key} (expected ui:<id> or a named action:<data-action> with templates)`);
      continue;
    }
    for (const [surface, file] of Object.entries(files)) {
      if (!templates.has(file)) {
        const html = read(file);
        if (html === null) issues.push(`${file} — missing review template`);
        templates.set(file, html === null ? [] : [...elements(parseFragment(html, { sourceCodeLocationInfo: true }))]);
      }
      const matches = templates.get(file)!.filter((e) => attr(e, kind === 'ui' ? 'id' : 'data-action') === id);
      const element = matches[0];
      const at = element?.sourceCodeLocation?.startTag;
      const label = element && labelOf(element).replace(/\s+/g, ' ').trim();
      if (matches.length !== 1 || !at || !label || /\{[{%#]/.test(label) || attr(element, 'aria-hidden') === 'true') {
        issues.push(`${file} — [[${key}]] (${surface}) needs one element with a static label, found ${matches.length} match(es)`);
        continue;
      }
      targets.push({ file, surface, label, line: at.startLine, column: at.startCol });
    }
    if (targets.length) controls.set(key, { name: kind === 'ui' ? targets[0].label : name!, targets });
  }
  if (settings.glossary) {
    const language = read(settings.glossary)?.split(/^## Language\s*$/m)[1]?.split(/^## /m)[0] ?? '';
    for (const [, name, definition] of language.matchAll(/^\*\*([^*\n]+)\*\*:[ \t]+(.+)$/gm)) {
      const key = name.toLowerCase();
      if (terms.has(key)) issues.push(`${settings.glossary} — duplicate term ${name}`);
      terms.set(key, { name, definition: definition.replaceAll('**', ''), after: settings.after?.[key] });
    }
    if (!terms.size) issues.push(`${settings.glossary} — expected **Term**: definition under ## Language`);
  }
  return { issues, controls, terms };
}

type References = ReturnType<typeof readReferences>;
const token = /\[\[((?:ui|action):[^\]\n]*)\]\]/g;

export function referenceIssues(refs: References, file: string, markdown: string): string[] {
  const issues = [...refs.issues];
  markdown.split('\n').forEach((line, i) => {
    const prose = line.replace(/`[^`]+`|\[[^\]]+\]\([^)\s]+\)/g, '');
    for (const [raw, key] of prose.matchAll(token)) {
      if (!refs.controls.has(key)) issues.push(`${file}:${i + 1} — unknown review reference ${raw}`);
    }
    if (/\[\[(?:ui|action):/.test(prose.replace(token, ''))) issues.push(`${file}:${i + 1} — incomplete review reference`);
  });
  return issues;
}

/** The classes of what a page says in the harness's own words (its legends, notes, headings of evidence and the
 *  approval bar): the glossary defines the project's, so no term is looked for there. */
const OWN_WORDS = ['legend', 'note', 'fine', 'also', 'bug-head', 'review'];
const isOwnWords = (element: Html.Element) => (attr(element, 'class') ?? '').split(/\s+/).some((c) => OWN_WORDS.includes(c));

/** Patch text ranges only. In particular, keep the page's markup, source links and saved answers byte-for-byte. */
export function reviewHtmlWithReferences(html: string, refs: References, source: (target: Target) => string): string {
  const panels = new Map<string, { id: string; html: string }>();
  const edits: { start: number; end: number; replacement: string }[] = [];
  const names = [...refs.terms.keys()].sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const boundary = '[\\p{L}\\p{N}_-]';
  const pattern = new RegExp(token.source + (names.length ? `|(?<!${boundary})(?:${names.join('|')})(?!${boundary})` : ''), 'giu');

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
        visit(child, ours ? undefined : tag === 'p' || tag === 'li' ? new Set() : seen, summary || row, ours);
      } else if ('value' in child && child.sourceCodeLocation) {
        const { startOffset: start, endOffset: end } = child.sourceCodeLocation;
        const text = html.slice(start, end);
        if (!seen && !text.includes('[[')) continue;
        const replacement = text.replace(pattern, (match, ref: string | undefined, at: number) => {
          if (ref !== undefined) {
            const control = refs.controls.get(ref);
            if (!control) return `<span class="flag">${match}</span>`;
            if (summary) return esc(control.name);
            if (ref.startsWith('ui:')) return source(control.targets[0]);
            const links = control.targets.map((t) => `<p>${esc(t.surface)} · ${source(t)}</p>`).join('');
            return button(ref, control.name, control.name, links, 'action');
          }
          const key = match.toLowerCase();
          if (!seen || seen.has(key) || summary) return match;
          const term = refs.terms.get(key);
          if (!term) return match;
          if (term.after && !term.after.includes(text.slice(0, at).trimEnd().split(/\s+/).at(-1)!.toLowerCase())) return match;
          seen.add(key);
          return button(key, match, term.name, esc(term.definition), 'term');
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
