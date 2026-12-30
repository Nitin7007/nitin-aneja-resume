const $ = s => document.querySelector(s);
const swapText = (el, wrong) => { const right = el.textContent; el.textContent = wrong; return () => { el.textContent = right; }; };
const addClass = (el, name) => { el.classList.add(name); return () => el.classList.remove(name); };
const swapDate = (el, iso, wrong) => {
  const old = el.dateTime, undo = swapText(el, wrong);
  el.dateTime = iso;
  return () => { undo(); el.dateTime = old; };
};

/**
 * `plant` breaks the live page and returns a function that repairs it.
 * `check` is the one check that must catch it. `tabs` are the tabs to open to see it.
 * `hint` helps a player who is stuck.
 * `was` tells players who missed it what was wrong.
 */
export const bugs = [
  { tabs: ['skills'], spot: '#skills h2', check: 'Headings are spelled correctly', title: 'It is “Skills”, not “Skillz”', was: 'This heading said “Skillz”.', hint: 'One heading is trying too hard to be cool.',
    plant: () => swapText($('#skills h2'), 'Skillz') },
  { tabs: [], spot: '#email', check: 'The email address is correct', title: 'Job offers were going to “gmial.com”', was: 'This said “gmial.com”.', hint: 'Would your email reach me? Read my address slowly.',
    plant: () => swapText($('#email'), $('#email').textContent.replace('gmail', 'gmial')) },
  { tabs: ['work', 'job-1'], spot: '#job-1 > header', check: 'Every job ends after it starts', title: 'I left Capgemini before I joined it', was: 'The end date said Mar 2021. I joined in Jul 2022.', hint: 'Is this time travel? Check my Capgemini dates.',
    plant: () => swapDate($('#job-1 time:last-of-type'), '2021-03', 'Mar 2021') },
  { tabs: ['about'], spot: '#degree', check: 'All text is easy to read', title: 'My degree was nearly invisible', was: 'This text was too pale to read.', hint: 'Something in Education is playing hide and seek.',
    plant: () => addClass($('#degree'), 'bug-faint') },
  { tabs: ['projects'], spot: '.project:last-of-type', check: 'Nothing runs off the screen', title: 'A project was running away', was: 'This project ran off the screen.', hint: 'One project is trying to escape.',
    plant: () => addClass($('.project:last-of-type'), 'bug-wide') },
  { tabs: ['about'], spot: '#summary > p', check: '“4+ years” matches my job dates', title: 'I do not have 400 years of experience', was: 'This said “400+ years”.', hint: 'How old would I have to be? Read my profile.',
    plant: () => swapText($('#summary strong'), '400+ years') },
  { tabs: [], spot: '#pdf', check: 'Buttons are big enough to tap', title: 'The download button had shrunk', was: 'This button was too small to tap.', hint: 'Bring a magnifying glass. One button needs help.',
    plant: () => addClass($('#pdf'), 'bug-tiny') },
  { tabs: ['work', 'job-0'], spot: '#job-0 > header', check: 'The newest job is listed first', title: 'I did not join Shorthills AI in 2006, as a child', was: 'The start date said Mar 2006, not Mar 2026.', hint: 'Was I hired in primary school? Check my Shorthills AI dates.',
    plant: () => swapDate($('#job-0 time'), '2006-03', 'Mar 2006') },
];
