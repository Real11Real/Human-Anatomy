const { chromium } = require('playwright');
(async () => {
  const url = process.argv[2] || 'http://localhost:5173/';
  const out = process.argv[3] || require('path').join(__dirname, 'screenshots', 'load.png');
  require('fs').mkdirSync(require('path').dirname(out), { recursive: true });
  const w = +(process.argv[4] || 1440), h = +(process.argv[5] || 900);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const t0 = Date.now();
  await page.goto(url);
  try {
    await page.waitForFunction(() => window.__anatomyReady === true, null, { timeout: 240000 });
  } catch (e) { console.log('not ready', e.message); }
  console.log('ready after', ((Date.now() - t0) / 1000).toFixed(1), 's');
  await page.waitForTimeout(6000);
  await page.screenshot({ path: out });
  const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t = performance.now(); function f() { n++; if (performance.now() - t < 3000) requestAnimationFrame(f); else res(n / 3); } requestAnimationFrame(f); }));
  console.log('fps ~', fps.toFixed(1));
  console.log(errors.slice(0, 30).join('\n') || 'no console errors');
  await browser.close();
})();
