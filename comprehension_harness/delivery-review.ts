/** Delivery-only navigation. Review identity and ownership remain those of the approved plan. */
import { commitsNamed, editItems, glanceItems, namesLine, pieceQuestion, type DeltaLine, type PieceCommit, type Plan, type PlanPiece, type ReviewItem, type UnitDelta } from './plan';

export interface Decision {
  item: ReviewItem;
  commits: PieceCommit[];
  unresolved: string[];
  namesArtifacts: boolean;
}

export function deliveryDecisions(plan: Plan, piece: PlanPiece, delta?: UnitDelta) {
  const decisions: Decision[] = [];
  function add(item: ReviewItem, hashes: string[], namesArtifacts = false) {
    const matches = hashes.map((hash) => ({ hash, hits: commitsNamed(plan.commits, hash) }));
    const ids = new Set(matches.flatMap(({ hits }) => hits.length === 1 ? [hits[0].sha] : []));
    decisions.push({ item, namesArtifacts, commits: plan.commits.filter((c) => ids.has(c.sha)),
      unresolved: matches.filter(({ hits }) => hits.length !== 1).map(({ hash }) => hash) });
  }
  const ask = pieceQuestion(piece);
  if (ask) add(ask, piece.doc!.ask!.commits);
  const items = delta ? editItems(delta) : [];
  delta?.edits.forEach(({ change }, i) => {
    // An explicit scope applies to the whole paragraph, even across pieces or when a reference fails to resolve.
    const namesArtifacts = change.affects.length > 0 || change.claims.some(({ kind }) => ['code', 'test', 'unbuilt'].includes(kind));
    add(items[i], change.commits, namesArtifacts);
  });
  for (const item of glanceItems(plan).filter((i) => i.unit === `#${piece.slug}`)) {
    const commit = plan.commits.find((c) => item.what.includes(c.sha.slice(0, 8)));
    if (commit) add(item, [commit.sha]);
  }
  const included = new Set([...piece.commits, ...decisions.flatMap((d) => d.commits)].map((c) => c.sha));
  const history = plan.commits.filter((c) => included.has(c.sha));
  const lines = [...(delta?.edits.flatMap((e) => e.lines) ?? []), ...(delta?.unclaimed ?? [])];

  // Match exact annotations, never just a shared file. One paragraph can hold unclaimed lines
  // automatically, so that grouping alone isn't evidence. A traced commit can disambiguate a row
  // only when it belongs to a single decision.
  function related(rows: Pick<DeltaLine, 'facet' | 'text'>[], evidence: PieceCommit[]) {
    const same = (l: Pick<DeltaLine, 'facet' | 'text'>) => rows.some((r) => r.facet === l.facet && r.text === l.text);
    const matches = lines.filter((l) => l.sign === '+' && same(l));
    const direct = (delta?.edits ?? []).flatMap((edit, i) => {
      const explicit = matches.some((l) => namesLine(edit.change, l, piece));
      const affected = edit.affected.some(({ after }) => after && after.piece === delta!.name && same(after));
      return explicit || affected ? [items[i]] : [];
    });
    // An explicit affects reference may cross a piece boundary.
    for (const other of plan.delta ?? []) {
      if (other === delta) continue;
      other.edits.forEach((edit, i) => {
        if (edit.affected.some(({ after }) => after && after.piece === `#${piece.slug}` && same(after))) direct.push(editItems(other)[i]);
      });
    }
    if (direct.length) return direct.map((item) => ({ item, inferred: false }));
    // Check ambiguity before excluding explicitly scoped decisions. A shared commit alone
    // cannot tell which decision an otherwise unnamed row belongs to.
    const byCommit = decisions.filter((d) => d.commits.some((c) => evidence.some((hit) => hit.sha === c.sha)));
    if (byCommit.length !== 1 || byCommit[0].namesArtifacts || byCommit[0].unresolved.length) return [];
    return [{ item: byCommit[0].item, inferred: true }];
  }
  return { decisions, history, lines, related };
}

// A source row can point to several decisions, and a decision can have several origins.
// Ordinary fragment links remain usable without scripting, including the original review URLs.
export const DELIVERY_NAVIGATION = `<script>
(function () {
  document.addEventListener('click', function (event) {
    const link = event.target.closest('a.decision-link');
    if (link) {
      const edit = document.getElementById(link.hash.slice(1));
      if (!edit) return;
      const fold = edit.closest('details');
      if (fold) fold.open = true;
      const back = edit.querySelector('.back-to-row');
      if (back) {
        back.href = '#' + link.id;
        back.hidden = false;
        back.textContent = '↑ Back to ' + link.dataset.origin;
      }
      edit.focus({ preventScroll: true });
    }
    const button = event.target.closest('[data-highlight-commits]');
    if (!button) return;
    const piece = button.closest('.piece');
    const history = piece.querySelector('.piece-history');
    const ids = button.dataset.highlightCommits.split(' ');
    const rows = Array.from(history.querySelectorAll('.crow'));
    const selected = rows.filter((row) => ids.includes(row.id));
    if (!selected.length) return;
    rows.forEach((row) => {
      row.classList.toggle('highlighted', selected.includes(row));
      row.querySelector('.highlight-label').hidden = !selected.includes(row);
    });
    const status = history.querySelector('.history-selection');
    status.hidden = false;
    status.querySelector('span').textContent = 'Highlighted ' + selected.map((r) => '#' + r.dataset.number).join(', ') + ' · ' + button.dataset.label;
    status.querySelector('a').href = '#' + button.closest('.edit').id;
    history.focus({ preventScroll: true });
    history.scrollIntoView({ block: 'start' });
    if (selected[0].getBoundingClientRect().top >= window.innerHeight - 60) selected[0].scrollIntoView({ block: 'center' });
  });
})();
</script>`;
