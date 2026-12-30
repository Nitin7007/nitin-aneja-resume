const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const text = el => el.textContent.trim();

export class CheckError extends Error {
  constructor(expected, received) {
    super(`Expected ${expected}, received ${received}`);
    Object.assign(this, { expected, received });
  }
}
const expect = (pass, expected, received) => { if (!pass) throw new CheckError(expected, received); };

const rgba = c => { const n = c.match(/[\d.]+/g).map(Number); return n.length < 4 ? [...n, 1] : n; };
const luminance = c => {
  const [r, g, b] = c.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
function contrast(el) {
  let box = el;
  while (box && rgba(getComputedStyle(box).backgroundColor)[3] === 0) box = box.parentElement;
  const back = box ? rgba(getComputedStyle(box).backgroundColor) : [255, 255, 255];
  const [hi, lo] = [rgba(getComputedStyle(el).color), back].map(c => luminance(c.slice(0, 3))).sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

/** Runs `look` with every tab open. Nothing is painted meanwhile, so visitors never see it. */
function inEveryTab(look) {
  const panels = $$('.panel, .job');
  const hidden = panels.map(p => p.hidden);
  try {
    panels.forEach(p => { p.hidden = false; });
    look();
  } finally {
    panels.forEach((p, i) => { p.hidden = hidden[i]; });
  }
}

/** `fails: true` marks a check that is supposed to fail. */
export const checks = [
  { name: '“4+ years” matches my job dates', run() {
    const claimed = parseInt($('#summary').textContent.match(/(\d+)\+ years/)[1]);
    const start = $$('.job time:first-child').map(t => t.dateTime).sort()[0];
    const years = (Date.now() - new Date(start)) / (365.25 * 864e5);
    expect(years >= claimed, `at least ${claimed} years since ${start}`, `${years.toFixed(1)} years`);
  } },
  { name: 'Every job ends after it starts', run() {
    for (const job of $$('.job')) {
      const [start, end] = [...job.querySelectorAll('time')].map(t => t.dateTime);
      expect(!end || end > start, `an end date after ${start}`, end);
    }
  } },
  { name: 'The newest job is listed first', run() {
    const starts = $$('.job time:first-child').map(t => t.dateTime);
    expect(starts.join() === [...starts].sort().reverse().join(), 'newest first', starts.join(', '));
  } },
  { name: 'My main skills appear in real work', run() {
    const work = $$('#experience .points p, #projects p, #projects li').map(text).join(' ');
    for (const skill of ['Playwright', 'TypeScript', 'Java', 'Selenium', 'API', 'CI/CD']) {
      expect(new RegExp(`\\b${skill}\\b`).test(work), `${skill} in a job or project`, 'only a claim');
    }
  } },
  { name: 'Headings are spelled correctly', run() {
    const want = 'Profile, Education, Experience, Projects, Skills';
    const got = $$('.part > h2').map(text).join(', ');
    expect(got === want, want, got);
  } },
  { name: 'The email address is correct', run() {
    const link = $('#email');
    expect(link.href === `mailto:${text(link)}`, link.href.replace('mailto:', ''), text(link));
  } },
  { name: 'The PDF download works', async run() {
    const res = await fetch($('#pdf').href);
    const start = (await res.text()).slice(0, 4);
    expect(res.ok && start === '%PDF', 'a PDF file', `status ${res.status}`);
  } },
  { name: 'All text is easy to read', run() {
    for (const el of $$('.side :is(h1, p, a), main :is(h2, h3, p, li, dt, dd)').filter(text)) {
      const ratio = contrast(el);
      expect(ratio >= 4.5, 'contrast of 4.5 or more', `${ratio.toFixed(1)} on “${text(el).slice(0, 28)}”`);
    }
  } },
  { name: 'Headings are in order for screen readers', run() {
    let last = 0;
    for (const h of $$('h1, h2, h3, h4')) {
      const level = +h.tagName[1];
      expect(level <= last + 1, `h${last + 1} or higher`, `h${level} “${text(h)}”`);
      last = level;
    }
  } },
  { name: 'Buttons are big enough to tap', run() {
    inEveryTab(() => {
      for (const b of $$('.btn, [role=tab]').filter(b => b.offsetParent)) {
        expect(b.offsetHeight >= 44, '44 pixels or taller', `${b.offsetHeight} on “${text(b)}”`);
      }
    });
  } },
  { name: 'Nothing runs off the screen', run() {
    inEveryTab(() => {
      for (const { scrollWidth, clientWidth } of [document.documentElement, ...$$('.panel')]) {
        expect(scrollWidth <= clientWidth, `${clientWidth} pixels wide`, `${scrollWidth} pixels`);
      }
    });
  } },
  { name: 'The page loaded in under 3 seconds', run() {
    const ms = Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd);
    expect(ms < 3000, 'under 3000 ms', `${ms} ms`);
  } },
  { name: 'No errors since you arrived', run() {
    expect(window.pageErrors.length === 0, 'no errors', window.pageErrors.join('; '));
  } },
  { name: 'AI-written code needs no testing', fails: true, run() {
    expect(checks.length === 0, 'no tests needed', `${checks.length} tests, just in case`);
  } },
];
