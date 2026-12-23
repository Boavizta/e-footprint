/**
 * capture-diff.ts — two captures of a screen compared, a line at a time.
 *
 * A capture has one tag per line (the stack's journey helper writes it so), so a line diff says which elements differ.
 * Each run of differing lines is moved onto a whole subtree, the element that was added or removed, and that element
 * is stamped `data-jd` on its side for the page to outline. When the second capture is what the first becomes, as a
 * mockup is, an element that is gone has nothing there to outline: the place it stood at is stamped with its name.
 */
const STATE_ATTRS = / data-capture-(?:focus|scroll="[^"]*")/g;
const VOID = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'meta', 'param', 'source', 'track', 'wbr', 'link']);
const OPEN = /<([a-z][a-z0-9-]*)(?:\s[^<]*)?$/;
const CLOSE = /<\/[a-z][a-z0-9-]*$/;

/** The body of a capture, one tag per line, state attributes dropped: what two captures are compared on. */
function comparable(html: string): string[] {
  const lines = html.replace(STATE_ATTRS, '').split('\n');
  return lines.slice(lines.findIndex((l) => /<body/.test(l)));
}

/** Whether `lines[from..to]` is a whole subtree or a run of them: every tag it opens it closes, and it closes no other. */
function balanced(lines: string[], from: number, to: number): boolean {
  let depth = 0;
  for (let k = from; k <= to; k++) {
    const open = OPEN.exec(lines[k]);
    if (open) { if (!VOID.has(open[1])) depth += 1; } else if (CLOSE.test(lines[k])) { depth -= 1; if (depth < 0) return false; }
  }
  return depth === 0;
}

/**
 * A run of unmatched lines inside repeated markup can sit anywhere along the repetition and be as short: a
 * removed list item reads as "the tail of one item and the head of the next", and an added row as "its first ten
 * lines, a matched closing tag, two more". Two runs are first joined when the matched lines between them repeat
 * an edge of one, so that moving it over them makes one whole subtree. Each run is then slid, where the lines
 * allow it, to the position at which it is a whole subtree — the element that was added or removed.
 */
function slide(lines: string[], only: number[]): number[] {
  const runs: Array<[number, number]> = [];
  for (const k of only) {
    const last = runs[runs.length - 1];
    if (last && last[1] === k - 1) last[1] = k;
    else runs.push([k, k]);
  }
  const joined: Array<[number, number]> = [];
  for (const run of runs) {
    const prev = joined[joined.length - 1];
    if (prev) {
      const gap = run[0] - prev[1] - 1;
      const steps = Array.from({ length: gap }, (_, i) => i);
      // The later run moved up over the gap, or the earlier one moved down over it.
      const up: [number, number] = [prev[0], run[1] - gap], down: [number, number] = [prev[0] + gap, run[1]];
      const pick = steps.every((i) => lines[run[0] - 1 - i] === lines[run[1] - i]) && balanced(lines, up[0], up[1]) ? up
        : steps.every((i) => lines[prev[1] + 1 + i] === lines[prev[0] + i]) && balanced(lines, down[0], down[1]) ? down
        : null;
      if (pick) { joined[joined.length - 1] = pick; continue; }
    }
    joined.push(run);
  }
  const taken = new Set(joined.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i)));
  const out: number[] = [];
  for (let [from, to] of joined) {
    if (!balanced(lines, from, to)) {
      const candidates: Array<[number, number]> = [];
      for (let f = from, t = to; f > 0 && lines[f - 1] === lines[t] && !taken.has(f - 1); ) candidates.push([--f, --t]);
      for (let f = from, t = to; t + 1 < lines.length && lines[t + 1] === lines[f] && !taken.has(t + 1); ) candidates.push([++f, ++t]);
      const better = candidates.find(([f, t]) => balanced(lines, f, t));
      if (better) [from, to] = better;
    }
    for (let i = from; i <= to; i++) out.push(i);
  }
  return out;
}

/** For each side, the indexes of the lines the other side has no match for: the common head and tail set aside,
 *  a longest common subsequence over what is left, each run then slid onto a whole subtree. */
function lineDiff(a: string[], b: string[]): { onlyA: number[]; onlyB: number[] } {
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail += 1;
  const A = a.slice(head, a.length - tail), B = b.slice(head, b.length - tail);
  const n = A.length, m = B.length, w = m + 1;
  const lcs = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    lcs[i * w + j] = A[i] === B[j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
  }
  const onlyA: number[] = [], onlyB: number[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { i++; j++; }
    else if (lcs[(i + 1) * w + j] >= lcs[i * w + j + 1]) onlyA.push(head + i++);
    else onlyB.push(head + j++);
  }
  while (i < n) onlyA.push(head + i++);
  while (j < m) onlyB.push(head + j++);
  return { onlyA: slide(a, onlyA), onlyB: slide(b, onlyB) };
}

/** The line that opens the element the line `at` stands in. */
function parentOf(lines: string[], at: number): number | null {
  let need = 0;
  for (let k = at - 1; k >= 0; k--) {
    const open = OPEN.exec(lines[k]);
    if (CLOSE.test(lines[k])) need += 1;
    else if (open && !VOID.has(open[1])) { if (need === 0) return k; need -= 1; }
  }
  return null;
}

/**
 * Stamps `data-jd` on the elements a set of differing lines belongs to: the outermost element opened in each
 * run of differing lines, and — for a line that only changes text — the element the text sits in.
 */
function mark(lines: string[], differing: number[]): string[] {
  const out = [...lines];
  const stamp = (at: number) => { out[at] = out[at].replace(OPEN, (tag) => (tag.includes(' data-jd') ? tag : tag.replace(/^<[a-z][a-z0-9-]*/, '$& data-jd'))); };
  let depth = 0;
  differing.forEach((at, k) => {
    if (k === 0 || differing[k - 1] !== at - 1) depth = 0;
    const open = OPEN.exec(lines[at]);
    if (open) {
      if (depth <= 0) { stamp(at); depth = 0; }
      if (!VOID.has(open[1])) depth += 1;
      // Text before the tag on the same line changed with it: the enclosing element holds it.
    } else if (CLOSE.test(lines[at])) {
      if (depth <= 0) { const parent = parentOf(lines, at); if (parent !== null) stamp(parent); }
      depth -= 1;
    }
  });
  return out;
}

/** What a reader calls an element, by its tag or its role; any other is a text. */
const KINDS: Record<string, string> = {
  a: 'link', button: 'button', checkbox: 'checkbox', dialog: 'dialog', dl: 'list', form: 'form', h1: 'heading', h2: 'heading', h3: 'heading', h4: 'heading',
  img: 'image', input: 'field', li: 'row', link: 'link', nav: 'menu', ol: 'list', radio: 'choice', select: 'choice', svg: 'image', table: 'table', textarea: 'field', tr: 'row', ul: 'list',
};

/** An element in a few words, off its lines: `button “Rename”`. `short` is cut to what a label holds. */
function named(lines: string[]): { short: string; full: string } {
  const [, tag, attributes] = /<([a-z][a-z0-9-]*)([^<]*)$/.exec(lines[0])!;
  const attribute = (name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(attributes)?.[1];
  const text = lines.slice(1).join('').replace(/^>/, '').replace(/<[^>]*(?:>|$)/g, ' ');
  const plain = (attribute('aria-label') ?? (text.trim() || attribute('placeholder') || attribute('alt') || attribute('title') || ''))
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const kind = KINDS[attribute('role') ?? ''] ?? KINDS[(tag === 'input' && attribute('type')) || ''] ?? KINDS[tag] ?? 'text';
  const said = (name: string) => (name ? `${kind} “${name}”` : kind);
  return { short: said(plain.length > 40 ? `${plain.slice(0, 39).trimEnd()}…` : plain), full: said(plain) };
}

/** The outermost elements the lines `at` open, each with the line that closes it among them, or null when it is not:
 *  then only its opening tag differs, and the element is on both sides. */
function outermost(lines: string[], at: number[]): Array<{ from: number; to: number | null; tag: string }> {
  const out: Array<{ from: number; to: number | null; tag: string }> = [];
  for (let k = 0; k < at.length; k++) {
    const tag = OPEN.exec(lines[at[k]])?.[1];
    if (!tag) continue;
    let end: number | null = VOID.has(tag) ? k : null;
    for (let depth = 1, i = k + 1; end === null && i < at.length; i++) {
      const open = OPEN.exec(lines[at[i]]);
      if (open) { if (!VOID.has(open[1])) depth += 1; } else if (CLOSE.test(lines[at[i]]) && (depth -= 1) === 0) end = i;
    }
    out.push({ from: at[k], to: end === null ? null : at[end], tag });
    if (end !== null) k = end;
  }
  return out;
}

/** What tells an element from another of its tag: its classes, or all its attributes when it has none, and its name. */
const identity = (lines: string[], { from, to }: { from: number; to: number | null }) =>
  ({ marks: /\sclass="([^"]*)"/.exec(lines[from])?.[1] ?? OPEN.exec(lines[from])?.[0] ?? '', name: named(lines.slice(from, (to ?? from) + 1)).full });

/** An element the second capture no longer has, and the line of the second it stood before. */
export interface Gone { at: number; short: string; full: string }

/**
 * The elements of `a` that `b` has nothing for. An element is gone when the lines that differ hold the whole of it and
 * the other side does not put the same element at its place, reworded or restyled: one of the same tag, with the same
 * classes (or, having none, the same attributes) or the same name. An element that is hidden in `a` was not on the screen.
 */
function goneFrom(a: string[], b: string[], onlyA: number[], onlyB: number[]): Gone[] {
  const inA = new Set(onlyA), inB = new Set(onlyB);
  // The lines both sides have, paired in order: a run of `a`'s own lines stands between two of them.
  const shared = b.map((_, k) => k).filter((k) => !inB.has(k));
  const gone: Gone[] = [];
  let passed = 0;
  for (let k = 0; k < a.length; k++) {
    if (!inA.has(k)) { passed += 1; continue; }
    const run = [k];
    while (inA.has(k + 1)) run.push(++k);
    const at = passed === 0 ? 0 : shared[passed - 1] + 1;
    const instead = outermost(b, Array.from({ length: (shared[passed] ?? b.length) - at }, (_, i) => at + i)).map((e) => ({ ...e, ...identity(b, e) }));
    for (const { from, to, tag } of outermost(a, run)) {
      const was = identity(a, { from, to });
      const same = instead.findIndex((e) => e.tag === tag && (to === null || e.to === null || was.marks === e.marks || was.name === e.name));
      if (same >= 0) instead.splice(same, 1);
      else if (to !== null && !/\shidden(?:[\s=]|$)/.test(a[from])) gone.push({ at, ...named(a.slice(from, to + 1)) });
    }
  }
  return gone;
}

/**
 * Stamps where each element that is gone stood, for the page's script to point at (`journey-render.ts`): on the
 * element that now stands there, `data-jg-before`, or on their parent when it was the last, `data-jg-end`. Each holds
 * `[label, full text]` pairs; the same element gone from several places is counted by its first label, and the other
 * places have an empty one.
 */
function stampGone(lines: string[], gone: Gone[]): string[] {
  const out = [...lines];
  const stamps = new Map<string, Array<[string, string]>>();
  const said = new Set<string>();
  for (const g of gone) {
    const before = OPEN.test(lines[g.at] ?? '');
    const at = before ? g.at : parentOf(lines, g.at) ?? 0;
    const key = `${at} ${before ? 'before' : 'end'}`;
    const count = gone.filter((o) => o.full === g.full).length;
    stamps.set(key, [...(stamps.get(key) ?? []), [said.has(g.full) ? '' : `gone: ${count > 1 ? `${count} × ` : ''}${g.short}`, `gone: ${g.full}`]]);
    said.add(g.full);
  }
  for (const [key, labels] of stamps) {
    const [at, side] = key.split(' ');
    const value = JSON.stringify(labels).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    out[Number(at)] = out[Number(at)].replace(OPEN, (tag) => tag.replace(/^<[a-z][a-z0-9-]*/, (open) => `${open} data-jg-${side}="${value}"`));
  }
  return out;
}

export interface Comparison { a: string; b: string; linesA: number; linesB: number; onlyA: number; onlyB: number; gone: Gone[] }

/** Two captures compared: each side's full text with its differing elements stamped, and the counts. With `pointed`, the
 *  second is what the first becomes: where an element of the first is gone, the second is stamped too. */
export function compare(htmlA: string, htmlB: string, { pointed = false } = {}): Comparison {
  const split = (html: string) => { const lines = html.split('\n'); const at = lines.findIndex((l) => /<body/.test(l)); return { head: lines.slice(0, at), body: lines.slice(at) }; };
  const A = split(htmlA), B = split(htmlB);
  const ca = comparable(htmlA), cb = comparable(htmlB);
  const { onlyA, onlyB } = lineDiff(ca, cb);
  const gone = pointed ? goneFrom(ca, cb, onlyA, onlyB) : [];
  return {
    a: [...A.head, ...mark(A.body, onlyA)].join('\n'),
    b: [...B.head, ...stampGone(mark(B.body, onlyB), gone)].join('\n'),
    linesA: ca.length, linesB: cb.length, onlyA: onlyA.length, onlyB: onlyB.length, gone,
  };
}
