// Loaded first, so the "no errors" check sees everything that happens after it.
document.documentElement.classList.add('has-js');
window.pageErrors = [];
// A visitor's ad blocker may stop the visit counter. That is their choice, not an error.
const counter = /^https:\/\/(gc\.zgo\.at|nitin-aneja\.goatcounter\.com)\//;
addEventListener('error', e => counter.test(e.target?.src) || window.pageErrors.push(e.message || `Failed to load ${e.target.src || e.target.href}`), true);
addEventListener('unhandledrejection', e => window.pageErrors.push(String(e.reason)));
console.log('Built with Claude. Verified by Nitin. Trust, but assert.');
