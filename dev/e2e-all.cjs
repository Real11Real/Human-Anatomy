// Select every part through the UI (reduced motion) and verify panel + 3D state; quiz + deep link checks.
const { chromium } = require('playwright');
const SP = process.env.SP || require('path').join(__dirname, 'screenshots');
require('fs').mkdirSync(SP, { recursive: true });
(async () => {
  const url = process.argv[2] || 'http://localhost:5173/';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(url + '#/part/heart');
  await page.waitForFunction(() => window.__anatomyReady === true, null, { timeout: 240000 });
  await page.waitForTimeout(1500);
  console.log('deep link selected:', await page.evaluate(() => window.__anatomy.selected));
  const ids = await page.evaluate(() => [...document.querySelectorAll('.part-link')].map((b) => b.dataset.part));
  const uniq = [...new Set(ids)];
  console.log('part links', ids.length, 'unique', uniq.length);
  const bad = [];
  for (const id of uniq) {
    // open its system in the sidebar then click the link
    await page.evaluate((id) => {
      const link = document.querySelector(`.part-link[data-part="${id}"]`);
      link.click();
    }, id);
    await page.waitForTimeout(250);
    const r = await page.evaluate((id) => {
      const a = window.__anatomy;
      const p = a.parts.get(id);
      const title = document.querySelector('#dTitle')?.textContent || '';
      const panelVisible = getComputedStyle(document.querySelector('#details')).visibility;
      return { sel: a.selected, title, panelVisible, scale: p.pivot.scale.x, moved: p.pivot.position.distanceTo(p.home), op: p.state.opacity, hash: location.hash };
    }, id);
    if (r.sel !== id || !r.title || r.panelVisible !== 'visible' || r.op < 0.99 || r.moved < 0.05 || !r.hash.endsWith(id)) bad.push({ id, ...r });
  }
  console.log('parts failing:', bad.length ? JSON.stringify(bad, null, 1) : 'none');
  // keyboard next/prev
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.part-link[data-part="liver"]').click());
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  console.log('after ArrowRight from liver:', await page.evaluate(() => window.__anatomy.selected));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('mode after 2x Esc:', await page.evaluate(() => window.__anatomy.mode));
  // quiz: answer correctly via projected click
  await page.click('#quizBtn');
  await page.waitForTimeout(600);
  let correct = 0;
  for (let q = 0; q < 3; q++) {
    const targetName = await page.evaluate(() => document.querySelector('.q-target')?.textContent);
    const id = await page.evaluate((name) => Object.values(window.__anatomy.parts).length, targetName);
    const pid = await page.evaluate((name) => { for (const [k, p] of window.__anatomy.parts) if (p.data.name === name) return k; }, targetName);
    // find a pixel that picks this part: sample around projected anchor
    const hit = await page.evaluate((pid) => {
      const a = window.__anatomy;
      const pt = a.projectPart(pid);
      for (let r = 0; r <= 40; r += 4) for (let k = 0; k < 16; k++) {
        const x = pt.x + Math.cos(k / 16 * 6.283) * r, y = pt.y + Math.sin(k / 16 * 6.283) * r;
        if (a._pickAt(x, y) === pid) return { x, y };
      }
      return null;
    }, pid);
    if (!hit) { console.log('quiz: no pickable pixel for', pid); await page.click('[data-q="skip"]'); await page.waitForTimeout(1900); continue; }
    await page.mouse.click(hit.x, hit.y);
    await page.waitForTimeout(200);
    const fb = await page.evaluate(() => document.querySelector('#qFeedback')?.className + ' | ' + document.querySelector('.q-score')?.textContent);
    console.log('quiz', pid, '->', fb);
    if (fb.includes(' ok')) correct++;
    await page.waitForTimeout(1500);
  }
  console.log('quiz correct answers:', correct);
  await page.screenshot({ path: `${SP}/a1-quiz.png` });
  console.log(errors.length ? errors.join('\n') : 'no console errors');
  await browser.close();
})();
