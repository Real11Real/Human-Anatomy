// usage: node dev/shot.cjs out.png "query" [w h]
const { chromium } = require('playwright');
(async () => {
  const [out, query, w = '900', h = '1000'] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
  await page.goto(`http://localhost:5173/dev/preview.html?w=${w}&h=${h}&${query}`);
  await page.waitForFunction(() => window.__ready === true || document.title === 'error', null, { timeout: 120000 });
  await page.screenshot({ path: out });
  await browser.close();
})();
