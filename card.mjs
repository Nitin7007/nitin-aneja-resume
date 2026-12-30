// Draws src/preview.png, the picture people see when the link is shared. Run it again if the name, role or number of bugs changes.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { bugs } from './src/bugs.js';

const { name, role } = JSON.parse(readFileSync('resume.json', 'utf8'));
const data = (file, type) => `data:${type};base64,${readFileSync(`src/${file}`).toString('base64')}`;
const font = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};src:url(${data(`fonts/${file}`, 'font/woff2')})}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
${font('Condensed', 700, 'barlow-condensed-latin-700-normal.woff2')}${font('Barlow', 600, 'barlow-latin-600-normal.woff2')}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;padding:64px 76px;border-left:28px solid #9e1b1f;background:#f5f5f5;color:#1b1416;font:600 40px/1.3 Barlow;position:relative}
h1{font:700 172px/.9 Condensed}
h2{margin-top:22px;font:600 44px/1.2 Barlow}
.pitch{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:30px;height:190px;padding:0 76px;background:#1f1315;color:#fff;font-size:48px;line-height:1.2}
.pitch b{display:block;color:#f2b632;font-weight:600}
img{width:112px;height:112px}
.stamp{position:absolute;top:84px;right:84px;padding:10px 26px;border:9px solid #0a6a3b;border-radius:12px;background:#fff;color:#0a6a3b;font:700 84px/1 Condensed;transform:rotate(-7deg)}
</style><h1>${name}</h1><h2>${role}</h2><p class="stamp">Passed</p>
<div class="pitch"><img src="${data('icon-qa.svg', 'image/svg+xml')}"><p>This resume tests itself.<b>Can you find its ${bugs.length} bugs?</b></p></div>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'src/preview.png' });
await browser.close();
