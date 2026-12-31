import { $, calm } from './tabs.js';

const root = document.documentElement;
const button = $('#theme');
const show = () => { button.ariaPressed = root.dataset.theme === 'dark'; };
show();

button.addEventListener('click', () => {
  const flip = () => {
    if (root.dataset.theme) delete root.dataset.theme; else root.dataset.theme = 'dark';
    try { localStorage.theme = root.dataset.theme || 'light'; } catch { /* Private windows: the choice lasts until the page closes. */ }
    show();
  };
  // Older browsers, and people who prefer less motion, get a plain switch.
  if (!document.startViewTransition || calm.matches) return flip();
  const { left, top, width, height } = button.getBoundingClientRect();
  root.style.setProperty('--from', `${left + width / 2}px ${top + height / 2}px`);
  document.startViewTransition(flip);
});
