import { $, calm } from './tabs.js';
import { checks } from './checks.js';

const button = $('#suit');
const root = document.documentElement;
const fan = $('#suit-why').textContent;

async function diagnostics() {
  const real = checks.filter(c => !c.fails);
  let passed = 0;
  for (const c of real) { try { await c.run(); passed += 1; } catch { /* counted as not passed */ } }
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return `${hello}. ${passed} of ${real.length} tests passed. ${passed === real.length ? 'The suit is ready.' : 'I would not fly in this.'}`;
}

const say = msg => { $('#suit-msg').textContent = msg; };
const wait = ms => new Promise(done => setTimeout(done, ms));
let busy = false;
let clearing;

async function toggle() {
  if (busy) return;
  busy = true;
  clearTimeout(clearing);
  const on = !root.classList.contains('suit');
  if (!on) {
    say('Powering down…');
    await wait(500);
  }
  const change = () => {
    root.classList.toggle('suit', on);
    button.ariaPressed = on;
    $('#icon').href = on ? 'icon-suit.svg' : 'icon-qa.svg';
    $('#suit-label').textContent = on ? 'Power down' : 'Suit up';
    $('#suit-why').textContent = on ? 'Proof that a tester has a heart. Test passed.' : fan;
    say(on ? 'Powering up…' : 'Suit off. Back to work.');
  };
  if (document.startViewTransition && !calm.matches) {
    // The suit spreads out from the reactor, and shrinks back into it.
    const box = $('.reactor').getBoundingClientRect();
    root.style.setProperty('--x', `${box.x + box.width / 2}px`);
    root.style.setProperty('--y', `${box.y + box.height / 2}px`);
    await document.startViewTransition(change).finished;
  } else change();
  if (on) say(await diagnostics());
  else clearing = setTimeout(say, 2500, '');
  busy = false;
}
button.addEventListener('click', toggle);
