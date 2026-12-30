import { $, $$ } from './tabs.js';
import { post } from './send.js';

/** "Report a bug in Nitin": a contact form that behaves like a bug tracker. */
const replies = {
  job: ['Severity: Critical', 'Suggested fix: schedule an interview.'],
  none: ['Cannot reproduce', 'Try again in an interview.'],
  picky: ['Closed: works as designed', 'This is a feature. Some teams even pay for it.'],
  other: ['Status: Open', 'Assigned to Nitin. Tell me more below.'],
};
const box = $('#report');
const form = $('#report-form');
const picked = () => form.elements.bug.value;

function answer() {
  const [status, fix] = replies[picked()];
  $('#report-status').textContent = status;
  $('#report-fix').textContent = fix;
  $('#report-reply').dataset.bug = picked();
  $('#report-text').required = picked() === 'other';
  $('#report-more').hidden = false;
}

function open() {
  form.reset();
  form.hidden = false;
  $('#report-done').hidden = $('#report-more').hidden = true;
  delete $('#report-reply').dataset.bug;
  $('#report-msg').textContent = '';
  box.showModal();
}

async function file(e) {
  e.preventDefault();
  const { name, company, email, message } = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
  const title = form.querySelector('[name=bug]:checked').parentElement.textContent.trim();
  $('#report-send').disabled = true;
  $('#report-msg').textContent = 'Sending…';
  try {
    await post(form.dataset.key, {
      subject: picked() === 'job' ? `Resume bug: Nitin doesn’t work at ${company || `${name}’s company`} yet` : `Resume bug from ${name}${company && ` (${company})`}: ${title}`,
      name, company: company || 'Not given', ...(email && { email }), bug: title, message: message || 'Not given', botcheck: form.elements.botcheck.checked,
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
  form.addEventListener('submit', file);
  $$('#report-cancel, #report-close').forEach(b => b.addEventListener('click', () => box.close()));
}
