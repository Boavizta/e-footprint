/**
 * The reviewer's answers on a plan's pages: the data a page carries, and the script that draws it.
 *
 * **A page's HTML says what there is to answer; the answers are one JSON element beside it.** The script alone
 * draws them: the state and the note of each item, the counts, and whether the plan can be approved. So saving
 * an answer needs no render. The local app puts the answers as they are now into each page it serves
 * (`withCurrentAnswers`); a page opened as a file shows those of its last render, with its buttons off.
 */
import type { PlanFeedback } from './plan';

/** One answer as a page sends it, and as the open pages are told of it. */
export interface SentAnswer { feature: string; key: string; unit: string; what: string; verdict: string; note: string }

/** The event of the app's stream that tells the open pages of a saved answer. */
export const ANSWER_EVENT = 'review-answer';

const ELEMENT = /(<script type="application\/json" id="review-answers" data-feature="([a-z0-9-]+)">)[^<]*(<\/script>)/;

/** No `<` in it: nothing a reviewer writes closes the element. */
const asData = (answers: PlanFeedback) => JSON.stringify(answers).replace(/</g, '\\u003c');

/** The element a plan's page carries its answers in, then the script that draws them. */
export const reviewHtml = (feature: string, answers: PlanFeedback) => `<script type="application/json" id="review-answers" data-feature="${feature}">${asData(answers)}</script>
${REVIEW_SCRIPT}`;

/** A page with its answers as `read` gives them now, in place of those of its render; any other page as it is. */
export function withCurrentAnswers(html: string, read: (feature: string) => PlanFeedback): string {
  return html.replace(ELEMENT, (_, open: string, feature: string, close: string) => `${open}${asData(read(feature))}${close}`);
}

/** An item can be drawn at several places of a page: what is shown of it is kept by its key. "approved" is drawn
 *  once the app has saved it, never before. */
const REVIEW_SCRIPT = `<script>
(function () {
  var served = location.protocol.indexOf('http') === 0;
  var data = document.getElementById('review-answers');
  var feature = data.dataset.feature, answers = JSON.parse(data.textContent);
  var boxes = Array.from(document.querySelectorAll('.verdict'));
  var bar = document.getElementById('review-bar'), go = document.getElementById('approve-plan');
  var saving = {}, failed = {}, approving = false;
  var post = function (path, body) {
    return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (res) { return res.text().then(function (t) { if (!res.ok) throw new Error(t); return t; }); });
  };
  function draw() {
    boxes.forEach(function (box) {
      var key = box.dataset.key, given = answers[key];
      box.dataset.state = saving[key] ? 'saving' : failed[key] ? 'failed' : given ? given.verdict : '';
      box.querySelector('.vstate').textContent = saving[key] ? 'saving…' : failed[key] ? 'not saved: ' + failed[key]
        : !given ? '' : given.verdict === 'approved' ? 'approved' : 'not approved: ' + given.note;
      box.querySelectorAll('button').forEach(function (b) { b.disabled = !served || !!saving[key]; });
    });
    // A refused item is shown, wherever it is folded.
    boxes.forEach(function (box) { var fold = box.closest('details'); if (fold && box.dataset.state === 'refused') fold.open = true; });
    document.querySelectorAll('[data-answer]').forEach(function (at) {
      var given = answers[at.dataset.answer];
      at.textContent = !given ? at.dataset.none : given.verdict === 'approved' ? 'approved' : 'not approved';
      at.dataset.state = given ? given.verdict : '';
    });
    if (!bar) return;
    var keys = bar.dataset.keys ? bar.dataset.keys.split(' ') : [];
    var routine = bar.dataset.routine ? bar.dataset.routine.split(' ') : [];
    function pendingAnswer(key) {
      var given = answers[key];
      return keys.indexOf(key) >= 0 ? !given || given.verdict !== 'approved' : !!given && given.verdict === 'refused';
    }
    document.querySelectorAll('.piece-pending').forEach(function (link) {
      var items = link.dataset.decisions.split(' ');
      var pending = items.filter(pendingAnswer);
      var first = document.querySelector('[data-answer="' + (pending[0] || items[0]) + '"]');
      if (first) link.href = first.dataset.at;
      link.textContent = pending.length + (pending.length === 1 ? ' decision pending' : ' decisions pending') + ' · ' + items.length + ' total';
    });
    // An item refused has its answer: what is left is the agent's, so no link leads the reviewer back to it.
    var unanswered = function (key) { return keys.indexOf(key) >= 0 && !answers[key]; };
    var placeOf = function (key) { return document.querySelector('[data-answer="' + key + '"]').dataset.at; };
    document.querySelectorAll('.to-answer').forEach(function (mark) {
      var open = mark.dataset.decisions.split(' ').filter(unanswered);
      mark.hidden = open.length === 0;
      mark.textContent = open.length + ' to answer';
      if (open.length) mark.href = placeOf(open[0]);
    });
    // From each item, the next one down the page that has no answer, then round from the top.
    boxes.forEach(function (box, i) {
      var link = box.querySelector('.next-answer'), own = box.dataset.key;
      var others = boxes.slice(i + 1).concat(boxes.slice(0, i)).filter(function (b) { return b.dataset.key !== own && unanswered(b.dataset.key); });
      var left = keys.filter(function (k) { return k !== own && unanswered(k); }).length;
      link.hidden = keys.length === 0 || (others.length === 0 && unanswered(own));
      if (others.length) {
        link.textContent = 'Next to answer ' + (boxes.indexOf(others[0]) > i ? '↓' : '↑') + ' · ' + left + ' left';
        link.href = placeOf(others[0].dataset.key);
      } else {
        link.textContent = 'All answered, back to the approval ↑';
        link.href = '#review-bar';
      }
    });
    var count = function (verdict) { return keys.filter(function (k) { return answers[k] && answers[k].verdict === verdict; }).length; };
    var yes = count('approved'), no = count('refused');
    var ready = yes === keys.length && !routine.some(function (k) { return answers[k] && answers[k].verdict === 'refused'; });
    if (keys.length) document.getElementById('review-count').textContent = yes + ' of ' + keys.length + ' approved' + (no ? ', ' + no + ' not approved' : '');
    document.getElementById('review-blocked').hidden = ready;
    // The first item that still keeps the plan from being approved.
    var next = document.getElementById('review-next');
    var open = Array.from(document.querySelectorAll('[data-answer]')).find(function (at) {
      return pendingAnswer(at.dataset.answer);
    });
    if (next) { next.hidden = !open; if (open) next.href = open.dataset.at; }
    go.disabled = !served || !ready || approving || Object.keys(saving).length > 0;
  }
  function take(answer) {
    answers[answer.key] = answer;
    delete failed[answer.key];
    draw();
  }
  boxes.forEach(function (box) {
    var form = box.querySelector('.vform'), area = form.querySelector('textarea'), key = box.dataset.key;
    if (answers[key] && answers[key].verdict === 'refused') area.value = answers[key].note;
    if (!served) { box.querySelector('.vhint').hidden = false; return; }
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b || saving[key]) return;
      if (b.dataset.act === 'open') { form.hidden = false; area.focus(); return; }
      var verdict = b.dataset.act === 'approve' ? 'approved' : 'refused', note = verdict === 'refused' ? area.value.trim() : '';
      if (verdict === 'refused' && !note) { area.focus(); return; }
      var answer = { feature: feature, key: key, unit: box.dataset.unit, what: box.dataset.what, verdict: verdict, note: note };
      saving[key] = true;
      draw();
      post('/__feedback', answer).then(function () {
        delete saving[key];
        form.hidden = true;
        take(answer);
      }).catch(function (err) {
        delete saving[key];
        failed[key] = err.message;
        draw();
      });
    });
  });
  if (go) {
    go.addEventListener('click', function () {
      var said = document.getElementById('approve-state');
      approving = true;
      said.textContent = ' approving…';
      draw();
      post('/__approve', { feature: feature }).then(function (t) { said.textContent = ' approved: ' + t; }).catch(function (err) {
        approving = false;
        said.textContent = ' not approved: ' + err.message;
        draw();
      });
    });
  }
  // A link to a folded item opens what folds it.
  document.addEventListener('click', function (ev) {
    var link = ev.target.closest && ev.target.closest('a[href^="#"]');
    var to = link && document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)));
    var fold = to && to.closest('details');
    if (fold) fold.open = true;
  });
  // An answer saved from another open page of this plan.
  document.addEventListener('${ANSWER_EVENT}', function (ev) { if (ev.detail.feature === feature) take(ev.detail); });
  draw();
})();
</script>`;
