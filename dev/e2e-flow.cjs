// End-to-end interaction test with screenshots
const { chromium } = require('playwright');
const SP = process.env.SP || require('path').join(__dirname, 'screenshots');
require('fs').mkdirSync(SP, { recursive: true });
(async () => {
  const url = process.argv[2] || 'http://localhost:5173/';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__anatomyReady === true, null, { timeout: 240000 });
  await page.waitForTimeout(5000);
  const shot = async (name) => { await page.screenshot({ path: `${SP}/${name}.png` }); console.log('shot', name); };
  const check = async (label, fn) => { const v = await page.evaluate(fn); console.log(label, JSON.stringify(v)); return v; };

  // 1. system: respiratory
  await page.click('.nav-btn[data-system="respiratory"]');
  await page.waitForTimeout(2600);
  await check('mode', () => window.__anatomy.mode);
  await shot('f1-respiratory');

  // 2. part via list: lungs
  await page.click('.part-link[data-part="lungs"]');
  await page.waitForTimeout(3000);
  await check('selected', () => ({ sel: window.__anatomy.selected, title: document.querySelector('#dTitle')?.textContent, hash: location.hash }));
  await check('lungs pivot moved', () => { const p = window.__anatomy.parts.get('lungs'); return { pos: p.pivot.position.toArray().map(v=>+v.toFixed(3)), home: p.home.toArray().map(v=>+v.toFixed(3)), scale: +p.pivot.scale.x.toFixed(2) }; });
  await shot('f2-lungs-detached');

  // 3. tabs
  await page.click('.tab[data-tab="facts"]');
  await page.waitForTimeout(800);
  await shot('f3-facts-tab');

  // 4. close with Escape
  await page.keyboard.press('Escape');
  await page.waitForTimeout(2200);
  await check('after esc', () => ({ sel: window.__anatomy.selected, pos: window.__anatomy.parts.get('lungs').pivot.position.toArray().map(v=>+v.toFixed(3)) }));
  await shot('f4-after-close');

  // 5. back to overview, click heart in 3D
  await page.click('.nav-btn[data-system="overview"]');
  await page.waitForTimeout(2600);
  const pt = await page.evaluate(() => window.__anatomy.projectPart('heart'));
  console.log('heart screen pos', JSON.stringify(pt));
  // hover first for tooltip
  await page.mouse.move(pt.x, pt.y);
  await page.waitForTimeout(1500);
  await shot('f5-hover-heart');
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(3200);
  await check('clicked select', () => window.__anatomy.selected);
  await shot('f6-heart-detached');

  // 6. related chip navigation
  const rel = await page.$('.rel-chip');
  if (rel) { await rel.click(); await page.waitForTimeout(3000); await check('related ->', () => window.__anatomy.selected); await shot('f7-related'); }

  // 7. search
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  await page.click('#search');
  await page.keyboard.type('যকৃত');
  await page.waitForTimeout(600);
  await shot('f8-search');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3000);
  await check('search select', () => window.__anatomy.selected);
  await shot('f9-liver');

  // 8. muscular system + label + part
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  await page.click('.nav-btn[data-system="muscular"]');
  await page.waitForTimeout(3000);
  await shot('f10-muscular');
  await page.click('.part-link[data-part="biceps"]');
  await page.waitForTimeout(3000);
  await shot('f11-biceps');

  // 9. explode in overview
  await page.click('.nav-btn[data-system="overview"]');
  await page.waitForTimeout(2500);
  await page.keyboard.press('e');
  await page.waitForTimeout(2500);
  await shot('f12-explode');
  await page.keyboard.press('e');
  await page.waitForTimeout(1500);

  // 10. quiz
  await page.click('#quizBtn');
  await page.waitForTimeout(1500);
  await shot('f13-quiz');
  const target = await page.evaluate(() => document.querySelector('.q-target')?.textContent);
  console.log('quiz target', target);
  await page.click('[data-q="stop"]');
  await page.waitForTimeout(800);

  // 11. help modal
  await page.click('#helpBtn');
  await page.waitForTimeout(900);
  await shot('f14-help');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);

  console.log(errors.length ? errors.join('\n') : 'no console errors');
  await browser.close();
})();
