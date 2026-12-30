// Calls visitors back while they are on another tab. Kept short, so it fits in a narrow tab.
const title = document.title;

document.addEventListener('visibilitychange', () => {
  const playing = document.body.classList.contains('hunting');
  const suited = document.documentElement.classList.contains('suit');
  document.title = !document.hidden ? title
    : playing ? 'Bugs are escaping!'
    : suited ? 'The suit misses you!'
    : 'My resume misses you!';
});
