import { $, make } from './tabs.js';

/** A picture for players who find every bug. It is drawn in the browser, and the name goes nowhere. */
const W = 1600, H = 1130;
const RED = '#9e1b1f', INK = '#1d1416', GOLD = '#f2b632', GREY = '#5f5759';
const form = $('#cert-form');
let result = null;

const show = on => {
  form.hidden = !on;
  $('#result-more').hidden = on;
};

/** Call when a game ends. `win` is null unless every bug was found. */
export function offerCertificate(win) {
  result = win;
  form.reset();
  show(false);
  $('#cert-offer').hidden = !win;
}

async function draw(name) {
  const canvas = make('canvas', { width: W, height: H });
  const c = canvas.getContext('2d');
  const bug = Object.assign(new Image(), { src: 'icon-qa.svg' });
  await Promise.all([bug.decode(), ...['700 90px "Barlow Condensed"', '400 40px Barlow', '600 40px Barlow'].map(f => document.fonts.load(f))]);
  const line = (text, y, font, color) => { c.font = font; c.fillStyle = color; c.fillText(text, W / 2, y); };

  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = RED;
  c.lineWidth = 36;
  c.strokeRect(18, 18, W - 36, H - 36);
  c.strokeStyle = GOLD;
  c.lineWidth = 5;
  c.strokeRect(58, 58, W - 116, H - 116);
  c.textAlign = 'center';
  c.drawImage(bug, W / 2 - 65, 105, 130, 130);
  line('Certified Bug Hunter', 365, '700 116px "Barlow Condensed"', INK);
  line('This certifies that', 450, '400 36px Barlow', GREY);

  let size = 130;
  do { size -= 4; c.font = `700 ${size}px "Barlow Condensed"`; } while (c.measureText(name).width > W - 260 && size > 40);
  line(name, 580, c.font, RED);
  c.fillStyle = GOLD;
  c.fillRect(W / 2 - 330, 615, 660, 5);

  line(`found all ${result.bugs} bugs on Nitin Aneja’s resume`, 700, '600 42px Barlow', INK);
  line(`${result.points} points${result.seconds ? ` in ${result.seconds} seconds` : ''}`, 762, '400 36px Barlow', INK);
  line('This certificate was tested. It passed.', 850, '400 32px Barlow', GREY);

  line('Nitin Aneja', 965, '700 54px "Barlow Condensed"', INK);
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  line(`SDET and QA automation engineer, ${today}`, 1012, '400 28px Barlow', GREY);
  // Not toBlob: it waits for the page to be idle, which can take seconds.
  return (await fetch(canvas.toDataURL('image/png'))).blob();
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  const url = URL.createObjectURL(await draw($('#cert-name').value.trim()));
  make('a', { href: url, download: 'certified-bug-hunter.png' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  show(false);
  $('#cert').focus();
});
$('#cert').addEventListener('click', () => { show(true); $('#cert-name').focus(); });
$('#cert-back').addEventListener('click', () => { show(false); $('#cert').focus(); });
