import { bugs } from './src/bugs.js';
import { findEvidence } from './mcp/evidence.mjs';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const r = JSON.parse(readFileSync('resume.json', 'utf8'));
// On GitHub Actions the repo address is known, so the published page links to it without any setup.
r.repo ??= process.env.GITHUB_REPOSITORY ? `https://github.com/${process.env.GITHUB_REPOSITORY}` : null;
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const list = points => `<ul>${points.map(p => `<li>${rich(p)}</li>`).join('')}</ul>`;
/** One short headline per line of a job. Clicking it opens the full line. */
const accordion = (job, name) => {
  if (job.headlines.length !== job.points.length) throw new Error(`${job.company}: every point needs one headline`);
  return `<div class="points">${job.points.map((p, i) => `<details name="${name}"${i ? '' : ' open'}><summary>${esc(job.headlines[i])}</summary><p>${rich(p)}</p></details>`).join('')}</div>`;
};
/** True if the profile, a job or a project mentions the term. */
const proof = term => findEvidence(r, term).some(e => !e.source.startsWith('Skills'));
/** Skills that the jobs and projects describe in other words. */
const otherWords = {
  'Selenium WebDriver': 'Selenium', 'OAuth2': 'OAuth', 'Ruby on Rails': 'Rails', 'REST APIs': 'API', 'E2E': 'end to end',
  'Integration': 'integrations', 'Performance': 'response times', 'AI agent and chatbot testing': 'AI',
  'Release Management': 'releases', 'Git': 'branches', 'Test Data Management': 'test data',
};
const about = JSON.parse(readFileSync('src/skills.json', 'utf8'));
const skill = name => {
  if (!about[name]) throw new Error(`Add the meaning of “${name}” to src/skills.json`);
  const term = [name, otherWords[name], ...name.split(/[/()]/)].map(t => t?.trim()).find(t => t && proof(t));
  return `<button class="chip" type="button" data-term="${esc(term || name)}">${esc(name)}</button>`;
};
const [intro, ...more] = r.summary.split(/(?<=\.) (?=[A-Z])/);
const month = ym => new Date(`${ym}-15`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const time = ym => ym ? `<time datetime="${ym}">${month(ym)}</time>` : '<span>Present</span>';
const npx = r.repo && `claude mcp add --scope user nitin-aneja-resume -- npx -y github:${new URL(r.repo).pathname.slice(1)}`;

/** What people see when the link is shared. The picture needs a full address, so it is left out until there is one. `npm run card` redraws it. */
const [owner, repoName] = r.repo ? new URL(r.repo).pathname.slice(1).split('/') : [];
const site = r.repo && `https://${owner.toLowerCase()}.github.io/${repoName}/`;
const pitch = `This resume tests itself. Can you find its ${bugs.length} bugs?`;
const share = site ? [
  ['og:type', 'website'], ['og:url', site], ['og:title', `${r.name}, ${r.role}`], ['og:description', pitch],
  ['og:image', `${site}preview.png`], ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', `${r.name}, ${r.role}. ${pitch}`],
].map(([key, value]) => `<meta property="${key}" content="${esc(value)}">`).join('\n') + '\n<meta name="twitter:card" content="summary_large_image">\n' : '';

/** Public key for the score form (web3forms.com). Without one, the form is left out. */
const scoreKey = process.env.SCORE_KEY ?? JSON.parse(readFileSync('score.json', 'utf8')).accessKey;

const newTab = 'target="_blank" rel="noopener"';

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(r.name)}, SDET</title>
<meta name="description" content="${esc(r.name)}, ${esc(r.role)} in ${esc(r.location)}. A resume that checks itself.">
${share}<link rel="icon" id="icon" href="icon-qa.svg" type="image/svg+xml">
<link rel="preload" href="fonts/barlow-condensed-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
<script src="errors.js"></script>
<script>try { if (localStorage.theme === 'dark') document.documentElement.dataset.theme = 'dark'; } catch {}</script>
</head>
<body>
<header class="side">
  <button class="theme js" id="theme" type="button" aria-pressed="false" aria-label="Dark mode" title="Dark mode"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="moon" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/><g class="sun"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></g></svg></button>
  <div>
    <h1>${esc(r.name)}</h1>
    <p class="role">${esc(r.role)}</p>
    <p class="tagline">${esc(r.tagline)}</p>
    <p id="side-bugs" hidden></p>
  </div>
  <p class="contact" id="contact">
    <span>${esc(r.location)}</span>
    <span class="mail"><a data-spot id="email" href="mailto:${esc(r.email)}">${esc(r.email)}</a><button class="copy js" id="copy-email" type="button" aria-label="Copy my email address" title="Copy"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.500H6A2.500 2.500 0 0 0 3.500 6v7A2.500 2.500 0 0 0 6 15.500h2.500"/></svg></button><span class="copied" id="copied" role="status"></span></span>
    <a data-spot id="linkedin" href="${esc(r.linkedin)}" ${newTab}>LinkedIn</a>${r.repo ? `\n    <a href="${esc(r.repo)}" ${newTab}>Source and tests</a>` : ''}
  </p>
  <p><a data-spot class="btn solid" id="pdf" href="${esc(r.pdf)}" download>Download resume (PDF)</a></p>
  <p class="credit">Built with Claude, an AI assistant. Tested by me, because someone had to. <span class="privacy">Visits are counted without cookies or names.</span></p>
</header>
<nav class="js" aria-label="Sections"><div class="tabs" role="tablist">
  ${[['about', 'About'], ['work', 'Work'], ['projects', 'Projects'], ['skills', 'Skills'], ['tests', 'Tests'], ...(npx ? [['ask', 'Ask AI']] : [])].map(([id, label]) => `<button role="tab" type="button" id="tab-${id}" aria-controls="${id}">${label}</button>`).join('\n  ')}
</div></nav>
<main>
<div class="panel" id="about">
  <div class="about-top">
  <section class="part" id="summary"><h2 data-spot>Profile</h2><p data-spot>${rich(intro)}</p><details class="more" open><summary>More about me</summary><p>${rich(more.join(' '))}</p></details></section>
  <section class="part" id="education"><h2 data-spot>Education</h2>
    <div data-spot id="degree"><h3>${esc(r.education.degree)}</h3><p class="dates">${esc(r.education.school)}, ${esc(r.education.years)}</p></div>
  </section>
  </div>
  <dl class="figures">${r.figures.map(([n, label]) => `<div><dt>${esc(label)}</dt><dd>${esc(n)}</dd></div>`).join('')}</dl>
  <section class="choices js" aria-labelledby="choices-title"><h2 id="choices-title">Try it yourself</h2>
    <ul>
      <li><h3>Watch this page get tested</h3><p>Real checks on my resume, live.</p><button class="btn" id="run" type="button">Run the tests</button></li>
      ${scoreKey ? '<li><h3>Report a bug in Nitin</h3><p>The fun way to contact me.</p><button class="btn" id="go-report" type="button">Report a bug</button></li>' : ''}
      <li><h3>Stop the release</h3><p>Find ${bugs.length} bugs in 60 seconds.</p><button class="btn solid" id="hunt" type="button">Play the game</button></li>
    </ul>
  </section>
</div>
<div class="panel" id="work"><section class="part" id="experience"><h2 data-spot>Experience</h2>
  <p class="tip">Click a line to read more.</p>
  <div class="tabs jobs js" role="tablist" aria-label="Employers">${r.jobs.map((j, i) => `<button role="tab" type="button" id="tab-job-${i}" aria-controls="job-${i}">${esc(j.company)}</button>`).join('')}</div>
  ${r.jobs.map((j, i) => `<div class="job" id="job-${i}"><header data-spot><h3>${esc(j.title)}, ${esc(j.company)}</h3><p class="dates">${time(j.start)} – ${time(j.end)}, ${esc(j.place)}</p></header>${accordion(j, `job-${i}`)}</div>`).join('\n  ')}
</section></div>
<div class="panel" id="projects"><section class="part"><h2 data-spot>Projects</h2>
  <p class="tip js">Click a technology to see where else I used it.</p>
  <div class="projects">${r.projects.map(p => `<article class="project" data-spot><h3>${esc(p.name)}</h3><p class="stack">${p.stack.split(', ').map(t => `<button type="button" title="See where I used it">${esc(t)}</button>`).join(' ')}</p><div class="proof"><p class="figure"><b>${esc(p.figure[0])}</b> ${esc(p.figure[1])}</p>${list(p.points)}</div></article>`).join('\n  ')}</div>
</section></div>
<div class="panel" id="skills"><section class="part"><h2 data-spot>Skills</h2>
  <form class="js" id="search-form" role="search">
    <label for="term">Click a skill to see where I used it, or search</label>
    <input id="term" type="search" maxlength="60" autocomplete="off" placeholder="For example, Playwright"><button class="btn" id="all-skills" type="button" hidden>Show all skills</button>
  </form>
  <p id="found" role="status"></p>
  <ul id="results"></ul>
  <dl id="skill-list">${Object.entries(r.skills).map(([k, v]) => `<div data-spot><dt>${esc(k)}</dt><dd>${v.split(', ').map(skill).join(' ')}</dd></div>`).join('')}</dl>
</section></div>
<div class="panel js" id="tests">
  <div class="tests-intro">
    <h2>This page gets tested too</h2>
    <p>I test software for a living, so my resume has to pass tests as well. Press the button, and real checks run on this page in front of you: are my dates right, does the PDF download, is the text easy to read?</p>
  </div>
  <div class="report">
    <button class="btn solid" id="run-here" type="button">Run the tests</button>
    <div class="tag" id="tag" data-state="idle">
      <h2 class="tag-title">Test report</h2>
      <dl>
        <div><dt>Tested</dt><dd>This web page</dd></div>
        <div><dt>Result</dt><dd id="tag-count">Not tested yet</dd></div>
        <div><dt>Date</dt><dd id="tag-date">–</dd></div>
      </dl>
      <p class="stamp" id="stamp" aria-hidden="true"></p>
    </div>
  </div>
  <div>
    <p id="runner-msg" role="status">Ready when you are. Press “Run the tests”.</p>
    <p class="tip">Each line is one check. Click it to see the code behind it.</p>
    <ol id="checks"></ol>
  </div>
</div>
${npx ? `<div class="panel js" id="ask">
  <h2>Ask AI about me</h2>
  <p class="club"><strong>Engineers only beyond this point.</strong> Already have Claude Code and Node.js? You’re my kind of person.</p>
  <p class="lead">Let Claude Code, an AI assistant, read my resume and answer your questions. Not an engineer? <button class="link" id="ask-skip" type="button">Search my skills instead</button>, no setup needed.</p>
  <div class="ask-cols">
    <div>
      <h3>What to do</h3>
      <ol>
        <li>Install <a href="https://claude.com/claude-code" ${newTab}>Claude Code</a> and <a href="https://nodejs.org" ${newTab}>Node.js</a>.</li>
        <li>Paste this in your terminal and press Enter:
          <pre tabindex="0"><code id="command">${esc(npx)}</code></pre><button class="btn" id="copy" type="button">Copy this line</button></li>
        <li>In the same terminal, type <code>claude</code> and press Enter. Claude Code opens.</li>
        <li>Type your question there, for example:<br><strong>“Using nitin-aneja-resume, what has Nitin done with Playwright?”</strong></li>
        <li>If Claude asks for permission, say yes. It only reads my resume.</li>
      </ol>
    </div>
    <div>
      <h3>Do</h3>
      <ul>
        <li>Say “nitin-aneja-resume” in your question.</li>
        <li>Ask for the resume line behind an answer.</li>
      </ul>
      <h3>Don’t</h3>
      <ul>
        <li>Ask about salary or notice period. For those, <a href="mailto:${esc(r.email)}">email me</a>.</li>
        <li>Trust an answer with no resume line behind it.</li>
        <li>Type passwords or private details.</li>
      </ul>
      <h3>To remove it later</h3>
      <pre tabindex="0"><code>claude mcp remove nitin-aneja-resume</code></pre>
    </div>
  </div>
</div>` : ''}
</main>
<div class="huntbar" id="huntbar" hidden>
  <div class="track" id="timetrack"><div id="timebar"></div></div>
  <p id="hunt-msg" role="status"></p>
  <dl class="stats"><div id="clockbox"><dt>Time</dt><dd id="clock"></dd></div><div><dt>Score</dt><dd id="score"></dd></div><div><dt>Fixed</dt><dd id="fixed"></dd></div></dl>
  <p class="actions"><button class="btn" id="catch" type="button"></button><button class="btn" id="exit" type="button">Quit</button></p>
</div>
<footer class="credit foot">Built with Claude, an AI assistant. Tested by me, because someone had to. <span class="privacy">Visits are counted without cookies or names.</span></footer>
${scoreKey ? `<dialog id="report" aria-labelledby="report-title">
  <h2 id="report-title">Report a bug in Nitin</h2>
  <form id="report-form" data-key="${esc(scoreKey)}">
    <fieldset><legend>What did you find?</legend>
      <label><input type="radio" name="bug" value="job" required> Nitin doesn’t work at our company yet</label>
      <label><input type="radio" name="bug" value="skill"> A skill we need is missing</label>
      <label><input type="radio" name="bug" value="fit"> Not the right fit for our company</label>
      <label><input type="radio" name="bug" value="none"> I can’t find anything wrong</label>
      <label><input type="radio" name="bug" value="picky"> Nitin finds too many bugs</label>
      <label><input type="radio" name="bug" value="other"> Something else</label>
    </fieldset>
    <p id="report-reply" role="status"><strong id="report-status"></strong> <span id="report-fix"></span></p>
    <p id="report-box"><label for="report-text" id="report-ask">Tell me more</label><textarea id="report-text" name="message" rows="2" maxlength="1000"></textarea></p>
    <div id="report-more" hidden>
      <div class="pair">
        <p><label for="report-name">Your name</label><input id="report-name" name="name" required maxlength="60" pattern=".*\\S.*" title="Your name, please. Spaces do not count, I checked." autocomplete="name"></p>
        <p><label for="report-company">Company <small>(optional)</small></label><input id="report-company" name="company" maxlength="80" autocomplete="organization"></p>
        <p><label for="report-email">Email <small>(so I can reply)</small></label><input id="report-email" name="email" type="email" maxlength="120" autocomplete="email"></p>
      </div>
      <input type="checkbox" name="botcheck" tabindex="-1" aria-hidden="true" aria-label="Leave this empty" hidden>
      <p class="tip">This lands in my inbox, through a service called Web3Forms.</p>
    </div>
    <p class="actions"><button class="btn solid" id="report-send" type="submit">Send</button><button class="btn" id="report-cancel" type="button">Cancel</button></p>
    <p id="report-msg" role="status"></p>
  </form>
  <div id="report-done" hidden><p><strong>Bug filed.</strong> <span id="report-thanks"></span></p><p class="actions"><button class="btn solid" id="report-close" type="button">Close</button></p></div>
</dialog>` : ''}
<dialog id="code-box" aria-labelledby="code-title">
  <div class="code-body">
  <p class="tip" id="code-count"></p>
  <h2 id="code-title">Test</h2>
  <p class="result" id="code-result"></p>
  <pre tabindex="0"><code id="code-text"></code></pre>
  <p class="actions"><button class="btn" id="code-prev" type="button">Previous</button><button class="btn" id="code-next" type="button">Next</button><button class="btn solid" id="code-close" type="button">Close</button></p>
  </div>
</dialog>
<div class="hint" id="hint" aria-hidden="true" hidden><img src="icon-qa.svg" alt="" width="40" height="40"><p></p></div>
<dialog id="intro" aria-labelledby="intro-title">
  <h2 id="intro-title">Stop the release</h2>
  <p>This page is about to go live with bugs. Click anything that looks wrong. The number on each tab shows how many bugs are left there.</p>
  <dl class="rules"><div><dt>seconds</dt><dd>60</dd></div><div><dt>bugs</dt><dd>${bugs.length}</dd></div><div><dt>per wrong click</dt><dd>−3s</dd></div></dl>
  <p class="actions"><button class="btn solid" id="start" type="button">Start</button><button class="btn" id="start-calm" type="button">Play without a timer</button><button class="btn" id="intro-close" type="button">Not now</button></p>
</dialog>
<dialog id="result" aria-labelledby="result-title">
  <h2 id="result-title">Result</h2>
  <p class="big" id="result-score"></p>
  <p id="result-line"></p>
  <div id="result-more">
  <div id="missed"><h3>Bugs that got past you <small>(click one to see where it was)</small></h3><ul></ul></div>
  <p class="race" id="race"></p>
  <div id="cert-offer" hidden><p><strong>You are now a Certified Bug Hunter.</strong></p><button class="btn" id="cert" type="button">Download my certificate</button></div>
  <p class="actions"><button class="btn solid" id="again" type="button">Play again</button>${scoreKey ? '<button class="btn" id="send" type="button">Send Nitin my score</button>' : ''}<button class="btn" id="done" type="button">Close</button></p>
  </div>
  <form id="cert-form" hidden>
    <label for="cert-name">Name on the certificate</label><input id="cert-name" required maxlength="40" pattern=".*\\S.*" title="A certificate needs a name on it." autocomplete="name">
    <p class="tip">It is made in your browser. Your name is not sent to anyone.</p>
    <p class="actions"><button class="btn solid" type="submit">Download</button><button class="btn" id="cert-back" type="button">Back</button></p>
  </form>${scoreKey ? `
  <form id="send-form" data-key="${esc(scoreKey)}" hidden>
    <label for="send-name">Your name <small>(required. Even bugs get a name)</small></label><input id="send-name" name="name" required maxlength="60" pattern=".*\\S.*" title="Your name, please. Spaces do not count, I checked." autocomplete="name">
    <label for="send-company">Company <small>(optional. Recruiters, this is your moment)</small></label><input id="send-company" name="company" maxlength="80" autocomplete="organization">
    <label for="send-phone">Phone <small>(optional. I only call about bugs. And jobs.)</small></label><input id="send-phone" name="phone" type="tel" maxlength="20" pattern="[0-9+ \\-\\(\\)]{7,20}" title="Numbers only, please. I test forms for a living." autocomplete="tel">
    <input type="checkbox" name="botcheck" tabindex="-1" aria-hidden="true" aria-label="Leave this empty" hidden>
    <p class="tip">This lands in my inbox, through a service called Web3Forms.</p>
    <p class="actions"><button class="btn solid" id="send-now" type="submit">Send</button><button class="btn" id="send-back" type="button">Back</button></p>
    <p id="send-msg" role="status"></p>
  </form>` : ''}
</dialog>
<script type="module" src="app.js"></script>
</body>
</html>
`;

rmSync('dist', { recursive: true, force: true });
cpSync('src', 'dist', { recursive: true });
cpSync('mcp/evidence.mjs', 'dist/evidence.js');
cpSync('resume.json', 'dist/resume.json');
writeFileSync('dist/index.html', html);
console.log('Built dist/');
