// Flickline v0.6 attract mode check: quick headless pass before the soak.
// Loads the start screen, watches the demo play itself for 6 seconds,
// then starts a real round and confirms the demo stopped clean and wrote
// nothing to the board or the round log.
// Run: node playtest/attract-check.mjs (server must be up on 127.0.0.1:8765).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/pwtest/node_modules/playwright-core');

const EXE = '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';
const BASE = 'http://127.0.0.1:8765/';

const failures = [];
function check(name, ok, detail) {
  console.log((ok ? 'ok - ' : 'FAIL - ') + name + (detail !== undefined ? ' (' + detail + ')' : ''));
  if (!ok) failures.push(name);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: EXE,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto(BASE + 'index.html', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });

  await page.evaluate(() => {
    window.__demoSpawns = 0;
    window.__demoPopups = 0;
    const layer = document.getElementById('targetLayer');
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) {
        if (n.classList && n.classList.contains('target') && n.classList.contains('demo')) window.__demoSpawns += 1;
      }
    }).observe(layer, { childList: true });
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) {
        if (n.classList && n.classList.contains('popup')) window.__demoPopups += 1;
      }
    }).observe(document.getElementById('arena'), { childList: true });
  });

  // Attract starts 1 second after load. Watch it for 6 seconds.
  await page.waitForTimeout(7000);
  const during = await page.evaluate(() => ({
    demoSpawns: window.__demoSpawns,
    popups: window.__demoPopups,
    ghostCursor: !!document.querySelector('.ghost-cursor'),
    attractClass: document.getElementById('startScreen').classList.contains('attract'),
    lineVisible: !document.getElementById('attractLine').classList.contains('hidden'),
    line: document.getElementById('attractLine').textContent,
    board: JSON.parse(localStorage.getItem('flickline-board-v1') || '[]').length,
    log: JSON.parse(localStorage.getItem('flickline-rounds-v1') || '[]').length,
    score: document.getElementById('score').textContent,
  }));
  check('demo targets spawn on the start screen', during.demoSpawns >= 5, during.demoSpawns + ' spawns');
  check('demo hits show points popups', during.popups >= 3, during.popups + ' popups');
  check('ghost cursor is on screen', during.ghostCursor);
  check('start screen carries the attract class', during.attractClass);
  check('attract line shows a demo score', during.lineVisible && /Score \d+/.test(during.line), during.line);
  check('attract writes nothing to the board', during.board === 0, during.board + ' entries');
  check('attract writes nothing to the round log', during.log === 0, during.log + ' entries');
  check('real score stays 0 during the demo', during.score === '0', 'score ' + during.score);

  // A real player starts with the Start button. The demo must stop clean.
  await page.click('#startBtn');
  await page.waitForTimeout(1500);
  const afterStart = await page.evaluate(() => ({
    demoTargets: document.querySelectorAll('.target.demo').length,
    ghostCursor: !!document.querySelector('.ghost-cursor'),
    lineHidden: document.getElementById('attractLine').classList.contains('hidden'),
    attractClass: document.getElementById('startScreen').classList.contains('attract'),
    realTargets: document.querySelectorAll('.target:not(.demo)').length,
    startHidden: document.getElementById('startScreen').classList.contains('hidden'),
    board: JSON.parse(localStorage.getItem('flickline-board-v1') || '[]').length,
    log: JSON.parse(localStorage.getItem('flickline-rounds-v1') || '[]').length,
  }));
  check('no demo targets left after start', afterStart.demoTargets === 0, afterStart.demoTargets + ' left');
  check('ghost cursor gone after start', !afterStart.ghostCursor);
  check('attract line hidden after start', afterStart.lineHidden);
  check('attract class removed after start', !afterStart.attractClass);
  check('real targets spawn after start', afterStart.realTargets >= 1, afterStart.realTargets + ' live');
  check('start screen hidden once playing', afterStart.startHidden);
  check('board still empty after start', afterStart.board === 0);
  check('round log still empty after start', afterStart.log === 0);

  // Clicking the arena during attract also starts a round. Reload, wait
  // for the demo, then click a bare spot in the arena.
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(3000);
  const demoRunning = await page.evaluate(() => document.getElementById('startScreen').classList.contains('attract'));
  check('demo restarts after reload', demoRunning);
  await page.mouse.click(640, 700);
  await page.waitForTimeout(1200);
  const afterClick = await page.evaluate(() => ({
    playing: document.querySelectorAll('.target:not(.demo)').length > 0,
    demoGone: document.querySelectorAll('.target.demo').length === 0 && !document.querySelector('.ghost-cursor'),
    startHidden: document.getElementById('startScreen').classList.contains('hidden'),
  }));
  check('arena click during demo starts a real round', afterClick.playing && afterClick.startHidden);
  check('arena click clears the demo', afterClick.demoGone);

  console.log('console errors: ' + errors.length);
  errors.forEach((e) => console.log('  ERROR: ' + e));
  await browser.close();
  if (failures.length > 0 || errors.length > 0) {
    console.log('ATTRACT CHECK FAILED: ' + failures.length + ' checks, ' + errors.length + ' console errors');
    process.exit(1);
  }
  console.log('attract check passed');
})().catch((err) => {
  console.error('ATTRACT CHECK FAILED: ' + err.message);
  process.exit(1);
});
