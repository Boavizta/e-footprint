/**
 * plan — a feature's plan as data (`../plan.ts`) and the markdown it reads (`../intent-md.ts`).
 *
 * What is worth fencing: what a reader of the plan page trusts without checking — that a tag is read the same
 * wherever it is written, that a mention of the tag in prose is not counted as a site, that the pieces are told
 * in the order the run crosses them, and that the ownership check says "none", "one" and "two" truthfully.
 *
 * No source reader, no story file, no disk, no project's configuration: the inputs are built here, the test
 * files are read by the smallest title reader (`titles.ts`) and placed by a layout of this folder (`layout.ts`). The tag word is spelled through
 * `TAG` so that no fixture of this file is itself a site when the renderer scans `tests/`.
 */
import { describe, expect, it } from 'vitest';
import { parseIntent, sluggedItems } from '../intent-md';
import {
  commitBlocks, commitsNamed,
  ARRIVAL_BUDGET, BUDGET, SENTENCE_BUDGET, overArrivalBudget, overSentenceBudget,
  assemblePlans, findings, parseTag, parseTodoTitle, replaceSlugRefs, rulesOf, slugRefs, todosByTier, siteLineOf,
  lotLeft, planDocOf, reviewItems, glanceItems, writeAcceptedAnswers, snapshotOf, approvalRefusal, builtLandings, idsToKeep, landingsToFreeze, markOf, markOfComment, scanBuiltComments, stripFile, chainsToFreeze, fixedChains, changedAway, isOpenItem, opensAChange,
  type FeatureDocs, type FrozenLanding, type FunctionLines, type Hunk, type Plan, type PlanFeedback, type PieceCommit, type PlanBaseline, type PlanInput, type PlanSite, type PlanTodo, type StaticSite,
} from '../plan';
import * as plan from '../plan';
import { LAYOUT } from './layout';
import { hashingTitles, lineTitles } from './titles';

const TAG = `@${'planned'}`;
const BUILT = `@${'built'}`;

// The scans ask a stack's title reader what a file's tests are; here it is this folder's own.
const scanPlannedComments = (file: string, text: string) => plan.scanPlannedComments(file, text, lineTitles);
const scanTodos = (file: string, text: string) => plan.scanTodos(file, text, lineTitles);
const testChanges = (feature: string, file: string, before: string, after: string) => plan.testChanges(feature, file, before, after, lineTitles);
const tierOf = LAYOUT.tierOf;

describe('the tag', () => {
  it('is a feature and a slug, both kebab-case, around one #', () => {
    expect(parseTag('occurrence-cap#cut-to-cap', 'x.ts:1')).toEqual({ feature: 'occurrence-cap', slug: 'cut-to-cap' });
    expect(parseTag('f2#a', 'x.ts:1')).toEqual({ feature: 'f2', slug: 'a' });
  });

  it.each(['occurrence-cap', 'Feature#slug', 'feature#Cut_To', 'feature#', '#slug', 'a#b#c', 'a b#c', 'feature#-x'])('throws on "%s", naming where it was written', (tag) => {
    expect(() => parseTag(tag, 'src/a.ts:12')).toThrow(/src\/a\.ts:12 — .* is not <feature>#<slug>/);
  });
});

describe('scanPlannedComments', () => {
  const at = (sites: StaticSite[]) => sites.map((s) => `${s.feature}#${s.slug} ${s.file}:${s.line} | ${s.text}`);

  it('reads a line comment, the comment lines that continue it, and a trailing comment', () => {
    const text = [
      'export interface Prefs {',
      `  // ${TAG} demo#cap-column the cap, null for "All":`,
      '  // a smallint the server clamps.',
      '  rule: number;',
      `  cap: number | null; // ${TAG} demo#cap-type: joins the type`,
      '}',
    ].join('\n');
    expect(at(scanPlannedComments('src/prefs.ts', text))).toEqual([
      'demo#cap-column src/prefs.ts:2 | the cap, null for "All": a smallint the server clamps.',
      'demo#cap-type src/prefs.ts:5 | joins the type',
    ]);
  });

  it('reads a docblock line up to the next blank or tagged line', () => {
    const text = ['/**', ' * The schema.', ` * ${TAG} demo#dexie-version the store gains the column`, ' *   in version 12.', ' *', ' * Unrelated.', ' */'].join('\n');
    expect(at(scanPlannedComments('src/db.ts', text))).toEqual(['demo#dexie-version src/db.ts:3 | the store gains the column in version 12.']);
  });

  it('reads the comment syntax of the file: -- in SQL, an HTML comment in markdown', () => {
    expect(at(scanPlannedComments('specs/features/demo/078.sql', `-- ${TAG} demo#cap-column\n-- nullable, 1 to 20\nALTER TABLE t ADD c smallint;`))).toEqual(['demo#cap-column specs/features/demo/078.sql:1 | nullable, 1 to 20']);
    expect(at(scanPlannedComments('specs/conventions.md', `Text.\n<!-- ${TAG} demo#doc-settings — the section lists three figures,\n     and will list four -->\nMore.`))).toEqual(['demo#doc-settings specs/conventions.md:2 | the section lists three figures, and will list four']);
    expect(at(scanPlannedComments('supabase/README.md', `<!-- ${TAG} demo#doc-readme: one line -->`))).toEqual(['demo#doc-readme supabase/README.md:1 | one line']);
  });

  it('does not count a mention: prose, inline code, a string, another language\'s comment syntax', () => {
    expect(scanPlannedComments('specs/a.md', `A comment \`${TAG} demo#cut\` where there is no runtime line.\n// ${TAG} demo#cut is not a markdown comment\n\`<!-- ${TAG} demo#cut -->\` in backticks`)).toEqual([]);
    expect(scanPlannedComments('src/a.ts', `const doc = '${TAG} demo#cut';\nconst sql = '-- ${TAG} demo#cut';\nconst s = '//${TAG} demo#cut';`)).toEqual([]);
    expect(scanPlannedComments('src/a.ts', `/** The word ${TAG} in a sentence is no tag. */`)).toEqual([]);
    expect(scanPlannedComments('tests/a.json', `{ "x": "// ${TAG} demo#cut" }`)).toEqual([]);
  });

  it('reads the place a tag names, as a call\'s tag names one, and refuses one on what goes', () => {
    const [hook, doc, typed] = scanPlannedComments('src/hooks.py', `# ${TAG} demo#cut:can-delete-hook a can_delete hook names the holders that block\n\n# ${TAG} demo#cut a line of a doc\n\n# ${TAG} demo#cut: joins the type`);
    expect([hook.place, hook.slug, hook.text]).toEqual(['can-delete-hook', 'cut', 'a can_delete hook names the holders that block']);
    // A tag that names none reads as it did, a colon after it included.
    expect([doc.place, typed.place, typed.text]).toEqual([undefined, undefined, 'joins the type']);
    expect(() => scanPlannedComments('src/hooks.py', `# ${TAG}.remove demo#cut:the-hook held elsewhere`)).toThrow(/src\/hooks\.py:1 — "demo#cut:the-hook" names a place, and what goes has none: a removal is tagged "demo#cut"/);
    expect(() => scanPlannedComments('src/hooks.py', `# ${TAG} demo#cut:The_Hook a hook`)).toThrow(/src\/hooks\.py:1 — "demo#cut:The_Hook" is not <feature>#<slug>/);
  });

  it('throws on a malformed tag with the file and the line', () => {
    expect(() => scanPlannedComments('src/a.ts', `const a = 1;\n// ${TAG} demo cut-to-cap`)).toThrow(/src\/a\.ts:2 — "demo" is not <feature>#<slug>/);
    expect(() => scanPlannedComments('x.sql', `-- ${TAG} Demo#Cut`)).toThrow(/x\.sql:1/);
  });
});

describe('scanBuiltComments', () => {
  it('reads the comment that stands for a built place, in the file\'s own syntax, with its place', () => {
    const at = (file: string, text: string) => scanBuiltComments(file, text).map((c) => `${c.feature}#${c.slug}:${c.place} ${c.file}:${c.line}:${c.column}`);
    expect(at('static/panel.js', `(function () {\n    // ${BUILT} demo#panel:the-filter\n    listen();\n})();`)).toEqual(['demo#panel:the-filter static/panel.js:2:8']);
    expect(at('static/panel.scss', `/* ${BUILT} demo#panel:the-row */\n.row { margin: 0; }`)).toEqual(['demo#panel:the-row static/panel.scss:1:4']);
    expect(at('docs/panel.md', `<!-- ${BUILT} demo#panel:the-page -->`)).toEqual(['demo#panel:the-page docs/panel.md:1:6']);
  });

  it('reads neither a planned comment, nor the word in prose or in a string', () => {
    expect(scanBuiltComments('static/panel.js', `// ${TAG} demo#panel:the-filter a listener filters the entries\nconst s = '// ${BUILT} demo#panel:the-filter';`)).toEqual([]);
    expect(scanBuiltComments('docs/panel.md', `A place is marked \`<!-- ${BUILT} demo#panel:the-page -->\` once written.`)).toEqual([]);
    expect(scanPlannedComments('static/panel.js', `// ${BUILT} demo#panel:the-filter`)).toEqual([]);
  });

  it('refuses one that names no place, with the file and the line', () => {
    expect(() => scanBuiltComments('static/panel.js', `\n// ${BUILT} demo#panel`)).toThrow(/static\/panel\.js:2 — "demo#panel" is not <feature>#<slug>:<place>/);
  });
});

describe('stripFile', () => {
  const none = () => null;

  it('takes a feature\'s built comments off: the line of one that has it to itself, the comment alone otherwise', () => {
    const text = ['(function () {', `    // ${BUILT} demo#panel:the-filter`, `    listen(); // ${BUILT} demo#panel:the-count`, `    /* ${BUILT} demo#panel:the-row */ draw();`, `    // ${BUILT} other#panel:kept`, '})();'].join('\n');
    expect(stripFile('static/panel.js', text, 'demo', none)).toEqual({
      text: ['(function () {', '    listen();', '    draw();', `    // ${BUILT} other#panel:kept`, '})();'].join('\n'),
      taken: [
        { line: 2, kind: 'built', was: `// ${BUILT} demo#panel:the-filter` },
        { line: 3, kind: 'built', was: `listen(); // ${BUILT} demo#panel:the-count` },
        { line: 4, kind: 'built', was: `/* ${BUILT} demo#panel:the-row */ draw();` },
      ],
      stripped: false,
    });
  });

  it('hands the stack what is left, and gives each line the stack names its number in the file as it was', () => {
    const text = [`// ${BUILT} demo#panel:the-filter`, 'listen();', `// ${BUILT} demo#panel:the-count`, "it('demo#panel: counts', () => {});"].join('\n');
    const stack = (_file: string, left: string) => ({ text: left.replace('demo#panel: ', ''), taken: [{ line: left.split('\n').findIndex((l) => l.includes('demo#panel')) + 1, kind: 'title' as const, was: 'demo#panel: counts' }] });
    expect(stripFile('tests/panel.test.js', text, 'demo', stack)).toEqual({
      text: "listen();\nit('counts', () => {});",
      taken: [
        { line: 1, kind: 'built', was: `// ${BUILT} demo#panel:the-filter` },
        { line: 3, kind: 'built', was: `// ${BUILT} demo#panel:the-count` },
        { line: 4, kind: 'title', was: 'demo#panel: counts' },
      ],
      stripped: true,
    });
  });

  it('leaves a file with none as it is, and refuses a comment that does not close on its line', () => {
    expect(stripFile('static/panel.js', 'listen();\n', 'demo', none)).toEqual({ text: 'listen();\n', taken: [], stripped: false });
    expect(() => stripFile('static/panel.scss', `/* ${BUILT} demo#panel:the-row\n   and a note */`, 'demo', none)).toThrow(/static\/panel\.scss:1 — the `@built` comment does not close on its line/);
  });
});

describe('scanTodos', () => {
  const file = [
    "import { it } from 'vitest';",
    "describe('band', () => {",
    "  it.todo('demo#cut-to-cap: a due word lists its two latest sentences [rule-is-the-judge]');",
    "  test.todo('demo#cut-to-cap: a tie at the cut is read in reading order');",
    "  it.todo('not tagged at all');",
    "  it('demo#cut-to-cap: a test written keeps its tag [count-exceeds-list]', () => {});",
    "  it('auth#login: lists the due words', () => {});",
    "  it('Demo#3: opens like a tag and is not one', () => {});",
    "  it.todo('demo#save: returns [1, 2]');",
    '});',
  ].join('\n');

  it('reads the tag, the title and the rule a title ends with: a todo is a test to write, a tagged test one written', () => {
    expect(scanTodos('tests/domain/band.test.ts', file).map((t) => [`${t.feature}#${t.slug}`, t.line, t.title, t.rule, t.written])).toEqual([
      ['demo#cut-to-cap', 3, 'a due word lists its two latest sentences', 'rule-is-the-judge', false],
      ['demo#cut-to-cap', 4, 'a tie at the cut is read in reading order', null, false],
      ['demo#cut-to-cap', 6, 'a test written keeps its tag', 'count-exceeds-list', true],
      // Read here as any well-formed tag is; the caller keeps the written tests of features in flight.
      ['auth#login', 7, 'lists the due words', null, true],
      ['demo#save', 9, 'returns [1, 2]', null, false],
    ]);
  });

  it('throws on a title that opens like a tag and is not one', () => {
    expect(() => scanTodos('tests/a.test.ts', "it.todo('Demo#Cut: shouts');")).toThrow(/tests\/a\.test\.ts:1 — "Demo#Cut" is not <feature>#<slug>/);
    expect(parseTodoTitle('handles issue #12: fine', 'x:1')).toBeNull();
  });
});

describe('tierOf', () => {
  const truths = "const TRUTH = 'tests/db/user-preferences-column-posture.test.ts';";
  it('is where the file stands: a narrative, a server test a step names as its truth, else unit', () => {
    expect(tierOf('tests/narratives/review.test.tsx', truths)).toBe('narrative');
    expect(tierOf('tests/db/user-preferences-column-posture.test.ts', truths)).toBe('server');
    expect(tierOf('tests/db/other.test.ts', truths)).toBe('unit');
    expect(tierOf('tests/edge/split.test.ts', '')).toBe('unit');
    expect(tierOf('tests/domain/review.test.ts', truths)).toBe('unit');
  });
});

describe('parseIntent', () => {
  const md = ['# The cap', '', 'Lead line one', 'and two.', '', '## Behavioral requirements', '', '- **rule-a** The first rule,', '  continued.', '- **rule-b** The second.', '', '## Decision', '', '#cut-to-cap opens a paragraph and is no heading.'].join('\n');

  it('parses the title, the lead, the sections, and takes an item\'s slug off its text', () => {
    const intent = parseIntent(md, 'spec.md');
    expect(intent.title).toBe('The cap');
    expect(intent.lead).toEqual([{ kind: 'p', text: 'Lead line one and two.', line: 3 }]);
    expect(sluggedItems(intent, 'Behavioral requirements')).toEqual([
      { slug: 'rule-a', text: 'The first rule, continued.', line: 8 },
      { slug: 'rule-b', text: 'The second.', line: 10 },
    ]);
    expect(intent.sections[1].blocks).toEqual([{ kind: 'p', text: '#cut-to-cap opens a paragraph and is no heading.', line: 14 }]);
  });

  it('throws, with the line, on structure a section does not hold', () => {
    expect(() => parseIntent('# T\n\n## S\n\n### deeper', 'plan.md')).toThrow(/plan\.md:5/);
    expect(() => parseIntent('no title', 'plan.md')).toThrow(/plan\.md:1/);
  });

  it('holds every rule to a slug, and to a slug of its own', () => {
    expect(() => rulesOf(parseIntent('# T\n\n## Behavioral requirements\n\n- **rule-a** One.\n- A rule with no name.', 'spec.md'), 'spec.md')).toThrow(/spec\.md:6/);
    expect(() => rulesOf(parseIntent('# T\n\n## Behavioral requirements\n\n- **rule-a** One.\n- **rule-a** Two.', 'spec.md'), 'spec.md')).toThrow(/spec\.md:6 — two rules are named "rule-a"/);
    expect(rulesOf(parseIntent('# T\n\n## Other\n\n- x', 'spec.md'), 'spec.md')).toEqual([]);
  });

  it('allows a spec without additional requirements, but never silently drops the former section', () => {
    expect(rulesOf(parseIntent('# T\n\n## The change\n\nUse one source.\n', 'spec.md'), 'spec.md')).toEqual([]);
    expect(() => rulesOf(parseIntent('# T\n\n## Rules no screen shows\n\n- **still-required** Preserve this.\n', 'spec.md'), 'spec.md'))
      .toThrow(/spec\.md:3 — rename .* to "Behavioral requirements"/);
  });
});

describe('slug references of plan.md', () => {
  it('finds each #slug once, in order, and leaves anchors and prose alone', () => {
    expect(slugRefs('Decided in #cut-to-cap (and #save). See `#cut-to-cap`; not a#b, not page.html#top.')).toEqual(['cut-to-cap', 'save']);
    expect(replaceSlugRefs('#a then (#b)', (s) => `<${s}>`)).toBe('<a> then (<b>)');
  });
});

// ── assembly ───────────────────────────────────────────────────────────────────

const site = (slug: string, file: string, line: number, crossedBy: PlanSite['crossedBy'] = [], change: PlanSite['change'] = 'changed'): PlanSite => ({
  feature: 'demo', slug, id: `planned:demo#${slug}@${file}:${line}`, file, line, column: 3, fn: 'fn', change, ...(change === 'changed' || change === 'added' ? { place: `at-${line}` } : {}), sentence: `${slug} happens.`, signature: change === 'added' ? 'export function fn()' : null,
  crossedBy, reachedBy: [], expect: null, distinct: [], seenBy: [],
});
const comment = (slug: string, file: string, line: number, removes = false): StaticSite => ({ feature: 'demo', slug, file, line, column: 4, text: `${slug} in a comment`, removes, on: null });
const todo = (slug: string, file: string, line: number, rule: string | null = null, tier: PlanTodo['tier'] = 'unit'): PlanTodo => ({ feature: 'demo', slug, file, line, column: 3, title: `${slug} is tested`, rule, tier, written: false, reproduction: false, run: null, body: null });
const crossed = (narrative: string, at: number) => ({ narrative, at, step: null });

const SPEC = '# Demo\n\n## Behavioral requirements\n\n- **owned-once** One owner.\n- **owned-twice** Two owners.\n- **owned-by-none** No owner.\n';
const PLAN = '# The plan\n\nLead.\n\n## Where the cap is applied\n\nIn the reader: #cut and #save.\n\n## The column\n\n- #cap-column is nullable.\n- #ghost is named and does not exist.\n';
const docs = (plan: string | null = PLAN, spec: string | null = SPEC, folderExists = true) => (feature: string): FeatureDocs => ({
  folderExists,
  plan: plan === null ? null : { file: `specs/features/${feature}/plan.md`, intent: parseIntent(plan, 'plan.md') },
  spec: spec === null ? null : { file: `specs/features/${feature}/spec.md`, intent: parseIntent(spec, 'spec.md') },
});
const NARRATIVES: PlanInput['narratives'] = [
  { title: 'The settings provider', tags: ['mechanism'] },
  { title: 'The learner changes the rule', tags: [] },
  { title: 'The band under a sentence', tags: [] },
];
const assemble = (input: Partial<PlanInput>) => assemblePlans({ sites: [], statics: [], todos: [], narratives: NARRATIVES, docs: docs(), layout: LAYOUT, ...input });
/** What an approval writes of a plan as it stands: its units, and the ids its places give themselves. */
const approvalOf = (plan: ReturnType<typeof assemble>[number]): Pick<PlanBaseline, 'units' | 'ids'> => ({
  units: plan.snapshot.units,
  ids: Object.fromEntries(plan.pieces.map((piece) => [piece.slug, idsToKeep(piece)] as const).filter(([, ids]) => Object.keys(ids).length > 0)),
});

describe('assemblePlans', () => {
  it('makes one piece of every site that shares a slug: calls, comments and tests of any tier', () => {
    const [plan] = assemble({
      sites: [site('cut', 'src/reader.ts', 40), site('cut', 'src/band.tsx', 12)],
      statics: [comment('cut', 'src/types.ts', 7)],
      todos: [todo('cut', 'tests/narratives/review.test.tsx', 90, null, 'narrative'), todo('cut', 'tests/db/prefs.test.ts', 5, null, 'server'), todo('cut', 'tests/domain/cut.test.ts', 3)],
    });
    expect(plan.feature).toBe('demo');
    expect(plan.pieces.map((s) => s.slug)).toEqual(['cut']);
    const [piece] = plan.pieces;
    expect(piece.sites.map((s) => s.file)).toEqual(['src/band.tsx', 'src/reader.ts']);
    expect(piece.statics.map((s) => s.file)).toEqual(['src/types.ts']);
    const tiers = todosByTier(piece);
    expect([tiers.narrative.length, tiers.server.length, tiers.unit.length]).toEqual([1, 1, 1]);
  });

  it('tells the pieces in run order: by narrative, product first, each piece where a canonical story first crosses it', () => {
    const [plan] = assemble({
      sites: [
        // The band's story crosses `cut` (at 9, through its second site) after `fetch` (at 4).
        site('cut', 'src/a.ts', 1, [crossed('The band under a sentence', 30)]),
        site('cut', 'src/z.ts', 1, [crossed('The band under a sentence', 9)]),
        site('fetch', 'src/b.ts', 1, [crossed('The band under a sentence', 4)]),
        // The settings story crosses `save`, then `mirror`; the mechanism crosses `save` too, earlier: told once.
        site('mirror', 'src/c.ts', 1, [crossed('The learner changes the rule', 8)]),
        site('save', 'src/d.ts', 1, [crossed('The settings provider', 1), crossed('The learner changes the rule', 5)]),
        // Only the mechanism crosses `gate`.
        site('gate', 'src/e.ts', 1, [crossed('The settings provider', 2)]),
      ],
    });
    expect(plan.groups.map((g) => [g.kind, g.narrative, g.pieces.map((s) => s.slug)])).toEqual([
      ['narrative', 'The band under a sentence', ['fetch', 'cut']],
      ['narrative', 'The learner changes the rule', ['save', 'mirror']],
      ['narrative', 'The settings provider', ['gate']],
    ]);
    expect(plan.pieces.map((s) => s.slug)).toEqual(['fetch', 'cut', 'save', 'mirror', 'gate']);
  });

  it('lists after them the pieces no canonical story crosses, then the pieces with no runtime line, in file order', () => {
    const [plan] = assemble({
      sites: [site('crossed', 'src/a.ts', 1, [crossed('The band under a sentence', 0)]), site('shell', 'src/new.ts', 3, [], 'added'), site('untold', 'src/lonely.ts', 9)],
      statics: [comment('type', 'src/types.ts', 7), comment('cap-column', 'specs/features/demo/078-cap.sql', 1), comment('cap-column', 'supabase/README.md', 40), comment('shell', 'src/types.ts', 2)],
      todos: [todo('test-only', 'tests/domain/x.test.ts', 4)],
    });
    expect(plan.groups.map((g) => [g.kind, g.pieces.map((s) => s.slug)])).toEqual([
      ['narrative', ['crossed']],
      ['uncrossed', ['untold', 'shell']],
      ['static', ['cap-column', 'type', 'test-only']],
    ]);
    // The feature folder's tagged .sql is the piece's proposed migration; a comment elsewhere is a plain site.
    expect(plan.pieces.find((s) => s.slug === 'cap-column')!.sql).toEqual(['specs/features/demo/078-cap.sql']);
    expect(plan.pieces.find((s) => s.slug === 'type')!.sql).toEqual([]);
  });

  it('links plan.md both ways: a section names its pieces, a piece lists the sections naming it', () => {
    const [plan] = assemble({ sites: [site('cut', 'src/a.ts', 1), site('save', 'src/b.ts', 1)], statics: [comment('cap-column', 'x.sql', 1), comment('orphan', 'src/t.ts', 1)] });
    expect(plan.doc!.title).toBe('The plan');
    expect(plan.doc!.sections.map((s) => [s.anchor, s.slugs])).toEqual([
      ['decision-where-the-cap-is-applied', ['cut', 'save']],
      ['decision-the-column', ['cap-column', 'ghost']],
    ]);
    const decided = (slug: string) => plan.pieces.find((s) => s.slug === slug)!.decidedIn.map((s) => s.title);
    expect(decided('cut')).toEqual(['Where the cap is applied']);
    expect(decided('cap-column')).toEqual(['The column']);
    expect(decided('orphan')).toEqual([]);
    expect(plan.unknownRefs).toEqual([{ slug: 'ghost', section: 'The column', line: 9 }]);
  });

  it('reads a piece\'s own section: its statement, its reason, the one point to confirm', () => {
    const md = [
      '# P', '', '## #cut', '', 'The reader cuts each word to the cap.', '', 'Two cuts, because of ties.', '', '- the first on stamps', '',
      'To confirm: **Ties are kept by the first cut.** The alternative reads every row.', '',
      '## #save', '', 'The cap is saved with the rule.', '', 'To confirm: a question with no bold part', '',
      '## Across', '', 'Both #cut and #save regenerate the snapshot.', '',
    ].join('\n');
    const [plan] = assemble({ sites: [site('cut', 'src/a.ts', 1), site('save', 'src/b.ts', 1), site('bare', 'src/c.ts', 1)], docs: docs(md, null) });
    const piece = (slug: string) => plan.pieces.find((s) => s.slug === slug)!;
    expect(piece('cut').doc).toMatchObject({
      what: 'The reader cuts each word to the cap.',
      why: [{ kind: 'p', text: 'Two cuts, because of ties.' }, { kind: 'ul', items: [{ text: 'the first on stamps' }] }],
      ask: { question: 'Ties are kept by the first cut.', detail: 'The alternative reads every row.', line: 11 },
      section: { anchor: 'piece-cut', piece: 'cut', line: 3 },
    });
    expect(piece('save').doc!.ask).toEqual({ question: 'a question with no bold part', detail: '', commits: [], line: 17 });
    expect(piece('save').doc!.why).toEqual([]);
    expect(piece('bare').doc).toBeNull();
    // A piece's own section is not a decision across pieces; the section that names both is.
    expect(piece('cut').decidedIn.map((s) => s.title)).toEqual(['Across']);
    expect(plan.unknownRefs).toEqual([]);
  });

  it('refuses a piece section that does not open with its statement, asks twice, or is titled with more than its tag', () => {
    const one = (md: string) => () => assemble({ sites: [site('cut', 'src/a.ts', 1)], docs: docs(md, null) });
    expect(one('# P\n\n## #cut\n\n- a list first\n')).toThrow(/plan\.md:3 — "## #cut" opens with its statement/);
    expect(one('# P\n\n## #cut\n\nTo confirm: a question first\n')).toThrow(/opens with its statement/);
    expect(one('# P\n\n## #cut\n\nIt cuts.\n\nTo confirm: one\n\nTo confirm: two\n')).toThrow(/plan\.md:9 — "## #cut" holds 2 "To confirm:" paragraphs/);
    expect(one('# P\n\n## #cut the reader\n\nIt cuts.\n')).toThrow(/plan\.md:3 — "## #cut the reader": a piece's section is titled with its tag alone/);
  });

  it('reads a refactoring marker as piece metadata without spending its prose budgets', () => {
    const reason = Array(BUDGET.why).fill('reason').join(' ');
    const md = `# P\n\n## #cut\n\nKind: refactoring\n\nThe reader cuts.\n\n${reason}\n\n## #save\n\nSave sends it.\n`;
    const [made] = assemble({ sites: [site('cut', 'src/a.ts', 1), site('save', 'src/b.ts', 1)], docs: docs(md, null) });
    expect(made.pieces[0].doc).toMatchObject({ kind: 'refactoring', what: 'The reader cuts.', why: [{ text: reason }] });
    expect(made.pieces[1].doc!.kind).toBeNull();
    expect(made.snapshot.units.find((u) => u.name === '#cut')!.facets.kind).toEqual(['refactoring']);
    expect(made.snapshot.units.find((u) => u.name === '#save')!.facets).not.toHaveProperty('kind');
    expect(findings(made).failures).toEqual([]);
  });

  it.each([
    ['## #cut\n\nKind: cleanup\n\nIt cuts.', /the piece kind is "Kind: refactoring"/],
    ['## #cut\n\nKind: refactoring\nIt cuts.', /a paragraph of its own/],
    ['## #cut\n\nIt cuts.\n\nKind: refactoring', /stands once, immediately after/],
    ['## #cut\n\nKind: refactoring\n\nKind: refactoring\n\nIt cuts.', /stands once, immediately after/],
    ['## #cut\n\nKind: refactoring', /opens with its statement/],
    ['## Across\n\nKind: refactoring', /belongs to a piece's section/],
  ])('refuses invalid piece metadata: %s', (section, error) => {
    expect(() => assemble({ sites: [site('cut', 'src/a.ts', 1)], docs: docs(`# P\n\n${section}\n`, null) })).toThrow(error);
  });

  it('gives each rule of spec.md its owners: none, one, two — and sets apart a claim on no rule', () => {
    const [plan] = assemble({
      docs: docs(null),
      todos: [
        todo('cut', 'tests/narratives/review.test.tsx', 10, 'owned-once', 'narrative'),
        todo('cut', 'tests/narratives/review.test.tsx', 11, 'owned-twice', 'narrative'),
        todo('save', 'tests/domain/save.test.ts', 4, 'owned-twice'),
        todo('save', 'tests/domain/save.test.ts', 5, 'not-a-rule'),
        todo('save', 'tests/domain/save.test.ts', 6),
      ],
    });
    expect(plan.rules.map((r) => [r.slug, r.owners.map((o) => `${o.file}:${o.line}`)])).toEqual([
      ['owned-once', ['tests/narratives/review.test.tsx:10']],
      ['owned-twice', ['tests/domain/save.test.ts:4', 'tests/narratives/review.test.tsx:11']],
      ['owned-by-none', []],
    ]);
    expect(plan.unknownRules.map((t) => t.rule)).toEqual(['not-a-rule']);

    const { failures, info } = findings(plan);
    expect(failures).toEqual([
      'planned: tests/domain/save.test.ts:5 claims [not-a-rule], which is no rule of specs/features/demo/spec.md',
      'planned: rule demo [owned-twice] has 2 owners, and a rule has one — tests/domain/save.test.ts:4, tests/narratives/review.test.tsx:11',
    ]);
    expect(info).toContain('rule [owned-by-none] has no owner yet (specs/features/demo/spec.md:7)');
    expect(info.some((line) => line.includes('owned-once'))).toBe(false);
  });

  it('refuses a title that ends with a bracket holding no slug: it claims no rule, and the strip of an archive would leave it', () => {
    // As a title reader gives them: a phrase in a bracket is no rule, so it is still on the title.
    const titled = (line: number, title: string) => ({ ...todo('save', 'tests/domain/save.test.ts', line), ...parseTodoTitle(`demo#save: ${title}`, `tests/domain/save.test.ts:${line}`)! });
    const todos = [titled(4, 'a kept split lands [no silent hole]'), titled(5, 'the list holds [owned-once]'), titled(6, 'reads [1, 2] in order'), titled(7, 'ends on a bracket []')];
    expect(todos.map((t) => [t.title, t.rule])).toEqual([
      ['a kept split lands [no silent hole]', null], ['the list holds', 'owned-once'], ['reads [1, 2] in order', null], ['ends on a bracket []', null],
    ]);
    const [plan] = assemble({ docs: docs(null), todos });
    expect(findings(plan).failures).toEqual([4, 7].map((line) => expect.stringMatching(new RegExp(`^planned: tests/domain/save\\.test\\.ts:${line} ends with \\[.*\\], which claims no rule — a rule of the spec is claimed by its kebab-case slug, as \\[the-rule\\], and a title that claims none ends with no bracket$`))));
    expect(findings(plan).failures[0]).toContain('ends with [no silent hole], which');
  });

  it('gives a rule to the planned case that holds it, not to the written test a comment of the plan removes', () => {
    const written = { ...todo('save', 'tests/domain/save.test.ts', 4, 'owned-twice'), written: true };
    const goes = { ...comment('save', 'tests/domain/save.test.ts', 2, true), on: 'test "demo#save: save is tested [owned-twice]"' };
    const [plan] = assemble({ docs: docs(null), statics: [goes], todos: [todo('cut', 'tests/narratives/review.test.tsx', 11, 'owned-twice', 'narrative'), written] });
    expect(plan.rules.find((r) => r.slug === 'owned-twice')!.owners.map((o) => `${o.file}:${o.line}`)).toEqual(['tests/narratives/review.test.tsx:11']);
    expect(findings(plan).failures.filter((f) => f.includes('owners'))).toEqual([]);
  });

  it('a rule waived in plan.md needs no owner; a waiver and a test together fail, and so does a waiver of no rule', () => {
    const md = '# P\n\n## Rules no test holds\n\n- **owned-by-none** True by the order of the code: the cut is made before the read.\n- **owned-once** To confirm: A test would restate the code.\n- **ghost-rule** Names nothing.\n';
    const [plan] = assemble({
      docs: docs(md),
      todos: [todo('cut', 'tests/narratives/review.test.tsx', 10, 'owned-once', 'narrative')],
    });
    expect(plan.doc!.sections).toEqual([]);
    expect(plan.rules.map((r) => [r.slug, r.waiver && [r.waiver.reason, r.waiver.toConfirm, r.waiver.line]])).toEqual([
      ['owned-once', ['A test would restate the code.', true, 6]],
      ['owned-twice', null],
      ['owned-by-none', ['True by the order of the code: the cut is made before the read.', false, 5]],
    ]);
    const { failures, info } = findings(plan);
    expect(failures).toEqual([
      'planned: rule demo [owned-once] has a test (tests/narratives/review.test.tsx:10) and a waiver (specs/features/demo/plan.md:6), and a rule has one or the other',
      'planned: specs/features/demo/plan.md:7 waives [ghost-rule], which is no rule of specs/features/demo/spec.md',
    ]);
    expect(info).toContain('rule [owned-twice] has no owner yet (specs/features/demo/spec.md:6)');
    expect(info.some((line) => line.includes('owned-by-none'))).toBe(false);
    expect(findings(plan, true).failures).toContain('archive demo: the waiver of [owned-once] still opens "To confirm:" (specs/features/demo/plan.md:6)');
    expect(findings(plan, true).failures.some((line) => line.includes('[owned-by-none]'))).toBe(false);
  });

  it('refuses a waivers section that is not a list of named rules, and a reason over its budget', () => {
    const one = (md: string) => () => assemble({ sites: [site('cut', 'src/a.ts', 1)], docs: docs(md) });
    expect(one('# P\n\n## Rules no test holds\n\nSome prose.\n')).toThrow(/plan\.md:5 — "## Rules no test holds" holds a list and nothing else/);
    expect(one('# P\n\n## Rules no test holds\n\n- no rule named\n')).toThrow(/plan\.md:5 — a waiver names its rule in bold/);
    expect(one('# P\n\n## Rules no test holds\n\n- **owned-once** To confirm:\n')).toThrow(/a waiver names its rule in bold, then says why/);
    expect(one('# P\n\n## Rules no test holds\n\n- **owned-once** One.\n- **owned-once** Two.\n')).toThrow(/plan\.md:6 — two waivers name \[owned-once\]/);
    const [plan] = assemble({ sites: [site('cut', 'src/a.ts', 1)], docs: docs(`# P\n\n## Rules no test holds\n\n- **owned-once** ${'word '.repeat(61)}\n`) });
    expect(findings(plan).failures).toEqual(['planned: specs/features/demo/plan.md:5 [owned-once] says why no test holds it in 61 words, and the budget is 60 — one reason: what makes the rule true without a test']);
  });

  it('carries the spec\'s journey cases of its feature, and the archive fails while one remains', () => {
    // The cases as a stack's title reader gives them for a journey test (`TestFile.journeyCases`).
    const cases = [
      { feature: 'demo', journey: 'Change the rule', screen: 'rule-card', title: 'a fourth row sits under the three', file: 'tests/e2e/journeys/a.journey.spec.ts', line: 3, column: 3 },
      { feature: 'other', journey: 'Change the rule', screen: 'rule-card', title: 'not ours', file: 'tests/e2e/journeys/a.journey.spec.ts', line: 4, column: 3 },
    ];
    const [plan, ...rest] = assemble({ sites: [site('cut', 'src/a.ts', 1)], journeyCases: cases });
    // A feature only a journey case names has a spec and no plan yet: no plan is made for it.
    expect(rest).toEqual([]);
    expect(plan.journeyCases.map((c) => c.title)).toEqual(['a fourth row sits under the three']);
    expect(findings(plan).failures.some((line) => line.includes('journey case'))).toBe(false);
    expect(findings(plan, true).failures).toContain('archive demo: 1 journey case of the spec remains to write — tests/e2e/journeys/a.journey.spec.ts:3');
  });

  it('keeps features apart', () => {
    const plans = assemble({ sites: [site('cut', 'src/a.ts', 1), { ...site('cut', 'src/b.ts', 1), feature: 'other' }] });
    expect(plans.map((p) => [p.feature, p.pieces.length, p.pieces[0].sites[0].file])).toEqual([['demo', 1, 'src/a.ts'], ['other', 1, 'src/b.ts']]);
  });
});

describe('findings', () => {
  it('fails a site whose feature folder is gone and a #slug of plan.md that names no piece', () => {
    const [plan] = assemble({ sites: [site('cut', 'src/a.ts', 1)], docs: docs(PLAN, null, false) });
    const { failures, info } = findings(plan);
    expect(failures).toEqual([
      'planned: specs/features/demo/ does not exist, yet 1 site names it (src/a.ts:1)',
      'planned: specs/features/demo/plan.md:5 "Where the cap is applied" names #save, which is no piece of demo',
      'planned: specs/features/demo/plan.md:9 "The column" names #cap-column, which is no piece of demo',
      'planned: specs/features/demo/plan.md:9 "The column" names #ghost, which is no piece of demo',
    ]);
    expect(info).toEqual(['piece #cut has no section "## #cut" in specs/features/demo/plan.md']);
  });

  it('lists a piece with no section of its own in plan.md, and nothing when there is no plan.md', () => {
    const input = { sites: [site('cut', 'src/a.ts', 1)], statics: [comment('orphan', 'src/t.ts', 1)] };
    expect(findings(assemble({ ...input, docs: docs('# P\n\n## #cut\n\nThe reader cuts.\n', null) })[0])).toEqual({ failures: [], info: ['piece #orphan has no section "## #orphan" in specs/features/demo/plan.md'] });
    expect(findings(assemble({ ...input, docs: docs(null, null) })[0])).toEqual({ failures: [], info: [] });
  });

  it('fails a section titled after a piece no site carries', () => {
    const [plan] = assemble({ sites: [site('cut', 'src/a.ts', 1)], docs: docs('# P\n\n## #cut\n\nThe reader cuts.\n\n## #gone\n\nA piece that was dropped.\n', null) });
    expect(findings(plan).failures).toEqual(['planned: specs/features/demo/plan.md:7 "#gone" names #gone, which is no piece of demo']);
  });

  it('fails each piece over its budget, naming where the rest belongs', () => {
    const long = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
    const md = `# P\n\n## #cut\n\n${long(BUDGET.what + 1)}\n\n${long(BUDGET.why)}\n\n- one more\n\nTo confirm: **${long(BUDGET.ask)}** more\n`;
    const [plan] = assemble({
      sites: [{ ...site('cut', 'src/a.ts', 1), sentence: long(BUDGET.clause + 1) }, { ...site('cut', 'src/b.ts', 2), sentence: long(BUDGET.clause) }],
      statics: [{ ...comment('cut', 'src/t.ts', 3), text: long(BUDGET.clause + 2) }],
      todos: [{ ...todo('cut', 'tests/x.test.ts', 4), title: long(BUDGET.title + 1) }, { ...todo('cut', 'tests/x.test.ts', 5), title: long(BUDGET.title) }],
      docs: docs(md, null),
    });
    // Only a comment's failure says where its count stops: a call's sentence is its own argument.
    expect(findings(plan).failures.filter((f) => f.includes('a blank line parts it')).map((f) => f.split(' states ')[0])).toEqual(['planned: src/t.ts:3']);
    expect(findings(plan).failures.map((f) => f.split(' — ')[0])).toEqual([
      `planned: src/a.ts:1 states its change in ${BUDGET.clause + 1} words, and the budget is ${BUDGET.clause}`,
      `planned: src/t.ts:3 states its change in ${BUDGET.clause + 2} words, and the budget is ${BUDGET.clause}`,
      `planned: tests/x.test.ts:4 is titled in ${BUDGET.title + 1} words, and the budget is ${BUDGET.title}`,
      `planned: specs/features/demo/plan.md:3 #cut states the piece in ${BUDGET.what + 1} words, and the budget is ${BUDGET.what}`,
      `planned: specs/features/demo/plan.md:3 #cut gives its reason in ${BUDGET.why + 2} words, and the budget is ${BUDGET.why}`,
      `planned: specs/features/demo/plan.md:11 #cut asks its question in ${BUDGET.ask + 1} words, and the budget is ${BUDGET.ask}`,
    ]);
  });

  it('at the archive gate, fails while a site of any kind remains', () => {
    const [plan] = assemble({ sites: [site('cut', 'src/a.ts', 1)], statics: [comment('type', 'src/t.ts', 2)], todos: [todo('cut', 'tests/x.test.ts', 3)], docs: docs(null, null) });
    expect(findings(plan).failures).toEqual([]);
    expect(findings(plan, true).failures).toEqual(['archive demo: 3 planned sites remain — #cut at src/a.ts:1, tests/x.test.ts:3; #type at src/t.ts:2']);
  });

  it('at the archive gate, passes once nothing is planned and every rule is owned by a written test', () => {
    const spec = '# S\n\n## Behavioral requirements\n\n- **one-rule** A rule.\n- **other-rule** Another.\n';
    const written = (rule: string | null) => ({ ...todo('cut', 'tests/x.test.ts', rule === 'other-rule' ? 9 : 3, rule), written: true });
    const [unowned] = assemble({ todos: [written('one-rule')], docs: docs(null, spec) });
    expect(findings(unowned).failures).toEqual([]);
    expect(findings(unowned, true).failures).toEqual(['archive demo: rule [other-rule] is owned by no test (specs/features/demo/spec.md:6)']);
    const [done] = assemble({ todos: [written('one-rule'), written('other-rule')], docs: docs(null, spec) });
    expect(findings(done, true).failures).toEqual([]);
  });
});

describe('what the archive leaves', () => {
  const FOLDER = 'specs/features/demo';

  it('names the lines that hold a tag of the feature or a path into its folder, written from wherever', () => {
    const text = ["built('demo#cut:the-cut');", 'const x = 1;', `mockup: '${FOLDER}/mockups/a.html',`, '// see demo#cut', '[its notes](../demo/notes.md)', `${FOLDER}/spec.html`].join('\n');
    expect(plan.namesFeature(text, 'demo')).toEqual([
      { line: 1, text: "built('demo#cut:the-cut');" },
      { line: 3, text: `mockup: '${FOLDER}/mockups/a.html',` },
      { line: 4, text: '// see demo#cut' },
      { line: 5, text: '[its notes](../demo/notes.md)' },
      { line: 6, text: `${FOLDER}/spec.html` },
    ]);
  });

  it('leaves the feature\'s bare name, another feature whose name ends with it, and a folder that only opens like its own', () => {
    const text = ['// demo, run 2', "built('other-demo#cut:the-cut');", `'${FOLDER}-two/plan.md'`, '../other-demo/notes.md', 'demo.css#top'].join('\n');
    expect(plan.namesFeature(text, 'demo')).toEqual([]);
  });

  it('leaves a path read back from a commit: the history keeps it', () => {
    expect(plan.namesFeature(`its working set: \`git show 2a37f648:${FOLDER}/notes.md\``, 'demo')).toEqual([]);
    expect(plan.namesFeature(`git show 2a37f648:${FOLDER}/notes.md, and ${FOLDER}/plan.md`, 'demo')).toHaveLength(1);
  });
});

describe('a bug', () => {
  // A reproduction is a written test declared to fail today; evidence is what it saw at a place of its piece.
  const reproduction = (line = 3): PlanTodo => ({ ...todo('cut', 'tests/x.test.ts', line), written: true, reproduction: true });
  // What a crossing should have seen is its own: the place says how it is computed, a run says its value.
  const evidence = (seen: unknown[] | null, expect: unknown = { due: 6 }): PlanSite => ({
    ...site('cut', 'src/a.ts', 1, [], 'evidence'), expect: expect === null ? null : "{'due': total - card}",
    seenBy: seen === null ? [] : [{ file: 'tests/x.test.ts', test: 'demo#cut: cut is tested', at: 0, crossings: seen.map((watch) => ({ watch, expect })) }],
  });
  const failed = (sites: PlanSite[], todos: PlanTodo[] = [reproduction()]) => findings(assemble({ sites, todos, docs: docs(null, null) })[0]);

  it('reads a reproduction as written and still owed: its lot is not delivered, and the archive gate holds', () => {
    const [plan] = assemble({ todos: [reproduction()], docs: docs('# P\n\n## #cut\n\nCuts.\n\n## Delivery\n\n- **a** #cut — why\n', null) });
    expect(lotLeft(plan, plan.doc!.lots[0])).toEqual({ sites: 0, tests: 1, cases: 0 });
    // A bug with no place planned for its fix: the reproduction alone shows none.
    expect(findings(plan).failures).toEqual([expect.stringContaining('#cut has tests to write and shows no code')]);
    expect(findings(plan, true).failures.filter((f) => f.startsWith('archive'))).toEqual(['archive demo: 1 planned site remains — #cut at tests/x.test.ts:3']);
  });

  it('holds a place that expects a value to a reproduction that saw another there', () => {
    expect(failed([evidence([{ due: 10 }])]).failures).toEqual([]);
    // One crossing in many is enough: the place is crossed for what works too.
    expect(failed([evidence([{ due: 6 }, { due: 10 }, { due: 6 }])]).failures).toEqual([]);
    expect(failed([evidence([{ due: 6 }, { due: 6 }])]).failures.map((f) => f.split(' — ')[0])).toEqual([
      "planned: src/a.ts:1 expects {'due': total - card}, and that is what the reproduction that crosses it saw at every crossing",
    ]);
    // A key the watch does not give is a value the place does not have; a crossing that expects nothing has none wrong.
    expect(plan.unexpected({ watch: { due: 6 }, expect: { due: 6, kind: 'card' } })).toEqual(['kind']);
    expect(plan.unexpected({ watch: null, expect: { due: 6 } })).toEqual(['due']);
    expect(plan.unexpected({ watch: { due: 10 }, expect: null })).toEqual([]);
  });

  it('holds a place whose crossings should each see their own value to two that saw the same', () => {
    // The bug is no crossing's own: it is a value two of them share, as two rows written under one id.
    const row = (seen: unknown[]): PlanSite => ({ ...evidence(seen, null), change: 'changed', place: 'the-row', distinct: ['id'] });
    const cpu = { id: 'row-footprint', of: 'cpu' };
    const ram = { id: 'row-footprint', of: 'ram' };
    const power = { id: 'row-power', of: 'cpu' };
    expect(plan.shared(['id'], [cpu, power, ram].map((watch) => ({ watch, expect: null }))).map((group) => group.map((c) => c.watch))).toEqual([[cpu, ram]]);
    expect(failed([row([cpu, power, ram])]).failures).toEqual([]);
    expect(failed([row([cpu, power])]).failures.map((f) => f.split(' — ')[0])).toEqual([
      'planned: src/a.ts:1 says each crossing sees its own id, and that is what the reproduction that crosses it saw at every crossing',
    ]);
    // Several keys are one value together; a crossing whose watch lacks one shares nothing; no key, no group.
    expect(plan.shared(['id', 'of'], [cpu, ram, cpu].map((watch) => ({ watch, expect: null })))).toHaveLength(1);
    expect(plan.shared(['id'], [{ watch: { of: 'cpu' }, expect: null }, { watch: null, expect: null }])).toEqual([]);
    expect(plan.shared([], [cpu, cpu].map((watch) => ({ watch, expect: null })))).toEqual([]);
    // What a place says is distinct is approved with its clause, as what it expects is.
    expect(plan.siteLineOf(row([]))).toBe('changed src/a.ts in fn — cut happens. ⇒ distinct id');
  });

  it('asks nothing of evidence that expects no value, and says which reproductions to run for one no story crosses', () => {
    expect(failed([evidence([{ due: 10 }], null)])).toEqual({ failures: [], info: [] });
    const unseen = failed([evidence(null)]);
    expect(unseen.failures).toEqual([]);
    expect(unseen.info).toEqual(['src/a.ts:1 (#cut) is crossed by no reproduction of its piece in the stories on file — run tests/x.test.ts, then check again']);
  });

  it('fails evidence of a piece that has no reproduction: nothing can have seen it', () => {
    expect(failed([evidence(null)], []).failures.map((f) => f.split(' — ')[0])).toEqual(['planned: src/a.ts:1 is evidence of #cut, which has no reproduction']);
  });

  it('approves what a place expects with its clause, and takes evidence that went for no place left unbuilt', () => {
    expect(plan.siteLineOf(evidence(null))).toBe("evidence src/a.ts in fn — cut happens. ⇒ {'due': total - card}");
    expect(plan.siteLineOf(evidence(null, null))).toBe('evidence src/a.ts in fn — cut happens.');
    // A place built is one its commits wrote at; evidence goes with the fix and nothing is written there.
    const lines = plan.unplannedLines([], new Set(), LAYOUT, [{ slug: 'cut', sites: [], statics: [], todos: [], sql: [], doc: null, bug: null, decidedIn: [], built: { sites: [plan.siteLineOf(evidence(null))], comments: [] }, takenBack: { sites: [], comments: [] }, reproduced: [], frozen: [], landed: [], lands: [], marks: [], ids: {}, unkept: [], commits: [{ sha: '1', subject: 's', pieces: ['cut'], sinceApproval: true, files: [{ file: 'src/a.ts', added: 0, removed: 3, line: 1 }], untagged: [], deleted: [], planned: [] }] }]);
    expect([...lines]).toEqual([]);
  });

  it('reads a built place as its clause: what its call expected went with the call', () => {
    const clause = { change: 'changed', file: 'src/a.ts', fn: 'fn', clause: 'cut happens.' };
    expect(plan.builtPlaceOf("changed src/a.ts in fn — cut happens. ⇒ {'due': total - card} ⇒ distinct id")).toEqual(clause);
    expect(plan.builtPlaceOf(plan.siteLineOf({ ...evidence(null), change: 'changed' }))).toEqual(clause);
    expect(plan.builtPlaceOf(plan.siteLineOf({ ...evidence(null, null), change: 'changed', distinct: ['id'] }))).toEqual(clause);
    expect(plan.builtPlaceOf(plan.siteLineOf({ ...evidence(null, null), change: 'changed' }))).toEqual(clause);
  });

  it('holds a reproduction to the body it was approved with, once it passes too: one edited since says why', () => {
    const MD = '# P\n\n## #cut\n\nCuts.\n\n## Delivery\n\n- **a** #cut — why\n';
    const failing = { ...reproduction(), body: 'aaa111' };
    const approved: PlanBaseline = { feature: 'demo', base: 'abc12345', approvedOn: '2026-11-23', ...approvalOf(assemble({ todos: [failing], docs: docs(MD, null) })[0]) };
    expect(approved.units.find((u) => u.name === '#cut')!.facets.reproductions).toEqual(['tests/x.test.ts — cut is tested ⇒ aaa111']);
    const fix: PieceCommit = { sha: '1111111122', subject: 'cut lands', pieces: ['cut'], sinceApproval: true, files: [], untagged: [], deleted: [], planned: [] };
    const now = (todos: PlanTodo[], md = MD) => assemble({ todos, docs: (feature) => ({ ...docs(md, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: approved }, commits: { list: [fix], baseKnown: true, history: [] } }) })[0];
    // Fixed: it passes, is declared a test like another, and reads as it did.
    const fixed = { ...failing, reproduction: false };
    expect(now([fixed]).delta).toEqual([]);
    expect(now([fixed]).snapshot.units.find((u) => u.name === '#cut')!.facets.reproductions).toEqual(['tests/x.test.ts — cut is tested ⇒ aaa111']);
    // Edited on the way, to pass or to assert more: a line of the piece's delta, which its section explains.
    const edited = now([{ ...fixed, body: 'bbb222' }]);
    expect(edited.delta).toMatchObject([{ name: '#cut', reason: 'needed', facets: [{ facet: 'reproductions', added: ['tests/x.test.ts — cut is tested ⇒ bbb222'], removed: ['tests/x.test.ts — cut is tested ⇒ aaa111'] }] }]);
    expect(findings(edited).failures).toEqual([expect.stringContaining('#cut is not as approved')]);
    const told = now([{ ...fixed, body: 'bbb222' }], MD.replace('Cuts.\n', 'Cuts.\n\nChanged: **The test asserts the label too.** Its title says it. → test "cut is tested"\n'));
    expect(findings(told).failures).toEqual([]);
    expect(told.delta![0].edits[0].lines.map((l) => l.sign)).toEqual(['−', '+']);
    // A test the approval did not hold as a reproduction is no line, written or edited.
    expect(now([fixed, { ...todo('cut', 'tests/x.test.ts', 12), title: 'the rest is tested', written: true, body: 'ccc333' }]).delta!.flatMap((d) => d.facets.map((f) => f.facet))).toEqual(['tests']);
  });

  it('holds what a reproduction rests on in its own file beside its body, where the approval holds it', () => {
    const MD = '# P\n\n## #cut\n\nCuts.\n\n## Delivery\n\n- **a** #cut — why\n';
    const helpers = (basket: string) => [{ name: 'basket', hash: basket }, { name: 'RATES', hash: 'r1' }];
    const failing = { ...reproduction(), body: 'aaa111', helpers: helpers('b1') };
    const approved: PlanBaseline = { feature: 'demo', base: 'abc12345', approvedOn: '2026-11-30', ...approvalOf(assemble({ todos: [failing], docs: docs(MD, null) })[0]) };
    const line = (name: string, hash: string) => `tests/x.test.ts — cut is tested ⇒ ${name} ⇒ ${hash}`;
    expect(approved.units.find((u) => u.name === '#cut')!.facets.helpers).toEqual([line('basket', 'b1'), line('RATES', 'r1')]);
    const fix: PieceCommit = { sha: '1111111122', subject: 'cut lands', pieces: ['cut'], sinceApproval: true, files: [], untagged: [], deleted: [], planned: [] };
    const now = (todos: PlanTodo[], baseline = approved, md = MD) => assemble({ todos, docs: (feature) => ({ ...docs(md, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline }, commits: { list: [fix], baseKnown: true, history: [] } }) })[0];
    const fixed = { ...failing, reproduction: false };
    expect(now([fixed]).delta).toEqual([]);
    // A fixture edited under a test whose own lines did not move: a line of the delta, which names the fixture.
    const under = [{ ...fixed, helpers: helpers('b2') }];
    expect(now(under).delta).toMatchObject([{ name: '#cut', reason: 'needed', facets: [{ facet: 'helpers', added: [line('basket', 'b2')], removed: [line('basket', 'b1')] }] }]);
    expect(findings(now(under)).failures).toEqual([expect.stringContaining('#cut is not as approved (specs/features/demo/plan.approved.json: helpers +1 −1)')]);
    const told = now(under, approved, MD.replace('Cuts.\n', 'Cuts.\n\nChanged: **The basket holds a second book.** No test held two. → test basket\n\nChanged: **Cuts twice.** Once was not enough. → statement Cuts\n').replace('Cuts.\n', 'Cuts twice.\n'));
    expect(findings(told).failures).toEqual([]);
    expect(told.delta![0].edits[0].lines.map((l) => `${l.sign} ${l.facet}`)).toEqual(['− helpers', '+ helpers']);
    // An approval made before a reproduction's helpers were held says nothing of them, until the plan is approved again.
    const older = { ...approved, units: approved.units.map((u) => ({ ...u, facets: Object.fromEntries(Object.entries(u.facets).filter(([facet]) => facet !== 'helpers')) })) };
    expect(now(under, older).delta).toEqual([]);
    expect(now(under, older).snapshot.units.find((u) => u.name === '#cut')!.facets.helpers).toEqual([line('basket', 'b2'), line('RATES', 'r1')]);
  });

  it('answers for a reproduction edited since the approval a commit at a time: a later edit rides under no earlier paragraph', () => {
    const MD = '# P\n\n## #cut\n\nCuts.\n\n## Delivery\n\n- **a** #cut — why\n';
    const failing = { ...reproduction(), body: 'aaa111', helpers: [{ name: 'basket', hash: 'b1' }] };
    const approved: PlanBaseline = { feature: 'demo', base: 'abc12345', approvedOn: '2026-11-30', ...approvalOf(assemble({ todos: [failing], docs: docs(MD, null) })[0]) };
    const edits = (sha: string, helper: string | null = null): PieceCommit => ({ sha, subject: 'a fix', pieces: ['cut'], sinceApproval: true, files: [], untagged: [], deleted: [], planned: [], edited: [{ slug: 'cut', key: 'tests/x.test.ts — cut is tested', helper }] });
    // The section holds one paragraph, about its statement, which names what it names.
    const failures = (todo: PlanTodo, list: PieceCommit[], names = '') => findings(assemble({ todos: [todo], docs: (feature) => ({
      ...docs(MD.replace('Cuts.\n', `Cuts twice.\n\nChanged: **Cuts twice.** Once was not enough. → statement Cuts${names}\n`), null)(feature),
      approved: { file: 'specs/features/demo/plan.approved.json', baseline: approved }, commits: { list, baseKnown: true, history: [] },
    }) })[0]).failures;
    const fixed = { ...failing, reproduction: false };
    const edited = { ...fixed, body: 'bbb222' };
    // A commit then edits the reproduction: the paragraph that stood there does not answer for it.
    expect(failures(edited, [edits('2222222233')])).toEqual([expect.stringContaining('#cut — the commit 22222222 edited the reproduction "cut is tested" (its own lines) and no "Changed:" of its section names it')]);
    expect(failures(edited, [edits('2222222233')], '; commit 2222222')).toEqual([]);
    // Named, it answers for itself alone: a second commit that edits the test again is asked for in turn.
    expect(failures(edited, [edits('2222222233'), edits('3333333344')], '; commit 2222222')).toEqual([expect.stringContaining('the commit 33333333 edited the reproduction')]);
    // So is a commit that edited a helper the approval holds, under a test whose own lines did not move.
    expect(failures({ ...fixed, helpers: [{ name: 'basket', hash: 'b2' }] }, [edits('4444444455', 'basket')])).toEqual([expect.stringContaining('the commit 44444444 edited the reproduction "cut is tested" (its helper basket)')]);
    // An edit a later commit undid stands on no difference; a commit made before the approval is covered by it.
    expect(failures(fixed, [edits('2222222233'), edits('3333333344')])).toEqual([]);
    expect(failures(edited, [{ ...edits('2222222233'), sinceApproval: false }])).toEqual([]);
  });

  it('freezes what each reproduction tells at the approval, and keeps it once the test is one like another', () => {
    const MD = '# P\n\n## #cut\n\nCuts.\n\n## Delivery\n\n- **a** #cut — why\n';
    const failure = { message: 'assert 5 == 6', file: 'tests/x.test.ts', line: 7 };
    const failing = { ...reproduction(), run: { state: 'failed', failure } };
    const [today] = assemble({ sites: [evidence([{ due: 5 }])], todos: [failing], docs: docs(MD, null) });
    const chains = chainsToFreeze(today.pieces[0]);
    expect(chains).toEqual([{ file: 'tests/x.test.ts', title: 'cut is tested', failure, crossed: [{ change: 'evidence', file: 'src/a.ts', fn: 'fn', sentence: 'cut happens.', expect: "{'due': total - card}", distinct: [], crossings: [{ watch: { due: 5 }, expect: { due: 6 } }] }] }]);
    // While the test still fails, a run tells the bug: the approval's chain is not the one to read.
    const approved: PlanBaseline = { feature: 'demo', base: 'abc12345', approvedOn: '2026-11-23', ...approvalOf(today), chains: { cut: chains } };
    const now = (input: Partial<PlanInput>) => assemble({ ...input, docs: (feature) => ({ ...docs(MD, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: approved } }) })[0].pieces[0];
    expect(fixedChains(now({ sites: [evidence([{ due: 5 }])], todos: [failing] }))).toEqual([]);
    // Fixed: the evidence is gone, the test passes and is no reproduction. The approval alone still tells the bug,
    // and the next approval keeps it.
    const fixed = now({ todos: [{ ...reproduction(), reproduction: false }] });
    expect(fixedChains(fixed)).toEqual(chains);
    expect(chainsToFreeze(fixed)).toEqual(chains);
    // A reproduction no run has told freezes nothing.
    expect(chainsToFreeze(assemble({ todos: [reproduction()], docs: docs(MD, null) })[0].pieces[0])).toEqual([]);
  });

  it('reads a frozen failure without the colours of the run it was approved on, the last one cut with the message', () => {
    const MD = '# P\n\n## #cut\n\nCuts.\n\n## Delivery\n\n- **a** #cut — why\n';
    const coloured = "assert \x1b[0m{\x1b[33m'\x1b[39;49;00m\x1b[33mdue\x1b[39;49;00m\x1b[33m'\x1b[39;49;00m: \x1b[94m5\x1b[39;49;00m}\x1b[90m\x1b[39;49;00m == {'due': 6}\x1b[39;4…";
    const chain = (message: string) => ({ file: 'tests/x.test.ts', title: 'cut is tested', failure: { message, file: 'tests/x.test.ts', line: 7 }, crossed: [] });
    const fixed = { ...reproduction(), reproduction: false };
    const approved: PlanBaseline = { feature: 'demo', base: 'abc12345', approvedOn: '2026-11-23', ...approvalOf(assemble({ todos: [fixed], docs: docs(MD, null) })[0]), chains: { cut: [chain(coloured), { ...chain(''), title: 'no run told how', failure: null }] } };
    const [piece] = assemble({ todos: [fixed], docs: (feature) => ({ ...docs(MD, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: approved } }) })[0].pieces;
    expect(fixedChains(piece).map((c) => c.failure?.message ?? null)).toEqual(["assert {'due': 5} == {'due': 6}…", null]);
    // The file is as it was approved; the next approval freezes the text.
    expect(approved.chains!.cut[0].failure!.message).toBe(coloured);
    expect(chainsToFreeze(piece)).toEqual(fixedChains(piece));
  });

  it('reads a bug as a section of plan.md, and the pieces whose sections stand under it as what fixes it', () => {
    const md = ['# P', '', '## #free', '', 'A piece of no bug.', '',
      '## Bug: The total ignores the card', '', 'The buyer pays the whole amount: see #save.', '', '## #cut', '', 'Cuts.', '', '## #save', '', 'Saves.', '',
      '## Bug: Two rows share an id', '', 'One click opens both.', '', '## #row', '', 'Rows.', '',
      '## Across', '', 'Decides #cut and #row.', ''].join('\n');
    const [made] = assemble({ sites: [site('free', 'src/a.ts', 1), site('cut', 'src/a.ts', 2), site('save', 'src/a.ts', 3), site('row', 'src/a.ts', 4)], docs: docs(md, null) });
    const piece = (slug: string) => made.pieces.find((p) => p.slug === slug)!;
    // The title is the bug's, its prefix taken off; a piece stands under the last bug above its section.
    expect(made.doc!.sections.filter((s) => s.bug).map((s) => [s.title, s.anchor])).toEqual([['The total ignores the card', 'bug-the-total-ignores-the-card'], ['Two rows share an id', 'bug-two-rows-share-an-id']]);
    expect(['free', 'cut', 'save', 'row'].map((slug) => piece(slug).bug?.title ?? null)).toEqual([null, 'The total ignores the card', 'The total ignores the card', 'Two rows share an id']);
    // A bug is no decision across pieces: the piece it names in passing is not decided there.
    expect(piece('save').decidedIn).toEqual([]);
    expect(piece('cut').decidedIn.map((s) => s.title)).toEqual(['Across']);
    expect(findings(made).failures).toEqual([]);
    // It is approved as a unit of its own, under its whole title.
    expect(made.doc!.sections.map(plan.unitNameOf)).toEqual(['#free', 'Bug: The total ignores the card', '#cut', '#save', 'Bug: Two rows share an id', '#row', 'Across']);
  });

  it('fails a bug no piece stands under, one that says too much, and one with no title', () => {
    const long = Array.from({ length: 61 }, () => 'word').join(' ');
    const [made] = assemble({ sites: [site('cut', 'src/a.ts', 2)], docs: docs(`# P\n\n## Bug: Fixed by nothing\n\nNobody fixes it.\n\n## Bug: Said at length\n\n${long}\n\n## #cut\n\nCuts.\n`, null) });
    expect(findings(made).failures.map((f) => f.split(' — ')[0])).toEqual([
      'planned: specs/features/demo/plan.md:3 bug "Fixed by nothing" has no piece under it',
      'planned: specs/features/demo/plan.md:7 bug "Said at length" says what is wrong in 61 words, and the budget is 60',
    ]);
    expect(() => planDocOf(parseIntent('# P\n\n## Bug:\n\nNothing.\n', 'plan.md'), 'plan.md')).toThrow(/plan\.md:3 — "## Bug:": a bug's section is titled with what is wrong/);
  });

  it('asks a bug that joins an approved plan for one paragraph, and the new pieces under it for none', () => {
    const was = '# P\n\n## Bug: The total ignores the card\n\nThe buyer pays the whole amount.\n\n## #cut\n\nCuts.\n';
    const baseline: PlanBaseline = { feature: 'demo', base: 'abc12345', approvedOn: '2026-11-13', ...approvalOf(assemble({ sites: [site('cut', 'src/a.ts', 2)], docs: docs(was, null) })[0]) };
    const joined = (saveSays = '', bugSays = '') => assemble({
      sites: [site('cut', 'src/a.ts', 2), site('save', 'src/a.ts', 3), site('row', 'src/a.ts', 4)],
      docs: (feature) => ({
        ...docs(`${was}\n## #save\n\nSaves.\n${saveSays}\n## Bug: Two rows share an id\n\nOne click opens both.\n${bugSays}\n## #row\n\nRows.\n`, null)(feature),
        approved: { file: 'specs/features/demo/plan.approved.json', baseline },
      }),
    })[0];
    // The new bug owes its paragraph, and the piece that joins with it owes none. A new piece under a bug the
    // approval holds is an edit of that bug's fix: it owes its own.
    const bare = joined();
    expect(Object.fromEntries(bare.delta!.map((d) => [d.name, `${d.state}, ${d.reason}`]))).toEqual({ '#save': 'new, needed', 'Bug: Two rows share an id': 'new, needed', '#row': 'new, none' });
    expect(findings(bare).failures.map((f) => f.split(' is not as approved')[0])).toEqual(['planned: #save', 'planned: "Bug: Two rows share an id"']);
    const told = joined('\nChanged: **The card is saved too.** The first fix left it.\n', '\nChanged: **A second bug joins the plan.** Found since.\n');
    expect(findings(told).failures).toEqual([]);
    expect(reviewItems(told).map((item) => item.unit)).toEqual(['#save', 'Bug: Two rows share an id']);
  });

  it('matches a story to its tagged test by file and title, a parametrized case included', () => {
    const t = reproduction();
    expect(plan.isStoryOf(t, { file: 'tests/x.test.ts', test: 'demo#cut: cut is tested' })).toBe(true);
    expect(plan.isStoryOf(t, { file: 'tests/x.test.ts', test: 'demo#cut: cut is tested[card]' })).toBe(true);
    expect(plan.isStoryOf(t, { file: 'tests/y.test.ts', test: 'demo#cut: cut is tested' })).toBe(false);
  });
});

describe('a removal comment', () => {
  it('reads the tag with .remove as a site that removes what stands under it', () => {
    const [kept, gone] = scanPlannedComments('tests/x.test.ts', `// ${TAG} demo#cut the case below gains the cap\n// ${TAG}.remove demo#cut held by the narrative case "lists the latest 2"\n`);
    expect([kept.removes, kept.text]).toEqual([false, 'the case below gains the cap']);
    expect([gone.removes, gone.slug, gone.text]).toEqual([true, 'cut', 'held by the narrative case "lists the latest 2"']);
  });
});

describe('what a comment site stands on', () => {
  const on = (file: string, text: string) => scanPlannedComments(file, text).map((s) => s.on);

  it('is what the title reader says the first line under it opens, as the pages print it', () => {
    expect(on('tests/x.test.ts', `  // ${TAG}.remove demo#cut held by the reference case\n  it('a tap moves the figure, and it\\'s not saved', async () => {\n`)).toEqual(['it "a tap moves the figure, and it\'s not saved"']);
    // Two comments stacked on one test stand on that test, both of them.
    expect(on('tests/x.test.ts', `// ${TAG} demo#cut reads Y's range\n// ${TAG} demo#cut reads the fourth row\nit('the reference case', () => {\n`)).toEqual(['it "the reference case"', 'it "the reference case"']);
  });

  it('binds across a blank line, but not over a line the reader says opens nothing', () => {
    expect(on('tests/x.test.ts', `// ${TAG} demo#cut a note\n\nit('far', () => {});\n`)).toEqual(['it "far"']);
    expect(on('tests/x.test.ts', `// ${TAG} demo#cut the select names the column\n  .select(COLUMNS)\n`)).toEqual([null]);
  });
});

describe('the id of a place', () => {
  const unnamed = (slug: string, file: string, line: number, change: PlanSite['change'] = 'changed'): PlanSite => { const { place: _place, ...rest } = site(slug, file, line, [], change); return rest; };
  const failuresOf = (sites: PlanSite[], statics: StaticSite[] = []) => findings(assemble({ sites, statics, docs: docs(null, null) })[0]).failures;

  it('is asked of a place that becomes code, and of no function that goes and no place a bug shows', () => {
    expect(failuresOf([unnamed('cut', 'src/a.ts', 1)])).toEqual(["planned: src/a.ts:1 names no place — planned('demo#cut:<place>', …): the id of the place within #cut, which its `built` call carries once it is code"]);
    expect(failuresOf([{ ...site('cut', 'src/a.ts', 1), sentence: 'calls `fn`.' }, unnamed('cut', 'src/b.ts', 2, 'added')])).toEqual([expect.stringContaining('src/b.ts:2 names no place')]);
    expect(failuresOf([unnamed('cut', 'src/a.ts', 1, 'removed')])).toEqual([]);
  });

  it('is its own within its piece, and may be another piece\'s', () => {
    const twice = [{ ...site('cut', 'src/a.ts', 1), place: 'the-cut' }, { ...site('cut', 'src/b.ts', 2), place: 'the-cut' }];
    expect(failuresOf(twice)).toEqual(['planned: src/b.ts:2 is the second place of #cut named "the-cut" — a place has its own id']);
    expect(failuresOf([twice[0], { ...site('save', 'src/b.ts', 2), place: 'the-cut' }])).toEqual([]);
  });

  it('is kept by the approval, which a place named or renamed since must be approved again to enter', () => {
    const MD = '# P\n\n## #cut\n\nThe reader cuts.\n';
    const cut = { ...site('cut', 'src/a.ts', 1), place: 'the-cut' };
    const approved = assemble({ sites: [cut], docs: docs(MD, null) })[0];
    expect(approvalOf(approved).ids).toEqual({ cut: { 'the-cut': 'changed src/a.ts in fn — cut happens.' } });
    const now = (sites: PlanSite[]) => assemble({ sites, docs: (feature) => ({ ...docs(MD, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: { feature: 'demo', base: 'abc12345', approvedOn: '2026-11-24', ...approvalOf(approved) } } }) })[0];
    expect(findings(now([cut])).failures).toEqual([]);
    const renamed = now([{ ...cut, place: 'first-cut' }]);
    expect(renamed.delta).toEqual([]);
    expect(findings(renamed).failures).toEqual(['planned: src/a.ts:1 the id "first-cut" is not in the approval (specs/features/demo/plan.approved.json) — an id is kept by the approval: approve again before the place is built, or its `built` call names nothing']);
    // Approved again, the new name is the one kept.
    expect(approvalOf(renamed).ids).toEqual({ cut: { 'first-cut': 'changed src/a.ts in fn — cut happens.' } });
  });

  it('is a comment\'s too where it announces code: asked of none, its own within the piece, and kept by the approval', () => {
    const MD = '# P\n\n## #cut\n\nThe reader cuts.\n';
    const note = comment('cut', 'src/hooks.py', 7);
    const hook = { ...note, place: 'the-hook' };
    // A comment that names no place announces no code: a line of a doc, a note on a test. Nothing is asked of it.
    expect(failuresOf([], [note])).toEqual([]);
    expect(failuresOf([{ ...site('cut', 'src/a.ts', 1), place: 'the-hook' }], [hook])).toEqual(['planned: src/hooks.py:7 is the second place of #cut named "the-hook" — a place has its own id']);
    const approvedAs = (statics: StaticSite[]) => { const approved = assemble({ statics, docs: docs(MD, null) })[0]; return { feature: 'demo', base: 'abc12345', approvedOn: '2026-12-01', ...approvalOf(approved) }; };
    const now = (statics: StaticSite[], baseline: PlanBaseline) => assemble({ statics, docs: (feature) => ({ ...docs(MD, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline } }) })[0];
    expect(approvedAs([hook]).ids).toEqual({ cut: { 'the-hook': 'changes src/hooks.py — cut in a comment' } });
    expect(findings(now([hook], approvedAs([hook]))).failures).toEqual([]);
    // An approval that holds the comment with no id reads as it did, and the id written since is approved again.
    expect(approvedAs([note]).ids).toEqual({});
    expect(findings(now([note], approvedAs([note]))).failures).toEqual([]);
    const named = now([hook], approvedAs([note]));
    expect(named.delta).toEqual([]);
    expect(findings(named).failures).toEqual(['planned: src/hooks.py:7 the id "the-hook" is not in the approval (specs/features/demo/plan.approved.json) — an id is kept by the approval: approve again before the place is built, or its `built` call names nothing']);
  });
});

describe('a new function nobody names', () => {
  const shell = { ...site('seam', 'src/due.ts', 59, [], 'added'), fn: 'latestPriors' };

  it('fails: no clause says where it will be called from, so no flow shows it', () => {
    const [plan] = assemble({ sites: [shell, site('cut', 'src/reader.ts', 151)], docs: docs(null, null) });
    expect(findings(plan).failures).toEqual(['planned: src/due.ts:59 the new `latestPriors` (#seam) is named by no other site — the clause of the place that will call it names it in backticks, and the page draws it there; an entry point nothing calls is named by the title of a planned test that calls it']);
  });

  it('passes once the clause of the place that will call it names it, as a symbol or as a call', () => {
    for (const sentence of ['calls `latestPriors` after the decision', 'hands the cap to `latestPriors(due, cap)`']) {
      const [plan] = assemble({ sites: [shell, { ...site('cut', 'src/reader.ts', 151), sentence }], docs: docs(null, null) });
      expect(findings(plan).failures).toEqual([]);
    }
  });

  it('passes for an entry point nothing calls once a planned test that calls it names it in its title', () => {
    const caller = { ...todo('seam', 'tests/narratives/due.test.ts', 12, null, 'narrative'), title: '`latestPriors` lists the two latest priors' };
    const [plan] = assemble({ sites: [shell], todos: [caller], docs: docs(null, null) });
    expect(findings(plan).failures).toEqual([]);
  });
});

describe('a piece with tests to write and no code', () => {
  const MD = '# P\n\n## #load\n\nThe loader writes the rows.\n';
  const test = todo('load', 'tests/db/load.test.ts', 9);
  const codelessOf = (input: Partial<PlanInput>, md = MD) => {
    const [plan] = assemble({ todos: [test], docs: docs(md, null), ...input });
    return findings(plan).failures.filter((f) => f.includes('shows no code'));
  };

  it('fails, whatever its comments on docs and tests say, or where a bug shows', () => {
    const said = [expect.stringContaining('specs/features/demo/plan.md:3 #load has tests to write and shows no code — plan the place where its code goes')];
    expect(codelessOf({})).toEqual(said);
    expect(codelessOf({ statics: [comment('load', 'specs/loader.md', 4), comment('load', 'src/load/README.md', 4), comment('load', 'tests/db/other.test.ts', 2)] })).toEqual(said);
    expect(codelessOf({ sites: [site('load', 'src/load.ts', 3, [], 'evidence')] })).toEqual(said);
  });

  it('passes with a place in code: a call, a comment in a file no call is read in, a page of the product\'s own code', () => {
    expect(codelessOf({ sites: [site('load', 'src/load.ts', 3)] })).toEqual([]);
    expect(codelessOf({ sites: [site('load', 'src/load.ts', 3, [], 'removed')] })).toEqual([]);
    for (const file of ['static/load.scss', 'specs/features/demo/1-load.sql', 'src/load.html']) expect(codelessOf({ statics: [comment('load', file, 1)] })).toEqual([]);
    expect(codelessOf({ statics: [{ ...comment('load', 'src/prompts/load.md', 1), place: 'the-prompt' }] })).toEqual([]);
  });

  it('is not asked of a refactoring, of a piece the plan does not hold yet, or once its tests are written', () => {
    expect(codelessOf({}, MD.replace('The loader', 'Kind: refactoring\n\nThe loader'))).toEqual([]);
    expect(codelessOf({ docs: docs(null, null) })).toEqual([]);
    expect(codelessOf({ todos: [{ ...test, written: true }] })).toEqual([]);
  });

  it('passes once its place is code, while a test is still to write', () => {
    const planned = assemble({ sites: [site('load', 'src/load.ts', 3)], todos: [test], docs: docs(`${MD}\n## Delivery\n\n- **the-load** #load — One lot.\n`, null) })[0];
    const baseline: PlanBaseline = { feature: 'demo', base: 'abc12345', approvedOn: '2026-12-24', ...approvalOf(planned) };
    const now = (feature: string) => ({ ...docs(`${MD}\n## Delivery\n\n- **the-load** #load — One lot.\n`, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline } });
    expect(codelessOf({ docs: now })).toEqual([]);
  });
});

describe('answers given as proposed', () => {
  const TEXT = '# P\n\n## #cut\n\nThe reader cuts.\n\nTo confirm: **The cap is two.** The alternative is three,\nread from the settings.\n\n## #save\n\nSave sends it.\n\nTo confirm: **Save retries once** or never.\n\n## Rules no test holds\n\n- **owned-by-none** To confirm: the reader returns what the rule says.\n';
  const planWith = (feedback: PlanFeedback) => assemble({ sites: [site('cut', 'src/reader.ts', 1), site('save', 'src/card.tsx', 2)], docs: (f) => ({ ...docs(TEXT)(f), feedback }) })[0];
  const keyOf = (unit: string) => reviewItems(planWith({})).find((i) => i.unit === unit)!.key;
  const answer = (verdict: 'approved' | 'refused', ...units: string[]): PlanFeedback => Object.fromEntries(units.map((u) => [keyOf(u), { unit: u, what: '', verdict, note: verdict === 'refused' ? 'three' : '', at: '' }]));

  it("writes a piece's proposal in as a paragraph of its own, confirmed, and the alternative goes", () => {
    const { text, applied } = writeAcceptedAnswers(TEXT, planWith(answer('approved', '#cut')));
    expect(applied).toEqual(['#cut']);
    expect(text).toContain('The reader cuts.\n\nConfirmed: **The cap is two.**\n\n## #save');
    expect(text).toContain('To confirm: **Save retries once**');
  });

  it('ends a proposal with a full stop, and takes the prefix off a waiver', () => {
    const { text } = writeAcceptedAnswers(TEXT, planWith(answer('approved', '#save', 'no test for owned-by-none')));
    expect(text).toContain('Save sends it.\n\nConfirmed: **Save retries once.**\n');
    expect(text).toContain('- **owned-by-none** the reader returns what the rule says.');
  });

  it('holds a proposal, asked or confirmed, to its own budget and never to the reason\'s', () => {
    const long = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
    const asking = (reason: number, proposal: number) => `# P\n\n## #cut\n\nThe reader cuts.\n\n${long(reason)}\n\nTo confirm: **${long(proposal)}.** Or not.\n`;
    const read = (md: string, feedback: PlanFeedback = {}) => assemble({ sites: [site('cut', 'src/reader.ts', 1)], docs: (f) => ({ ...docs(md, null)(f), feedback }) })[0];
    const yes = (md: string): PlanFeedback => ({ [reviewItems(read(md))[0].key]: { unit: '#cut', what: '', verdict: 'approved', note: '', at: '' } });
    const written = (md: string) => read(writeAcceptedAnswers(md, read(md, yes(md))).text);
    const heads = (plan: ReturnType<typeof read>) => findings(plan).failures.map((f) => f.split(' — ')[0]);
    // A full reason beside a full question passes, and still passes once the answer is written in.
    const full = asking(BUDGET.why, BUDGET.ask - 2);
    expect(heads(read(full))).toEqual([]);
    expect(heads(written(full))).toEqual([]);
    expect(written(full).pieces[0].doc).toMatchObject({ ask: null, confirmed: [{ text: `${long(BUDGET.ask - 2)}.`, line: 9 }] });
    // The reason is counted alone, with a question or with what was confirmed.
    const over = asking(BUDGET.why + 1, 5);
    const reason = `planned: specs/features/demo/plan.md:3 #cut gives its reason in ${BUDGET.why + 1} words, and the budget is ${BUDGET.why}`;
    expect(heads(read(over))).toEqual([reason]);
    expect(heads(written(over))).toEqual([reason]);
    // What an agent writes for another answer is held to the question's budget.
    const byHand = `# P\n\n## #cut\n\nThe reader cuts.\n\nConfirmed: **${long(BUDGET.ask + 1)}.**\n`;
    expect(heads(read(byHand))).toEqual([`planned: specs/features/demo/plan.md:7 #cut says what was confirmed in ${BUDGET.ask + 1} words, and the budget is ${BUDGET.ask}`]);
  });

  it('gives a point to confirm and an edit of an approved plan one budget', () => {
    expect(BUDGET.ask).toBe(BUDGET.changed);
  });

  it('holds what was confirmed as a line of the reason, which the approval keeps', () => {
    const md = '# P\n\n## #cut\n\nThe reader cuts.\n\nIt is cheaper.\n\nConfirmed: **The cap is two.**\n';
    const [plan] = assemble({ sites: [site('cut', 'src/reader.ts', 1)], docs: docs(md, null) });
    expect(snapshotOf(plan, []).units.find((u) => u.name === '#cut')!.facets.reason).toEqual(['It is cheaper.', 'The cap is two.']);
  });

  it('leaves a point answered otherwise, or not answered, for the agent', () => {
    expect(writeAcceptedAnswers(TEXT, planWith(answer('refused', '#cut')))).toEqual({ text: TEXT, applied: [] });
  });
});

describe('the delivery', () => {
  const PIECES = '# P\n\n## #cut\n\nThe reader cuts.\n\n## #save\n\nSave sends it.\n';
  const lots = (items: string) => `${PIECES}\n## Delivery\n\n${items}\n`;
  const input = { sites: [site('cut', 'src/reader.ts', 1), site('save', 'src/card.tsx', 2)], todos: [todo('cut', 'tests/x.test.ts', 3)] };
  const cases = [{ feature: 'demo', journey: 'Study', screen: 'review-band', title: 'lists the latest', file: 'tests/e2e/journeys/study.journey.spec.ts', line: 9, column: 3 }];

  it('reads each lot: its slug, its difficulty, its pieces in order, its screens, its reason — a #slug in the reason is a mention', () => {
    const doc = planDocOf(parseIntent(lots('- **the-reader** (hard) #cut @review-band — The reader first.\n- **the-card** #save, on what #cut left.'), 'plan.md'), 'plan.md');
    expect(doc.lots.map(({ line: _line, ...lot }) => lot)).toEqual([
      { slug: 'the-reader', difficulty: 'hard', parallel: false, pieces: ['cut'], screens: ['review-band'], reason: 'The reader first.' },
      { slug: 'the-card', difficulty: 'standard', parallel: false, pieces: ['save'], screens: [], reason: 'on what #cut left.' },
    ]);
    // The section is the delivery's, not a decision across pieces.
    expect(doc.sections.map((s) => s.title)).toEqual(['#cut', '#save']);
  });

  it.each([
    ['Some prose.\n\n- **a** #cut — why', /holds a list and nothing else/],
    ['- #cut — why', /a lot opens with its bold kebab-case slug/],
    ['- **a** #cut', /names what it delivers, then says why/],
    ['- **a** the reader first', /names what it delivers, then says why/],
    ['- **a** #cut — why\n- **a** #save — why', /two lots are named "a"/],
    ['- **a** (parallel) #cut — why', /lot "a" is the first, and "parallel" says a lot may be built beside the one above it/],
    ['- **a** #cut — why\n- **b** (parallel, hard) #save — why', /names what it delivers, then says why/],
  ])('refuses a section that is not a list of lots: %s', (items, error) => {
    expect(() => planDocOf(parseIntent(lots(items), 'plan.md'), 'plan.md')).toThrow(error);
  });

  it('holds every piece, and every screen with a case to write, to one lot', () => {
    const check = (items: string) => findings(assemble({ ...input, journeyCases: cases, docs: docs(lots(items), null) })[0]).failures;
    expect(check('- **a** #cut @review-band — why\n- **b** #save — why')).toEqual([]);
    expect(check('- **a** #cut — why\n- **b** #cut #ghost — why')).toEqual([
      'planned: specs/features/demo/plan.md:14 lot "b" names #ghost, which is no piece of demo',
      'planned: piece #save is in no lot of "## Delivery" (specs/features/demo/plan.md)',
      'planned: piece #cut is in 2 lots, and it is delivered once — "a", "b"',
      'planned: the journey cases of @review-band is in no lot of "## Delivery" (specs/features/demo/plan.md)',
    ]);
  });

  it('reads a lot marked parallel into the group of the lot above it, and keeps the mark in the approved line', () => {
    const md = lots('- **a** #cut — first\n- **b** (parallel) #save — beside it\n- **c** (hard, parallel) #ship — beside both\n- **d** #tidy — after the three');
    const doc = planDocOf(parseIntent(md.replace('## Delivery', '## #ship\n\nShips.\n\n## #tidy\n\nTidies.\n\n## Delivery'), 'plan.md'), 'plan.md');
    expect(doc.lots.map((l) => [l.slug, l.difficulty, l.parallel])).toEqual([['a', 'standard', false], ['b', 'standard', true], ['c', 'hard', true], ['d', 'standard', false]]);
    expect(plan.lotWaves(doc.lots).map((wave) => wave.map((l) => l.slug))).toEqual([['a', 'b', 'c'], ['d']]);
    expect(doc.lots.map(plan.lotMarks)).toEqual(['', ' (parallel)', ' (hard, parallel)', '']);
    const [assembled] = assemble({ ...input, docs: docs(lots('- **a** #cut — first\n- **b** (parallel) #save — beside it'), null) });
    expect(approvalOf(assembled).units.find((u) => u.kind === 'delivery')!.facets.lots).toEqual(['a #cut — first', 'b (parallel) #save — beside it']);
  });

  it('holds the lots built at the same time to no file in common', () => {
    const check = (sites: typeof input.sites) => findings(assemble({ ...input, sites, docs: docs(lots('- **a** #cut — first\n- **b** (parallel) #save — beside it'), null) })[0]).failures;
    expect(check(input.sites)).toEqual([]);
    expect(check([...input.sites, site('save', 'src/reader.ts', 9)])).toEqual([
      'planned: specs/features/demo/plan.md:14 lot "b" is parallel with "a", and both change src/reader.ts — lots built at the same time share no file: one of them waits for the other, or the place moves',
    ]);
    // In turn, the same two lots may change one file: the second is built on what the first left.
    expect(findings(assemble({ ...input, sites: [...input.sites, site('save', 'src/reader.ts', 9)], docs: docs(lots('- **a** #cut — first\n- **b** #save — then'), null) })[0]).failures).toEqual([]);
  });

  it('says what a lot still owes, and nothing once its pieces are written', () => {
    const [plan] = assemble({ ...input, journeyCases: cases, docs: docs(lots('- **a** #cut @review-band — why\n- **b** #save — why'), null) });
    expect(plan.doc!.lots.map((lot) => lotLeft(plan, lot))).toEqual([{ sites: 1, tests: 1, cases: 1 }, { sites: 1, tests: 0, cases: 0 }]);
    const [done] = assemble({ todos: [{ ...todo('cut', 'tests/x.test.ts', 3), written: true }], docs: docs(lots('- **a** #cut — why'), null) });
    expect(lotLeft(done, done.doc!.lots[0])).toEqual({ sites: 0, tests: 0, cases: 0 });
  });
});

describe('the approved plan', () => {
  const MD = '# P\n\n## #cut\n\nThe reader cuts.\n\nOn stamps, before the read.\n\n## The snapshot\n\nRegenerated with #cut.\n';
  const base = { sites: [site('cut', 'src/reader.ts', 151)], todos: [todo('cut', 'tests/x.test.ts', 3)], narratives: [{ title: 'The band', tags: [], steps: ['decideDue — decides.'] }] };
  const crossedSite = { ...site('cut', 'src/reader.ts', 151), crossedBy: [crossed('The band', 4)] };
  const approvedAs = (input: Partial<PlanInput>, md: string): PlanBaseline => ({ feature: 'demo', base: 'abc12345', approvedOn: '2026-11-13', ...approvalOf(assemble({ ...input, docs: docs(md, null) })[0]) });
  const BASELINE = approvedAs({ ...base, sites: [crossedSite] }, MD);
  const now = (input: Partial<PlanInput>, md = MD, baseline: PlanBaseline | null = BASELINE) => assemble({
    ...base, sites: [crossedSite], ...input,
    docs: (feature) => ({ ...docs(md, null)(feature), approved: baseline ? { file: 'specs/features/demo/plan.approved.json', baseline } : null }),
  })[0];
  const says = (md: string, why: string, what = '**The clause was reworded.** ') => md.replace('On stamps, before the read.\n', `On stamps, before the read.\n\nChanged: ${what}${why}\n`);

  it('is as approved while nothing moved — a site on another line is the same site', () => {
    expect(now({}).delta).toEqual([]);
    expect(now({ sites: [{ ...crossedSite, line: 190 }] }).delta).toEqual([]);
    expect(now({}, MD, null).delta).toBeNull();
  });

  it.each([false, true])('requires an explanation when the refactoring classification changes (previously marked: %s)', (marked) => {
    const refactoring = MD.replace('## #cut\n', '## #cut\n\nKind: refactoring\n');
    const before = marked ? refactoring : MD;
    const after = marked ? MD : refactoring;
    const baseline = approvedAs({ ...base, sites: [crossedSite] }, before);
    const changed = now({}, after, baseline);
    expect(changed.delta).toMatchObject([{
      name: '#cut', reason: 'needed',
      facets: [{ facet: 'kind', added: marked ? [] : ['refactoring'], removed: marked ? ['refactoring'] : [] }],
    }]);
    expect(findings(changed).failures).toHaveLength(1);
    const explained = now({}, says(after, 'The developer must see the scope of the cleanup. → kind "refactoring"', '**The piece classification changed.** '), baseline);
    expect(explained.delta![0].edits[0].lines).toEqual([{ facet: 'kind', sign: marked ? '−' : '+', text: 'refactoring' }]);
    expect(findings(explained).failures).toEqual([]);
  });

  it('does not treat moving a refactoring label between pieces as moving an approved clause', () => {
    const unmarked = `${MD}\n## #save\n\nSave sends it.\n`;
    const before = unmarked.replace('## #cut\n', '## #cut\n\nKind: refactoring\n');
    const after = unmarked.replace('## #save\n', '## #save\n\nKind: refactoring\n');
    const sites = [crossedSite, site('save', 'src/save.ts', 1)];
    const changed = now({ sites }, after, approvedAs({ ...base, sites }, before));
    expect(changed.moves).toEqual([]);
    expect(changed.delta!.map((d) => [d.name, d.reason])).toEqual([['#cut', 'needed'], ['#save', 'needed']]);
  });

  it('fails a piece that gained a clause, a test or a reason, until its section says why', () => {
    const reworded = { sites: [{ ...crossedSite, sentence: 'cut calls `latestPriors`.' }] };
    const plan = now(reworded);
    expect(plan.delta).toMatchObject([{
      kind: 'piece', name: '#cut', state: 'changed', reason: 'needed',
      facets: [{ facet: 'sites', added: ['changed src/reader.ts in fn — cut calls `latestPriors`.'], removed: ['changed src/reader.ts in fn — cut happens.'] }],
    }]);
    expect(findings(plan).failures).toEqual(['planned: #cut is not as approved (specs/features/demo/plan.approved.json: sites +1 −1) and its section of specs/features/demo/plan.md holds no "Changed:" — one paragraph saying why, which the reviewer reads before approving again']);
    const told = now(reworded, says(MD, 'no site named the new function.'));
    expect(told.delta!.map((d) => d.reason)).toEqual(['given']);
    expect(findings(told).failures).toEqual([]);
    // A planned test that is gone is a change of the plan; so is a narrative case nobody planned.
    expect(now({ todos: [] }).delta!.map((d) => [d.reason, d.facets[0].removed])).toEqual([['needed', ['unit tests/x.test.ts — cut is tested']]]);
    expect(now({ todos: [...base.todos, { ...todo('cut', 'tests/narratives/band.test.tsx', 9, null, 'narrative'), title: 'one more case' }] }).delta!.map((d) => [d.reason, d.facets[0].added])).toEqual([['needed', ['narrative tests/narratives/band.test.tsx — one more case']]]);
  });

  it('takes the unit tier and the delivery as the tasks stage\'s output, not as changes, until a delivery is approved', () => {
    const belt = { todos: [...base.todos, { ...todo('cut', 'tests/x.test.ts', 9), title: 'one more belt' }], statics: [comment('cut', 'tests/x.test.ts', 4, true), comment('cut', 'tests/narratives/band.test.tsx', 4)] };
    const delivery = `${MD}\n## Delivery\n\n- **a** #cut — why\n`;
    // The approval holds no delivery: the lots, the unit title and the comment on a unit test are no line of the
    // delta. The comment on a narrative's test is one: it changes what a narrative tells.
    expect(now(belt, delivery).delta!.map((d) => [d.name, d.facets.map((f) => [f.facet, f.added])])).toEqual([['#cut', [['comments', ['changes tests/narratives/band.test.tsx — cut in a comment']]]]]);
    // Once a delivery is approved, a test nobody planned is a change like another.
    const approved = approvedAs({ ...base, sites: [crossedSite] }, delivery);
    expect(now(belt, delivery, approved).delta!.map((d) => [d.name, d.reason, d.facets.map((f) => [f.facet, f.added.length])])).toEqual([['#cut', 'needed', [['comments', 2], ['tests', 1]]]]);
  });

  it('asks nothing of a site that went — implemented or dropped — nor of a test written under its title', () => {
    const plan = now({ sites: [], todos: [{ ...base.todos[0], written: true }] });
    expect(plan.delta!.map((d) => [d.name, d.state, d.reason])).toEqual([['#cut', 'changed', 'none']]);
    expect(findings(plan).failures).toEqual([]);
  });

  it('still knows a piece of the approved plan once nothing of it is planned: its section and its lot name it', () => {
    const md = `${MD}\n## #save\n\nSave sends it.\n\n## Delivery\n\n- **a** #cut #save — why\n`;
    const save = site('save', 'src/card.tsx', 2);
    const cutCall: PlanSite = { ...site('cut', 'src/reader.ts', 151, [], 'built'), place: crossedSite.place, sentence: '' };
    const plan = now({ sites: [save, cutCall], todos: [] }, says(md, 'the test was folded into the reference case.'), approvedAs({ ...base, sites: [crossedSite, save] }, md));
    expect(plan.pieces.map((x) => x.slug)).toEqual(['save', 'cut']);
    expect(plan.delta!.map((d) => [d.name, d.reason])).toEqual([['#cut', 'given']]);
    expect(findings(plan).failures).toEqual([]);
  });

  it('holds a decision across pieces that reads differently, or is new, to a reason', () => {
    expect(now({}, MD.replace('Regenerated with #cut.', 'Regenerated twice, with #cut.')).delta!.map((d) => [d.kind, d.name, d.reason])).toEqual([['decision', 'The snapshot', 'needed']]);
    expect(now({}, `${MD}\n## Docs made stale\n\nThe README, with #cut.\n\nChanged: the tasks stage found the paragraph.\n`).delta!.map((d) => [d.state, d.reason])).toEqual([['new', 'given']]);
  });

  it('lists a story that moved, and a delivery that moved once one is approved, and asks no reason for them', () => {
    const steps = { narratives: [{ title: 'The band', tags: [], steps: ['decideDue — decides.', 'latestPriors — cuts.'] }] };
    const delivery = `${MD}\n## Delivery\n\n- **a** #cut — why\n`;
    expect(now(steps, delivery).delta!.map((d) => [d.kind, d.state, d.reason, d.facets[0].added])).toEqual([['story', 'changed', 'none', ['latestPriors — cuts.']]]);
    expect(now({}, delivery.replace('— why', '— why, and first'), approvedAs({ ...base, sites: [crossedSite] }, delivery)).delta!.map((d) => [d.kind, d.state, d.reason])).toEqual([['delivery', 'changed', 'none']]);
    // The story is still compared once the site that crossed it is code.
    expect(now({ sites: [], narratives: [{ title: 'The band', tags: [], steps: [] }] }).delta!.map((d) => d.kind)).toEqual(['piece', 'story']);
  });

  describe('a narrative the plan changes', () => {
    const planned = (steps: string[], pieces: string[][] = []) => [{ feature: 'demo', title: 'The band', steps, pieces }];
    const runs = (...steps: string[]) => [{ title: 'The band', tags: [], steps }];
    const approved = approvedAs({ ...base, sites: [crossedSite], narrativePlans: planned(['band:decide — decides by stamp.', 'removed band:sort', 'band:cut — cuts.']), narratives: runs('decideDue — decides.', 'sortDue — sorts.', 'latestPriors — cuts.') }, MD);
    const told = (input: Partial<PlanInput>) => now(input, MD, approved).delta!.map((d) => [d.name, d.state, d.story, d.facets[0].added, d.facets[0].removed]);

    it('is as approved once built in the approved words, whatever its labels, and while it is half built', () => {
      expect(told({ narratives: runs('decideDue#1 — decides by stamp.', 'latestPriors#2 — cuts.') })).toEqual([]);
      const rest = planned(['band:decide — decides by stamp.', 'removed band:sort', 'band:cut — cuts.']);
      expect(told({ narratives: runs('decideDue — decides by stamp.', 'sortDue — sorts.', 'latestPriors — cuts.'), narrativePlans: rest })).toEqual([]);
      expect(told({ narratives: runs('decideDue — decides.', 'latestPriors — cuts.'), narrativePlans: rest })).toEqual([]);
    });

    it('lists only the steps built in other words, kept though the plan removes them, or lost', () => {
      const none = { planned: false, pieces: [] };
      expect(told({ narratives: runs('decideDue — decides by date.', 'latestPriors — cuts.') })).toEqual([['The band', 'changed', none, ['decideDue — decides by date.'], ['band:decide — decides by stamp.']]]);
      expect(told({ narratives: runs('decideDue — decides by stamp.', 'sortDue — sorts.', 'latestPriors — cuts.') })).toEqual([['The band', 'changed', none, ['sortDue — sorts.'], []]]);
      // While the rest is still planned too: a step neither the plan nor the approval takes away is missing.
      expect(told({ narratives: runs('decideDue — decides.'), narrativePlans: planned(['band:decide — decides by stamp.', 'removed band:sort', 'band:cut — cuts.']) })).toEqual([['The band', 'changed', none, [], ['latestPriors — cuts.']]]);
      expect(told({ narratives: [] })).toEqual([['The band', 'gone', none, [], ['band:decide — decides by stamp.', 'band:cut — cuts.']]]);
    });

    it('names the piece whose built place stands in the step that differs', () => {
      const delivery = `${MD}\n## Delivery\n\n- **a** #cut — why\n`;
      const place = { file: 'src/reader.ts', fn: 'fn' };
      const baseline = approvedAs({ ...base, sites: [crossedSite], narrativePlans: planned(['band:decide — decides by stamp.']) }, delivery);
      const built = now({ sites: [], narratives: [{ title: 'The band', tags: [], steps: ['fn — decides by date.'], stepPlaces: [place] }] }, delivery, baseline);
      expect(built.delta!.find((d) => d.kind === 'story')!.story).toEqual({ planned: false, pieces: ['cut'] });
    });

    it('lists what is still to build and reads otherwise than approved, with the pieces its steps link', () => {
      const today = runs('decideDue — decides.', 'sortDue — sorts.', 'latestPriors — cuts.');
      expect(told({ narratives: today, narrativePlans: planned(['band:decide — decides by day.', 'removed band:sort', 'band:cut — cuts.'], [['cut'], ['save'], []]) }))
        .toEqual([['Intended narrative — The band', 'changed', { planned: true, pieces: ['cut'] }, ['band:decide — decides by day.'], ['band:decide — decides by stamp.']]]);
      // A narrative told since the approval differs from nothing it holds: only its planned sequence is listed.
      const other = { feature: 'demo', title: 'The card', steps: ['card:today — sends.', 'card:next — sends twice.'], pieces: [[], ['cut']] };
      const crossing = [{ ...crossedSite, crossedBy: [...crossedSite.crossedBy, crossed('The card', 1)] }];
      expect(told({ sites: crossing, narratives: [...today, { title: 'The card', tags: [], steps: ['send — sends.'] }], narrativePlans: [...planned(['band:decide — decides by stamp.', 'removed band:sort', 'band:cut — cuts.']), other] }))
        .toEqual([['Intended narrative — The card', 'new', { planned: true, pieces: ['cut'] }, ['card:next — sends twice.'], []]]);
    });
  });

  it('lists a question a later stage raises, which asks for no "Changed:" beside it', () => {
    const plan = now({}, MD.replace('On stamps, before the read.\n', 'On stamps, before the read.\n\nTo confirm: **Is the cut made twice?** Once would settle a tie by id.\n'));
    expect(plan.delta).toMatchObject([{ kind: 'piece', name: '#cut', state: 'changed', reason: 'none', facets: [{ facet: 'question', added: ['Is the cut made twice? Once would settle a tie by id.'], removed: [] }] }]);
    expect(findings(plan).failures).toEqual([]);
  });

  it('refuses a "Changed:" that stands on no difference, and one in a plan never approved', () => {
    expect(findings(now({}, says(MD, 'nothing did.'))).failures).toEqual(['planned: specs/features/demo/plan.md:9 #cut says "Changed:" and is as approved (specs/features/demo/plan.approved.json) — the paragraph goes']);
    expect(findings(now({}, says(MD, 'nothing did.'), null)).failures).toEqual(['planned: specs/features/demo/plan.md:9 #cut says "Changed:" and the plan was never approved — there is nothing to have changed from']);
  });

  it.each([['', 150, 150], ['', 151, 150], [' (routine)', 80, 80], [' (routine)', 81, 80]])('checks an explanation under "Changed%s:" of %i words against its limit of %i, excluding its claims', (mark, count, limit) => {
    const opening = '**The clause changes.**';
    const explanation = `${opening} ${Array(count - 3).fill('context').join(' ')}`;
    const plan = now({ todos: [todo('cut', 'tests/narratives/x.test.ts', 9, null, 'narrative')] }, says(MD, `${explanation} → test "is tested"`, '').replace('Changed:', `Changed${mark}:`));
    expect(findings(plan).failures).toEqual(count <= limit ? [] : [
      `planned: specs/features/demo/plan.md:9 #cut says what moved and why in ${count} words, and the budget is ${limit} — one edit a paragraph: a second edit is a second "Changed:"`,
    ]);
  });

  it('reads what moved off the bold opening, and fails a reason that says no what', () => {
    const reworded = { sites: [{ ...crossedSite, sentence: 'reworded.' }] };
    expect(now(reworded, says(MD, 'No site named it.', '**The clause names `latestPriors`.** ')).doc!.sections[0].changed).toEqual([
      { routine: false, what: 'The clause names `latestPriors`', why: 'No site named it.', text: '**The clause names `latestPriors`.** No site named it.', claims: [], commits: [], affects: [], splitFrom: null, line: 9 },
    ]);
    expect(findings(now(reworded, says(MD, 'no site named it.', ''))).failures).toEqual([
      'planned: specs/features/demo/plan.md:9 #cut gives a reason and does not say what moved — "Changed: **what moved.** why", one edit a paragraph, so the reviewer knows which change the reason speaks of',
    ]);
  });

  it('reads affected site ids and quoted annotation fragments separately from claims, commits and the word budget', () => {
    const changed = now({}, says(MD.replace('The reader cuts.', 'The reader trims.'), 'The caller needs it. → affects #cut:at-151; affects #cut "is tested"; statement "The reader trims."'));
    const edit = changed.delta![0].edits[0];
    expect(edit.change.affects).toEqual(['#cut:at-151', '#cut "is tested"']);
    expect(edit.change.text).not.toContain('affects');
    expect(edit.affected.map((a) => [a.status, a.after?.file])).toEqual([['unchanged', 'src/reader.ts'], ['unchanged', 'tests/x.test.ts']]);
    expect(findings(changed).failures).toEqual([]);
    for (const bad of ['affects #cut', 'affects #cut:', 'affects src/reader.ts', 'affects @review-rule', 'affects @review-rule:at-151']) {
      expect(() => now({}, says(MD, `Why. → ${bad}`))).toThrow(/is no claim/);
    }
    expect(() => now({}, says(MD, 'Why. → affects #cut:at-151; affects #cut:at-151'))).toThrow(/named twice/);
    expect(() => now({}, MD.replace('## The snapshot', 'To confirm: **More work?** → affects #cut:at-151\n\n## The snapshot'))).toThrow(/affects belongs to Changed/);
  });

  it('shows moved work under its explanation with its old piece and proposed delivery, including a retained integration site', () => {
    const integration = { ...site('cut', 'src/build.ts', 12), fn: 'build', sentence: 'Connect the generator.' };
    const md = `${MD}\n## #tools\n\nGenerate artifacts.\n\nChanged: **Generate first.** Review before connecting. → affects #tools:at-151; affects #cut:at-12\n\n## Delivery\n\n- **early** #tools — first\n- **late** #cut — later\n`;
    const changed = now({ sites: [{ ...crossedSite, slug: 'tools' }, integration] }, md, approvedAs({ ...base, sites: [crossedSite, integration] }, MD));
    const effects = changed.delta!.find((d) => d.name === '#tools')!.edits[0].affected;
    expect(effects.map((a) => [a.status, a.before?.piece, a.after?.piece, a.before?.lot, a.after?.lot])).toEqual([
      ['moved', '#cut', '#tools', null, '1 · early'], ['unchanged', '#cut', '#cut', null, '2 · late'],
    ]);
    expect(effects[0].after?.line).toBe(151);
    expect(effects[0].before?.text).toBe(effects[0].after?.text);
    expect(findings(changed).failures).toEqual([]);
  });

  it('pairs approved and proposed behavior by id, even when two annotations share a function and the work moves pieces', () => {
    const sibling = { ...crossedSite, place: 'other', sentence: 'Keep the order.' };
    const md = `${MD}\n## #tools\n\nGenerate artifacts.\n\nChanged: **Skip setup too.** Scripts need neither. → affects #tools:at-151\n`;
    const changed = now({ sites: [{ ...crossedSite, slug: 'tools', sentence: 'Skip plots and setup.' }, sibling] }, md,
      approvedAs({ ...base, sites: [{ ...crossedSite, sentence: 'Skip plots.' }, sibling] }, MD));
    const effect = changed.delta!.find((d) => d.name === '#tools')!.edits[0].affected[0];
    expect(effect.status).toBe('changed');
    expect(effect.before?.text).toContain('Skip plots.');
    expect(effect.after?.text).toContain('Skip plots and setup.');
    expect(effect.before?.piece).toBe('#cut');
    expect(effect.after?.piece).toBe('#tools');
  });

  it('can reference an approved id after its work moves and retain a Changed box for that movement alone', () => {
    const md = `${MD}\n## #tools\n\nGenerate artifacts.\n`;
    const before = approvedAs({ ...base, sites: [crossedSite] }, md);
    const text = says(md, 'Generate first. → affects #cut:at-151', '**Move the generator.** ');
    const changed = now({ sites: [{ ...crossedSite, slug: 'tools' }] }, text, before);
    const effect = changed.delta!.find((d) => d.name === '#cut')!.edits[0].affected[0];
    expect([effect.status, effect.before?.piece, effect.after?.piece]).toEqual(['moved', '#cut', '#tools']);
    // The move leaves #cut its tests and no code, which the check says.
    expect(findings(changed).failures).toEqual([expect.stringContaining('#cut has tests to write and shows no code')]);
  });

  it('distinguishes relocating a function from changing its planned behavior', () => {
    const relocated = { ...crossedSite, file: 'src/elsewhere.ts', fn: 'generate' };
    const plan = now({ sites: [relocated] }, says(MD, 'Keep generation together. → affects #cut:at-151'));
    expect(plan.delta![0].edits[0].affected[0]).toMatchObject({ status: 'moved', before: { file: 'src/reader.ts', fn: 'fn' }, after: { file: 'src/elsewhere.ts', fn: 'generate' } });
    expect(findings(plan).failures).toEqual([]);
  });

  it('keeps equal clauses with distinct ids separate and never pairs a removed call with its surviving sibling', () => {
    const sibling = { ...crossedSite, place: 'other', line: 160 };
    const baseline = approvedAs({ ...base, sites: [crossedSite, sibling] }, MD);
    const text = says(MD, 'Only one call remains. → affects #cut:at-151; affects #cut:other');
    const plan = now({ sites: [sibling] }, text, baseline);
    const effects = plan.delta![0].edits[0].affected;
    expect(effects.map((a) => [a.status, a.before?.places, a.after?.places])).toEqual([
      ['removed', ['at-151'], undefined], ['unchanged', ['other'], ['other']],
    ]);
    expect(plan.delta![0].edits[0].invalidAffects).toEqual([]);
  });

  it('keeps affected ids resolvable after their annotations become built calls', () => {
    const md = `${MD}\n## Delivery\n\n- **delivery** #cut — together\n`;
    const baseline = approvedAs({ ...base, sites: [crossedSite] }, md);
    const built: PlanSite = { ...crossedSite, change: 'built', sentence: '' };
    const plan = now({ sites: [built] }, says(md.replace('The reader cuts.', 'The reader trims.'), 'Retain the generation hook. → affects #cut:at-151'), baseline);
    expect(plan.delta![0].edits[0].affected[0]).toMatchObject({ status: 'unchanged', after: { file: 'src/reader.ts', line: 151, places: ['at-151'] } });
    expect(plan.delta![0].edits[0].invalidAffects).toEqual([]);
  });

  it('shows added and removed annotations without inventing the missing behavior', () => {
    const added = { ...site('cut', 'src/other.ts', 5), sentence: 'Prepare the input.' };
    const text = says(MD, 'Replace the read. → affects #cut:at-151; affects #cut:at-5');
    const effects = now({ sites: [added] }, text).delta![0].edits[0].affected;
    expect(effects.map((a) => [a.status, a.before === null, a.after === null])).toEqual([['removed', false, true], ['added', true, false]]);
  });

  it('resolves unique fragments for changing tests and comments and keeps quoted semicolons intact', () => {
    const old = { ...comment('cut', 'src/types.ts', 8), text: 'Retain rows; preserve order.' };
    const proposed = { ...old, text: 'Retain rows; discard empty values.' };
    const changed = now({ statics: [proposed] }, says(MD, 'Empty rows have no value. → affects #cut "Retain rows;"'), approvedAs({ ...base, sites: [crossedSite], statics: [old] }, MD));
    expect(changed.delta![0].edits[0].affected[0]).toMatchObject({ status: 'changed', before: { text: 'changes src/types.ts — Retain rows; preserve order.' }, after: { text: 'changes src/types.ts — Retain rows; discard empty values.' } });
    expect(findings(changed).failures).toEqual([]);
  });

  it('rejects missing and ambiguous targets and does not treat unchanged context as a plan change', () => {
    const altered = MD.replace('The reader cuts.', 'The reader trims.');
    expect(findings(now({}, says(altered, 'Why. → affects #cut:no-such-site'))).failures).toEqual([expect.stringContaining('names no approved or proposed annotation')]);
    const sibling = { ...crossedSite, place: 'other', sentence: 'A different operation.' };
    expect(findings(now({ sites: [crossedSite, sibling] }, says(altered, 'Why. → affects #cut "src/reader.ts"'))).failures).toEqual([expect.stringContaining('is ambiguous')]);
    expect(findings(now({}, says(MD, 'Why. → affects #cut:at-151'))).failures).toEqual([expect.stringContaining('is as approved')]);
  });

  it('invalidates an answer when affected work changes in another piece or moves delivery lots, but not source lines', () => {
    const save = site('save', 'src/save.ts', 10);
    const md = `${says(MD.replace('The reader cuts.', 'The reader trims.'), 'Review the output. → affects #save:at-10')}\n## #save\n\nSave the output.\n\n## Delivery\n\n- **early** #cut — first\n- **late** #save — later\n`;
    const before = approvedAs({ ...base, sites: [crossedSite, save] }, MD);
    const key = (siteNow: PlanSite, text = md) => reviewItems(now({ sites: [crossedSite, siteNow] }, text, before)).find((i) => i.unit === '#cut')!.key;
    expect(key({ ...save, line: 30 })).toBe(key(save));
    expect(key({ ...save, sentence: 'Save every output.' })).not.toBe(key(save));
    expect(key(save, md.replace('- **early** #cut', '- **early** #cut #save').replace('- **late** #save — later', ''))).not.toBe(key(save));
  });

  const extractedText = `${MD}\n## #tools\n\nGenerate the artifacts.\n\nUse an isolated runtime.\n\nChanged: **Generate before integration.** Review the artifacts first. → split-from #cut; affects #tools:at-151\n`;
  const extraction = (text = extractedText) => now({ sites: [{ ...crossedSite, slug: 'tools' }] }, text);

  it('records split provenance alongside ordinary claims and affected work without spending prose words', () => {
    const plan = extraction();
    const edit = plan.delta!.find((d) => d.name === '#tools')!.edits[0];
    expect(edit.change.splitFrom).toBe('#cut');
    expect(edit.change.text).not.toContain('split-from');
    expect(edit.split).toEqual({
      approved: { piece: '#cut', statement: 'The reader cuts.', reason: ['On stamps, before the read.'] },
      extracted: { piece: '#tools', statement: 'Generate the artifacts.', reason: ['Use an isolated runtime.'] },
      remaining: { piece: '#cut', statement: 'The reader cuts.', reason: ['On stamps, before the read.'] },
    });
    expect(edit.affected[0].status).toBe('moved');
    // The move leaves #cut its tests and no code, which the check says.
    expect(findings(plan).failures).toEqual([expect.stringContaining('#cut has tests to write and shows no code')]);
  });

  it('requires one well-formed split source and keeps split-from out of questions', () => {
    for (const bad of ['split-from cut', 'split-from #Cut', 'split-from #cut:at-151', 'split-from #cut #other']) {
      expect(() => extraction(extractedText.replace('split-from #cut', bad))).toThrow(/is no claim/);
    }
    expect(() => extraction(extractedText.replace('split-from #cut', 'split-from #cut; split-from #cut'))).toThrow(/one split-from source/);
    expect(() => now({}, MD.replace('## The snapshot', 'To confirm: **Extract generation?** → split-from #cut\n\n## The snapshot'))).toThrow(/split-from belongs to Changed/);
  });

  it('rejects a missing approved source and self-references', () => {
    expect(findings(extraction(extractedText.replace('split-from #cut', 'split-from #missing'))).failures).toContainEqual(expect.stringContaining('names no approved piece'));
    expect(findings(extraction(extractedText.replace('split-from #cut', 'split-from #tools'))).failures).toContainEqual(expect.stringContaining('cannot name the receiving piece itself'));
    const text = `${extractedText}\n## #fresh\n\nA current source with no approval.\n`;
    expect(findings(extraction(text.replace('split-from #cut', 'split-from #fresh'))).failures).toContainEqual(expect.stringContaining('names no approved piece'));
  });

  it('requires a remaining source scope and a receiving piece, rather than a cross-piece decision', () => {
    const withoutSource = '# P\n\n' + extractedText.slice(extractedText.indexOf('## #tools'));
    const gone = now({ sites: [{ ...crossedSite, slug: 'tools' }], todos: [] }, withoutSource);
    expect(findings(gone).failures).toContainEqual(expect.stringContaining('must retain a current source piece'));
    const decision = now({}, `${MD}\n## Extraction\n\nGenerate the artifacts.\n\nChanged: **Generate first.** Review before integration. → split-from #cut\n`);
    expect(findings(decision).failures).toContainEqual(expect.stringContaining("belongs to a piece's Changed paragraph"));
  });

  it('invalidates split approval when either proposed scope changes but not when a source line moves', () => {
    const key = (text: string, line = 151) => reviewItems(now({ sites: [{ ...crossedSite, slug: 'tools', line }] }, text)).find((i) => i.unit === '#tools')!.key;
    const narrowed = extractedText.replace('The reader cuts.', 'Connect the output.\n\nChanged: **Keep only integration.** Generation is extracted.');
    expect(key(narrowed)).not.toBe(key(extractedText));
    const reasonChanged = extractedText.replace('On stamps, before the read.', 'On stamps, before the read.\n\nOnly integrate the generated output.\n\nChanged: **Narrow the remaining work.** Generation is extracted.');
    expect(key(reasonChanged)).not.toBe(key(extractedText));
    expect(key(extractedText.replace('Use an isolated runtime.', 'Use a fresh isolated runtime.'))).not.toBe(key(extractedText));
    expect(key(extractedText, 300)).toBe(key(extractedText));
  });

  it('rejects an existing receiving piece rather than hiding its own approved scope', () => {
    const beforeText = `${MD}\n## #tools\n\nGenerate the artifacts.\n`;
    const baseline = approvedAs({ ...base, sites: [crossedSite, site('tools', 'src/tools.ts', 4)] }, beforeText);
    const current = says(beforeText.replace('The reader cuts.', 'Connect the output.'), 'Generation is separate.', '**Keep only integration.** ')
      .replace('Generate the artifacts.\n', 'Generate the artifacts.\n\nChanged: **Extract generation.** The source retains integration. → split-from #cut\n');
    const plan = now({ sites: [crossedSite, site('tools', 'src/tools.ts', 4)] }, current, baseline);
    const edit = plan.delta!.find((d) => d.name === '#tools')!.edits[0];
    expect(edit.split).toBeNull();
    expect(findings(plan).failures).toContainEqual(expect.stringContaining('requires a new receiving piece'));
  });

  it('never infers a split from similar prose when no relationship was declared', () => {
    const plan = extraction(extractedText.replace('split-from #cut; ', ''));
    expect(plan.delta!.find((d) => d.name === '#tools')!.edits[0].split).toBeNull();
    expect(findings(plan).failures).toEqual([expect.stringContaining('#cut has tests to write and shows no code')]);
  });

  // A piece with two edits: a reworded clause and one more test, each a `Changed:`; `claims` are the second's.
  const moved = {
    sites: [{ ...crossedSite, sentence: 'cut calls `latestPriors`.' }],
    todos: [...base.todos, { ...todo('cut', 'tests/narratives/band.test.tsx', 9, null, 'narrative'), title: 'lists the latest two' }],
  };
  const two = (claims: string) => says(MD, `No site named it. → code latestPriors\n\nChanged: **One narrative case.** The cut shows on screen.${claims}`, '**The clause names the function.** ');

  it('gives each edit the lines it names, a rewording\'s other half with them, and fails on a line no edit names', () => {
    const [d] = now(moved, two(' → test "lists the latest"')).delta!;
    expect(d.edits.map((e) => [e.change.what, e.lines.map((l) => `${l.sign} ${l.facet}`), e.unmatched])).toEqual([
      ['The clause names the function', ['− sites', '+ sites'], []],
      ['One narrative case', ['+ tests'], []],
    ]);
    expect(d.unclaimed).toEqual([]);
    expect(findings(now(moved, two(' → test "lists the latest"'))).failures).toEqual([]);
    // The second edit names nothing, then a line that is not there.
    expect(findings(now(moved, two(''))).failures).toEqual([
      'planned: #cut holds 2 "Changed:" and 1 line of its delta that none of them names — an edit ends \' → kind "fragment"; …\' naming its lines:\n      + test: narrative tests/narratives/band.test.tsx — lists the latest two',
    ]);
    expect(findings(now(moved, two(' → test "lists the latest"; code nowhere'))).failures).toEqual(['planned: specs/features/demo/plan.md:11 #cut claims code "nowhere", and no line of its delta is of that kind and holds that fragment']);
    // One edit: every line is its, and it names none.
    expect(now(moved, says(MD, 'two things at once.')).delta![0].edits[0].lines).toHaveLength(3);
    expect(() => now(moved, says(MD, 'why. → the clause'))).toThrow(/"the clause" is no claim/);
  });

  it('assigns local changes to multiple explanations through affects without replacing legacy claims', () => {
    const text = two(' → affects #cut "lists the latest two"').replace('code latestPriors', 'affects #cut:at-151');
    const plan = now(moved, text);
    expect(plan.delta![0].unclaimed).toEqual([]);
    expect(plan.delta![0].edits.map((e) => e.lines.length)).toEqual([2, 1]);
    expect(findings(plan).failures).toEqual([]);
  });

  it('is approved with a point answered as proposed in a piece of two edits, the check read before the answer is written in', () => {
    const asked = two(' → test "lists the latest"').replace('## The snapshot', 'To confirm: **The cut is made twice.** Once settles a tie by id.\n\n## The snapshot');
    const read = now(moved, asked);
    const yes: PlanFeedback = { [reviewItems(read).find((i) => i.kind === 'question')!.key]: { unit: '#cut', what: '', verdict: 'approved', note: '', at: '' } };
    expect(approvalRefusal(read)).toBe('a "To confirm:" stands — #cut, not answered on the page — answer it; then approve');
    expect(approvalRefusal({ ...read, feedback: yes })).toBeNull();
    // Written in, the proposal is a line neither edit names: read then, against the approval being replaced,
    // the plan would not pass, and the answer would already be in `plan.md`.
    const { text } = writeAcceptedAnswers(asked, { ...read, feedback: yes });
    expect(findings(now(moved, text)).failures).toEqual([expect.stringContaining('#cut holds 2 "Changed:" and 1 line of its delta that none of them names')]);
  });

  it('is not approved while the check fails, whatever the page answered', () => {
    expect(approvalRefusal(now(moved, two('')))).toMatch(/^the plan does not pass, and nothing is written — planned: #cut holds 2 "Changed:" and 1 line/);
    expect(approvalRefusal(now({}))).toBeNull();
  });

  it('lists what the reviewer answers — each edit, each question — under a key that moves when the item is reworded', () => {
    const reworded = { sites: [{ ...crossedSite, sentence: 'reworded.' }] };
    const asked = says(MD, 'No site named it.').replace('## The snapshot', 'To confirm: **Is the cut made twice?** Once settles a tie by id.\n\n## The snapshot');
    const items = reviewItems(now(reworded, asked));
    expect(items.map((i) => [i.unit, i.kind, i.what, i.why])).toEqual([
      ['#cut', 'edit', 'The clause was reworded', 'No site named it.'],
      ['#cut', 'question', 'Is the cut made twice? Once settles a tie by id.', ''],
    ]);
    const again = reviewItems(now({ sites: [{ ...crossedSite, sentence: 'reworded again.' }] }, asked));
    expect(again[0].key).not.toBe(items[0].key);
    expect(again[1].key).toBe(items[1].key);
    expect(reviewItems(now({}))).toEqual([]);
  });

  it('gives a question to answer from the first draft on, a piece\'s and a waiver\'s, with no approval to have moved from', () => {
    const asked = `${MD.replace('## The snapshot', 'To confirm: **Is the cut made twice?** Once settles a tie by id.\n\n## The snapshot')}\n## Rules no test holds\n\n- **owned-once** To confirm: A test would restate the code.\n- **owned-by-none** True by the order of the code.\n`;
    const draft = reviewItems(now({}, asked, null));
    expect(draft.map((i) => [i.unit, i.kind, i.what])).toEqual([
      ['#cut', 'question', 'Is the cut made twice? Once settles a tie by id.'],
      ['no test for owned-once', 'question', 'A test would restate the code.'],
    ]);
    // The same question is the same item once the plan is approved: an answer given on the draft still stands.
    expect(reviewItems(now({}, asked)).map((i) => i.key)).toEqual(draft.map((i) => i.key));
    expect(reviewItems(now({}, MD, null))).toEqual([]);
  });

  describe('a piece planned elsewhere', () => {
    const ELSEWHERE = `${MD}\n## Planned elsewhere\n\n- **the-library** #scale-calls — A call scales with every device; #cut reads it.\n`;
    const there = (statement: string | null, approvedOn: string | null = null) => ({ statement, approvedOn, source: '/work/the-library/specs/features/demo/plan.md', line: 12 });
    const pointing = (md: string, pointed: (repository: string, slug: string) => plan.PointerTarget | null, baseline: PlanBaseline | null = BASELINE) => assemble({
      ...base, sites: [crossedSite],
      docs: (feature) => ({ ...docs(md, null)(feature), approved: baseline ? { file: 'specs/features/demo/plan.approved.json', baseline } : null, pointed }),
    })[0];

    it('is read off its section, with what its repository says of it, and is no piece of this plan', () => {
      const asked: string[] = [];
      const p = pointing(ELSEWHERE, (repository, slug) => { asked.push(`${repository} ${slug}`); return there('A call scales with every device.', '2026-11-20'); });
      expect(p.pointers).toEqual([{ repository: 'the-library', slug: 'scale-calls', reason: 'A call scales with every device; #cut reads it.', line: 15, target: there('A call scales with every device.', '2026-11-20') }]);
      expect(asked).toEqual(['the-library scale-calls']);
      expect(p.pieces.map((x) => x.slug)).toEqual(['cut']);
      expect(findings(p).failures).toEqual([]);
    });

    it('is held by the approval: one added since is listed, and carries its own reason', () => {
      const p = pointing(ELSEWHERE, () => there('A call scales with every device.'));
      expect(p.delta!.map((d) => [d.kind, d.name, d.state, d.reason, d.facets[0].added])).toEqual([
        ['elsewhere', 'Planned elsewhere', 'new', 'none', ['the-library #scale-calls — A call scales with every device; #cut reads it.']],
      ]);
      expect(pointing(ELSEWHERE, () => null, approvedAs({ ...base, sites: [crossedSite] }, ELSEWHERE)).delta).toEqual([]);
    });

    it('fails when that plan holds no such piece, and only says so when no checkout is known', () => {
      expect(findings(pointing(ELSEWHERE, () => there(null))).failures).toEqual([
        'planned: specs/features/demo/plan.md:15 points at the-library\'s demo#scale-calls, and the plan of that repository holds no such piece (/work/the-library/specs/features/demo/plan.md)',
      ]);
      const unchecked = findings(pointing(ELSEWHERE, () => null));
      expect(unchecked.failures).toEqual([]);
      expect(unchecked.info).toContain('planned: specs/features/demo/plan.md:15 points at the-library\'s demo#scale-calls, which is not checked — no checkout of the-library is named under "repositories" of the configuration, or none is there');
    });

    it('may be named by a section and by no lot, and is not planned here too', () => {
      const named = ELSEWHERE.replace('Regenerated with #cut.', 'Regenerated with #cut, after #scale-calls.');
      expect(pointing(named, () => there('It scales.')).unknownRefs).toEqual([]);
      const lot = `${ELSEWHERE}\n## Delivery\n\n- **a** #cut #scale-calls — why\n`;
      expect(pointing(lot, () => there('It scales.')).unknownLotPieces.map((x) => x.slug)).toEqual(['scale-calls']);
      const twice = ELSEWHERE.replace('#scale-calls —', '#cut —');
      expect(findings(pointing(twice, () => there('It scales.'))).failures).toEqual([
        'planned: specs/features/demo/plan.md:15 points at the-library\'s demo#cut, and #cut is a piece of this plan too — a piece is planned here or there, under two tags when both repositories change',
      ]);
    });

    it('refuses a section that is not a list of pointers, and a reason over its budget', () => {
      const section = (items: string) => () => planDocOf(parseIntent(`# P\n\n## Planned elsewhere\n\n${items}\n`, 'plan.md'), 'plan.md');
      expect(section('Some prose.')).toThrow(/plan\.md:5 — "## Planned elsewhere" holds a list and nothing else/);
      expect(section('- #scale-calls — no repository')).toThrow(/names its repository in bold, then its tag, then says what this plan relies on/);
      expect(section('- **the-library** scales the calls')).toThrow(/names its repository in bold, then its tag/);
      expect(section('- **the-library** #scale-calls')).toThrow(/names its repository in bold, then its tag/);
      expect(section('- **the-library** #scale-calls — one\n- **another** #scale-calls — two')).toThrow(/plan\.md:6 — two pieces planned elsewhere are tagged #scale-calls/);
      const long = ELSEWHERE.replace('A call scales with every device; #cut reads it.', 'word '.repeat(BUDGET.pointer + 1).trim());
      expect(findings(pointing(long, () => there('It scales.'))).failures).toEqual([
        `planned: specs/features/demo/plan.md:15 #scale-calls says what the plan relies on in ${BUDGET.pointer + 1} words, and the budget is ${BUDGET.pointer} — what is relied on, and which pieces stand on it: the piece is stated where it is planned`,
      ]);
    });
  });

  it('takes a line one piece lost and another gained, word for word, as a move: no reason, no line of either delta', () => {
    const md = `${MD}\n## #save\n\nSave sends it.\n`;
    const save = site('save', 'src/card.tsx', 2);
    const test = (slug: string) => ({ ...todo(slug, 'tests/narratives/band.test.tsx', 9, null, 'narrative'), title: 'lists the latest two' });
    const approved = approvedAs({ sites: [crossedSite, save], todos: [test('cut')], narratives: base.narratives }, md);
    const plan = now({ sites: [crossedSite, save], todos: [test('save')] }, md, approved);
    expect(plan.moves).toEqual([{ facet: 'tests', text: 'narrative tests/narratives/band.test.tsx — lists the latest two', from: '#cut', to: '#save' }]);
    expect(plan.delta).toEqual([]);
    expect(findings(plan).failures).toEqual([]);
    // Reworded on the way, it is a loss here and a gain there, each with its reason.
    const reworded = now({ sites: [crossedSite, save], todos: [{ ...test('save'), title: 'lists the latest three' }] }, md, approved);
    expect(reworded.moves).toEqual([]);
    expect(reworded.delta!.map((d) => [d.name, d.reason])).toEqual([['#cut', 'needed'], ['#save', 'needed']]);
  });

  it('keeps a "Changed:" out of the piece\'s reason and out of what is approved', () => {
    const plan = now({ sites: [{ ...crossedSite, sentence: 'reworded.' }] }, says(MD, 'reworded for the page.'));
    expect(plan.pieces[0].doc!.why).toEqual([{ kind: 'p', text: 'On stamps, before the read.', line: 7 }]);
    expect(plan.snapshot.units[0].facets.reason).toEqual(['On stamps, before the read.']);
  });
});

describe('a plan being implemented', () => {
  const MD = '# P\n\n## #cut\n\nThe reader cuts.\n\n## #save\n\nSave sends it.\n\n## Delivery\n\n- **a** #cut — first\n- **b** #save — then\n';
  const cut = site('cut', 'src/reader.ts', 151);
  const save = site('save', 'src/card.tsx', 2);
  const goes = comment('cut', 'tests/x.test.ts', 4, true);
  const planned = { sites: [cut, save], statics: [goes], todos: [todo('cut', 'tests/x.test.ts', 9)] };
  const BASELINE: PlanBaseline = { feature: 'demo', base: 'abc12345', approvedOn: '2026-11-13', ...approvalOf(assemble({ ...planned, docs: docs(MD, null) })[0]) };
  const commit = (sha: string, pieces: string[], over: Partial<PieceCommit> = {}): PieceCommit => ({ sha, subject: `${pieces.join(' ')} lands`, pieces, sinceApproval: true, files: [], untagged: [], deleted: [], planned: [], ...over });
  const now = (input: Partial<PlanInput>, commits: PieceCommit[] = [], md = MD) => assemble({
    ...planned, ...input,
    docs: (feature) => ({ ...docs(md, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: BASELINE }, commits: { list: commits, baseKnown: true, history: [] } }),
  })[0];
  const written = [{ ...todo('cut', 'tests/x.test.ts', 9), written: true }];
  // Built: the place of #cut is code, and its `built` call stands where the `planned` one stood.
  const cutCall: PlanSite = { ...site('cut', 'src/reader.ts', 151, [], 'built'), place: cut.place, sentence: '' };
  const built = { sites: [save, cutCall], statics: [], todos: written };

  it.each([
    { file: cut.file, fn: '(module)' },
    { file: 'src/elsewhere.ts', fn: 'generate' },
  ])('keeps an unchanged stable-id place pending after relocation to $file in $fn', (location) => {
    const relocated = { ...cut, ...location };
    const plan = now({ sites: [relocated, save] });
    const piece = plan.pieces.find((x) => x.slug === 'cut')!;
    expect(piece.built.sites).toEqual([]);
    expect(lotLeft(plan, plan.doc!.lots[0])).toEqual({ sites: 2, tests: 1, cases: 0 });
    expect(plan.delta).toEqual([]);
    expect(findings(plan).failures).toEqual([]);
    expect(plan.relocations).toEqual([{ piece: '#cut', place: cut.place, before: siteLineOf(cut), after: siteLineOf(relocated) }]);
    // The next approval keeps the actual destination; the existing approval remains untouched.
    expect(approvalOf(plan).ids!.cut[cut.place!]).toBe(siteLineOf(relocated));
    expect(BASELINE.ids!.cut[cut.place!]).toBe(siteLineOf(cut));
  });

  it.each([
    { sentence: 'cut reads less.' },
    { change: 'added' as const },
  ])('still requires review when a relocated stable-id place changes its behavior: %s', (change) => {
    const plan = now({ sites: [{ ...cut, fn: '(module)', ...change }, save] });
    expect(plan.pieces.find((x) => x.slug === 'cut')!.built.sites).toEqual([]);
    expect(plan.relocations).toEqual([]);
    expect(plan.delta).toMatchObject([{ name: '#cut', reason: 'needed' }]);
    expect(findings(plan).failures).toEqual(expect.arrayContaining([expect.stringContaining('#cut is not as approved')]));
  });

  it('keeps distinct ids separate when equal instructions relocate into the same enclosing scope', () => {
    const other = { ...site('cut', cut.file, 160), fn: 'other_build' };
    const baseline = { ...BASELINE, ...approvalOf(assemble({ ...planned, sites: [cut, other, save], docs: docs(MD, null) })[0]) };
    const [plan] = assemble({
      ...planned, sites: [{ ...cut, fn: '(module)' }, { ...other, fn: '(module)' }, save],
      docs: (feature) => ({ ...docs(MD, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline } }),
    });
    expect(plan.relocations.map((r) => r.place)).toEqual([cut.place, other.place]);
    expect(plan.pieces.find((p) => p.slug === 'cut')!.built.sites).toEqual([]);
    expect(plan.delta).toEqual([]);
    expect(findings(plan).failures).toEqual([]);
  });

  describe('a routine edit, which the approval covers without an answer of its own', () => {
    const file = (name: string) => ({ file: name, added: 1, removed: 0, line: 1 });
    const edit = (paragraph: string, md = MD) => md.replace('The reader cuts.\n', `The reader cuts.\n\n${paragraph}\n`);
    const added = [...planned.todos, { ...todo('cut', 'tests/x.test.ts', 12), title: 'cut twice is tested' }];
    const refusals = (plan: Plan) => plan.delta!.flatMap((d) => d.edits.flatMap((e) => e.notRoutine));

    it('is an item that waits for no answer, and keeps the plan from being approved once refused', () => {
      const read = (mark: string) => now({ todos: added }, [], edit(`Changed${mark}: **A test is added.** No title held it. → test "twice"`));
      const [routine] = reviewItems(read(' (routine)'));
      const [plain] = reviewItems(read(''));
      expect(findings(read(' (routine)')).failures).toEqual([]);
      expect([routine.routine, plain.routine]).toEqual([true, undefined]);
      // The mark is no part of the key: an answer given before it still stands.
      expect(routine.key).toBe(plain.key);
      const answered = (verdict: 'approved' | 'refused') => ({ [plain.key]: { verdict, note: '', unit: '#cut', what: '', at: '' } }) satisfies PlanFeedback;
      expect([{}, answered('approved'), answered('refused')].map((f) => [isOpenItem(routine, f), isOpenItem(plain, f)])).toEqual([[false, true], [false, false], [true, true]]);
    });

    it('is refused where it rewords what a piece states, or changes planned work of the product', () => {
      const stated = now({}, [], edit('Changed (routine): **The reader trims.** Shorter.').replace('The reader cuts.', 'The reader trims.'));
      expect(refusals(stated)).toEqual(['it holds the line "− statement: The reader cuts."', 'it holds the line "+ statement: The reader trims."']);
      expect(findings(stated).failures).toEqual([expect.stringContaining('says "Changed (routine):", and it holds the line')]);
      // It is then an item to answer, as any other.
      expect(reviewItems(stated)[0].routine).toBeUndefined();
      const reworded = now({ sites: [{ ...cut, sentence: 'cuts less.' }, save] }, [], edit('Changed (routine): **The cut is smaller.** Enough. → affects #cut:at-151'));
      expect(refusals(reworded)).toContain('it changes the planned work #cut:at-151');
    });

    it('is refused where a commit it names fixes the product after its piece was built, and not for the commit that built it', () => {
      const commits = [commit('1111111122', ['cut'], { files: [file('src/reader.ts')] }), commit('2222222233', ['cut'], { files: [file('src/reader.ts')] }), commit('3333333344', ['cut'], { files: [file('tests/x.test.ts')] })];
      const naming = (hash: string) => refusals(now({ ...built, todos: [...written, { ...added[1], written: true }] }, commits, edit(`Changed (routine): **A test is added.** No title held it. → test "twice"; commit ${hash}`)));
      expect(naming('1111111')).toEqual([]);
      expect(naming('2222222')).toEqual(["its commit 22222222 changes the product's code after the piece was built"]);
      expect(naming('3333333')).toEqual([]);
    });

    it('fails a mark it does not know, rather than read the paragraph as prose', () => {
      expect(() => now({}, [], edit('Changed (minor): **A test is added.** No title held it.'))).toThrow(/plan\.md:7 — a paragraph that says what moved opens "Changed:"/);
      expect(['Changed: **a**', 'Changed (routine): **a**', 'Changed (minor): **a**', 'Unchanged.'].map(opensAChange)).toEqual([true, true, false, false]);
    });
  });

  it('asks nothing for a test rewritten as its comment planned, under the tag of its piece', () => {
    const rewrittenTest = { ...todo('cut', 'tests/x.test.ts', 12), title: 'cut reads null', written: true };
    const commits = (rewritten: string[]) => [commit('1111111122', ['cut'], { rewritten })];
    const both = { ...built, todos: [...written, rewrittenTest] };
    expect(now(both, commits(['tests/x.test.ts — cut reads null'])).delta).toEqual([]);
    expect(now(both, commits([])).delta).toMatchObject([{ name: '#cut', reason: 'needed' }]);
    // An edit of the piece may name it, and needs not: the line then reads as a test, under the key it had.
    const md = MD.replace('The reader cuts.\n', 'The reader cuts.\n\nChanged: **The case reads null.** It read zero. → test "reads null"\n\nChanged: **One more.** No title held it. → test "one more"\n');
    const more = { ...both, todos: [...both.todos, { ...todo('cut', 'tests/x.test.ts', 20), title: 'one more', written: true }] };
    const [named, unsaid] = [now(more, commits(['tests/x.test.ts — cut reads null']), md), now(more, commits([]), md)];
    expect(named.delta![0].edits[0].unmatched).toEqual([]);
    expect(named.delta![0].edits[0].lines.map((l) => l.facet)).toEqual(['rewritten']);
    expect(reviewItems(named).map((i) => i.key)).toEqual(reviewItems(unsaid).map((i) => i.key));
  });

  it('reads a place that a comment announced, and a call announces now in the same words, as the same planned work', () => {
    const noted = { ...comment('cut', 'src/worker.js', 7), place: 'echo', text: 'the worker echoes.' };
    const baseline = { ...BASELINE, ...approvalOf(assemble({ ...planned, statics: [goes, noted], docs: docs(MD, null) })[0]) };
    const called = (over: Partial<PlanSite> = {}) => assemble({
      ...planned, sites: [cut, save, { ...site('cut', 'src/worker.js', 9), place: 'echo', fn: 'reply', sentence: 'the worker echoes.', ...over }],
      docs: (feature) => ({ ...docs(MD, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline }, commits: { list: [], baseKnown: true, history: [] } }),
    })[0];
    expect(called().delta).toEqual([]);
    expect(findings(called()).failures).toEqual([]);
    const piece = called().pieces.find((x) => x.slug === 'cut')!;
    expect(piece.built.comments).toEqual([]);
    expect(called({ sentence: 'the worker stays silent.' }).delta).toMatchObject([{ name: '#cut', reason: 'needed' }]);
  });

  it('reports a generated file once under its first piece when another piece later refreshes it', () => {
    const file = { file: 'src/generated.md', added: 1, removed: 0, line: 1 };
    const plan = now({}, [
      commit('1111111122', ['cut'], { files: [file] }),
      commit('2222222233', ['save'], { files: [file] }),
    ]);
    expect(plan.delta!.map((d) => [d.name, d.facets])).toEqual([
      ['#cut', [{ facet: 'unplanned', added: ['file src/generated.md — changed by 11111111, and no place of the plan names it'], removed: [] }]],
    ]);
  });

  it('reads the commits a "Changed:" and a "To confirm:" name, of whatever piece, and fails a hash that one commit of the feature does not have', () => {
    const md = (ask: string, edit = '') => MD.replace('Save sends it.\n', `Save sends it.\n\nTo confirm: **Save sends null.** The alternative keeps the number.${ask}\n\nChanged: **The cap is taken in as null.** A count move brought it back.${edit}\n`);
    const commits = [commit('1111111122', ['cut']), commit('2222222233', ['save']), commit('2222222244', ['save'])];
    const plan = now(built, commits, md(' → commit 222222223', ' → code figuresOf; commit 2222222244; commit 1111111'));
    const save = plan.pieces.find((x) => x.slug === 'save')!;
    expect(save.doc!.ask).toMatchObject({ question: 'Save sends null.', detail: 'The alternative keeps the number.', commits: ['222222223'] });
    expect(save.doc!.section.changed).toMatchObject([{ text: '**The cap is taken in as null.** A count move brought it back.', claims: [{ kind: 'code', fragment: 'figuresOf' }], commits: ['2222222244', '1111111'] }]);
    // The commits are no word of the question: its line of the delta and its item read as the paragraph does.
    expect(reviewItems(plan).filter((i) => i.kind === 'question').map((i) => i.what)).toEqual(['Save sends null. The alternative keeps the number.']);
    expect(commitsNamed(plan.commits, '1111111').map((c) => c.pieces)).toEqual([['cut']]);
    expect(findings(plan).failures).toEqual([]);
    expect(findings(now(built, commits, md(' → commit abcdef12', ' → commit 2222222'))).failures).toEqual([
      'planned: specs/features/demo/plan.md:11 #save names the commit abcdef12, and no commit of demo has that hash — a paragraph names a commit whose message holds "Piece: demo#<piece>", by seven digits of its hash or more',
      'planned: specs/features/demo/plan.md:13 #save names the commit 2222222, and 2 commits of demo open with it — a paragraph names a commit whose message holds "Piece: demo#<piece>", by seven digits of its hash or more',
    ]);
    // A question names commits and no line; an arrow in its own words is its words.
    expect(() => now(built, commits, md(' → code figuresOf'))).toThrow(/"code figuresOf" names a line of a difference, and a "To confirm:" has none/);
    expect(() => now(built, commits, md(' → commit 2222222233; the fix'))).toThrow(/"the fix" is no claim/);
    expect(now(built, commits, md(' A count → the cap.')).pieces.find((x) => x.slug === 'save')!.doc!.ask).toMatchObject({ detail: 'The alternative keeps the number. A count → the cap.', commits: [] });
  });

  it('keeps a place that became code as a built line of its piece: the plan is as approved, and the lot is delivered', () => {
    const plan = now(built, [commit('1111111122', ['cut'])]);
    expect(plan.pieces.find((x) => x.slug === 'cut')!.built).toEqual({ sites: ['changed src/reader.ts in fn — cut happens.'], comments: ['removes tests/x.test.ts — cut in a comment'] });
    expect(plan.delta).toEqual([]);
    expect(plan.doc!.lots.map((lot) => lotLeft(plan, lot))).toEqual([{ sites: 0, tests: 0, cases: 0 }, { sites: 1, tests: 0, cases: 0 }]);
    expect(plan.pieces.find((x) => x.slug === 'cut')!.commits.map((c) => c.sha)).toEqual(['1111111122']);
    expect(findings(plan).failures).toEqual([]);
    // Approved again, the built lines are still the plan's.
    expect(plan.snapshot.units.find((u) => u.name === '#cut')!.facets.sites).toEqual(['changed src/reader.ts in fn — cut happens.']);
  });

  describe('where a built place lands', () => {
    const BAND = 'The band under a sentence';
    const LINE = 'changed src/reader.ts in fn — cut happens.';
    const steps = (...labels: string[]) => labels.map((label) => `${label} — ${label} tells.`);
    const frozen = (label: string, sentence = `${label} tells.`): FrozenLanding[] => [{ line: LINE, crossedBy: [{ narrative: BAND, step: { label, sentence, how: 'after' } }] }];
    const builtCut = (landed: FrozenLanding[]) => ({ slug: 'cut', built: { sites: [LINE], comments: [] }, landed, marks: [], ids: {} });
    const lands = (step: number, among = 1) => [{ line: LINE, narrative: BAND, step, how: 'after', by: 'approved', among }];

    it('freezes at the approval where each crossed place lands, and keeps what an earlier one froze for the places built since', () => {
      const told = [{ title: BAND, steps: steps('read', 'decide') }];
      const crossedCut = { ...cut, crossedBy: [{ narrative: BAND, at: 4, step: { n: 2, label: 'decide', how: 'after' as const } }] };
      expect(landingsToFreeze({ slug: 'cut', sites: [crossedCut, save], built: { sites: [], comments: [] }, landed: [] }, told)).toEqual(frozen('decide'));
      expect(landingsToFreeze({ sites: [save], ...builtCut(frozen('decide')) }, told)).toEqual(frozen('decide'));
      // A line the plan no longer holds as built is kept by no approval.
      expect(landingsToFreeze({ slug: 'cut', sites: [save], built: { sites: [], comments: [] }, landed: frozen('decide') }, told)).toEqual([]);
      expect(() => landingsToFreeze({ slug: 'cut', sites: [crossedCut], built: { sites: [], comments: [] }, landed: [] }, [])).toThrow(/#cut lands in the step "decide" of "The band under a sentence", and the narratives read hold no such step/);
    });

    it('is the step the approval froze, found by its sentence once its function tells one step more', () => {
      expect(builtLandings(builtCut(frozen('decide')), [{ title: BAND, steps: steps('read', 'decide', 'list') }])).toEqual(lands(1));
      // The build put a step before it in the function: the label that was `decide` is `decide#2`.
      expect(builtLandings(builtCut(frozen('decide')), [{ title: BAND, steps: ['read — read tells.', 'decide#1 — the cut comes first.', 'decide#2 — decide tells.'] }])).toEqual(lands(2));
      // The function's only step, reworded, is still the step.
      expect(builtLandings(builtCut(frozen('decide')), [{ title: BAND, steps: ['read — read tells.', 'decide — decides, and says so.'] }])).toEqual(lands(1));
      expect(builtLandings(builtCut(frozen('decide')), [{ title: BAND, steps: steps('read', 'list') }])).toEqual([]);
    });

    it('is the closest of the function\'s steps when the sentence frozen was reworded among several, and says how many', () => {
      const now = [{ title: BAND, steps: ['decide#1 — the reader cuts the list first.', 'decide#2 — the rule decides which words are due now.'] }];
      expect(builtLandings(builtCut(frozen('decide', 'the rule decides which words are due.')), now)).toEqual(lands(1, 2));
      expect(builtLandings(builtCut(frozen('decide', 'the reader cuts the list.')), now)).toEqual(lands(0, 2));
    });

    it('with nothing frozen, is the first step its own function tells, else a step whose sentence names the function', () => {
      const told = { title: BAND, steps: ['read — reads.', 'decide — calls `fn`.'] };
      const own = [{ file: 'src/reader.ts', fn: 'fn' }, { file: 'src/due.ts', fn: 'decide' }];
      expect(builtLandings(builtCut([]), [{ ...told, stepPlaces: own }])).toEqual([{ line: LINE, narrative: BAND, step: 0, how: 'in', by: 'function', among: 1 }]);
      // A function of that name in another file is another function.
      expect(builtLandings(builtCut([]), [{ ...told, stepPlaces: [{ file: 'src/other.ts', fn: 'fn' }, own[1]] }])).toEqual([{ line: LINE, narrative: BAND, step: 1, how: 'via', by: 'function', among: 1 }]);
      expect(builtLandings(builtCut([]), [{ title: BAND, steps: steps('read', 'decide') }])).toEqual([]);
    });

    describe('with a built call standing for it', () => {
      const mark = (place: string, crossedBy: PlanSite['crossedBy'] = []): PlanSite => ({ ...site('cut', 'src/reader.ts', 160, crossedBy, 'built'), place, sentence: '' });
      const crossedAt = (label: string, n: number): PlanSite['crossedBy'] => [{ narrative: BAND, at: 7, step: { n, label, how: 'in' } }];
      const marked = (marks: PlanSite[], cutIds: Record<string, string> = { 'the-cut': LINE }, landings?: PlanBaseline['landings'], ids: PlanBaseline['ids'] = { ...BASELINE.ids, cut: cutIds }) => assemble({
        ...planned, ...built, sites: [save, ...marks], narratives: [{ title: BAND, tags: [], steps: ['read — read tells.', 'decide#1 — the cut comes first.', 'decide#2 — decides, reworded.'] }],
        docs: (feature) => ({ ...docs(MD, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: { ...BASELINE, ids, landings } }, commits: { list: [commit('1111111122', ['cut'])], baseKnown: true, history: [] } }),
      })[0];
      const cutOf = (plan: ReturnType<typeof marked>) => plan.pieces.find((x) => x.slug === 'cut')!;

      it('is no place left to build: the lot stays delivered, and the plan as approved', () => {
        const plan = marked([mark('the-cut')]);
        expect(cutOf(plan).sites).toEqual([]);
        expect(cutOf(plan).marks.map((m) => m.place)).toEqual(['the-cut']);
        expect(plan.doc!.lots.map((lot) => lotLeft(plan, lot))[0]).toEqual({ sites: 0, tests: 0, cases: 0 });
        expect(plan.delta).toEqual([]);
        expect(findings(plan).failures).toEqual([]);
      });

      it('lands where a story crosses the call, for certain, whatever the approval froze', () => {
        // Frozen in a step whose sentence was reworded among two: alone, the closest of them, and not certain.
        const frozenOnly = marked([], { 'the-cut': LINE }, { cut: frozen('decide', 'decides.') });
        expect(cutOf(frozenOnly).lands).toEqual([{ line: LINE, narrative: BAND, step: 2, how: 'after', by: 'approved', among: 2 }]);
        const crossed = marked([mark('the-cut', crossedAt('decide#1', 2))], { 'the-cut': LINE }, { cut: frozen('decide', 'decides.') });
        expect(cutOf(crossed).lands).toEqual([{ line: LINE, narrative: BAND, step: 1, how: 'in', by: 'call', among: 1 }]);
        expect(markOf(cutOf(crossed), LINE)).toMatchObject({ file: 'src/reader.ts', line: 160 });
        // A call no narrative crosses tells no step: what the approval froze still does.
        expect(cutOf(marked([mark('the-cut')], { 'the-cut': LINE }, { cut: frozen('decide', 'decides.') })).lands[0].by).toBe('approved');
      });

      it('fails a call that names no place of the approval, a place that is not built, and a second call of one place', () => {
        const head = "planned: src/reader.ts:160 built('demo#cut:";
        // The place that is code has no call of its own, and the call that is there names another.
        expect(findings(marked([mark('elsewhere')])).failures).toEqual([
          expect.stringMatching(/^planned: #cut — the place "the-cut" \(src\/reader.ts in fn\) is code and no built\('demo#cut:the-cut'\) stands for it — the commit that takes a `planned` call off writes the `built` call of its place/),
          `${head}elsewhere') names a place the approval does not hold — the places of #cut with an id: the-cut`,
        ]);
        expect(findings(marked([mark('the-cut')], { 'the-cut': 'changed src/reader.ts in fn — another clause.' })).failures).toEqual([`${head}the-cut') stands for a place that is not built — its \`planned\` call is still there, or a "Changed:" took the place back`]);
        expect(findings(marked([mark('the-cut'), { ...mark('the-cut'), line: 170 }])).failures).toEqual(["planned: src/reader.ts:170 built('demo#cut:the-cut') is the second call of that place — one call stands for a place"]);
      });

      it('holds the place a comment named to its call the same way: the comment gone, the call stands in the code it announced', () => {
        const hook: StaticSite = { ...comment('cut', 'src/hooks.py', 7), place: 'the-hook' };
        const HOOK = 'changes src/hooks.py — cut in a comment';
        const approval: PlanBaseline = { ...BASELINE, ...approvalOf(assemble({ ...planned, statics: [goes, hook], docs: docs(MD, null) })[0]) };
        expect(approval.ids!.cut).toEqual({ 'at-151': LINE, 'the-hook': HOOK });
        const read = (sites: PlanSite[], statics: StaticSite[] = [], md = MD) => assemble({
          ...planned, ...built, sites: [save, cutCall, ...sites], statics,
          docs: (feature) => ({ ...docs(md, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: approval }, commits: { list: [commit('1111111122', ['cut'])], baseKnown: true, history: [] } }),
        })[0];
        const hookCall: PlanSite = { ...site('cut', 'src/hooks.py', 9, [], 'built'), fn: 'Member.can_delete', place: 'the-hook', sentence: '' };
        const plan = read([hookCall]);
        expect(cutOf(plan).built.comments).toContain(HOOK);
        expect(plan.delta).toEqual([]);
        expect(findings(plan).failures).toEqual([]);
        // The call is where the pages and the brief find the place: a comment's line holds no function.
        expect(markOf(cutOf(plan), HOOK)).toMatchObject({ file: 'src/hooks.py', line: 9, fn: 'Member.can_delete' });
        expect(idsToKeep(cutOf(plan))).toEqual({ 'at-151': LINE, 'the-hook': HOOK });
        // Where the stack reads no call, the place's mark is a comment: it stands for the place as the call does.
        const hookComment = markOfComment({ feature: 'demo', slug: 'cut', place: 'the-hook', file: 'src/hooks.py', line: 9, column: 4 });
        expect(findings(read([hookComment])).failures).toEqual([]);
        expect(markOf(cutOf(read([hookComment])), HOOK)).toMatchObject({ file: 'src/hooks.py', line: 9, fn: '(comment)' });
        expect(findings(read([])).failures).toEqual(["planned: #cut — the place \"the-hook\" (src/hooks.py) is code and no built('demo#cut:the-hook') stands for it — the commit that takes the comment off writes the `built` call of its place where the change is, or the comment @built demo#cut:the-hook in a file the stack reads no call in; a place that was not built is taken back by a \"Changed:\" (→ unbuilt …)"]);
        expect(findings(read([hookCall], [hook])).failures).toEqual(["planned: src/hooks.py:9 built('demo#cut:the-hook') stands for a place that is not built — its comment is still there, or a \"Changed:\" took the place back"]);
        // Taken back, it asks for no call, and the next approval drops its id.
        const undone = read([], [], MD.replace('The reader cuts.\n', 'The reader cuts.\n\nChanged: **No hook is written.** The generic check holds. → unbuilt src/hooks.py\n'));
        expect(cutOf(undone).takenBack.comments).toEqual([HOOK]);
        expect(findings(undone).failures).toEqual([]);
        expect(idsToKeep(cutOf(undone))).toEqual({ 'at-151': LINE });
      });

      it('passes the archive gate with its call standing, for the strip, and keeps at an approval the ids of the places the plan still holds', () => {
        const plan = marked([mark('the-cut')], { 'the-cut': LINE, gone: 'changed src/reader.ts in fn — a clause the plan dropped.' });
        // The gate is what the strip waits for: a mark it failed on could never be taken off.
        expect(findings(plan, true).failures.filter((f) => f.includes('built call'))).toEqual([]);
        expect(findings(plan, true).info).toContainEqual(expect.stringMatching(/^archive demo: 1 built call and \d+ tagged test titles? stand, for the strip to take off$/));
        expect(findings(plan).info.filter((f) => f.startsWith('archive demo'))).toEqual([]);
        expect(idsToKeep(cutOf(plan))).toEqual({ 'the-cut': LINE });
      });
    });

    it('tells a piece all built under the narrative its places land in, and last by its name when they land in none', () => {
      const landing = (landings: PlanBaseline['landings']) => assemble({
        ...planned, ...built, narratives: [{ title: BAND, tags: [], steps: steps('read', 'decide') }],
        docs: (feature) => ({ ...docs(MD, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: { ...BASELINE, landings } }, commits: { list: [commit('1111111122', ['cut'])], baseKnown: true, history: [] } }),
      })[0];
      const groups = (plan: ReturnType<typeof landing>) => plan.groups.map((g) => [g.kind, g.narrative, g.pieces.map((x) => x.slug)]);
      expect(groups(landing({ cut: frozen('decide') }))).toEqual([['narrative', BAND, ['cut']], ['uncrossed', null, ['save']]]);
      expect(landing({ cut: frozen('decide') }).pieces.find((x) => x.slug === 'cut')!.lands).toEqual([{ line: LINE, narrative: BAND, step: 1, how: 'after', by: 'approved', among: 1 }]);
      expect(groups(landing(undefined))).toEqual([['uncrossed', null, ['save']], ['static', null, ['cut']]]);
    });
  });

  it('tells a reworded place from a built one, and a line another piece took from one that became code', () => {
    const reworded = now({ sites: [{ ...cut, sentence: 'cut reads less.' }, save] });
    expect(reworded.pieces.find((x) => x.slug === 'cut')!.built.sites).toEqual([]);
    expect(reworded.delta!.map((d) => [d.name, d.facets.map((f) => [f.facet, f.added.length, f.removed.length])])).toEqual([['#cut', [['sites', 1, 1]]]]);
    const moved = now({ statics: [{ ...goes, slug: 'save' }] });
    expect(moved.pieces.find((x) => x.slug === 'cut')!.built.comments).toEqual([]);
    expect(moved.moves).toEqual([{ facet: 'comments', text: 'removes tests/x.test.ts — cut in a comment', from: '#cut', to: '#save' }]);
  });

  it('fails a delivered lot whose piece no commit names, and a commit that names no piece of the plan', () => {
    expect(findings(now(built)).failures).toEqual(['planned: lot "a" is delivered and no commit names #cut — the message of a piece\'s commit ends with the line "Piece: demo#<piece>"']);
    expect(findings(now(built, [commit('1111111122', ['cut', 'ghost'])])).failures).toEqual(['planned: the commit 11111111 names #ghost, which is no piece of demo — "Piece: demo#<piece>" names a piece of the plan']);
  });

  it('fails a test a commit added under no planned title: it is tagged and explained, or it goes', () => {
    const plan = now(built, [commit('1111111122', ['cut'], { untagged: [{ file: 'tests/x.test.ts', title: 'one more belt' }] })]);
    expect(findings(plan).failures).toEqual(['planned: tests/x.test.ts — "one more belt" was added by 11111111 (#cut) under no planned title — a test beyond the plan is titled "demo#<piece>: …" and its piece says why in a "Changed:", or it goes']);
    // Tagged, it is a line of the piece's delta, and asks for its reason there.
    const tagged = now({ ...built, todos: [...written, { ...todo('cut', 'tests/x.test.ts', 12), title: 'one more belt', written: true }] }, [commit('1111111122', ['cut'])]);
    expect(tagged.delta!.map((d) => [d.name, d.reason, d.facets[0].added])).toEqual([['#cut', 'needed', ['unit tests/x.test.ts — one more belt']]]);
  });

  it('makes a line of the piece\'s delta of a test deleted with nothing planned on it and of a file no place names', () => {
    const beyond = commit('1111111122', ['cut'], {
      files: [{ file: 'src/reader.ts', added: 4, removed: 1, line: 151 }, { file: 'src/other.ts', added: 2, removed: 0, line: 7 }, { file: 'tests/y.test.ts', added: 1, removed: 1, line: 3 }],
      deleted: [{ file: 'tests/x.test.ts', title: 'the old cut' }],
    });
    const plan = now(built, [beyond]);
    expect(plan.delta).toMatchObject([{ name: '#cut', reason: 'needed', facets: [{ facet: 'unplanned', added: ['test tests/x.test.ts — deleted, and the plan removed no such test: the old cut', 'file src/other.ts — changed by 11111111, and no place of the plan names it'], removed: [] }] }]);
    expect(findings(plan).failures).toHaveLength(1);
    const two = MD.replace('The reader cuts.\n', 'The reader cuts.\n\nChanged: **The old cut test goes.** The reference case holds it. → test "the old cut"\n\nChanged: **`other` gains the field.** Its literal is typed. → code src/other.ts\n');
    const told = now(built, [beyond], two);
    expect(told.delta![0].edits.map((e) => e.lines.map((l) => l.text.split(' — ')[0]))).toEqual([['test tests/x.test.ts'], ['file src/other.ts']]);
    expect(findings(told).failures).toEqual([]);
    expect(reviewItems(told).map((i) => i.what)).toEqual(['The old cut test goes', '`other` gains the field']);
    // A commit the approval already covers is not read.
    expect(now(built, [{ ...beyond, sinceApproval: false }]).delta).toEqual([]);
  });

  it('lists what a commit of a refactoring reviewed in person changed beyond the plan, and asks one glance at it rather than a "Changed:"', () => {
    const REFACTORING = MD.replace('## #cut\n\n', '## #cut\n\nKind: refactoring\n\n');
    const baseline: PlanBaseline = { ...BASELINE, ...approvalOf(assemble({ ...planned, docs: docs(REFACTORING, null) })[0]) };
    const read = (commits: PieceCommit[], md = REFACTORING) => assemble({
      ...planned, ...built,
      docs: (feature) => ({ ...docs(md, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline }, commits: { list: commits, baseKnown: true, history: [] } }),
    })[0];
    const rename = commit('1111111122', ['cut'], {
      inPerson: true,
      files: [{ file: 'src/reader.ts', added: 3, removed: 3, line: 151 }, { file: 'src/caller.ts', added: 1, removed: 1, line: 7 }],
      deleted: [{ file: 'tests/x.test.ts', title: 'old_name reads' }],
      untagged: [{ file: 'tests/x.test.ts', title: 'new_name reads' }],
    });
    const plan = read([rename]);
    expect(plan.delta).toMatchObject([{ name: '#cut', reason: 'none', facets: [{ facet: 'in person', added: [
      'file src/caller.ts — changed by 11111111', 'test tests/x.test.ts — "old_name reads" taken out by 11111111', 'test tests/x.test.ts — "new_name reads" brought in by 11111111',
    ] }] }]);
    expect(findings(plan).failures).toEqual([]);
    expect(reviewItems(plan)).toMatchObject([{ unit: '#cut', kind: 'glance', what: 'The refactoring this piece announced, as built in commit 11111111: glance at its diff', why: 'cut lands' }]);
    // The one "Changed:" of the piece takes none of them: they are answered with the commit's glance.
    const told = read([rename], REFACTORING.replace('The reader cuts.\n', 'The reader cuts twice.\n\nChanged: **Cuts twice.** Once was not enough. → statement cuts\n'));
    expect(told.delta![0].edits.flatMap((e) => e.lines.map((l) => l.facet))).not.toContain('in person');
    expect(told.delta![0].unclaimed.filter((l) => l.facet === 'in person')).toHaveLength(3);
    // A commit that changed nothing beyond the plan is still glanced at once: its piece is a unit of the delta.
    expect(read([{ ...rename, files: [rename.files[0]], deleted: [], untagged: [] }]).delta).toMatchObject([{ name: '#cut', facets: [] }]);
    // The same commit of a piece that is no refactoring is read as any other, and the check refuses the line.
    const ordinary = read([rename], MD);
    expect(glanceItems(ordinary)).toEqual([]);
    expect(ordinary.delta![0].facets.map((f) => f.facet)).toContain('unplanned');
    expect(findings(ordinary).failures).toEqual(expect.arrayContaining([expect.stringContaining('the commit 11111111 says "Review: in person", and #cut is no refactoring')]));
  });

  it('tells a place taken off and not built: its file gained no line from the piece\'s commits', () => {
    const touched = (added: number) => commit('1111111122', ['cut'], { files: [{ file: 'src/reader.ts', added, removed: 1, line: 151 }, { file: 'tests/x.test.ts', added: 0, removed: 3, line: 4 }] });
    const dropped = now(built, [touched(0)]);
    // The removal of a test adds nothing by design, and is no such line.
    expect(dropped.delta).toMatchObject([{ name: '#cut', reason: 'needed', facets: [{ facet: 'unplanned', added: ['place src/reader.ts — planned there, and the piece\'s commits added no line to the file: cut happens.'] }] }]);
    expect(now(built, [touched(6)]).delta).toEqual([]);
    // A later commit of the piece that writes there settles it.
    expect(now(built, [touched(0), commit('2222222233', ['cut'], { files: [{ file: 'src/reader.ts', added: 2, removed: 0, line: 151 }] })]).delta).toEqual([]);
  });

  it('asks nothing of a place its piece built before the approval, when a later commit of the piece edits the file', () => {
    const wrote = commit('1111111122', ['cut'], { sinceApproval: false, files: [{ file: 'src/reader.ts', added: 6, removed: 1, line: 151 }] });
    const edits = commit('2222222233', ['cut'], { files: [{ file: 'src/reader.ts', added: 1, removed: 1, line: 160 }] });
    const read = (commits: PieceCommit[]) => assemble({
      ...planned, ...built,
      docs: (feature) => ({ ...docs(MD, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: BASELINE }, commits: { list: commits, baseKnown: true, history: [] }, gained: () => 0 }),
    })[0];
    // The approval covers the commit that built the place: its function gained nothing since, and nothing is owed.
    expect(read([wrote, edits]).delta).toEqual([]);
    // Built since the approval, the same reading tells the place skipped.
    expect(read([{ ...wrote, sinceApproval: true }, edits]).delta).toMatchObject([{ name: '#cut', facets: [{ facet: 'unplanned', added: ['place src/reader.ts — planned in fn, which gained no line since the approval: cut happens.'] }] }]);
  });

  it('tells a place whose function gained no line, in a file that did: skipped beside a built one, or undone since', () => {
    // The piece's commits wrote in the file: read by the file, every place of it is built.
    const wrote = commit('1111111122', ['cut'], { files: [{ file: 'src/reader.ts', added: 6, removed: 1, line: 151 }] });
    const read = (gained: FeatureDocs['gained'], md = MD, input: Partial<PlanInput> = built) => assemble({
      ...planned, ...input,
      docs: (feature) => ({ ...docs(md, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: BASELINE }, commits: { list: [wrote], baseKnown: true, history: [] }, gained }),
    })[0];
    expect(read(undefined).delta).toEqual([]);
    expect(read(() => 2).delta).toEqual([]);
    // Its own function holds nothing new: the place was taken off, and nothing was written there.
    const asked: string[] = [];
    const bare = read((file, fn) => { asked.push(`${file} ${fn}`); return 0; });
    expect(asked).toEqual(['src/reader.ts fn']);
    expect(bare.delta).toMatchObject([{ name: '#cut', reason: 'needed', facets: [{ facet: 'unplanned', added: ['place src/reader.ts — planned in fn, which gained no line since the approval: cut happens.'], removed: [] }] }]);
    expect(findings(bare).failures).toEqual([expect.stringContaining('#cut is not as approved')]);
    // Taken back, it is a line the piece lost and no place left to build: the edit stands on it.
    const takenBack = MD.replace('The reader cuts.\n', 'The reader cuts.\n\nChanged: **The reader no longer cuts.** A page keeps its whole. → unbuilt src/reader.ts\n');
    const taken = read(() => 0, takenBack, { ...built, sites: [save] });
    expect(taken.delta!.map((d) => d.facets.map((f) => f.facet))).toEqual([['sites']]);
    expect(findings(taken).failures).toEqual([]);
    // Taking a place back is taking its `built` call off: one left standing names a place that is not built.
    expect(findings(read(() => 0, takenBack)).failures).toEqual([expect.stringContaining("built('demo#cut:at-151') stands for a place that is not built")]);
    // Built by taking lines off, it is explained as any line beyond the plan.
    const explained = read(() => 0, MD.replace('The reader cuts.\n', 'The reader cuts.\n\nChanged: **The cut is the guard\'s removal.** Nothing replaces it.\n'));
    expect(findings(explained).failures).toEqual([]);
    // A function that cannot be placed leaves the place to its file.
    expect(read(() => null).delta).toEqual([]);
  });

  it('lists what a lot changed at no place of the plan, in a file the plan names, and asks nothing of it', () => {
    const wrote = commit('1111111122', ['cut'], { files: [{ file: 'src/reader.ts', added: 6, removed: 1, line: 151 }, { file: 'tests/x.test.ts', added: 1, removed: 0, line: 9 }, { file: 'src/other.ts', added: 1, removed: 0, line: 3 }] });
    const asked: string[] = [];
    const away: FeatureDocs['away'] = (file, named) => { asked.push(`${file} [${[...named].join(' ')}]`); return [`function ${file} in helper — changed, and no place of the plan names it`]; };
    const read = (md = MD, commits = [wrote]) => assemble({
      ...planned, ...built,
      docs: (feature) => ({ ...docs(md, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: BASELINE }, commits: { list: commits, baseKnown: true, history: [] }, away }),
    })[0];
    const plan = read();
    // A file of the product the plan names is read, with the functions its places name there. A test file is
    // not; a file no place names is another matter, and fails.
    expect(asked).toEqual(['src/reader.ts [fn]']);
    const cutDelta = plan.delta!.find((d) => d.name === '#cut')!;
    expect(cutDelta.facets.find((f) => f.facet === 'beside')).toEqual({ facet: 'beside', added: ['function src/reader.ts in helper — changed, and no place of the plan names it'], removed: [] });
    expect(cutDelta.unclaimed.map((l) => l.facet)).toContain('beside');
    expect(findings(plan).failures).toEqual([expect.stringContaining('#cut is not as approved')]);
    expect(findings(plan).failures[0]).toContain('unplanned +1');
    // Alone, it is listed and nothing fails: no edit is owed, and none is to answer.
    const only = read(MD, [{ ...wrote, files: wrote.files.slice(0, 2) }]);
    expect(only.delta).toMatchObject([{ name: '#cut', reason: 'none', facets: [{ facet: 'beside' }] }]);
    expect(findings(only).failures).toEqual([]);
    expect(reviewItems(only)).toEqual([]);
    // An edit about something else does not take it for one of its lines; an edit that names it does.
    const other = MD.replace('The reader cuts.\n', 'The reader cuts.\n\nChanged: **`other` gains the field.** Its literal is typed.\n');
    expect(read(other).delta!.find((d) => d.name === '#cut')!.edits[0].lines.map((l) => l.facet)).toEqual(['unplanned']);
    const naming = MD.replace('The reader cuts.\n', 'The reader cuts.\n\nChanged: **The reader\'s helper counts whole lines.** The cut needs it. → code "in helper"\n');
    const named = read(naming, [{ ...wrote, files: wrote.files.slice(0, 2) }]);
    expect(named.delta![0].edits[0].lines.map((l) => l.facet)).toEqual(['beside']);
    expect(reviewItems(named).map((i) => i.what)).toEqual(['The reader\'s helper counts whole lines']);
    // A commit the approval covers is not read.
    expect(read(MD, [{ ...wrote, sinceApproval: false }]).delta).toEqual([]);
  });

  it('reads the function a comment\'s built call stands in as one its place names: the method it announced is not listed', () => {
    const hook: StaticSite = { ...comment('cut', 'src/hooks.py', 7), place: 'the-hook' };
    const approval: PlanBaseline = { ...BASELINE, ...approvalOf(assemble({ ...planned, statics: [goes, hook], docs: docs(MD, null) })[0]) };
    const hookCall: PlanSite = { ...site('cut', 'src/hooks.py', 9, [], 'built'), fn: 'Member.can_delete', place: 'the-hook', sentence: '' };
    const wrote = commit('1111111122', ['cut'], { files: [{ file: 'src/hooks.py', added: 6, removed: 2, line: 7 }] });
    const namedIn = (sites: PlanSite[]) => {
      const asked: string[] = [];
      assemble({
        ...planned, ...built, sites: [save, cutCall, ...sites],
        docs: (feature) => ({ ...docs(MD, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: approval }, commits: { list: [wrote], baseKnown: true, history: [] }, away: (file, named) => { asked.push(`${file} [${[...named].join(' ')}]`); return []; } }),
      });
      return asked;
    };
    expect(namedIn([hookCall])).toEqual(['src/hooks.py [Member.can_delete]']);
    // With no call, the file's comment names no function: whatever changed there is listed.
    expect(namedIn([])).toEqual(['src/hooks.py []']);
  });

  it('gives what a lot changed at no place to the piece its commits name, and claims it for none where they name several', () => {
    const reader = { file: 'src/reader.ts', added: 6, removed: 1, line: 151 };
    const away: FeatureDocs['away'] = (file) => [`function ${file} in helper — changed, and no place of the plan names it`];
    const beside = (commits: PieceCommit[], changedBy: FeatureDocs['changedBy'], input: Partial<PlanInput> = built) => Object.fromEntries(assemble({
      ...planned, ...input,
      docs: (feature) => ({ ...docs(MD, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: BASELINE }, commits: { list: commits, baseKnown: true, history: [] }, away, changedBy }),
    })[0].delta!.flatMap((d) => d.facets.filter((f) => f.facet === 'beside').map((f) => [d.name, f.added])));
    const listed = 'function src/reader.ts in helper — changed, and no place of the plan names it';
    // One commit closes the lot and names both pieces, the other first: the helper is of the piece that has a
    // place in its file.
    const both = commit('3333333344', ['save', 'cut'], { files: [reader] });
    expect(beside([both], () => ['3333333344'])).toEqual({ '#cut': [listed] });
    // The commits that changed the function tell, not those that changed its file.
    const first = commit('1111111122', ['cut'], { files: [reader] });
    const then = commit('2222222233', ['save'], { files: [reader] });
    expect(beside([first, then], () => ['2222222233'])).toEqual({ '#save': [listed] });
    // Where git cannot tell which, those of the file do: of the two pieces, one has a place there.
    expect(beside([first, then], () => null)).toEqual({ '#cut': [listed] });
    // Both have a place in the file: it is listed once, and says so.
    const shared: Partial<PlanInput> = { ...built, sites: [...built.sites, site('save', 'src/reader.ts', 200)] };
    expect(beside([both], () => ['3333333344'], shared)).toEqual({ '#save': [`${listed}; its commits name #save and #cut`] });
    expect(beside([first, then], () => null, shared)).toEqual({ '#cut': [`${listed}; the commits of its file name #cut and #save`] });
    // A function no commit of a piece changed is other work's.
    expect(beside([first], () => ['9999999999'])).toEqual({});
  });

  it('takes back a built place a "Changed:" names: the piece loses it, and so does the next approval', () => {
    const undone = MD.replace('The reader cuts.\n', 'The reader cuts.\n\nChanged: **The reader no longer cuts.** A page keeps its whole. → unbuilt src/reader.ts\n');
    const plan = now({ ...built, sites: [save] }, [commit('1111111122', ['cut'])], undone);
    const cutPiece = plan.pieces.find((x) => x.slug === 'cut')!;
    // The comment on a test is a line of another kind: the claim names the place in the code alone.
    expect(cutPiece.built).toEqual({ sites: [], comments: ['removes tests/x.test.ts — cut in a comment'] });
    expect(cutPiece.takenBack).toEqual({ sites: ['changed src/reader.ts in fn — cut happens.'], comments: [] });
    expect(plan.delta).toMatchObject([{ name: '#cut', reason: 'given', facets: [{ facet: 'sites', added: [], removed: ['changed src/reader.ts in fn — cut happens.'] }] }]);
    expect(plan.delta![0].edits.map((e) => e.lines.map((l) => `${l.sign} ${l.text}`))).toEqual([['− changed src/reader.ts in fn — cut happens.']]);
    expect(findings(plan).failures).toEqual([]);
    expect(plan.snapshot.units.find((u) => u.name === '#cut')!.facets.sites).toEqual([]);
    // A `code` claim names a line of the difference, never a built place whose line holds its fragment.
    const stale = undone.replace('→ unbuilt src/reader.ts', '→ code src/reader.ts');
    const kept = now(built, [commit('1111111122', ['cut'])], stale);
    expect(kept.pieces.find((x) => x.slug === 'cut')!.takenBack.sites).toEqual([]);
    expect(findings(kept).failures).toEqual([expect.stringContaining('says "Changed:" and is as approved')]);
    // A claim that takes back no built place says so, whatever else its section holds.
    const nowhere = undone.replace('→ unbuilt src/reader.ts', '→ unbuilt src/nowhere.ts');
    expect(findings(now(built, [commit('1111111122', ['cut'])], nowhere)).failures).toEqual([
      expect.stringContaining('claims unbuilt "src/nowhere.ts", and no built place of #cut holds that fragment'),
      expect.stringContaining('says "Changed:" and is as approved'),
    ]);
  });

  it('reads a note as what a piece was built with: listed when new, asking nothing, kept by the approval', () => {
    const noted = MD.replace('The reader cuts.\n', 'The reader cuts.\n\nNote: **The bounds read null when no number is offered.** #save shows that as one position.\n');
    const plan = now(built, [commit('1111111122', ['cut'])], noted);
    const cutPiece = plan.pieces.find((x) => x.slug === 'cut')!;
    expect(cutPiece.doc!.notes).toMatchObject([{ what: 'The bounds read null when no number is offered', detail: '#save shows that as one position.' }]);
    expect(cutPiece.doc!.why).toEqual([]);
    expect(plan.delta).toMatchObject([{ name: '#cut', reason: 'none', facets: [{ facet: 'notes', added: ['**The bounds read null when no number is offered.** #save shows that as one position.'], removed: [] }] }]);
    expect(reviewItems(plan)).toEqual([]);
    expect(findings(plan).failures).toEqual([]);
    expect(plan.snapshot.units.find((u) => u.name === '#cut')!.facets.notes).toHaveLength(1);
    // Beside an edit, a note is none of the edit's lines.
    const both = now({ ...built, todos: [...written, { ...todo('cut', 'tests/x.test.ts', 12), title: 'one more belt', written: true }] }, [commit('1111111122', ['cut'])], noted.replace('Note: ', 'Changed: **One more test.** No title held the belt.\n\nNote: '));
    expect(both.delta![0].edits.map((e) => e.lines.map((l) => l.facet))).toEqual([['tests']]);
    expect(findings(both).failures).toEqual([]);
    // A note says its point in bold.
    expect(findings(now(built, [commit('1111111122', ['cut'])], MD.replace('The reader cuts.\n', 'The reader cuts.\n\nNote: the bounds read null.\n'))).failures).toEqual([expect.stringContaining('holds a note with no point')]);
  });

  it('keeps a journey case that was written as a case of the plan', () => {
    const theCase = { feature: 'demo', journey: 'Change the rule', screen: 'review-rule', title: 'the row reads 2', file: 'tests/e2e/journeys/a.journey.spec.ts', line: 9, column: 5 };
    const md = MD.replace('#cut — first', '#cut @review-rule — first');
    const approved: PlanBaseline = { ...BASELINE, ...approvalOf(assemble({ ...planned, journeyCases: [theCase], docs: docs(md, null) })[0]) };
    const delivering = (input: Partial<PlanInput>, text = md) => assemble({ ...built, ...input, docs: (feature) => ({ ...docs(text, null)(feature), approved: { file: 'x', baseline: approved }, commits: { list: [commit('1111111122', ['cut'])], baseKnown: true, history: [] } }) })[0];
    // Written: a test of its journey is titled after it.
    const plan = delivering({ journeyTests: [{ journey: 'Change the rule', title: 'the row reads 2' }] });
    expect(plan.builtCases).toEqual(['Change the rule · review-rule — the row reads 2']);
    expect(plan.delta).toEqual([]);
    // Deleted, or written under other words: no test of its journey holds its title, and the plan lost a case.
    for (const journeyTests of [[], [{ journey: 'Change the rule', title: 'the row reads two' }], [{ journey: 'Another', title: 'the row reads 2' }]]) {
      const lost = delivering({ journeyTests });
      expect(lost.builtCases).toEqual([]);
      expect(lost.delta!.map((d) => [d.kind, d.reason, d.unexplained])).toEqual([['journey', 'needed', ['Change the rule · review-rule — the row reads 2']]]);
    }
  });

  it('asks, for a journey case added or removed, a Changed: that names it by its screen', () => {
    const theCase = { feature: 'demo', journey: 'Change the rule', screen: 'review-rule', title: 'the row reads 2', file: 'tests/e2e/journeys/a.journey.spec.ts', line: 9, column: 5 };
    const other = { ...theCase, title: 'the row is last', line: 14 };
    const md = MD.replace('#cut — first', '#cut @review-rule — first');
    const approved: PlanBaseline = { ...BASELINE, ...approvalOf(assemble({ ...planned, journeyCases: [theCase], docs: docs(md, null) })[0]) };
    const read = (journeyCases: typeof theCase[], text = md) => assemble({ ...planned, journeyCases, docs: (feature) => ({ ...docs(text, null)(feature), approved: { file: 'specs/features/demo/plan.approved.json', baseline: approved } }) })[0];
    const says = (claims: string) => md.replace('The reader cuts.\n', `The reader cuts.\n\nChanged: **The cases of the screen change.** A test of the reader holds the row. → ${claims}\n`);
    const journey = (plan: ReturnType<typeof read>) => plan.delta!.find((d) => d.kind === 'journey')!;

    // Removed, and nothing said: the journey cases have no section, so the check says where the paragraph goes.
    const silent = read([]);
    expect(journey(silent)).toMatchObject({ state: 'gone', reason: 'needed', unexplained: ['Change the rule · review-rule — the row reads 2'] });
    expect(findings(silent).failures).toEqual([expect.stringMatching(/^planned: the journey cases of the spec are not as approved .*affects @screen "a fragment of its title"':\n {6}Change the rule · review-rule — the row reads 2$/s)]);

    // Named by a paragraph of the piece that answers for it: drawn under that paragraph, as removed.
    const said = read([], says('affects @review-rule "the row reads"'));
    expect(journey(said)).toMatchObject({ reason: 'given', explainedIn: ['#cut'], unexplained: [] });
    expect(said.delta!.find((d) => d.name === '#cut')!.edits[0].affected).toEqual([
      { reference: '@review-rule "the row reads"', status: 'removed', after: null, before: { piece: '@review-rule', facet: 'cases', text: 'Change the rule · review-rule — the row reads 2', file: '', fn: null, places: [], lot: '1 · a' } },
    ]);
    expect(findings(said).failures).toEqual([]);

    // Added beside the one approved: the paragraph names the new case alone, which is found where it stands.
    const added = read([theCase, other], says('affects @review-rule "is last"'));
    expect(journey(added)).toMatchObject({ state: 'changed', reason: 'given', explainedIn: ['#cut'] });
    expect(added.delta!.find((d) => d.name === '#cut')!.edits[0].affected).toMatchObject([{ status: 'added', before: null, after: { file: 'tests/e2e/journeys/a.journey.spec.ts', line: 14, lot: '1 · a' } }]);
    expect(findings(read([theCase, other])).failures).toEqual([expect.stringContaining('Change the rule · review-rule — the row is last')]);

    // A case that stands as approved is context, and explains nothing; one of two that moved leaves the other owed.
    expect(journey(read([other], says('affects @review-rule "the row reads"')))).toMatchObject({ reason: 'needed', unexplained: ['Change the rule · review-rule — the row is last'] });
    // A case that went is opened at its journey's test while another case of the journey stands there.
    expect(read([other], says('affects @review-rule "the row reads"')).delta!.find((d) => d.name === '#cut')!.edits[0].affected[0].before).toMatchObject({ file: 'tests/e2e/journeys/a.journey.spec.ts' });
    expect(findings(read([theCase], says('affects @review-rule "the row reads"'))).failures).toEqual([expect.stringContaining('is as approved')]);
    expect(findings(read([], says('affects @no-such-screen "the row reads"'))).failures).toEqual(expect.arrayContaining([expect.stringContaining('names no approved or proposed annotation')]));
  });
});

describe('what a file changed at no place of the plan', () => {
  const wrote = (from: number, to: number, added: string[] = []): Hunk => ({ was: null, now: [from, to], at: { old: from - 1, now: from }, removed: [], added });
  const took = (oldFrom: number, oldTo: number, after: number, removed: string[] = []): Hunk => ({ was: [oldFrom, oldTo], now: null, at: { old: oldFrom, now: after }, removed, added: [] });
  // Three functions: a decorator stands on the second, and the third is new: the approval's commit held two.
  const FUNCTIONS: FunctionLines[] = [{ fn: 'read', from: 10, line: 10, endLine: 20 }, { fn: 'Cart.save', from: 23, line: 24, endLine: 30 }, { fn: 'whole_lines', from: 33, line: 33, endLine: 36 }];
  const away = (hunks: Hunk[], named: string[] = ['read'], was = FUNCTIONS.slice(0, 2)) => changedAway('src/reader.py', hunks, 'demo', new Set(named), FUNCTIONS, was);

  it('reads a change by its function: one no place names is listed, one a place names is not', () => {
    expect(away([wrote(12, 13)])).toEqual([]);
    expect(away([wrote(12, 13), wrote(26, 26)])).toEqual(['function src/reader.py in Cart.save — changed, and no place of the plan names it']);
    // What stands directly on a function is its: a decorator written above it.
    expect(away([wrote(23, 23)])).toEqual(['function src/reader.py in Cart.save — changed, and no place of the plan names it']);
    expect(away([wrote(23, 23)], ['read', 'Cart.save'])).toEqual([]);
    // Lines taken off, and nothing written.
    expect(away([took(27, 28, 26)])).toEqual(['function src/reader.py in Cart.save — changed, and no place of the plan names it']);
    // A function inside another is the one a line of it is read into: the place names it, not what holds it.
    const nested: FunctionLines[] = [{ fn: 'guard', from: 40, line: 40, endLine: 46 }, { fn: 'guard.<locals>.wrapper', from: 41, line: 41, endLine: 45 }];
    expect(changedAway('src/reader.py', [wrote(45, 45)], 'demo', new Set(['guard.<locals>.wrapper']), nested, nested)).toEqual([]);
    expect(changedAway('src/reader.py', [wrote(46, 46)], 'demo', new Set(['guard.<locals>.wrapper']), nested, nested)).toEqual(['function src/reader.py in guard — changed, and no place of the plan names it']);
    // What is nested in the function a place names is the place's: the fix can stand in an inner function.
    expect(changedAway('src/reader.py', [wrote(45, 45)], 'demo', new Set(['guard']), nested, nested)).toEqual([]);
  });

  it('reads a change of a function named on the line of the one that returns it as the one a place names', () => {
    // `const stepper = (field) => function moveFigure(next) {`: one name line, one last line, the outer listed first.
    const returned: FunctionLines[] = [{ fn: 'stepper', from: 50, line: 50, endLine: 56 }, { fn: 'moveFigure', from: 50, line: 50, endLine: 56 }];
    const resigned: Hunk = { was: [50, 50], now: [50, 50], at: { old: 50, now: 50 }, removed: ['const stepper = (field) => function moveFigure(next: number) {'], added: ['const stepper = (field) => function moveFigure(next: number | null) {'] };
    const change = [resigned, wrote(53, 54)];
    expect(changedAway('src/card.tsx', change, 'demo', new Set(['moveFigure']), returned, returned)).toEqual([]);
    expect(changedAway('src/card.tsx', change, 'demo', new Set(['stepper']), returned, returned)).toEqual([]);
    // No place names either: listed once, under the inner one.
    expect(changedAway('src/card.tsx', change, 'demo', new Set(), returned, returned)).toEqual(['function src/card.tsx in moveFigure — changed, and no place of the plan names it']);
    // An outer function that goes on after the one it holds is told apart by its last line.
    const longer: FunctionLines[] = [{ fn: 'outer', from: 50, line: 50, endLine: 58 }, { fn: 'inner', from: 50, line: 50, endLine: 56 }];
    expect(changedAway('src/card.tsx', [wrote(53, 53)], 'demo', new Set(), longer, longer)).toEqual(['function src/card.tsx in inner — changed, and no place of the plan names it']);
    expect(changedAway('src/card.tsx', [wrote(53, 53)], 'demo', new Set(['outer']), longer, longer)).toEqual([]);
    expect(changedAway('src/card.tsx', [wrote(57, 57)], 'demo', new Set(['inner']), longer, longer)).toEqual(['function src/card.tsx in outer — changed, and no place of the plan names it']);
  });

  it('leaves out a line in no function, and the helper of a place: a new function its function now names', () => {
    expect(away([wrote(2, 3, ['import os', 'LIMIT = 3'])])).toEqual([]);
    const helper = wrote(33, 36, ['def whole_lines(text):', '    return text', '', '']);
    expect(away([wrote(12, 12, ['    return whole_lines(text)']), helper])).toEqual([]);
    // A helper's helper is one too: found from the helper.
    const second: FunctionLines = { fn: 'strip', from: 38, line: 38, endLine: 39 };
    expect(changedAway('src/reader.py', [wrote(12, 12, ['    return whole_lines(text)']), wrote(33, 36, ['def whole_lines(text):', '    return strip(text)', '', '']), wrote(38, 39, ['def strip(text):', '    return text'])], 'demo', new Set(['read']), [...FUNCTIONS, second], FUNCTIONS.slice(0, 2))).toEqual([]);
    // No function a place names calls it: it is listed, as new — named by a line in no function, or by a
    // function no place names, which is listed with it.
    const listed = 'function src/reader.py in whole_lines — new, and no place of the plan names it';
    expect(away([wrote(12, 12, ['    return text']), helper])).toEqual([listed]);
    expect(away([wrote(3, 3, ['READERS = [whole_lines]']), helper])).toEqual([listed]);
    expect(away([wrote(26, 26, ['    return whole_lines(text)']), helper])).toEqual(['function src/reader.py in Cart.save — changed, and no place of the plan names it', listed]);
    // A function whose signature changed is no new function: the approval's commit held one of its name.
    const resigned: Hunk = { was: [33, 33], now: [33, 33], at: { old: 33, now: 33 }, removed: ['def whole_lines(text):'], added: ['def whole_lines(text, width):'] };
    expect(away([wrote(12, 12, ['    return whole_lines(text, 3)']), resigned], ['read'], FUNCTIONS)).toEqual(['function src/reader.py in whole_lines — changed, and no place of the plan names it']);
  });

  it('reads a line taken off into the function that held it when the plan was approved', () => {
    // The approval's commit held `Cart.total` above `Cart.save`, a decorator on each and a blank line between.
    const was: FunctionLines[] = [FUNCTIONS[0], { fn: 'Cart.total', from: 23, line: 24, endLine: 28 }, { fn: 'Cart.save', from: 30, line: 31, endLine: 37 }];
    // It went whole, with the blank line under it: `Cart.save` now stands right under where its lines were.
    const removal = took(23, 29, 22);
    expect(away([removal], ['read'], was)).toEqual(['function src/reader.py in Cart.total — removed, and no place of the plan names it']);
    // The place that removes a function names it.
    expect(away([removal], ['read', 'Cart.total'], was)).toEqual([]);
    // A line that went between two functions was neither's.
    expect(away([took(29, 29, 22)], ['read'], was)).toEqual([]);
    // The last lines of a function that still stands were its own, though no line of it stands under them.
    const longer: FunctionLines[] = [FUNCTIONS[0], { fn: 'Cart.save', from: 23, line: 24, endLine: 32 }];
    expect(away([took(31, 32, 30)], ['read'], longer)).toEqual(['function src/reader.py in Cart.save — changed, and no place of the plan names it']);
  });

  it('where the file has no function, lists what changed above its first place, and nothing it cannot tell', () => {
    const template = (hunks: Hunk[]) => changedAway('templates/row.html', hunks, 'demo', new Set(), [], []);
    const place = took(25, 25, 24, [`{% ${'planned'} "demo#cut" "the row is cut" %}`]);
    // Under a place nothing says how far its change goes: not listed.
    expect(template([place, wrote(40, 41)])).toEqual([]);
    expect(template([took(2, 2, 1, ['{% load narrate %}']), { ...wrote(16, 17), at: { old: 17, now: 16 } }, place])).toEqual(['lines templates/row.html — changed above the first place of the file: a line taken off after line 1, lines 16–17']);
    // A file that held no place of the feature at the approval says nothing.
    expect(template([wrote(3, 4)])).toEqual([]);
    expect(template([took(25, 25, 24, [`{% ${'planned'} "other#cut" "the row" %}`]), wrote(3, 4)])).toEqual([]);
  });
});

describe('the tests a commit added and deleted', () => {
  const file = 'tests/x.test.ts';
  const wrap = (...lines: string[]) => `describe('x', () => {\n${lines.join('\n')}\n});\n`;

  it('counts a deletion and a change the plan said, and nothing else of them', () => {
    const before = wrap(`// ${TAG}.remove demo#cut held by the reference case`, `it('old cut', () => {});`, `// ${TAG} demo#cut retitled to the general case`, `it('reads the default before 069', () => {});`, `it('stays', () => {});`);
    const after = wrap(`it('a figure missing reads its default', () => {});`, `it('stays', () => {});`);
    expect(testChanges('demo', file, before, after)).toMatchObject({
      planned: [{ title: 'old cut', removes: true, text: 'held by the reference case' }, { title: 'reads the default before 069', removes: false, text: 'retitled to the general case' }],
      deleted: [], untagged: [],
    });
  });

  it('reports a test deleted with nothing planned on it and a test added under no tag', () => {
    const before = wrap(`it('stays', () => {});`, `it('goes quietly', () => {});`, `it.todo('demo#cut: lists two');`);
    const after = wrap(`it('stays', () => {});`, `it('demo#cut: lists two', () => {});`, `it('one more belt', () => {});`);
    expect(testChanges('demo', file, before, after)).toMatchObject({ planned: [], deleted: ['goes quietly'], untagged: ['one more belt'] });
  });

  it('takes an existing test extended into a planned title as no deletion', () => {
    const before = wrap(`it('saves three figures', () => {});`, `// ${TAG} demo#cut the test above, extended: no case is added`, `it.todo('demo#cut: saves four figures');`);
    const after = wrap(`it('demo#cut: saves four figures', () => {});`);
    expect(testChanges('demo', file, before, after)).toMatchObject({ planned: [], deleted: [], untagged: [] });
  });

  it('tells which tagged tests took the place of those the plan has changed, when their number says it', () => {
    const marked = (text: string, title: string) => [`// ${TAG} demo#cut ${text}`, `it('${title}', () => {});`];
    const rewritten = (before: string[], after: string[]) => testChanges('demo', file, wrap(...before), wrap(...after.map((t) => `it('${t}', () => {});`))).rewritten;
    const two = [...marked('reads null', 'reads zero'), ...marked('rewritten: keeps the seed', 'drops the seed')];
    expect(rewritten(two, ['demo#cut: reads a null', 'demo#cut: keeps the seed'])).toEqual([`${file} — keeps the seed`, `${file} — reads a null`]);
    // Three came where two went: the one the comment words is told, and no other.
    expect(rewritten(two, ['demo#cut: reads a null', 'demo#cut: keeps the seed', 'demo#cut: one more'])).toEqual([`${file} — keeps the seed`]);
    // A planned title that gets written replaces nothing, and neither does a title under no tag.
    expect(rewritten([...marked('reads null', 'reads zero'), `it.todo('demo#cut: lists two');`], ['demo#cut: lists two', 'reads null'])).toEqual([]);
  });

  it('tells the written tests of the feature a commit edited: their own lines, or a helper they rest on', () => {
    const text = (basket: number, cut: string) => `const basket = ${basket};\n${wrap(`it('demo#cut: lists two', () => { ${cut} });`, `it('other#cut: lists two', () => { ${cut} });`, `it('lists none', () => { ${cut} });`)}`;
    const edited = (before: string, after: string) => plan.testChanges('demo', file, before, after, hashingTitles).edited;
    const lists = (helper: string | null) => ({ slug: 'cut', key: `${file} — lists two`, helper });
    expect(edited(text(1, 'a'), text(1, 'a'))).toEqual([]);
    expect(edited(text(1, 'a'), text(1, 'b'))).toEqual([lists(null)]);
    expect(edited(text(1, 'a'), text(2, 'a'))).toEqual([lists('basket')]);
    expect(edited(text(1, 'a'), text(2, 'b'))).toEqual([lists(null), lists('basket')]);
    // A helper it no longer rests on, or newly does, is a change of what it runs on.
    expect(edited(text(1, 'a'), text(1, 'a').replace('const basket = 1;\n', ''))).toEqual([lists('basket')]);
    // A test the commit wrote was not edited by it; nor is one of a stack that hashes none.
    expect(edited(wrap(`it.todo('demo#cut: lists two');`), text(1, 'a'))).toEqual([]);
    expect(testChanges('demo', file, text(1, 'a'), text(2, 'b')).edited).toEqual([]);
  });
});

describe('the commits of a piece, in blocks that each read as one diff', () => {
  const commit = (sha: string, ...files: string[]): PieceCommit => ({ sha, subject: sha, pieces: ['cut'], sinceApproval: true, files: files.map((file) => ({ file, added: 1, removed: 0, line: 1 })), untagged: [], deleted: [], planned: [] });
  const touch = (c: PieceCommit) => ({ sha: c.sha, files: c.files.map((f) => f.file) });
  const [a, b, c] = [commit('aaa', 'src/reader.ts', 'tests/x.test.ts'), commit('bbb', 'src/card.tsx'), commit('ccc', 'src/reader.ts')];
  const shas = (blocks: ReturnType<typeof commitBlocks>) => blocks.map((block) => block.commits.map((x) => x.sha));

  it('keeps one block while every other commit between them changed other files, or a file before the piece first changed it', () => {
    const blocks = commitBlocks([a, b, c], [touch(a), { sha: 'x1', files: ['README.md', 'src/card.tsx'] }, touch(b), { sha: 'x2', files: ['src/other.ts'] }, touch(c)]);
    expect(blocks).toEqual([{ commits: [a, b, c], after: [] }]);
  });

  it('opens a block at the commit that changes a file another commit changed since the piece last did, and says which', () => {
    const blocks = commitBlocks([a, b, c], [touch(a), touch(b), { sha: 'x1', files: ['src/reader.ts', 'src/other.ts'] }, { sha: 'x2', files: ['src/reader.ts'] }, touch(c)]);
    expect(shas(blocks)).toEqual([['aaa', 'bbb'], ['ccc']]);
    expect(blocks[1].after).toEqual([{ sha: 'x1', files: ['src/reader.ts'] }, { sha: 'x2', files: ['src/reader.ts'] }]);
  });

  it('parts nothing for a file the piece does not change again, and starts each block afresh', () => {
    const d = commit('ddd', 'src/reader.ts');
    // x1 changes the test file, which no later commit of the piece changes; x2 parts c from a and b; d follows c with nothing between.
    const blocks = commitBlocks([a, b, c, d], [touch(a), { sha: 'x1', files: ['tests/x.test.ts'] }, touch(b), { sha: 'x2', files: ['src/reader.ts'] }, touch(c), touch(d), { sha: 'x3', files: ['src/reader.ts'] }]);
    expect(shas(blocks)).toEqual([['aaa', 'bbb'], ['ccc', 'ddd']]);
  });

  it('throws on a commit the history read does not hold: it cannot be placed', () => {
    expect(() => commitBlocks([a, b], [touch(a)])).toThrow('holds no commit bbb');
  });
});

describe('overArrivalBudget', () => {
  it.each(['sentence', 'via'] as const)('holds its %s to its words, and to no bold', (kind) => {
    const of = (n: number) => Array.from({ length: n }, () => 'word').join(' ');
    expect(overArrivalBudget(kind, of(ARRIVAL_BUDGET[kind]))).toEqual([]);
    expect(overArrivalBudget(kind, of(ARRIVAL_BUDGET[kind] + 1))).toEqual([`takes ${ARRIVAL_BUDGET[kind] + 1} words, and the budget is ${ARRIVAL_BUDGET[kind]}`]);
    expect(overArrivalBudget(kind, 'The **rows** answer.')).toEqual([expect.stringContaining('holds a bold')]);
  });
});

describe('overSentenceBudget', () => {
  const long = (n: number) => Array.from({ length: n }, () => 'word').join(' ');

  it('passes a sentence at the budget, its bold marks not counted as words', () => {
    expect(overSentenceBudget(`**${long(3)}** ${long(SENTENCE_BUDGET.words - 3)}`)).toEqual([]);
    expect(overSentenceBudget(long(5))).toEqual([]);
  });

  it('names each budget a sentence is over: one word too many, a second bold', () => {
    expect(overSentenceBudget(long(SENTENCE_BUDGET.words + 1)).map((f) => f.split(' — ')[0])).toEqual([
      `tells its step in ${SENTENCE_BUDGET.words + 1} words, and the budget is ${SENTENCE_BUDGET.words}`,
    ]);
    expect(overSentenceBudget('**one** rule and **another**').map((f) => f.split(' — ')[0])).toEqual([
      `holds 2 bolds, and a sentence has ${SENTENCE_BUDGET.bolds} at most`,
    ]);
  });
});
