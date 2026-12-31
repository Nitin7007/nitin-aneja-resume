export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const make = (tag, props = {}, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el; };

/** Moves the highlight behind the open tab. */
function highlight(list) {
  const tab = list.querySelector('[aria-selected=true]');
  if (!tab?.offsetWidth) return;
  list.style.setProperty('--x', `${tab.offsetLeft}px`);
  list.style.setProperty('--w', `${tab.offsetWidth}px`);
}

export function openTab(id) {
  const tab = $(`#tab-${id}`);
  tab.parentElement.classList.toggle('slide', !!tab.parentElement.style.getPropertyValue('--w'));
  for (const t of tab.parentElement.children) {
    const on = t === tab;
    t.ariaSelected = on;
    t.tabIndex = on ? 0 : -1;
    $(`#${t.getAttribute('aria-controls')}`).hidden = !on;
  }
  highlight(tab.parentElement);
}

$$('[role=tablist]').forEach(list => {
  list.addEventListener('click', e => {
    const tab = e.target.closest('[role=tab]');
    if (!tab) return;
    openTab(tab.id.slice(4));
    if (tab.closest('nav')) history.replaceState(null, '', `#${tab.id.slice(4)}`);
  });
  list.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const tabs = [...list.children].filter(t => t.offsetParent);
    const next = tabs[(tabs.indexOf(e.target) + step + tabs.length) % tabs.length];
    next.click();
    next.focus();
  });
});
const watch = new ResizeObserver(all => new Set(all.map(e => e.target.closest('[role=tablist]'))).forEach(highlight));
$$('[role=tablist], [role=tab]').forEach(el => watch.observe(el));
$$('.panel, .job').forEach(p => { p.role = 'tabpanel'; p.setAttribute('aria-labelledby', `tab-${p.id}`); });
openTab('job-0');
openTab($(`nav #tab-${CSS.escape(location.hash.slice(1))}`) ? location.hash.slice(1) : 'about');
