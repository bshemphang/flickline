// Diagnostic: why did soak rounds 2+ land only ~13 hits?
// Plays round 1 via Start, then round 2 via Play again, counting loop
// iterations, null target reads, clicks, and live score every 5 seconds.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/pwtest/node_modules/playwright-core');

const EXE = '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';
const BASE = 'http://127.0.0.1:8765/';

(async () => {
  const browser = await chromium.launch({
    executablePath: EXE,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (err) => console.log('PAGEERROR: ' + err));
  await page.goto(BASE + 'index.html', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1500);

  async function botLoop(seconds, label) {
    const stats = { iters: 0, nullBox: 0, clicks: 0, t0: Date.now(), iterMs: [] };
    const endAt = Date.now() + seconds * 1000;
    let lastSample = Date.now();
    while (Date.now() < endAt) {
      const t1 = Date.now();
      const done = await page.evaluate(() => !document.getElementById('endScreen').classList.contains('hidden'));
      if (done) { console.log(label + ': end screen appeared'); break; }
      const box = await page.evaluate(() => {
        const el = document.querySelector('.target:not(.demo)');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, live: document.querySelectorAll('.target:not(.demo)').length };
      });
      stats.iters += 1;
      if (!box) {
        stats.nullBox += 1;
      } else {
        await page.mouse.click(box.x, box.y);
        stats.clicks += 1;
      }
      stats.iterMs.push(Date.now() - t1);
      if (Date.now() - lastSample > 5000) {
        lastSample = Date.now();
        const s = await page.evaluate(() => ({ score: document.getElementById('score').textContent, live: document.querySelectorAll('.target:not(.demo)').length, scrollY: window.scrollY }));
        console.log(label + ' t+' + Math.round((Date.now() - stats.t0) / 1000) + 's score=' + s.score + ' liveTargets=' + s.live + ' scrollY=' + s.scrollY + ' iters=' + stats.iters + ' nullBox=' + stats.nullBox + ' clicks=' + stats.clicks);
      }
      await page.waitForTimeout(120);
    }
    stats.iterMs.sort((a, b) => a - b);
    const med = stats.iterMs[Math.floor(stats.iterMs.length / 2)] || 0;
    const max = stats.iterMs[stats.iterMs.length - 1] || 0;
    console.log(label + ' DONE iters=' + stats.iters + ' nullBox=' + stats.nullBox + ' clicks=' + stats.clicks + ' iterMs median=' + med + ' max=' + max);
  }

  console.log('--- round 1 via Start button, 20s sample ---');
  await page.click('#startBtn');
  await botLoop(20, 'round1');
  // Let round 1 finish on its own so Play again is real.
  console.log('--- waiting for round 1 to end ---');
  for (let i = 0; i < 60; i++) {
    const done = await page.evaluate(() => !document.getElementById('endScreen').classList.contains('hidden'));
    if (done) break;
    await page.waitForTimeout(1000);
  }
  const end1 = await page.evaluate(() => document.getElementById('endLine').textContent);
  console.log('round 1 end: ' + end1);
  console.log('--- round 2 via Play again button, 20s sample ---');
  await page.click('#againBtn');
  await page.waitForTimeout(500);
  await botLoop(20, 'round2');
  await browser.close();
  console.log('diagnostic done');
})().catch((err) => {
  console.error('DIAG FAILED: ' + err.message);
  process.exit(1);
});
