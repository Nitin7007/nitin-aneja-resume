import { $, calm, make, openTab } from './tabs.js';
import './theme.js';
import './visits.js';
import { checks, CheckError } from './checks.js';
import { findEvidence } from './evidence.js';
import './game.js';
import './away.js';
import './report.js';

const pause = ms => new Promise(done => setTimeout(done, calm.matches ? 0 : ms));

/* Checks */

const dedent = code => { const pad = code.match(/\n( *)\S[^\n]*$/)?.[1].length ?? 0; return code.replaceAll(`\n${' '.repeat(pad)}`, '\n'); };
const rows = checks.map((check, i) => {
  const result = make('span', { className: 'result', textContent: 'Not run yet' });
  const detail = make('p', { className: 'detail', hidden: true });
  const button = make('button', { type: 'button', ariaHasPopup: 'dialog', onclick: () => showCode(i) }, make('span', { textContent: check.name }), result);
  const row = make('li', {}, button, detail);
  $('#checks').append(row);
  return { row, result, detail, button };
});

/** One pop-up shows the code of one test. Previous and Next step through the rest. */
let shown = 0;
function showCode(i) {
  shown = (i + checks.length) % checks.length;
  const { row, result } = rows[shown];
  $('#code-count').textContent = `Test ${shown + 1} of ${checks.length}`;
  $('#code-title').textContent = checks[shown].name;
  $('#code-result').textContent = result.textContent;
  $('#code-box').dataset.state = row.dataset.state ?? 'idle';
  $('#code-text').textContent = dedent(checks[shown].run.toString());
  $('#code-text').parentElement.scrollTo(0, 0);
  if (!$('#code-box').open) $('#code-box').showModal();
}
$('#code-prev').addEventListener('click', () => showCode(shown - 1));
$('#code-next').addEventListener('click', () => showCode(shown + 1));
$('#code-close').addEventListener('click', () => $('#code-box').close());
$('#code-box').addEventListener('click', e => { if (e.target === $('#code-box')) $('#code-box').close(); });
$('#code-box').addEventListener('close', () => rows[shown].button.focus());

const buttons = ['#run', '#run-here', '#hunt'].map($);
let running = false;
async function runChecks() {
  if (running) return;
  running = true;
  openTab('tests');
  scrollTo(0, 0);
  buttons.forEach(b => { b.disabled = true; });
  $('#stamp').textContent = '';
  rows.forEach(({ row, result, detail }) => { row.dataset.state = 'idle'; result.textContent = 'Not run yet'; detail.hidden = true; });
  $('#tag').dataset.state = 'running';
  $('#tag-date').textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  $('#runner-msg').textContent = 'Running…';

  const failed = [];
  for (const [i, check] of checks.entries()) {
    const { row, result, detail } = rows[i];
    let error = null;
    try { await check.run(); } catch (e) { error = e; }
    const good = Boolean(error) === Boolean(check.fails);
    if (!good) failed.push(check.name);
    row.dataset.state = !good ? 'fail' : check.fails ? 'expected' : 'pass';
    result.textContent = !good ? 'Failed' : check.fails ? 'Failed, as it should. This one is a joke.' : 'Passed';
    if (error) {
      detail.textContent = check.fails ? `Claude helped build this page, so I test it.` : error instanceof CheckError ? `Expected ${error.expected}. Got ${error.received}.` : String(error);
      detail.hidden = false;
    }
    $('#tag-count').textContent = `Testing ${i + 1} of ${checks.length}`;
    await pause(130);
  }

  const real = checks.filter(c => !c.fails).length;
  $('#tag').dataset.state = failed.length ? 'fail' : 'pass';
  $('#stamp').textContent = failed.length ? 'Rejected' : 'Passed';
  $('#tag-count').textContent = failed.length ? `${failed.length} problems found`.replace(/^1 problems/, '1 problem') : `${real} tests passed`;
  $('#runner-msg').textContent = failed.length
    ? 'Something is wrong with this page. See the red lines.'
    : `All ${real} tests passed. This page works as it should.`;
  buttons.forEach(b => { b.disabled = false; });
  $('#run').textContent = $('#run-here').textContent = 'Run the tests again';
  running = false;
}
$('#run').addEventListener('click', () => runChecks());
$('#run-here').addEventListener('click', () => runChecks());

/* Skill search */

const resume = await (await fetch('resume.json')).json();

const about = await (await fetch('skills.json')).json();
const work = what => findEvidence(resume, what).filter(m => !m.source.startsWith('Skills'));

function search() {
  const term = $('#term').value.trim();
  const chip = [...document.querySelectorAll('.chip')].find(c => c.textContent.toLowerCase() === term.toLowerCase());
  const skill = chip && about[chip.textContent];
  // A chip knows the words the resume uses for that skill. `closest` is for skills that no line names.
  const matches = term ? work(skill?.closest ?? chip?.dataset.term ?? term) : [];
  $('#all-skills').hidden = !term;
  $('#skill-list').hidden = Boolean(term);
  $('#found').textContent = !term ? ''
    : skill ? `${chip.textContent}: ${skill.meaning}. ${skill.closest ? 'My closest work:' : 'Where I used it:'}`
    : matches.length ? `${term}: ${matches.length} ${matches.length === 1 ? 'result' : 'results'}`
    : `“${term}” is not in my resume.`;
  $('#results').replaceChildren(...matches.map(m => make('li', {}, make('p', { textContent: m.text }), make('p', { className: 'dates', textContent: m.source }))));
}
$('#term').addEventListener('input', search);
$('#search-form').addEventListener('submit', e => { e.preventDefault(); search(); });
$('#skill-list').addEventListener('click', e => {
  const chip = e.target.closest('.chip');
  if (!chip || document.body.classList.contains('hunting')) return;
  $('#term').value = chip.textContent;
  search();
  $('#all-skills').focus();
});
$('.projects').addEventListener('click', e => {
  const tech = e.target.closest('.stack button');
  if (!tech || document.body.classList.contains('hunting')) return;
  openTab('skills');
  $('#term').value = tech.textContent;
  search();
  $('#all-skills').focus();
});
$('#all-skills').addEventListener('click', () => { $('#term').value = ''; search(); $('#term').focus(); });
addEventListener('beforeprint', () => document.querySelectorAll('main details').forEach(d => { d.name = ''; d.open = true; }));

/* Copy my email */

let copiedTimer;
$('#copy-email').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#email').href.replace('mailto:', '')); $('#copied').textContent = 'Copied'; }
  catch { $('#copied').textContent = 'Could not copy'; }
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => { $('#copied').textContent = ''; }, 2000);
});

/* Setup steps */

$('#copy')?.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#command').textContent); $('#copy').textContent = 'Copied'; }
  catch { $('#copy').textContent = 'Could not copy. Select the text instead.'; }
});

$('#ask-skip')?.addEventListener('click', () => { openTab('skills'); $('#term').focus(); });

console.log('%cLooking for bugs in here too?', 'font:700 20px sans-serif;color:#b3202a',
  '\nYou are my kind of person. The tests are in the "Tests" tab, and my email is on the page.\nNitin');
