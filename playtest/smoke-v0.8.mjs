// Flickline v0.8 smoke playtest: a short headless pass over the
// v0.8.0 build. Desktop 1280x800: attract mode runs on the start screen,
// a real round starts clean, mouse clicks land hits, the start screen
// stays hidden mid round (stale reset guard), a faded target breaks the
// combo with no score cost (v0.8 expiry rule), and the board page loads.
// Then a 390x844 touch viewport: no horizontal overflow, tap Start works.
// Writes smoke-v0.8.json. Run: node playtest/smoke-v0.8.mjs (server must
// be up on 127.0.0.1:8765). Takes about 60 seconds.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/pwtest/node_modules/playwright-core');
const fs = require('node:fs');

const EXE = '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';
const BASE = 'http://127.0.0.1:8765/';
const LOG_PATH = new URL('./smoke-v0.8.json', import.meta.url).pathname;

const log = { version: '0.8.0', startedAt: new Date().toISOString(), errors: [], checks: {} };
const failures = [];

(async () => {
  const browser = await chromium.launch({
    executablePath: EXE,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('console', (msg) => { if (msg.type() === 'error') log.errors.push(msg.text()); });
  page.on('pageerror', (err) => log.errors.push(String(err)));

  await page.goto(BASE + 'index.html', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(6000);

  const attract = await page.evaluate(() => ({
    demoTargets: document.querySelectorAll('.target.demo').length,
    ghostCursor: !!document.querySelector('.ghost-cursor'),
    attractClass: document.getElementById('startScreen').classList.contains('attract'),
    line: document.getElementById('attractLine').textContent,
    board: JSON.parse(localStorage.getItem('flickline-board-v1') || '[]').length,
    log: JSON.parse(localStorage.getItem('flickline-rounds-v1') || '[]').length,
  }));
  log.checks.attract = attract;
  console.log('attract: ' + JSON.stringify(attract));
  if (!attract.ghostCursor) failures.push('no ghost cursor during attract');
  if (!attract.attractClass) failures.push('start screen missing attract class');
  if (attract.board !== 0 || attract.log !== 0) failures.push('attract wrote to board or log');

  await page.click('#startBtn');
  await page.waitForTimeout(800);
  const started = await page.evaluate(() => ({
    startHidden: document.getElementById('startScreen').classList.contains('hidden'),
    demoTargets: document.querySelectorAll('.target.demo').length,
    ghostCursor: !!document.querySelector('.ghost-cursor'),
    realTargets: document.querySelectorAll('.target:not(.demo)').length,
  }));
  log.checks.started = started;
  console.log('started: ' + JSON.stringify(started));
  if (!started.startHidden) failures.push('Start did not hide the start screen');
  if (started.demoTargets !== 0 || started.ghostCursor) failures.push('attract did not stop on Start');

  // Play the opening seconds with real mouse clicks.
  let clicks = 0;
  let hits = 0;
  for (let i = 0; i < 20; i++) {
    const box = await page.evaluate(() => {
      const el = document.querySelector('.target:not(.demo)');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    if (!box) { await page.waitForTimeout(300); continue; }
    const before = await page.evaluate(() => document.getElementById('score').textContent);
    await page.mouse.click(box.x, box.y);
    clicks += 1;
    const after = await page.evaluate(() => document.getElementById('score').textContent);
    if (after !== before) hits += 1;
    await page.waitForTimeout(400);
  }
  const mid = await page.evaluate(() => ({
    score: document.getElementById('score').textContent,
    time: document.getElementById('time').textContent,
    flick: document.getElementById('flick').textContent,
    startHidden: document.getElementById('startScreen').classList.contains('hidden'),
    endHidden: document.getElementById('endScreen').classList.contains('hidden'),
  }));
  log.checks.desktopSmoke = { clicks, hits, ...mid };
  console.log('desktop smoke: clicks ' + clicks + ' hits ' + hits + ' ' + JSON.stringify(mid));
  if (hits < 5) failures.push('only ' + hits + ' hits from ' + clicks + ' clicks');
  if (Number(mid.score) <= 0) failures.push('score stayed 0 after clicks');
  if (!mid.startHidden) failures.push('start screen visible mid round, stale reset guard failed');

  // v0.8 expiry rule, in the browser: build a combo of at least 3, then
  // stop clicking and let a target fade. Phase 1 targets live 1100 ms,
  // so 1600 ms of no clicks guarantees at least one fade. The combo
  // must fall to 0 and the score must not move while nothing is hit.
  let comboBefore = 0;
  for (let i = 0; i < 10; i++) {
    comboBefore = Number(await page.evaluate(() => document.getElementById('combo').textContent));
    if (comboBefore >= 3) break;
    const box = await page.evaluate(() => {
      const el = document.querySelector('.target:not(.demo)');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    if (!box) { await page.waitForTimeout(300); continue; }
    await page.mouse.click(box.x, box.y);
    await page.waitForTimeout(300);
  }
  const expiryBefore = await page.evaluate(() => ({
    combo: document.getElementById('combo').textContent,
    score: document.getElementById('score').textContent,
  }));
  await page.waitForTimeout(1600);
  const expiryAfter = await page.evaluate(() => ({
    combo: document.getElementById('combo').textContent,
    score: document.getElementById('score').textContent,
  }));
  log.checks.expiry = { comboBefore: expiryBefore.combo, scoreBefore: expiryBefore.score, comboAfter: expiryAfter.combo, scoreAfter: expiryAfter.score };
  console.log('expiry: combo ' + expiryBefore.combo + ' -> ' + expiryAfter.combo + ', score ' + expiryBefore.score + ' -> ' + expiryAfter.score);
  if (Number(expiryBefore.combo) < 3) failures.push('could not build a combo of 3 before the expiry check, saw ' + expiryBefore.combo);
  if (Number(expiryAfter.combo) !== 0) failures.push('faded target did not break the combo, combo stayed ' + expiryAfter.combo);
  if (expiryAfter.score !== expiryBefore.score) failures.push('score moved during the fade, ' + expiryBefore.score + ' -> ' + expiryAfter.score);

  // Second screen board page loads in the same context.
  await page.goto(BASE + 'board.html', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  const board = await page.evaluate(() => ({
    title: document.title,
    bodyText: document.body.innerText.slice(0, 200),
  }));
  log.checks.boardPage = board;
  console.log('board page: ' + JSON.stringify(board));
  if (!board.bodyText) failures.push('board page rendered empty');

  // Touch viewport: 390x844, no overflow, tap Start works.
  const touch = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  touch.on('console', (msg) => { if (msg.type() === 'error') log.errors.push('touch: ' + msg.text()); });
  touch.on('pageerror', (err) => log.errors.push('touch: ' + String(err)));
  await touch.goto(BASE + 'index.html', { waitUntil: 'load' });
  await touch.waitForTimeout(1500);
  const layout = await touch.evaluate(() => {
    const startBtn = document.getElementById('startBtn').getBoundingClientRect();
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      startBtn: { w: Math.round(startBtn.width), h: Math.round(startBtn.height) },
      touchBody: document.body.classList.contains('touch'),
    };
  });
  const startBox = await touch.evaluate(() => {
    const r = document.getElementById('startBtn').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await touch.touchscreen.tap(startBox.x, startBox.y);
  await touch.waitForTimeout(800);
  const tapStarted = await touch.evaluate(() => document.getElementById('startScreen').classList.contains('hidden'));
  log.checks.touchSmoke = { ...layout, tapStarted };
  console.log('touch smoke: ' + JSON.stringify(log.checks.touchSmoke));
  if (layout.scrollWidth > layout.innerWidth + 1) failures.push('touch page overflows horizontally');
  if (layout.startBtn.h < 44) failures.push('touch Start button under 44px tall');
  if (!layout.touchBody) failures.push('touch body class missing');
  if (!tapStarted) failures.push('tap Start did not start a round');

  log.failures = failures;
  log.finishedAt = new Date().toISOString();
  fs.writeFileSync(LOG_PATH, JSON.stringify(log, null, 2));
  console.log('console errors: ' + log.errors.length);
  log.errors.forEach((e) => console.log('  ERROR: ' + e));
  console.log('failures: ' + failures.length);
  failures.forEach((f) => console.log('  FAIL: ' + f));
  console.log('log written: ' + LOG_PATH);
  await browser.close();
  if (failures.length > 0 || log.errors.length > 0) process.exit(1);
})().catch((err) => {
  console.error('SMOKE PLAYTEST FAILED: ' + err.message);
  try { fs.writeFileSync(LOG_PATH, JSON.stringify(log, null, 2)); } catch {}
  process.exit(1);
});
