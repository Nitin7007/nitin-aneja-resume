import { $, calm, make } from './tabs.js';

/** A bug walks along the bottom of the page. It comes back, up to three times, until someone squashes it. */
const FIRST_STEPS = 6_000;
const COMES_BACK = 20_000;
let walks = 0;
const busy = () => document.hidden || document.body.classList.contains('hunting') || $('dialog[open]');
const squashed = () => { try { return sessionStorage.getItem('critter'); } catch { return true; } };
const remember = () => { try { sessionStorage.setItem('critter', 'squashed'); } catch { /* private window */ } };

const drawing = `<svg viewBox="0 0 44 32" aria-hidden="true"><g class="legs" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><path d="M13 9 9 2M20 8V1M27 9l4-7M13 23l-4 7M20 24v7M27 23l4 7"/></g><path d="M36 13q4-1 6-5M36 19q4 1 6 5" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/><ellipse cx="19" cy="16" rx="13" ry="8.500" fill="#b3202a"/><path d="M6 16h26" stroke="currentColor" stroke-width="1.500"/><circle cx="33" cy="16" r="5" fill="currentColor"/></svg>`;

function walk() {
  if (calm.matches || squashed()) return;
  if (busy()) return setTimeout(walk, 5_000);
  walks += 1;
  const bug = make('button', { type: 'button', className: 'critter', ariaLabel: 'Squash me! (a cartoon bug)', innerHTML: drawing });
  bug.append(make('span', { className: 'critter-says', textContent: 'Squash me!' }));
  bug.addEventListener('animationend', e => { 
    if (e.target !== bug) return;
    bug.remove();
    if (walks < 3) setTimeout(walk, COMES_BACK);
  });
  bug.addEventListener('click', () => {
    remember();
    const { left } = bug.getBoundingClientRect();
    const note = make('p', { className: 'critter-note', role: 'status', textContent: 'Bug fixed. Found in production, of course.' });
    note.style.left = `${Math.min(left, innerWidth - 340)}px`;
    bug.replaceWith(note);
    setTimeout(() => note.remove(), 4_000);
  });
  document.body.append(bug);
}
setTimeout(walk, FIRST_STEPS);

console.log('%cLooking for bugs in here too?', 'font:700 20px sans-serif;color:#b3202a',
  '\nYou are my kind of person. The tests are in the "Tests" tab, and my email is on the page.\nNitin');
