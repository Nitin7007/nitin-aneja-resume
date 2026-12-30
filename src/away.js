// Calls visitors back while they are on another tab. Kept short, so it fits in a narrow tab.
const title = document.title;

document.addEventListener('visibilitychange', () => {
  const playing = document.body.classList.contains('hunting');
  document.title = !document.hidden ? title
    : playing ? 'Bugs are escaping!'
    : 'My resume misses you!';
});
