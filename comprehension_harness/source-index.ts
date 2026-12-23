/**
 * source-index.ts — the sites of the source with their identity, over what a stack's `SourceReader` reads
 * (`stack.ts`). The reader says where the calls are; what a site is to the tools is decided here, once for
 * every stack:
 *
 *  - a step's identity is derived, `<file>#<function>#<ordinal>`: the ordinal counts the `narrate` and `event`
 *    sites of one function in source order, so a story's hit is matched to a step by its call site alone;
 *  - an arrival is known by its name, `arrival:<name>`, a section by its function and its headline: neither is
 *    counted among them;
 *  - a site a run recorded at a line that has since moved is found again by its sentence (`siteNow`, `realign`);
 *  - a site the stack could not map to a line of the source is the one call of its file that says what the hit
 *    said (`saying`), or an issue (`realign`, `unplaced`).
 *
 * Every other question goes to the reader as it is asked.
 */
import type { Around, Declaration, Handing, Location, RawSite, Resolution, SourceReader, Story, StoryFrame, StoryHit, SymbolContext } from './stack';

/**
 * What tells a call from the other calls of its file, its kind aside, as a hit and a site both say it: a plan's
 * site its tag, its change and its sentence (a piece has several sites; a `built` call's sentence is empty), a step
 * that names its id that id, any other call its sentence. Null for what says nothing a hit could match: a call
 * whose sentence is no literal, a step only planned (it does nothing), a `planned` hit with no tag.
 */
export function saying(said: Pick<StoryHit, 'kind' | 'step' | 'planned'> & { sentence: string | null }): string | null {
  if (said.kind === 'planned') {
    const p = said.planned;
    return p ? `${p.change} ${p.feature}#${p.slug}${p.place === undefined ? '' : `:${p.place}`} ${JSON.stringify(said.sentence)}` : null;
  }
  if (said.step !== undefined) return `step ${said.step}`;
  return said.sentence === null ? null : `${said.kind} ${JSON.stringify(said.sentence)}`;
}

/** A site as a hit of it would say it (`saying`). */
function siteSaying(site: RawSite): string | null {
  if (site.narration?.planned) return null;
  return saying({ kind: site.kind, sentence: site.sentence, step: site.narration?.id, planned: site.planned });
}

export interface SourceSite extends RawSite {
  /** Among the `narrate`/`event` sites of the function; 0 for a planned site, which its piece's slug names, and
   *  for an arrival or a section. */
  ordinal: number;
  /** `<file>#<function>#<ordinal>`; `arrival:<name>` for an arrival;
   *  `section:<file>#<function>:<headline>` for a section;
   *  `planned:<feature>#<slug>@<file>:<line>` for a planned site (a piece has several). */
  id: string;
}

export class SourceIndex {
  private readonly sitesByFile = new Map<string, Map<number, SourceSite>>();

  private read: Set<string> | null = null;

  /** What the last `realign` could not place (`unplaced`). */
  private unplacedHits: string[] = [];

  constructor(private readonly reader: SourceReader) {}

  /** The shape of a name the stack's language declares (`SourceReader.looksDeclared`). */
  get looksDeclared(): RegExp {
    return this.reader.looksDeclared;
  }

  /** The sites of a file, keyed by line, each with its function and ordinal. */
  sites(file: string): Map<number, SourceSite> {
    let sites = this.sitesByFile.get(file);
    if (sites) return sites;
    const found = this.reader.sites(file);
    sites = new Map();
    const byFn = new Map<string, RawSite[]>();
    for (const s of found) {
      if (s.kind === 'planned') {
        const planned = s.planned!;
        sites.set(s.line, { ...s, ordinal: 0, id: `planned:${planned.feature}#${planned.slug}@${s.file}:${s.line}` });
      } else if (s.kind === 'arrival') {
        sites.set(s.line, { ...s, ordinal: 0, id: `arrival:${s.arrival}` });
      } else if (s.kind === 'section') {
        sites.set(s.line, { ...s, ordinal: 0, id: `section:${s.file}#${s.fn}:${s.sentence}` });
      } else {
        byFn.set(s.fn, [...(byFn.get(s.fn) ?? []), s]);
      }
    }
    for (const [fn, list] of byFn) {
      list.sort((a, b) => a.line - b.line);
      let ordinal = 0;
      for (const s of list) {
        const n = s.narration?.planned ? 0 : ++ordinal;
        sites.set(s.line, { ...s, ordinal: n, id: s.narration?.id ?? `${s.file}#${fn}#${n}` });
      }
    }
    this.sitesByFile.set(file, sites);
    return sites;
  }

  /** Every `planned` call of the source, by file then line — the plan pages' and the archive gate's input. */
  plannedSites(): SourceSite[] {
    const out: SourceSite[] = [];
    for (const file of this.reader.sourceFiles()) {
      for (const site of this.sites(file).values()) if (site.kind === 'planned') out.push(site);
    }
    return out.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  }

  /**
   * Where the site a run recorded at `file:line` is now. A run names a site by its line, and a line moves
   * whenever anything is added above it — a `planned` call, a comment — while the call itself has not changed.
   * So a recorded site is first looked for at its line, holding the sentence the run recorded; failing that, it
   * is the one call of the file, of that kind, with that sentence. Null when neither: the call was removed, its
   * sentence was rewritten, or two calls of the file say the same thing — then the run is truly older than the
   * source and its test must run again.
   */
  siteNow(file: string, line: number, kind: SourceSite['kind'], sentence: string): SourceSite | null {
    let sites: Map<number, SourceSite>;
    try { sites = this.sites(file); } catch { return null; }
    const at = sites.get(line);
    if (at && at.kind === kind && (at.sentence ?? sentence) === sentence) return at;
    const same = [...sites.values()].filter((x) => x.kind === kind && x.sentence === sentence);
    return same.length === 1 ? same[0] : at && at.kind === kind ? at : null;
  }

  /** Moves every hit of `stories` whose site has shifted to where that site is now (`siteNow`), in place;
   *  returns how many moved. Called once, right after the stories are read: everything downstream names a
   *  site by `hit.site`, and then a story stays good across an edit that only moves lines. A hit the stack
   *  could not map is placed first (`place`). */
  realign(stories: Story[]): number {
    this.unplacedHits = this.place(stories);
    let moved = 0;
    for (const story of stories) for (const hit of story.hits) {
      const now = this.siteNow(hit.site.file, hit.site.line, hit.kind, hit.sentence);
      if (!now || now.line === hit.site.line) continue;
      hit.site = { ...hit.site, line: now.line, column: now.column };
      moved += 1;
    }
    return moved;
  }

  /**
   * Places each hit of `stories` whose site the stack could not map (`StoryFrame.mapped`), in place. Its line is
   * where the running code was, which no line of its file holds, so it is put on the one call of its file that
   * says what it said (`saying`), at that call's line and column. A hit that no call or several calls of its file
   * answer is taken out of its story, and the issue returned says why: where it ran is unknown, so it is neither
   * a step of a narrative nor a sign that its story is older than the source.
   */
  private place(stories: Story[]): string[] {
    const issues: string[] = [];
    for (const story of stories) {
      story.hits = story.hits.filter((hit) => {
        if (hit.site.mapped !== false) return true;
        const said = saying(hit);
        let why: string;
        try {
          const candidates = said === null ? [] : [...this.sites(hit.site.file).values()].filter((site) => siteSaying(site) === said);
          if (candidates.length === 1) {
            const { mapped: _, ...site } = hit.site;
            hit.site = { ...site, line: candidates[0].line, column: candidates[0].column };
            return true;
          }
          why = candidates.length ? `${candidates.length} calls of the file say it` : 'no call of the file says it';
        } catch (err) {
          why = `its calls cannot be read: ${err instanceof Error ? err.message : String(err)}`;
        }
        issues.push(`unmapped position ${hit.site.file}:${hit.site.line} for ${toldAs(hit)}: ${why} (a module mocked with importOriginal?) — crossed by "${story.test}" of ${story.file}`);
        return false;
      });
    }
    return issues;
  }

  /** What the last `realign` could not place: a hit the stack could not map, which no single call of its file
   *  says. `--check` fails on each, and the map lists them. */
  unplaced(): string[] {
    return [...this.unplacedHits];
  }

  /** The calls of a file that say the same as another call of it (`saying`): a hit of either that the stack could
   *  not map cannot be placed. */
  sameSayings(): string[] {
    const out: string[] = [];
    for (const file of this.reader.siteFiles()) {
      const lines = new Map<string, number[]>();
      for (const site of this.sites(file).values()) {
        const said = siteSaying(site);
        if (said !== null) lines.set(said, [...(lines.get(said) ?? []), site.line]);
      }
      for (const [said, at] of lines) if (at.length > 1) out.push(`${file}: lines ${at.sort((a, b) => a - b).join(', ')} say the same, ${said} — a hit of one the stack could not map could not be placed`);
    }
    return out;
  }

  /** The test files a story of which crossed a call that is gone (`siteNow` finds none): each is older than the
   *  source, and a run of the file records it again. */
  olderThanSource(stories: Story[]): string[] {
    const gone = (story: Story) => story.hits.some((hit) => !this.siteNow(hit.site.file, hit.site.line, hit.kind, hit.sentence));
    return [...new Set(stories.filter(gone).map((story) => story.file))].sort();
  }

  /** The derived identity of a story's call site. Loud when the story is stale. */
  identity(site: StoryFrame): SourceSite {
    const found = this.sites(site.file).get(site.line);
    if (!found) throw new Error(`comprehension-render: no narrate/event/section/arrival call at ${site.file}:${site.line} — the story is older than the source; re-run its test`);
    return found;
  }

  /** How many narrate sites the function of a site has (one → the ordinal can be left unsaid). */
  siblings(site: SourceSite): number {
    return [...this.sites(site.file).values()].filter((s) => s.fn === site.fn && (s.kind === 'step' || s.kind === 'event')).length;
  }

  /** The `narrate` sites of every source file under one of `folders` — the mechanism folders `--check` sweeps. */
  sitesUnder(folders: string[]): SourceSite[] {
    const out: SourceSite[] = [];
    for (const file of this.reader.sourceFiles()) {
      if (!folders.some((f) => file.startsWith(f))) continue;
      for (const site of this.sites(file).values()) if (site.kind === 'step') out.push(site);
    }
    return out.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  }

  // What follows is the reader's, asked as it is (`SourceReader` says what each answers).

  declaration(file: string, title: string): Declaration { return this.reader.declaration(file, title); }
  resolve(site: SymbolContext, name: string): Resolution { return this.reader.resolve(site, name); }
  resolveUnscoped(name: string, files: readonly string[]): Location | null { return this.reader.resolveUnscoped(name, files); }
  resolveNear(name: string, places: ReadonlyArray<{ file: string; line: number }>): Location | null { return this.reader.resolveNear(name, places); }
  useSite(site: SymbolContext, name: string, at: Location): Location | null { return this.reader.useSite(site, name, at); }
  useIn(file: string, fn: string, name: string, at: Location): Location | null { return this.reader.useIn(file, fn, name, at); }
  sourceFile(token: string): string | null { return this.reader.sourceFile(token); }
  around(site: RawSite): Around | null { return this.reader.around(site); }
  /** Where the source hands on the function running at a place; none where the stack gives none. */
  handed(at: Location): Handing[] { return this.reader.handed?.(at) ?? []; }

  /** Whether the function that runs at a place waited before it; false for a stack that does not say. */
  resumed(at: Location): boolean { return this.reader.resumed?.(at) ?? false; }

  /** Whether code of the source calls the function that runs at a place; true for a stack that does not say, since
   *  a trace that ends there may then have been cut. */
  called(at: Location): boolean { return this.reader.called?.(at) ?? true; }

  /** Whether `file` is one the stack reads calls in: a place built there takes a `built` call, not a comment. */
  reads(file: string): boolean {
    return (this.read ??= new Set(this.reader.sourceFiles())).has(file);
  }

  /** The named functions of a file, by the line of their name; none where the stack gives none. With `text`,
   *  those of that text: the file as an older commit held it. */
  functions(file: string, text?: string): Array<{ fn: string; line: number; endLine: number }> {
    return [...(this.reader.functions?.(file, text) ?? [])].sort((a, b) => a.line - b.line);
  }

  /** The line the name of the function `fn` of `file` is on, and its last line; null when the file holds no
   *  single function of that name. */
  lines(file: string, fn: string): [number, number] | null {
    const named = this.functions(file).filter((f) => f.fn === fn);
    return named.length === 1 ? [named[0].line, named[0].endLine] : null;
  }
  siteFiles(): string[] { return this.reader.siteFiles(); }
  narrativeTestFiles(): string[] { return this.reader.narrativeTestFiles(); }
  narrativeDeclarations() { return this.reader.narrativeDeclarations(); }

  namedSteps(): SourceSite[] {
    return this.sourceSites().filter((s) => s.narration);
  }

  /** Every site of the source files, by file then line. */
  sourceSites(): SourceSite[] {
    return this.reader.siteFiles().flatMap((file) => [...this.sites(file).values()].sort((a, b) => a.line - b.line));
  }
}

/** A hit as an issue names it: its tag for a plan's site, its id for a step that names one, its sentence otherwise. */
function toldAs(hit: StoryHit): string {
  if (hit.planned) return `${hit.planned.change === 'built' ? 'built' : 'planned'} "${hit.planned.feature}#${hit.planned.slug}${hit.planned.place === undefined ? '' : `:${hit.planned.place}`}"`;
  return hit.step !== undefined ? `step "${hit.step}"` : `${hit.kind} "${hit.sentence}"`;
}
