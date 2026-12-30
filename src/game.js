import { $, $$, calm, make, openTab } from './tabs.js';
import { checks } from './checks.js';
import { bugs } from './bugs.js';
import { offerToSend } from './send.js';
import { offerCertificate } from './certificate.js';

const SECONDS = 60;
const MISS_COST = 3;
const TESTS_COST = 10;
const HINT_EVERY = 8;

let game = null;
/** The missed bug to point at once the result closes. */
let toShow = null;
const say = msg => {
  $('#hunt-msg').textContent = msg;
  if (!calm.matches) $('#hunt-msg').animate([{ transform: 'translateY(6px)', opacity: 0.3 }, {}], 180);
};
const secondsLeft = () => Math.max(0, (game.deadline - performance.now()) / 1000);
const checkFor = bug => checks.find(c => c.name === bug.check);
const isCaught = bug => { try { checkFor(bug).run(); return false; } catch { return true; } };

/** The part of the page a bug is in: a tab, or the side with my name. */
const placeOf = bug => bug.tabs[0] ?? 'side';
const openIn = place => [...game.open.keys()].filter(b => placeOf(b) === place).length;

/** Shows how many bugs are left on every tab and next to my name. */
function count() {
  const open = game ? [...game.open.keys()] : [];
  $$('[role=tab]').forEach(t => {
    const n = open.filter(b => b.tabs.includes(t.id.slice(4))).length;
    if (n) t.dataset.bugs = n; else delete t.dataset.bugs;
  });
  const side = open.filter(b => !b.tabs.length).length;
  $('#side-bugs').hidden = !side;
  $('#side-bugs').textContent = side ? `${side} ${side === 1 ? 'bug' : 'bugs'} in this part` : '';
}

/** Tells the player where to look after a find. */
function whereNext(bug) {
  const here = placeOf(bug);
  const left = openIn(here);
  if (left) return `${left} more ${here === 'side' ? 'around my name' : `in ${$(`#tab-${here}`).textContent}`}.`;
  const next = placeOf([...game.open.keys()][0]);
  return `All clean here. Now try ${next === 'side' ? 'the part with my name' : $(`#tab-${next}`).textContent}.`;
}

function draw() {
  $('#fixed').textContent = `${game.fixed.length} of ${bugs.length}`;
  $('#score').textContent = game.score;
  if (!game.timed) return;
  const left = secondsLeft();
  $('#clock').textContent = `${Math.ceil(left)}s`;
  $('#timebar').style.width = `${left / SECONDS * 100}%`;
  $('#huntbar').classList.toggle('hurry', left <= 10);
}

/** Pops a hint up near the tabs. The bar below says the same, for screen readers. */
function popUp(text) {
  $('#hint p').textContent = text;
  // The same icon as the browser tab: a bug, or the reactor when the suit is on.
  $('#hint img').src = $('#icon').href;
  $('#hint').hidden = false;
  if (!calm.matches) $('#hint').animate([{ transform: 'translateY(-120%)' }, { transform: 'translateY(8px)', offset: 0.7 }, {}], { duration: 450, easing: 'ease-out' });
}

const stopNudge = () => $$('.nudge').forEach(el => el.classList.remove('nudge'));

/** Starts the wait for the next hint again. */
function resetHints() {
  stopNudge();
  $('#hint').hidden = true;
  Object.assign(game, { quietSince: performance.now(), hints: 0, hinted: null });
}

/** First a clue in words, then the spot itself wiggles. Prefers bugs on the tab that is open. */
function giveHint() {
  const open = [...game.open.keys()];
  const seen = bug => $(bug.spot).checkVisibility();
  const bug = open.find(b => b.tabs.length && seen(b)) ?? open.find(b => b.tabs.length && !$(`#${b.tabs[0]}`).hidden) ?? open.find(seen) ?? open[0];
  stopNudge();
  if (bug === game.hinted && seen(bug)) {
    $(bug.spot).classList.add('nudge');
    say('Psst. Look for the thing that wiggles.');
    popUp('Psst. Look for the thing that wiggles.');
  } else {
    say(`Hint: ${bug.hint}`);
    popUp(bug.hint);
    game.hinted = bug;
  }
}

function tick() {
  if (game.timed && secondsLeft() === 0) return finish();
  if (performance.now() - game.quietSince >= HINT_EVERY * 1000 * (game.hints + 1)) {
    game.hints += 1;
    giveHint();
  }
  draw();
}

function start(timed) {
  $('#intro').close();
  const now = performance.now();
  game = { timed, started: now, deadline: now + SECONDS * 1000,
    open: new Map(bugs.map(b => [b, b.plant()])), fixed: [], score: 0, streak: 0 };
  resetHints();
  document.body.classList.add('hunting');
  $('#huntbar').hidden = false;
  $('#huntbar').classList.remove('hurry');
  $('#clockbox').hidden = $('#timetrack').hidden = !timed;
  $('#catch').textContent = timed ? `Use my tests (−${TESTS_COST}s)` : 'Use my tests';
  $$('[data-spot]').forEach(el => { el.tabIndex = 0; });
  $('.more').open = true;
  openTab('about');
  scrollTo(0, 0);
  count();
  say('Go! The numbers show where the bugs are.');
  draw();
  game.timer = setInterval(tick, 100);
  $('#catch').focus({ preventScroll: true });
}

function inspect(el) {
  const bug = [...game.open.keys()].find(b => el === $(b.spot));
  if (!bug) {
    if (game.fixed.some(b => el === $(b.spot))) return say('Already fixed.');
    game.streak = 0;
    if (game.timed) game.deadline -= MISS_COST * 1000;
    say(game.timed ? `Not a bug. −${MISS_COST}s` : 'Not a bug.');
    return tick();
  }
  const helped = el.classList.contains('caught');
  const points = helped ? 50 : 100 + 20 * game.streak;
  if (!helped) game.streak += 1;
  game.score += points;
  game.open.get(bug)();
  game.open.delete(bug);
  game.fixed.push(bug);
  resetHints();
  el.classList.remove('caught');
  el.after(make('span', { className: 'bug-note', textContent: `+${points} ${bug.title}` }));
  count();
  if (!game.open.size) return finish();
  const praise = helped ? 'Fixed, with help.' : game.streak > 1 ? `${game.streak} in a row! +${points}.` : `Got it! +${points}.`;
  say(`${praise} ${whereNext(bug)}`);
  draw();
}

function useTests() {
  if (game.timed) game.deadline -= TESTS_COST * 1000;
  for (const bug of game.open.keys()) if (isCaught(bug)) $(bug.spot).classList.add('caught');
  resetHints();
  say('Found! Follow the numbers and click the outlines.');
  tick();
}

function clear() {
  clearInterval(game.timer);
  stopNudge();
  $('#hint').hidden = true;
  [...game.open.values()].reverse().forEach(repair => repair());
  document.body.classList.remove('hunting');
  $('#huntbar').hidden = true;
  $$('[data-spot]').forEach(el => { el.removeAttribute('tabindex'); el.classList.remove('caught'); });
  $$('.bug-note').forEach(n => n.remove());
  game = null;
  count();
}

/** Plants every bug again, times the real checks, and repairs the page before the browser can paint. */
function raceTheTests() {
  const repairs = bugs.map(b => b.plant());
  const begin = performance.now();
  const found = bugs.filter(isCaught).length;
  const ms = performance.now() - begin;
  repairs.reverse().forEach(repair => repair());
  return { found, ms: Math.max(1, Math.round(ms)) };
}

function saveBest(score) {
  try {
    const best = Number(localStorage.getItem('best')) || 0;
    if (score > best) localStorage.setItem('best', score);
    return best;
  } catch { return 0; }
}

function confetti() {
  if (calm.matches) return;
  const box = make('div', { className: 'confetti', ariaHidden: 'true' }, ...Array.from({ length: 60 }, () => {
    const bit = make('i');
    bit.style.cssText = `left:${Math.random() * 100}%;animation-delay:${Math.random() * 0.7}s;animation-duration:${1.6 + Math.random() * 1.4}s`;
    return bit;
  }));
  $('#result').append(box);
  setTimeout(() => box.remove(), 4000);
}

function finish() {
  const { fixed, timed } = game;
  const won = fixed.length === bugs.length;
  const left = timed ? Math.floor(secondsLeft()) : 0;
  const took = Math.round((performance.now() - game.started) / 1000);
  const score = game.score + (won ? left * 5 : 0);
  clear();
  const race = raceTheTests();
  const best = timed ? saveBest(score) : 0;

  $('#result-title').textContent = won ? 'Release saved!' : fixed.length >= 5 ? 'So close!' : 'The bugs went live!';
  $('#result-score').textContent = `${score} points`;
  $('#result-line').textContent = `You fixed ${fixed.length} of ${bugs.length} bugs${won ? ` in ${took} seconds` : ''}.`
    + (won ? ' You would pass my interview.' : fixed.length >= 5 ? ' Good eye. Never ship on a Friday.' : ' Just call them features.')
    + (won && left ? ` Speed bonus: ${left * 5}.` : '')
    + (timed && best ? (score > best ? ' New best score!' : ` Your best is ${best}.`) : '');
  const missed = bugs.filter(b => !fixed.includes(b));
  $('#missed').hidden = won;
  $('#missed ul').replaceChildren(...missed.map(b => make('li', {}, make('button', { type: 'button', className: 'link', textContent: b.title, onclick: () => { toShow = b; $('#result').close(); } }))));
  $('#race').textContent = `My automated tests found ${race.found === bugs.length ? `all ${race.found}` : race.found} in ${race.ms} ms.`;
  offerCertificate(won ? { bugs: bugs.length, points: score, seconds: timed && took } : null);
  offerToSend({ points: score, bugs_fixed: `${fixed.length} of ${bugs.length}`, timer: timed ? 'On' : 'Off' });
  $('#share').textContent = 'Copy score';
  $('#share').onclick = async () => {
    const text = `I fixed ${fixed.length} of ${bugs.length} bugs on Nitin Aneja's resume and scored ${score}. Can you beat that? ${location.origin}${location.pathname}`;
    try { await navigator.clipboard.writeText(text); $('#share').textContent = 'Copied'; } catch { $('#share').textContent = 'Could not copy'; }
  };
  $('#result').showModal();
  if (won) confetti();
}

/** Takes the player to a bug they missed, with a way back to their result. */
function pointAt(bug) {
  bug.tabs.forEach(openTab);
  const spot = $(bug.spot);
  const back = make('button', { type: 'button', className: 'btn', textContent: 'Back to my result' });
  const note = make('div', { className: 'was-here' }, make('p', { textContent: bug.was }), back);
  const leave = e => {
    if (note.contains(e.target) && e.target !== back) return;
    document.removeEventListener('click', leave, true);
    note.remove();
    spot.classList.remove('spotted');
    if (e.target === back) $('#result').showModal();
  };
  spot.classList.add('spotted');
  spot.after(note);
  note.scrollIntoView({ block: 'center' });
  back.focus({ preventScroll: true });
  document.addEventListener('click', leave, true);
}

function onSpot(e) {
  const el = game && e.target.closest('[data-spot]');
  if (!el || (e.type === 'keydown' && e.key !== 'Enter')) return;
  e.preventDefault();
  inspect(el);
}
// While hunting, a click on “More about me” must not hide part of the page.
$('.more summary').addEventListener('click', e => { if (game) e.preventDefault(); });
document.addEventListener('click', onSpot);
document.addEventListener('keydown', onSpot);
$('#hunt').addEventListener('click', () => $('#intro').showModal());
$('#start').addEventListener('click', () => start(true));
$('#start-calm').addEventListener('click', () => start(false));
$('#intro-close').addEventListener('click', () => $('#intro').close());
$('#catch').addEventListener('click', useTests);
$('#exit').addEventListener('click', () => { clear(); openTab('about'); $('#hunt').focus(); });
$('#again').addEventListener('click', () => { $('#result').close(); start(true); });
$('#done').addEventListener('click', () => $('#result').close());
$('#result').addEventListener('close', () => {
  const bug = toShow;
  toShow = null;
  if (bug) pointAt(bug); else openTab('about');
});
