/* Counts visits and a few clicks with GoatCounter: no cookies, no names. Only the published site is counted, never a copy on a laptop. */
const site = 'nitin7007.github.io';
const counter = 'https://nitin-aneja.goatcounter.com/count';

const clicks = {
  '#pdf': 'Downloaded the resume',
  '#email': 'Clicked the email address',
  '#copy-email': 'Copied the email address',
  '#linkedin': 'Opened LinkedIn',
  '.contact a[href*="github.com"]': 'Opened the source code',
  '#run, #run-here': 'Ran the tests',
  '#start, #start-calm, #again': 'Started the game',
  '#go-report': 'Opened the bug report',
  '#theme': 'Switched light or dark',
  '#copy': 'Copied the Ask AI command',
  '.stack button': 'Clicked a project technology',
  '.chip': 'Clicked a skill',
};

if (location.hostname === site) {
  const script = document.createElement('script');
  script.dataset.goatcounter = counter;
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  document.head.append(script);

  addEventListener('click', e => {
    if (!e.isTrusted) return;
    const tab = e.target.closest('nav [role=tab]');
    const what = tab ? `Opened ${tab.textContent}` : Object.entries(clicks).find(([where]) => e.target.closest(where))?.[1];
    // If an ad blocker stopped the counter, there is nothing to call.
    if (what) window.goatcounter?.count?.({ path: what, title: what, event: true });
  }, true);
}
