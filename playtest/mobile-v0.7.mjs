// Flickline v0.7 mobile touch playtest: a phone viewport with touch.
// Opens the game at 390x844 with touch on, checks the layout fits with
// no horizontal overflow, taps Start with a fingertip, plays one full
// 60 second round by tapping targets, checks every target seen is at
// least 48px wide, taps three initials on the end screen, waits for the
// auto reset, then re-checks layout at 360x740. Writes mobile-v0.7.json.
// Run: node playtest/mobile-v0.7.mjs (server must be up on 127.0.0.1:8765).
// Takes about 90 seconds.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/pwtest/node_modules/playwright-core');
const fs = require('node:fs');

const EXE = '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';
const BASE = 'http://127.0.0.1:8765/';
const LOG_PATH = new URL('./mobile-v0.7.json', import.meta.url).pathname;

const log = { version: '0.7.0', startedAt: new Date().toISOString(), errors: [], checks: {} };
const failures = [];

(async () => {
  const browser = await chromium.launch({
    executablePath: EXE,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  page.on('console', (msg) => { if (msg.type() === 'error') log.errors.push(msg.text()); });
  page.on('pageerror', (err) => log.errors.push(String(err)));

  await page.goto(BASE + 'index.html', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1500);

  async function layoutCheck(label) {
    const layout = await page.evaluate(() => {
      const doc = document.documentElement;
      const startBtn = document.getElementById('startBtn').getBoundingClientRect();
      const arena = document.getElementById('arena').getBoundingClientRect();
      const stats = document.getElementById('score').closest('.stats').getBoundingClientRect();
      return {
        innerWidth: window.innerWidth,
        scrollWidth: doc.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        startBtn: { w: Math.round(startBtn.width), h: Math.round(startBtn.height) },
        arena: { w: Math.round(arena.width), h: Math.round(arena.height) },
        statsWidth: Math.round(stats.width),
        touchBody: document.body.classList.contains('touch'),
      };
    });
    log.checks['layout' + label] = layout;
    console.log('layout ' + label + ': ' + JSON.stringify(layout));
    if (layout.scrollWidth > layout.innerWidth + 1) failures.push(label + ' page overflows horizontally: scrollWidth ' + layout.scrollWidth + ' vs innerWidth ' + layout.innerWidth);
    if (layout.bodyScrollWidth > layout.innerWidth + 1) failures.push(label + ' body overflows horizontally');
    if (layout.startBtn.h < 44) failures.push(label + ' Start button only ' + layout.startBtn.h + 'px tall, under the 44px tap minimum');
    if (layout.arena.w > layout.innerWidth) failures.push(label + ' arena wider than the viewport');
    if (!layout.touchBody) failures.push(label + ' touch body class missing, touch sizing did not engage');
    return layout;
  }

  await layoutCheck('390x844');

  // Attract mode is running. Tap Start with a fingertip.
  const startBox = await page.evaluate(() => {
    const r = document.getElementById('startBtn').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.touchscreen.tap(startBox.x, startBox.y);
  await page.waitForTimeout(500);
  const started = await page.evaluate(() => ({
    startHidden: document.getElementById('startScreen').classList.contains('hidden'),
    endHidden: document.getElementById('endScreen').classList.contains('hidden'),
    demoTargets: document.querySelectorAll('.target.demo').length,
    ghostCursor: !!document.querySelector('.ghost-cursor'),
  }));
  log.checks.tapStart = started;
  console.log('tap Start: ' + JSON.stringify(started));
  if (!started.startHidden) failures.push('tapping Start did not start a round');
  if (started.demoTargets !== 0 || started.ghostCursor) failures.push('attract demo did not stop on tap Start');

  // Play one full round by tapping targets. Record every target width
  // seen, so the 48px touch floor is checked on real spawns, including
  // phase 3. The spawn size is read from the element style width, not
  // the live bounding box, because the shrink animation scales a target
  // down over its life on desktop and touch alike. The bounding width
  // is still logged, so the size a finger actually sees is on record.
  let taps = 0;
  let minTargetW = 999;
  let maxTargetW = 0;
  let minSpawnW = 999;
  let targetsSeen = 0;
  for (;;) {
    const done = await page.evaluate(() => !document.getElementById('endScreen').classList.contains('hidden'));
    if (done) break;
    const box = await page.evaluate(() => {
      const el = document.querySelector('.target:not(.demo)');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.round(r.width), h: Math.round(r.height), spawnW: parseInt(el.style.width, 10) || 0 };
    });
    taps += 1;
    if (box) {
      targetsSeen += 1;
      minTargetW = Math.min(minTargetW, box.w);
      maxTargetW = Math.max(maxTargetW, box.w);
      minSpawnW = Math.min(minSpawnW, box.spawnW);
      await page.touchscreen.tap(box.x, box.y);
    } else {
      const arena = await page.evaluate(() => {
        const r = document.getElementById('arena').getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      await page.touchscreen.tap(arena.x, arena.y);
    }
    await page.waitForTimeout(350);
  }
  const end = await page.evaluate(() => ({
    title: document.getElementById('endTitle').textContent,
    line: document.getElementById('endLine').textContent,
    detail: document.getElementById('endDetail').textContent,
    flick: document.getElementById('endFlick').textContent,
    boardRows: [...document.querySelectorAll('#boardList li')].map((li) => li.textContent),
  }));
  const score = Number((end.line.match(/Score (\d+)/) || [])[1] || 0);
  const rank = (end.title.match(/Rank (\w)/) || [])[1] || '?';
  log.checks.touchRound = { taps, targetsSeen, minTargetW, maxTargetW, minSpawnW, score, rank, detail: end.detail, flick: end.flick, boardRows: end.boardRows.length };
  console.log('touch round: taps ' + taps + ' targets seen ' + targetsSeen + ' target width min ' + minTargetW + ' max ' + maxTargetW + ' spawn width min ' + minSpawnW + ' score ' + score + ' rank ' + rank);
  console.log('  ' + end.detail + ' | ' + end.flick);
  if (score <= 0) failures.push('touch round scored 0, taps did not register as hits');
  if (targetsSeen < 20) failures.push('too few targets seen in a full touch round: ' + targetsSeen);
  if (minSpawnW < 48) failures.push('a touch target spawned only ' + minSpawnW + 'px wide, under the 48px floor');
  if (end.boardRows.length < 1) failures.push('board has no row after the touch round');

  // Tap three initials on the end screen with a fingertip.
  const letters = await page.evaluate(() => {
    const grid = document.getElementById('initialsGrid');
    const out = {};
    for (const letter of ['A', 'C', 'E']) {
      const btn = [...grid.querySelectorAll('button')].find((b) => b.textContent === letter);
      const r = btn.getBoundingClientRect();
      out[letter] = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.round(r.width), h: Math.round(r.height) };
    }
    return out;
  });
  log.checks.initialsTapSize = { A: letters.A.w + 'x' + letters.A.h, C: letters.C.w + 'x' + letters.C.h, E: letters.E.w + 'x' + letters.E.h };
  console.log('initials tap size: ' + JSON.stringify(log.checks.initialsTapSize));
  if (letters.A.w < 44 || letters.A.h < 44) failures.push('initials key only ' + letters.A.w + 'x' + letters.A.h + 'px, under the 44px tap minimum');
  for (const letter of ['A', 'C', 'E']) await page.touchscreen.tap(letters[letter].x, letters[letter].y);
  await page.waitForTimeout(300);
  const initials = await page.evaluate(() => ({
    saved: document.getElementById('initialsSaved').textContent,
    boardFirst: document.querySelector('#boardList li')?.textContent || '',
  }));
  log.checks.initials = initials;
  console.log('initials tapped: ' + JSON.stringify(initials));
  if (!initials.saved.includes('ACE')) failures.push('tapping initials A C E did not save, got: "' + initials.saved + '"');

  // Auto reset returns to the start screen and attract resumes.
  await page.waitForTimeout(9000);
  const afterReset = await page.evaluate(() => ({
    startVisible: !document.getElementById('startScreen').classList.contains('hidden'),
    attractClass: document.getElementById('startScreen').classList.contains('attract'),
    ghostCursor: !!document.querySelector('.ghost-cursor'),
  }));
  log.checks.afterReset = afterReset;
  console.log('after auto reset: ' + JSON.stringify(afterReset));
  if (!afterReset.startVisible) failures.push('auto reset did not return to start screen on touch');
  if (!afterReset.attractClass || !afterReset.ghostCursor) failures.push('attract did not resume after auto reset on touch');

  // Narrower phone: 360x740, same layout checks.
  await page.setViewportSize({ width: 360, height: 740 });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await layoutCheck('360x740');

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
  console.error('MOBILE PLAYTEST FAILED: ' + err.message);
  try { fs.writeFileSync(LOG_PATH, JSON.stringify(log, null, 2)); } catch {}
  process.exit(1);
});
