import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { bugs } from '../src/bugs.js';

const resume = JSON.parse(readFileSync('resume.json', 'utf8'));
const about = JSON.parse(readFileSync('src/skills.json', 'utf8'));
const failing = page => page.locator('#checks li[data-state=fail] button span:first-child');
const published = Boolean(process.env.GITHUB_REPOSITORY);

const tabs = ['about', 'work', 'projects', 'skills', 'tests', ...(published ? ['ask'] : [])];
const visit = async (page, ids) => { for (const id of ids) await page.locator(`#tab-${id}`).click(); };

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
});

test('shows every line of the resume', async ({ page }) => {
  const main = page.locator('main');
  const lines = [resume.summary, ...resume.jobs.flatMap(j => j.points), ...resume.projects.flatMap(p => p.points), ...Object.values(resume.skills).flatMap(v => v.split(', '))].flatMap(l => l.split(/(?<=\.) (?=[A-Z])/));
  for (const line of lines) await expect(main).toContainText(line.replaceAll('**', ''));
});

test('keeps the phone number off the page', async ({ page }) => {
  expect(await page.content()).not.toMatch(/\+91|\d{10}/);
});

test('is a complete resume without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Experience', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /Download resume/ })).toBeVisible();
  await expect(page.locator('#run')).toBeHidden();
  await context.close();
});

test('passes its own checks', async ({ page }) => {
  await page.locator('#run').click();
  await expect(page.locator('#stamp')).toHaveText('Passed');
  await expect(failing(page)).toHaveCount(0);
  await expect(page.locator('#checks li[data-state=expected]')).toHaveCount(1);
});

test('each bug is caught by its own check and no other', async ({ page }) => {
  const results = await page.evaluate(async () => {
    const { bugs } = await import('/bugs.js');
    const { checks } = await import('/checks.js');
    const out = [];
    for (const bug of bugs) {
      const repair = bug.plant();
      const caught = [];
      for (const c of checks) if (!c.fails) await (async () => c.run())().catch(() => caught.push(c.name));
      repair();
      out.push(caught);
    }
    return out;
  });
  expect(results).toEqual(bugs.map(b => [b.check]));
});

const play = async (page, button = 'Start') => {
  await page.getByRole('button', { name: 'Play the game' }).click();
  await page.getByRole('button', { name: button, exact: true }).click();
};
const fix = async (page, bug) => {
  await visit(page, bug.tabs);
  await page.locator(bug.spot).click({ position: { x: 4, y: 4 } });
};

test('the game can be won, and leaves the page as it was', async ({ page }) => {
  const before = await page.locator('.part, .side').allTextContents();
  await play(page);
  for (const bug of bugs) await fix(page, bug);
  await expect(page.locator('#result-title')).toHaveText('Release saved!');
  await expect(page.locator('#race')).toContainText('found all 8 in');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(await page.locator('.part, .side').allTextContents()).toEqual(before);
  await expect(page.locator('.bug-faint, .bug-wide, .bug-tiny, .caught, [data-bugs]')).toHaveCount(0);
  await page.locator('#run').click();
  await expect(page.locator('#stamp')).toHaveText('Passed');
});

test('the game ends when time runs out, and lists what was missed', async ({ page }) => {
  await page.clock.install();
  await play(page);
  await fix(page, bugs[1]);
  await page.clock.runFor(61_000);
  await expect(page.locator('#result-title')).toHaveText('The bugs went live!');
  await expect(page.locator('#missed li')).toHaveCount(7);
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.locator('#fixed')).toHaveText('0 of 8');
});

test('a wrong click costs time', async ({ page }) => {
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  await play(page);
  await expect(page.locator('#clock')).toHaveText('60s');
  await visit(page, ['projects']);
  await page.locator('#projects h2').click();
  await expect(page.locator('#clock')).toHaveText('57s');
});

test('every bug is there from the start, and the numbers show where', async ({ page }) => {
  const counts = () => page.evaluate(() => ({ side: document.querySelector('#side-bugs').textContent,
    ...Object.fromEntries([...document.querySelectorAll('[data-bugs]')].map(t => [t.id, t.dataset.bugs])) }));
  await play(page, 'Play without a timer');
  expect(await counts()).toEqual({ side: '2 bugs in this part', 'tab-about': '2', 'tab-work': '2', 'tab-projects': '1',
    'tab-skills': '1', 'tab-job-0': '1', 'tab-job-1': '1' });
  const at = spot => bugs.find(b => b.spot === spot);
  await fix(page, at('#degree'));
  await expect(page.locator('#hunt-msg')).toHaveText('Got it! +100. 1 more in About.');
  await fix(page, at('#summary > p'));
  await expect(page.locator('#hunt-msg')).toContainText('All clean here. Now try');
  await expect(page.locator('#tab-about')).not.toHaveAttribute('data-bugs');
  await page.locator('#exit').click();
  await expect(page.locator('[data-bugs]')).toHaveCount(0);
  await expect(page.locator('#side-bugs')).toBeHidden();
});

test('the tests power-up outlines every open bug', async ({ page }) => {
  await play(page, 'Play without a timer');
  await expect(page.locator('#clock')).toBeHidden();
  await page.getByRole('button', { name: 'Use my tests' }).click();
  await expect(page.locator('.caught')).toHaveCount(8);
  await fix(page, bugs[0]);
  await expect(page.locator('#score')).toHaveText('50');
});

test('the game works with a keyboard, and quitting repairs the page', async ({ page }) => {
  await page.locator('#hunt').press('Enter');
  await page.locator('#start-calm').press('Enter');
  await page.locator('#email').press('Enter');
  await expect(page.locator('#fixed')).toHaveText('1 of 8');
  await page.locator('#exit').press('Enter');
  await page.locator('#run').click();
  await expect(page.locator('#stamp')).toHaveText('Passed');
});

test('outside links open in a new tab', async ({ page }) => {
  for (const link of await page.locator('a[href^=http]').all()) {
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener');
  }
});

test('explains the AI setup only when there is a link to install from', async ({ page }) => {
  await expect(page.locator('#tab-ask')).toHaveCount(published ? 1 : 0);
  if (published) await expect(page.locator('#command')).toHaveText(`claude mcp add --scope user nitin-aneja-resume -- npx -y github:${process.env.GITHUB_REPOSITORY}`);
});

test('has no accessibility violations', async ({ page }) => {
  await page.locator('#run').click();
  await expect(page.locator('#stamp')).toHaveText('Passed');
  for (const tab of tabs) {
    await visit(page, [tab]);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(v => `${tab} ${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
  }
  const audit = async () => (await new AxeBuilder({ page }).analyze()).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`);
  await visit(page, ['about']);
  await page.locator('#hunt').click();
  expect(await audit()).toEqual([]);
  await page.locator('#start').click();
  await fix(page, bugs[0]);
  for (const bug of bugs.slice(1)) await fix(page, bug);
  await expect(page.locator('#result')).toBeVisible();
  expect(await audit()).toEqual([]);
});

test('fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 700 });
  for (const tab of tabs) {
    await visit(page, [tab]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), tab).toBeLessThanOrEqual(340);
  }
});

test('finds a skill, and admits when there is none', async ({ page }) => {
  await visit(page, ['skills']);
  await page.getByLabel(/Click a skill/).fill('jenkins');
  await expect(page.locator('#results')).toContainText('QA Engineer, Capgemini');
  await page.getByLabel(/Click a skill/).fill('Kubernetes');
  await expect(page.locator('#found')).toContainText('“Kubernetes” is not in my resume');
  await expect(page.locator('#results li')).toHaveCount(0);
});

test('searches for markup as plain text', async ({ page }) => {
  await visit(page, ['skills']);
  await page.getByLabel(/Click a skill/).fill('<img src=x>');
  await expect(page.locator('#found')).toContainText('<img src=x>');
  await expect(page.locator('#found img')).toHaveCount(0);
});

test('needs no scrolling on a laptop', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones scroll');
  for (const [width, height] of [[1440, 740], [1280, 720], [1366, 650]]) {
  await page.setViewportSize({ width, height });
  for (const path of [['about'], ['work', 'job-0'], ['work', 'job-1'], ['projects'], ['skills'], ['tests'], ...(published ? [['ask']] : [])]) {
    await visit(page, path);
    const extra = await page.evaluate(() => [document.documentElement, document.querySelector('.side'), document.querySelector('.panel:not([hidden])')].map(e => e.scrollHeight - e.clientHeight));
    expect(extra, `${width}x${height} ${path.join(' ')}`).toEqual([0, 0, 0]);
  }
  }
});

test('opens the tab named in the link, and moves with arrow keys', async ({ page }) => {
  await page.goto('/#projects');
  await page.reload();
  await expect(page.locator('#projects')).toBeVisible();
  await page.locator('#tab-projects').press('ArrowRight');
  await expect(page.locator('#skills')).toBeVisible();
  await expect(page.locator('#projects')).toBeHidden();
});

test('tests explain themselves, run only when asked, and pass the second time too', async ({ page }) => {
  await visit(page, ['tests']);
  await expect(page.locator('.tests-intro')).toContainText('real checks run on this page in front of you');
  await expect(page.locator('#run-here'), 'the button is on the first screen').toBeInViewport({ ratio: 1 });
  await expect(page.locator('#checks .result', { hasText: 'Not run yet' })).toHaveCount(14);
  for (const time of [1, 2]) {
    await page.locator('#run-here').click();
    await expect(page.locator('#runner-msg'), `run ${time}`).toContainText('All 13 tests passed');
    await expect(failing(page)).toHaveCount(0);
  }
});

test('names the test that fails', async ({ page }) => {
  await page.route('**/*.pdf', route => route.fulfill({ status: 404 }));
  await page.locator('#run').click();
  await expect(page.locator('#stamp')).toHaveText('Rejected');
  await expect(failing(page)).toHaveText(['The PDF download works']);
});

test('shows my experience on the first phone screen', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Laptops show everything at once');
  const top = await page.locator('nav').evaluate(e => e.getBoundingClientRect().top);
  expect(top).toBeLessThan(page.viewportSize().height / 2);
});

test('job lines open one at a time', async ({ page }) => {
  await visit(page, ['work']);
  const open = page.locator('#job-0 details[open]');
  await expect(open).toHaveCount(1);
  await page.getByText('50+ defects found', { exact: true }).click();
  await expect(open).toHaveCount(1);
  await expect(open).toContainText('traced causes in Rails and React code');
});

test('every skill can be clicked, and shows real work', async ({ page }) => {
  await visit(page, ['skills']);
  const names = Object.values(resume.skills).flatMap(v => v.split(', '));
  const chips = page.locator('#skill-list .chip');
  await expect(chips).toHaveText(names);
  const related = [];
  for (let i = 0; i < names.length; i++) {
    await chips.nth(i).click();
    await expect(page.locator('#term')).toHaveValue(names[i]);
    await expect(page.locator('#found')).toContainText(`${names[i]}: ${about[names[i]].meaning}.`);
    expect(await page.locator('#results li').count(), names[i]).toBeGreaterThan(0);
    await expect(page.locator('#results .dates', { hasText: /^Skills/ })).toHaveCount(0);
    if ((await page.locator('#found').textContent()).includes('My closest work')) related.push(names[i]);
    await page.getByRole('button', { name: 'Show all skills' }).click();
  }
  expect(related).toEqual(names.filter(n => about[n].closest));
  // Typing a skill gives the same answer as clicking it, in any case.
  await page.locator('#term').fill('ruby on rails');
  await expect(page.locator('#found')).toContainText('Ruby on Rails: a framework');
  await expect(page.locator('#results li').first()).toBeVisible();
});

test('sends people without Claude Code to the skill search', async ({ page }) => {
  test.skip(!published, 'The Ask AI tab needs a repo link');
  await visit(page, ['ask']);
  await page.getByRole('button', { name: 'Search my skills instead' }).click();
  await expect(page.getByLabel(/Click a skill/)).toBeFocused();
});

test('the full profile is open, and can be collapsed', async ({ page }) => {
  const rest = page.locator('.more p');
  await expect(rest).toBeVisible();
  await page.getByText('More about me').click();
  await expect(rest).toBeHidden();
  await page.getByText('More about me').click();
  await expect(rest).toBeVisible();
});

test('the tab title calls visitors back, and returns to normal', async ({ page }) => {
  const look = away => page.evaluate(hidden => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, away);
  const leaveAndReturn = async message => {
    await look(true);
    await expect(page).toHaveTitle(message);
    await look(false);
    await expect(page).toHaveTitle('Nitin Aneja, SDET');
  };
  await leaveAndReturn('My resume misses you!');
  await play(page, 'Play without a timer');
  await leaveAndReturn('Bugs are escaping!');
  await page.locator('#exit').click();
});

test('says what kind of tester I am, right under my name', async ({ page }) => {
  await expect(page.locator('.side .tagline')).toHaveText(resume.tagline);
  await expect(page.locator('.side .tagline')).toBeInViewport();
});

test('the result fits on a laptop, even when most bugs got past the player', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'Phones scroll');
  await page.setViewportSize({ width: 1440, height: 740 });
  await play(page);
  for (let i = 0; i < 8 && !await page.locator('#result').isVisible(); i += 1) {
    await page.evaluate(() => document.querySelector('#catch').click());
    await page.waitForTimeout(150);
  }
  await expect(page.locator('#missed li')).toHaveCount(8);
  expect(await page.locator('#result').evaluate(d => d.scrollHeight - d.clientHeight)).toBeLessThanOrEqual(0);
});

const finishCalmGame = async page => {
  await play(page, 'Play without a timer');
  for (let round = 0; round < 20 && !await page.locator('#result').isVisible(); round += 1) {
    await page.locator('#catch').click();
    await page.evaluate(() => document.querySelector('.caught')?.click());
  }
  return Number((await page.locator('#result-score').textContent()).match(/\d+/)[0]);
};

test('a player can send me the score, and hears if it fails', async ({ page }) => {
  // Never sends a real message: every call to the service is answered here.
  const sent = [];
  let works = false;
  await page.route('https://api.web3forms.com/**', route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: works ? 200 : 500, json: { success: works } });
  });
  const points = await finishCalmGame(page);
  const key = await page.locator('#send-form').getAttribute('data-key', { timeout: 500 }).catch(() => null);
  if (!key) return expect(page.getByRole('button', { name: 'Send Nitin my score' })).toHaveCount(0);
  test.skip(key === 'preview', 'The preview build sends nothing');

  await page.getByRole('button', { name: 'Send Nitin my score' }).click();
  expect((await new AxeBuilder({ page }).include('#result').analyze()).violations).toEqual([]);
  if (page.viewportSize().width > 600) {
    await page.setViewportSize({ width: 1440, height: 740 });
    expect(await page.locator('#result').evaluate(d => d.scrollHeight - d.clientHeight)).toBeLessThanOrEqual(0);
  }
  const send = page.getByRole('button', { name: 'Send', exact: true });
  await send.click();
  expect(sent, 'a name is required').toHaveLength(0);
  await page.locator('#send-form').getByLabel('Your name').fill('   ');
  await send.click();
  expect(sent, 'spaces are not a name').toHaveLength(0);
  await page.locator('#send-form').getByLabel('Your name').fill(' Test Player ');
  await page.locator('#send-form').getByLabel('Phone').fill('not a number');
  await send.click();
  expect(sent, 'the phone must look like one').toHaveLength(0);
  await page.locator('#send-form').getByLabel('Company').fill('Stark Industries');
  await page.locator('#send-form').getByLabel('Phone').fill('+00 (000) 000-0000');
  await send.click();
  await expect(page.locator('#send-msg')).toHaveText(/did not send.*try again/);
  await expect(page.locator('#send-form').getByLabel('Your name')).toHaveValue(' Test Player ');
  works = true;
  await send.click();
  await expect(page.locator('#send')).toHaveText('Sent. Test passed!');
  await expect(page.locator('#send')).toBeDisabled();
  expect(sent[1]).toEqual({ access_key: key, subject: `Resume game: Test Player (Stark Industries) scored ${points}`, name: 'Test Player', company: 'Stark Industries',
    phone: '+00 (000) 000-0000', points, bugs_fixed: '8 of 8', timer: 'Off', botcheck: false });
});

test('every missed bug takes the player to its spot, and back to the result', async ({ page }) => {
  await play(page);
  for (let i = 0; i < 9 && !await page.locator('#result').isVisible(); i += 1) {
    await page.evaluate(() => document.querySelector('#catch').click());
    await page.waitForTimeout(150);
  }
  for (const bug of bugs) {
    await page.locator('#missed').getByRole('button', { name: bug.title }).click();
    await expect(page.locator('#result')).toBeHidden();
    await expect(page.locator(bug.spot)).toHaveClass(/spotted/);
    await expect(page.locator(bug.spot)).toBeInViewport();
    await expect(page.locator('.was-here p')).toHaveText(bug.was);
    await expect(page.locator('.was-here')).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Back to my result' }).click();
    await expect(page.locator('#result')).toBeVisible();
    await expect(page.locator('.was-here, .spotted')).toHaveCount(0);
  }
  await page.locator('#missed').getByRole('button', { name: bugs[0].title }).click();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.locator('#tab-work').click();
  await expect(page.locator('.was-here, .spotted')).toHaveCount(0);
  await expect(page.locator('#work')).toBeVisible();
});

test('a stuck player gets a clue, and then a wiggle', async ({ page }) => {
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  await play(page);
  await page.clock.runFor(7_000);
  await expect(page.locator('#hunt-msg')).not.toContainText('Hint');
  await page.clock.runFor(1_200);
  const clued = bugs.find(b => b.tabs[0] === 'about');
  await expect(page.locator('#hunt-msg')).toHaveText(`Hint: ${clued.hint}`);
  await expect(page.locator('#hint')).toHaveText(clued.hint);
  await expect(page.locator('#hint')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.nudge')).toHaveCount(0);
  await page.clock.runFor(8_000);
  await expect(page.locator(clued.spot)).toHaveClass(/nudge/);
  await fix(page, clued);
  await expect(page.locator('#score'), 'hints are free').toHaveText('100');
  await expect(page.locator('#hint')).toBeHidden();
  await expect(page.locator('.nudge')).toHaveCount(0);
  // The clue follows the player to another tab.
  await visit(page, ['work']);
  await page.clock.runFor(8_200);
  await expect(page.locator('#hunt-msg')).toHaveText(`Hint: ${bugs.find(b => b.tabs[1] === 'job-0').hint}`);
});

test('the full profile stays open during the game', async ({ page }) => {
  const more = page.locator('.more');
  await page.getByText('More about me').click();
  await expect(more).not.toHaveAttribute('open');
  await play(page, 'Play without a timer');
  await expect(more).toHaveAttribute('open');
  await page.getByText('More about me').click();
  await expect(more).toHaveAttribute('open');
  await page.locator('#exit').click();
  await expect(more).toHaveAttribute('open');
  await page.getByText('More about me').click();
  await expect(more).not.toHaveAttribute('open');
});

test('only a full win earns a certificate, with the name on it', async ({ page }) => {
  await play(page);
  for (let i = 0; i < 9 && !await page.locator('#result').isVisible(); i += 1) {
    await page.evaluate(() => document.querySelector('#catch').click());
    await page.waitForTimeout(150);
  }
  await expect(page.locator('#cert-offer')).toBeHidden();
  await page.locator('#done').click();

  await finishCalmGame(page);
  const outside = [];
  page.on('request', q => { if (/^https?:/.test(q.url()) && !q.url().startsWith(new URL(page.url()).origin)) outside.push(q.url()); });
  await page.getByRole('button', { name: 'Download my certificate' }).click();
  expect((await new AxeBuilder({ page }).include('#result').analyze()).violations).toEqual([]);
  const files = [];
  page.on('download', d => files.push(d));
  const save = page.getByRole('button', { name: 'Download', exact: true });
  await page.getByLabel('Name on the certificate').fill('  ');
  await save.click();
  expect(files, 'a name is required').toHaveLength(0);
  await page.getByLabel('Name on the certificate').fill('Test Player');
  const [file] = await Promise.all([page.waitForEvent('download'), save.click()]);
  expect(file.suggestedFilename()).toBe('certified-bug-hunter.png');
  const png = readFileSync(await file.path());
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1600, 1130]);
  expect(outside, 'the name is not sent anywhere').toEqual([]);
  await expect(page.locator('#cert-offer')).toBeVisible();
  // The winning result still fits on a laptop.
  if (page.viewportSize().width > 600) {
    await page.setViewportSize({ width: 1440, height: 740 });
    expect(await page.locator('#result').evaluate(d => d.scrollHeight - d.clientHeight)).toBeLessThanOrEqual(0);
  }
});

test('a test opens its code in one pop-up, with a way to the next', async ({ page }) => {
  await visit(page, ['tests']);
  await page.locator('#run-here').click();
  await expect(page.locator('#stamp')).toHaveText('Passed');
  const box = page.locator('#code-box');
  const names = await page.locator('#checks button span:first-child').allTextContents();
  await page.locator('#checks button').nth(1).click();
  await expect(box).toBeVisible();
  await expect(page.locator('#code-count')).toHaveText(`Test 2 of ${names.length}`);
  await expect(page.locator('#code-result')).toContainText('Passed');
  for (const name of [...names.slice(2), ...names.slice(0, 2)]) {
    await page.locator('#code-next').click();
    await expect(page.locator('#code-title')).toHaveText(name);
    await expect(page.locator('#code-text')).not.toBeEmpty();
    await expect(page.locator('#code-next')).toBeInViewport({ ratio: 1 });
  }
  await page.locator('#code-prev').click();
  await expect(page.locator('#code-title')).toHaveText(names[0]);
  expect((await new AxeBuilder({ page }).include('#code-box').analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await expect(page.locator('#checks button').first()).toBeFocused();
  await page.locator('#checks button').nth(3).click();
  await page.mouse.click(3, 3);
  await expect(box, 'a click outside closes it').toBeHidden();
});

test('a bug in Nitin can be reported, and lands in my inbox', async ({ page }) => {
  // Never sends a real message: every call to the service is answered here.
  const sent = [];
  let works = false;
  await page.route('https://api.web3forms.com/**', route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: works ? 200 : 500, json: { success: works } });
  });
  const open = page.getByRole('button', { name: 'Report a bug', exact: true });
  const key = await page.locator('#report-form').getAttribute('data-key', { timeout: 500 }).catch(() => null);
  if (!key) return expect(open).toHaveCount(0);
  test.skip(key === 'preview', 'The preview build sends nothing');
  const box = page.locator('#report');
  const send = box.getByRole('button', { name: 'Send', exact: true });

  await open.click();
  await expect(box.getByLabel('Your name')).toBeHidden();
  await expect(box.getByLabel('Tell me more')).toBeVisible();
  await send.click();
  expect(sent, 'a bug must be picked').toHaveLength(0);
  for (const [bug, reply] of [['I can’t find anything wrong', 'Cannot reproduce Try again in an interview.'], ['Nitin finds too many bugs', 'Closed: works as designed This is a feature. Some teams even pay for it.'],
    ['Not the right fit for our company', 'Needs more information What would make it a fit? Honest feedback is welcome.'], ['A skill we need is missing', 'Feature request Tell me which one, and it goes on my learning list.'],
    ['Something else', 'Status: Open Assigned to Nitin.'], ['Nitin doesn’t work at our company yet', 'Severity: Critical Suggested fix: schedule an interview.']]) {
    await box.getByLabel(bug).check();
    await expect(page.locator('#report-reply')).toHaveText(reply);
  }
  expect((await new AxeBuilder({ page }).include('#report').analyze()).violations).toEqual([]);
  if (page.viewportSize().width > 600) {
    await page.setViewportSize({ width: 1440, height: 740 });
    expect(await box.evaluate(d => d.scrollHeight - d.clientHeight), 'fits without scrolling').toBeLessThanOrEqual(0);
  }
  await box.getByLabel('Your name').fill('   ');
  await send.click();
  expect(sent, 'spaces are not a name').toHaveLength(0);
  await box.getByLabel('Your name').fill(' Test Recruiter ');
  await box.getByLabel('Email').fill('not an email');
  await send.click();
  expect(sent, 'the email must look like one').toHaveLength(0);
  await box.getByLabel('Email').fill('recruiter@example.com');
  await box.getByLabel(/^Company/).fill('Acme');
  await send.click();
  await expect(page.locator('#report-msg')).toHaveText(/did not send.*try again/);
  await expect(box.getByLabel(/^Company/)).toHaveValue('Acme');
  works = true;
  await send.click();
  await expect(page.locator('#report-done')).toContainText('Bug filed. It is in my inbox.');
  expect(sent[1]).toEqual({ access_key: key, subject: 'Resume bug: Nitin doesn’t work at Acme yet', name: 'Test Recruiter', company: 'Acme', email: 'recruiter@example.com',
    bug: 'Nitin doesn’t work at our company yet', about_the_job: 'Not given', botcheck: false });
  await box.getByRole('button', { name: 'Close' }).click();

  // A second report starts clean, and "Something else" needs a message.
  await open.click();
  await expect(page.locator('#report-reply')).toBeHidden();
  await box.getByLabel('Something else').check();
  await box.getByLabel('Your name').fill('Asha');
  await send.click();
  expect(sent, 'something else needs a message').toHaveLength(2);
  await box.getByLabel('Describe the bug').fill('  ');
  await send.click();
  expect(sent, 'spaces are not a message').toHaveLength(2);
  await box.getByLabel('Describe the bug').fill('Too modest');
  await send.click();
  await expect(page.locator('#report-done')).toBeVisible();
  expect(sent[2]).toMatchObject({ subject: 'Resume bug from Asha: Something else', message: 'Too modest', company: 'Not given' });
  expect(sent[2]).not.toHaveProperty('email');
  await box.getByRole('button', { name: 'Close' }).click();

  // A missing skill is named in the subject and on its own line.
  await open.click();
  await box.getByLabel('A skill we need is missing').check();
  await box.getByLabel('Which skill?').fill('Cypress\nand Appium');
  await box.getByLabel('Your name').fill('Asha');
  await box.getByLabel(/^Company/).fill('Acme');
  await send.click();
  await expect(page.locator('#report-done')).toBeVisible();
  expect(sent[3]).toMatchObject({ subject: 'Resume bug: Asha (Acme) needs this skill: Cypress and Appium', bug: 'A skill we need is missing', skill_needed: 'Cypress\nand Appium' });
  expect(sent[3]).not.toHaveProperty('message');
});

test('the bug report knows which skills are not really missing', async ({ page }) => {
  const open = page.getByRole('button', { name: 'Report a bug', exact: true });
  if (!await open.count()) return;
  await open.click();
  const box = page.locator('#report');
  const reply = page.locator('#report-reply');
  // Typing first is fine: it counts as "Something else".
  await box.getByLabel('Tell me more').fill('Hello');
  await expect(box.getByLabel('Something else')).toBeChecked();
  await expect(box.getByLabel('Describe the bug')).toHaveValue('Hello');
  await box.getByLabel('A skill we need is missing').check();
  const skill = box.getByLabel('Which skill?');
  await skill.fill('Kubernetes');
  await expect(reply).toContainText('Feature request');
  await skill.fill('javascript');
  await expect(reply).toHaveText('Duplicate: already on my resume JavaScript. Look in the Skills tab.');
  await skill.fill('Kubernetes, playwright and Selenium');
  await expect(reply).toContainText('Duplicate: already on my resume');
  await expect(reply).toContainText('Playwright');
  await skill.fill('');
  await expect(reply).toContainText('Feature request');
  // On a phone, every field gets the full width.
  if (page.viewportSize().width < 600) {
    for (const label of ['Your name', /^Company/, /^Email/]) expect((await box.getByLabel(label).boundingBox()).width).toBeGreaterThan(250);
  }
});

test('says who built it and who tested it', async ({ page }) => {
  await expect(page.locator('.credit:visible')).toHaveText('Built with Claude, an AI assistant. Tested by me, because someone had to. Visits are counted without cookies or names.');
});

test('a shared link shows a picture, my name and my role', async ({ page }) => {
  const tag = key => page.locator(`meta[property="og:${key}"]`);
  if (!published) return expect(page.locator('meta[property^="og:"]')).toHaveCount(0);
  await expect(tag('title')).toHaveAttribute('content', `${resume.name}, ${resume.role}`);
  await expect(tag('description')).toHaveAttribute('content', `This resume tests itself. Can you find its ${bugs.length} bugs?`);
  const [owner, repo] = process.env.GITHUB_REPOSITORY.split('/');
  await expect(tag('image')).toHaveAttribute('content', `https://${owner.toLowerCase()}.github.io/${repo}/preview.png`);
  const picture = await page.request.get('preview.png');
  expect(picture.headers()['content-type']).toBe('image/png');
  const bytes = await picture.body();
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
});

test('the resume downloads under the right name', async ({ page }) => {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#pdf').click()]);
  expect(download.suggestedFilename()).toBe('Nitin_Aneja_SDET_Resume.pdf');
});

test('dark mode is readable, and is remembered', async ({ page }) => {
  await page.locator('#theme').click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#theme')).toHaveAttribute('aria-pressed', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#run').click();
  await expect(page.locator('#stamp')).toHaveText('Passed');
  const audit = async where => expect((await new AxeBuilder({ page }).analyze()).violations.map(v => `${where} ${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
  for (const tab of tabs) { await visit(page, [tab]); await audit(tab); }
  await visit(page, ['about']);
  await page.locator('#hunt').click();
  await audit('game');
  await page.locator('#intro-close').click();
  if (await page.locator('#go-report').count()) { await page.locator('#go-report').click(); await page.locator('#report [value=skill]').check(); await audit('report'); await page.locator('#report-cancel').click(); }
  await page.locator('#theme').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
});

test('the highlight sits on the open tab', async ({ page }) => {
  await visit(page, ['work', 'job-1']);
  for (const id of ['work', 'job-1']) {
    const off = await page.locator(`#tab-${id}`).evaluate(t => Math.abs(parseFloat(t.parentElement.style.getPropertyValue('--x')) - t.offsetLeft) + Math.abs(parseFloat(t.parentElement.style.getPropertyValue('--w')) - t.offsetWidth));
    expect(off, id).toBeLessThan(2);
  }
});

test('copies the email address', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#copy-email').click();
  await expect(page.locator('#copied')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(resume.email);
  await expect(page.locator('#copied')).toHaveText('');
});

test('every project technology opens proof', async ({ page }) => {
  const all = resume.projects.flatMap((p, i) => p.stack.split(', ').map((t, n) => [i, n, t]));
  for (const [i, n, t] of all) {
    await visit(page, ['projects']);
    await page.locator('.project').nth(i).locator('.stack button').nth(n).click();
    await expect(page.locator('#skills')).toBeVisible();
    await expect(page.locator('#found'), t).toContainText(t);
    expect(await page.locator('#results li').count(), t).toBeGreaterThan(0);
  }
});

/** Shows this copy at the published address, so the visit counter switches on. Nothing reaches the real counter. */
async function publish(page, baseURL, { blocked = false } = {}) {
  const counted = [];
  await page.route('https://nitin7007.github.io/**', async route => {
    const path = new URL(route.request().url()).pathname.replace('/nitin-aneja-resume', '');
    await route.fulfill({ response: await page.request.get(baseURL + path) });
  });
  await page.route('https://gc.zgo.at/count.js', route => blocked ? route.abort() : route.fulfill({ contentType: 'text/javascript', body: 'window.goatcounter = { count: v => fetch("https://nitin-aneja.goatcounter.com/count", { method: "POST", mode: "no-cors", body: v.path }) };' }));
  await page.route('https://nitin-aneja.goatcounter.com/**', route => { counted.push(route.request().postData()); return route.fulfill({ body: '' }); });
  await page.goto('https://nitin7007.github.io/nitin-aneja-resume/');
  if (!blocked) await page.waitForFunction(() => window.goatcounter);
  return counted;
}

test('counts the clicks that matter on the published site', async ({ page, baseURL }) => {
  const counted = await publish(page, baseURL);
  await page.locator('#pdf').click();
  await page.locator('#tab-projects').click();
  await page.locator('.stack button').first().click();
  await page.locator('#tab-about').click();
  await page.locator('#hunt').click();
  await page.locator('#start').click();
  await expect.poll(() => counted).toEqual(['Downloaded the resume', 'Opened Projects', 'Clicked a project technology', 'Opened About', 'Started the game']);
});

test('still passes its checks when an ad blocker stops the counter', async ({ page, baseURL }) => {
  await publish(page, baseURL, { blocked: true });
  await page.locator('#run').click();
  await expect(page.locator('#stamp')).toHaveText('Passed');
  expect(await page.evaluate(() => window.pageErrors)).toEqual([]);
});

test('does not count visits to a copy on a laptop', async ({ page }) => {
  expect(await page.locator('script[data-goatcounter]').count()).toBe(0);
});
