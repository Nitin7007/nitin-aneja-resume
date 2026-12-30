/** Draws the reactor as an SVG. All angles are in degrees, clockwise from the top. */
const at = (r, deg) => {
  const a = (deg - 90) * Math.PI / 180;
  return `${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`;
};
const block = (inner, outer, from, to) => `M${at(outer, from)}A${outer} ${outer} 0 0 1 ${at(outer, to)}L${at(inner, to)}A${inner} ${inner} 0 0 0 ${at(inner, from)}z`;
const arc = (r, from, to) => `M${at(r, from)}A${r} ${r} 0 0 1 ${at(r, to)}`;
const around = (n, draw) => Array.from({ length: n }, (_, i) => draw(i * 360 / n)).join('');

const COILS = 10;
const HALF = 11.5;

export const reactor = `<svg class="reactor" viewBox="0 0 200 200" aria-hidden="true">
<defs>
<linearGradient id="metal" x2=".7" y2="1"><stop stop-color="#c3c9d1"/><stop offset=".35" stop-color="#6a717b"/><stop offset=".7" stop-color="#33373e"/><stop offset="1" stop-color="#7d858f"/></linearGradient>
<linearGradient id="coil" x2="0" y2="1"><stop stop-color="#4a4f57"/><stop offset="1" stop-color="#1d2025"/></linearGradient>
<radialGradient id="light" gradientUnits="userSpaceOnUse" cx="100" cy="100" r="86"><stop offset=".45" stop-color="#f2fdff"/><stop offset=".72" stop-color="#8becff"/><stop offset="1" stop-color="#25b4dc"/></radialGradient>
<radialGradient id="core"><stop offset=".3" stop-color="#fff"/><stop offset=".7" stop-color="#c4f6ff"/><stop offset="1" stop-color="#5fdcf7"/></radialGradient>
</defs>
<circle cx="100" cy="100" r="99" fill="url(#metal)"/>
<circle cx="100" cy="100" r="88" fill="#14161a"/>
<circle cx="100" cy="100" r="85" fill="url(#light)"/>
<path d="${around(COILS, d => block(57, 86, d - HALF, d + HALF))}" fill="url(#coil)" stroke="#0e1013" stroke-width="1.5"/>
<path d="${around(COILS, d => [64, 70, 76, 82].map(r => arc(r, d - HALF, d + HALF)).join(''))}" fill="none" stroke="#c98a52" stroke-width="3.6"/>
<path d="${around(COILS, d => [63, 69, 75, 81].map(r => arc(r, d - HALF, d + HALF)).join(''))}" fill="none" stroke="#f3c594" stroke-width="1"/>
<circle cx="100" cy="100" r="55" fill="none" stroke="url(#metal)" stroke-width="6"/>
<circle cx="100" cy="100" r="51.500" fill="url(#light)" stroke="#14161a" stroke-width="1.5"/>
<path d="${around(30, d => `M${at(40, d)}L${at(50, d)}`)}" stroke="#1c7f9c" stroke-width="1.6"/>
<circle cx="100" cy="100" r="38" fill="none" stroke="url(#metal)" stroke-width="5"/>
<circle class="core" cx="100" cy="100" r="35" fill="url(#core)"/>
<circle cx="100" cy="100" r="24" fill="none" stroke="#7fdcf0" stroke-width="1.5"/>
<g fill="#23262b" stroke="#aeb5be">${around(COILS, d => { const [x, y] = at(93.5, d + 18).split(' '); return `<circle cx="${x}" cy="${y}" r="2.600"/>`; })}</g>
</svg>`;
