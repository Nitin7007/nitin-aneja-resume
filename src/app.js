import { $, calm, make, openTab } from './tabs.js';
import { checks, CheckError } from './checks.js';
import { findEvidence } from './evidence.js';
import './game.js';
import './suit.js';
import './away.js';
import './critter.js';

const pause = ms => new Promise(done => setTimeout(done, calm.matches ? 0 : ms));

/* Checks */

const dedent = code => { const pad = code.match(/\n( *)\S[^\n]*$/)?.[1].length ?? 0; return code.replaceAll(`\n${' '.repeat(pad)}`, '\n'); };
const rows = checks.map(check => {
  const result = make('span', { className: 'result', textContent: 'Waiting' });
  const detail = make('p', { className: 'detail', hidden: true });
  const code = make('pre', { tabIndex: 0 }, make('code', { textContent: dedent(check.run.toString()) }));
  const row = make('li', {}, make('details', {}, make('summary', {}, make('span', { textContent: check.name }), result), code), detail);
  $('#checks').append(row);
  return { row, result, detail };
});

const buttons = ['#run', '#run-here', '#hunt'].map($);
let running = false;
async function runChecks() {
  if (running) return;
  running = true;
  buttons.forEach(b => { b.disabled = true; });
  rows.forEach(({ row, result, detail }) => { row.dataset.state = 'idle'; result.textContent = 'Waiting'; detail.hidden = true; });
  $('#tag').dataset.state = 'running';
  $('#tag-date').textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  $('#runner-msg').textContent = 'Running…';
  openTab('tests');
  scrollTo(0, 0);

  const failed = [];
  for (const [i, check] of checks.entries()) {
    const { row, result, detail } = rows[i];
    let error = null;
    const start = performance.now();
    try { await check.run(); } catch (e) { error = e; }
    const ms = performance.now() - start;
    const good = Boolean(error) === Boolean(check.fails);
    if (!good) failed.push(check.name);
    row.dataset.state = !good ? 'fail' : check.fails ? 'expected' : 'pass';
    result.textContent = !good ? 'Failed' : check.fails ? 'Failed on purpose' : `Passed, ${ms < 1 ? 'under 1' : Math.round(ms)} ms`;
    if (error) {
      detail.textContent = check.fails ? `Claude helped build this page. I still test it.` : error instanceof CheckError ? `Expected ${error.expected}. Got ${error.received}.` : String(error);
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
    ? 'Something is wrong. See the red results.'
    : `All ${real} tests passed. The last one is a joke.`;
  buttons.forEach(b => { b.disabled = false; });
  $('#run').textContent = $('#run-here').textContent = 'Run the tests again';
  running = false;
}
$('#run').addEventListener('click', runChecks);
$('#run-here').addEventListener('click', runChecks);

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
$('#all-skills').addEventListener('click', () => { $('#term').value = ''; search(); $('#term').focus(); });
addEventListener('beforeprint', () => document.querySelectorAll('main details').forEach(d => { d.name = ''; d.open = true; }));
for (const id of ['#go-search', '#ask-skip']) $(id)?.addEventListener('click', () => { openTab('skills'); $('#term').focus(); });

/* Setup steps */

$('#copy')?.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#command').textContent); $('#copy').textContent = 'Copied'; }
  catch { $('#copy').textContent = 'Could not copy. Select the text instead.'; }
});
