import { $, $$ } from './tabs.js';
import { post } from './send.js';

/** "Report a bug in Nitin": a contact form that behaves like a bug tracker. */
/** For each bug: the status, the reply, and what the text box asks. */
const replies = {
  job: ['Severity: Critical', 'Suggested fix: schedule an interview.', 'About the job', 'Role, team, location'],
  skill: ['Feature request', 'Tell me which one, and it goes on my learning list.', 'Which skill?', 'For example: Cypress'],
  fit: ['Needs more information', 'What would make it a fit? Honest feedback is welcome.', 'What doesn’t fit?', 'Experience, location, something else'],
  none: ['Cannot reproduce', 'Try again in an interview.', 'Anything to add?', 'Compliments are bugs too'],
  picky: ['Closed: works as designed', 'This is a feature. Some teams even pay for it.', 'Which bug hurt the most?', 'No hard feelings'],
  other: ['Status: Open', 'Assigned to Nitin.', 'Describe the bug', 'Steps to reproduce, if you have them'],
};
/** What the text box is called in the email. Anything else is a "message". */
const inEmail = { job: 'about_the_job', skill: 'skill_needed', fit: 'what_does_not_fit' };
const box = $('#report');
const form = $('#report-form');
const picked = () => form.elements.bug.value;

/** Skills on my resume that the visitor just called missing. */
const alreadyThere = text => $$('.chip').map(c => c.textContent)
  .filter(skill => new RegExp(`(?<![a-z0-9])${skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`, 'i').test(text));

function answer() {
  const text = $('#report-text');
  // Typing before picking is fine too.
  if (!picked()) form.elements.bug.value = 'other';
  let [status, fix, label, example] = replies[picked()];
  const known = picked() === 'skill' ? alreadyThere(text.value) : [];
  if (known.length) [status, fix] = ['Duplicate: already on my resume', `${new Intl.ListFormat('en').format(known)}. Look in the Skills tab.`];
  if ($('#report-status').textContent !== status || $('#report-fix').textContent !== fix) {
    $('#report-status').textContent = status;
    $('#report-fix').textContent = fix;
  }
  $('#report-reply').dataset.bug = picked();
  $('#report-ask').textContent = label;
  text.placeholder = example;
  text.required = ['skill', 'other'].includes(picked());
  text.setCustomValidity(text.required && text.value && !text.value.trim() ? 'Spaces do not count, I checked.' : '');
  $('#report-more').hidden = false;
}

function open() {
  form.reset();
  form.hidden = false;
  $('#report-done').hidden = $('#report-more').hidden = true;
  $('#report-ask').textContent = 'Tell me more';
  $('#report-text').placeholder = 'Pick a bug above, or just type here';
  $('#report-text').required = false;
  $('#report-text').setCustomValidity('');
  delete $('#report-reply').dataset.bug;
  $('#report-msg').textContent = '';
  box.showModal();
}

async function file(e) {
  e.preventDefault();
  const { name, company, email, message } = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
  const title = form.querySelector('[name=bug]:checked').parentElement.textContent.trim();
  const from = `${name}${company && ` (${company})`}`;
  const short = message.replace(/\s+/g, ' ').slice(0, 60);
  const subject = {
    job: `Resume bug: Nitin doesn’t work at ${company || `${name}’s company`} yet`,
    skill: `Resume bug: ${from} needs this skill: ${short}`,
    fit: `Resume bug from ${from}: ${title}${short && `: ${short}`}`,
  }[picked()] ?? `Resume bug from ${from}: ${title}`;
  $('#report-send').disabled = true;
  $('#report-msg').textContent = 'Sending…';
  try {
    await post(form.dataset.key, {
      subject,
      name, company: company || 'Not given', ...(email && { email }), bug: title, [inEmail[picked()] ?? 'message']: message || 'Not given', botcheck: form.elements.botcheck.checked,
    });
    form.hidden = true;
    $('#report-done').hidden = false;
    $('#report-thanks').textContent = form.dataset.key === 'preview' ? 'Preview: not really sent.'
      : email ? 'It is in my inbox. I reply faster than most bugs get fixed.' : 'It is in my inbox. Thank you!';
    $('#report-close').focus();
  } catch {
    $('#report-msg').textContent = 'That did not send. Well, you found a real bug! Please try again.';
  } finally {
    $('#report-send').disabled = false;
  }
}

if (form) {
  $('#go-report').addEventListener('click', open);
  form.addEventListener('change', e => { if (e.target.name === 'bug') answer(); });
  $('#report-text').addEventListener('input', answer);
  form.addEventListener('submit', file);
  $$('#report-cancel, #report-close').forEach(b => b.addEventListener('click', () => box.close()));
}
