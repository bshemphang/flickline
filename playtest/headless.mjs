// Flickline v0.5 headless playtest: real mouse clicks in Chromium.
// Plays full 60 second rounds at three skill levels, picks initials after
// round 1, checks the board page, booth mode, CSV download, and auto reset.
// Writes a JSON log next to this file and prints one line per round.
// Run: node playtest/headless.mjs (server must be up on 127.0.0.1:8765).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/pwtest/node_modules/playwright-core');
const fs = require('node:fs');

const EXE = '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';
const BASE = 'http://127.0.0.1:8765/';
const LOG_PATH = new URL('./headless-v0.5.json', import.meta.url).pathname;

const profiles = [
  { name: 'skilled', delayMs: 120, missEvery: 0 },
  { name: 'skilled', delayMs: 120, missEvery: 0 },
  { name: 'skilled', delayMs: 120, missEvery: 0 },
  { name: 'average', delayMs: 300, missEvery: 0 },
  { name: 'average', delayMs: 300, missEvery: 0 },
  { name: 'average', delayMs: 300, missEvery: 0 },
  { name: 'casual', delayMs: 550, missEvery: 5 },
  { name: 'casual', delayMs: 550, missEvery: 5 },
];

const log = { version: '0.5.0', startedAt: new Date().toISOString(), rounds: [], errors: [], checks: {} };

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

  // Record every spawned target centre, to check the min spawn gap.
  await page.evaluate(() => {
    window.__spawns = [];
    window.__popups = 0;
    const layer = document.getElementById('targetLayer');
    new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.classList && node.classList.contains('target')) {
            const r = node.getBoundingClientRect();
            window.__spawns.push({ x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) });
          }
          if (node.classList && node.classList.contains('popup')) window.__popups += 1;
        }
      }
    }).observe(layer, { childList: true });
    new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.classList && node.classList.contains('popup')) window.__popups += 1;
        }
      }
    }).observe(document.getElementById('arena'), { childList: true });
  });

  async function playRound(profile, index) {
    await page.evaluate(() => { window.__spawns = []; window.__popups = 0; });
    const spawnsBefore = 0;
    await page.click('#startBtn');
    let actions = 0;
    let bannerSeen = '';
    for (;;) {
      const done = await page.evaluate(() => !document.getElementById('endScreen').classList.contains('hidden'));
      if (done) break;
      const banner = await page.evaluate(() => {
        const b = document.getElementById('phaseBanner');
        return b && !b.classList.contains('hidden') ? b.textContent : '';
      });
      if (banner) bannerSeen = banner;
      const box = await page.evaluate(() => {
        const el = document.querySelector('.target');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      actions += 1;
      if (profile.missEvery && actions % profile.missEvery === 0) {
        await page.mouse.click(640, 760);
      } else if (box) {
        await page.mouse.click(box.x, box.y);
      }
      await page.waitForTimeout(profile.delayMs);
    }
    const end = await page.evaluate(() => ({
      title: document.getElementById('endTitle').textContent,
      line: document.getElementById('endLine').textContent,
      detail: document.getElementById('endDetail').textContent,
      flick: document.getElementById('endFlick').textContent,
      best: document.getElementById('endBest').textContent,
      next: document.getElementById('endNext').textContent,
      phase: document.getElementById('phase').textContent,
      spawns: window.__spawns,
      popups: window.__popups,
    }));
    const score = Number((end.line.match(/Score (\d+)/) || [])[1] || 0);
    const rank = (end.title.match(/Rank (\w)/) || [])[1] || '?';
    const gaps = [];
    for (let i = 1; i < end.spawns.length; i++) {
      gaps.push(Math.round(Math.hypot(end.spawns[i].x - end.spawns[i - 1].x, end.spawns[i].y - end.spawns[i - 1].y)));
    }
    const farEnough = gaps.filter((g) => g >= 140).length;
    const roundLog = {
      round: index + 1, profile: profile.name, score, rank,
      detail: end.detail, flick: end.flick, best: end.best, next: end.next,
      phaseAtEnd: end.phase, bannerSeen, popups: end.popups,
      spawns: end.spawns.length, spawnGapOk: gaps.length ? farEnough + '/' + gaps.length : '0/0',
      actions,
    };
    log.rounds.push(roundLog);
    console.log('round ' + roundLog.round + ' ' + profile.name + ' score ' + score + ' rank ' + rank + ' spawns ' + end.spawns.length + ' gapOk ' + roundLog.spawnGapOk + ' popups ' + end.popups + ' banner "' + bannerSeen + '"');
    console.log('  ' + end.detail + ' | ' + end.flick + ' | ' + end.best + ' | ' + end.next);
    if (index === 0) {
      await page.evaluate(() => {
        const grid = document.getElementById('initialsGrid');
        const pick = (letter) => [...grid.querySelectorAll('button')].find((b) => b.textContent === letter).click();
        pick('A'); pick('C'); pick('E');
      });
      const saved = await page.evaluate(() => document.getElementById('initialsSaved').textContent);
      const boardFirst = await page.evaluate(() => document.querySelector('#boardList li')?.textContent || '');
      log.checks.initials = { saved, boardFirst };
      console.log('  initials saved: "' + saved + '" board first: "' + boardFirst + '"');
    }
    // Wait for the 8 second auto reset before the next round.
    await page.waitForTimeout(9000);
    const backAtStart = await page.evaluate(() => !document.getElementById('startScreen').classList.contains('hidden'));
    log.checks['autoResetRound' + (index + 1)] = backAtStart;
    if (!backAtStart) console.log('  FAIL auto reset did not return to start screen');
  }

  for (let i = 0; i < profiles.length; i++) await playRound(profiles[i], i);

  const board = await page.evaluate(() => [...document.querySelectorAll('#boardList li')].map((li) => li.textContent));
  const roundLog = await page.evaluate(() => [...document.querySelectorAll('#roundLog li')].map((li) => li.textContent));
  const summary = await page.evaluate(() => document.getElementById('roundSummary').textContent);
  log.checks.boardEntries = board.length;
  log.checks.roundLogEntries = roundLog.length;
  log.checks.summary = summary;
  console.log('board entries: ' + board.length + ' | round log entries: ' + roundLog.length + ' | ' + summary);
  board.forEach((b) => console.log('  board: ' + b));

  // CSV download from the round log.
  const downloadPromise = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
  await page.click('#csvBtn');
  const download = await downloadPromise;
  log.checks.csv = download ? download.suggestedFilename() : null;
  console.log('csv download: ' + (log.checks.csv || 'NONE'));

  // Booth mode on a second page: clear button hidden, sound off at load.
  const booth = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await booth.goto(BASE + 'index.html?booth=1', { waitUntil: 'load' });
  log.checks.booth = await booth.evaluate(() => ({
    clearHidden: document.getElementById('clearBtn').classList.contains('hidden'),
    soundLabel: document.getElementById('soundBtn').textContent,
    bodyBooth: document.body.classList.contains('booth'),
  }));
  console.log('booth: ' + JSON.stringify(log.checks.booth));
  await booth.click('#startBtn');
  await booth.waitForTimeout(3000);
  log.checks.boothPlaying = await booth.evaluate(() => ({
    phase: document.getElementById('phase').textContent,
    targets: document.querySelectorAll('.target').length,
    soundAfterStart: document.getElementById('soundBtn').textContent,
  }));
  console.log('booth playing: ' + JSON.stringify(log.checks.boothPlaying));

  // Second screen board page, opened on the SAME page so it shares the
  // same localStorage. A fresh browser.newPage() gets a fresh context
  // with empty storage, which made the v0.5 first run read "No scores yet"
  // even though the game page board held all 8 entries. That was a test
  // artifact, not a game bug.
  await page.goto(BASE + 'board.html', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  log.checks.boardPage = await page.evaluate(() => ({
    best: document.getElementById('bestLine').textContent,
    rows: document.querySelectorAll('#liveBoard li').length,
    latest: document.getElementById('latestRound').textContent,
    firstRow: document.querySelector('#liveBoard li')?.textContent || '',
  }));
  console.log('board page: ' + JSON.stringify(log.checks.boardPage));

  log.finishedAt = new Date().toISOString();
  fs.writeFileSync(LOG_PATH, JSON.stringify(log, null, 2));
  console.log('console errors: ' + log.errors.length);
  log.errors.forEach((e) => console.log('  ERROR: ' + e));
  console.log('log written: ' + LOG_PATH);
  await browser.close();
})().catch((err) => {
  console.error('PLAYTEST FAILED: ' + err.message);
  try { fs.writeFileSync(LOG_PATH, JSON.stringify(log, null, 2)); } catch {}
  process.exit(1);
});
