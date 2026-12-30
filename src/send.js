import { $ } from './tabs.js';

/** The form that sends a score to my inbox. The build leaves it out until there is an access key. */
const form = $('#send-form');
let score = null;

const show = on => {
  form.hidden = !on;
  $('#result-more').hidden = on;
};

export function offerToSend(result) {
  if (!form) return;
  score = result;
  form.reset();
  show(false);
  $('#send-msg').textContent = '';
  $('#send').disabled = false;
  $('#send').textContent = 'Send Nitin my score';
}

async function send(e) {
  e.preventDefault();
  const { name, company, phone, botcheck } = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
  $('#send-now').disabled = true;
  $('#send-msg').textContent = 'Sending…';
  try {
    if (form.dataset.key !== 'preview') {
      const reply = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: form.dataset.key, subject: `Resume game: ${name}${company && ` (${company})`} scored ${score.points}`,
          name, company: company || 'Not given', phone: phone || 'Not given', ...score, botcheck: Boolean(botcheck) }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!reply.ok || !(await reply.json()).success) throw new Error('Not sent');
    }
    show(false);
    $('#send').textContent = form.dataset.key === 'preview' ? 'Preview: not really sent' : 'Sent. Test passed!';
    $('#send').disabled = true;
    $('#again').focus();
  } catch {
    $('#send-msg').textContent = 'That did not send. Well, you found a real bug! Please try again.';
  } finally {
    $('#send-now').disabled = false;
  }
}

form?.addEventListener('submit', send);
$('#send')?.addEventListener('click', () => { show(true); $('#send-name').focus(); });
$('#send-back')?.addEventListener('click', () => { show(false); $('#send').focus(); });
