// Loaded first, so the "no errors" check sees everything that happens after it.
document.documentElement.classList.add('has-js');
window.pageErrors = [];
addEventListener('error', e => window.pageErrors.push(e.message || `Failed to load ${e.target.src || e.target.href}`), true);
addEventListener('unhandledrejection', e => window.pageErrors.push(String(e.reason)));
console.log('Built with Claude. Verified by Nitin. Trust, but assert.');
