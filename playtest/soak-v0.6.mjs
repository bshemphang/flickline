// Flickline v0.6 soak test: 30 full 60 second rounds back to back, the
// WAVEMIND style check. Cycles skilled, average, and casual bot players
// with real mouse clicks, tracks fps every second, and verifies after
// every round and at the end that scores and ranks are correct, the
// leaderboard holds the top 10, the round log caps at 20, and
// localStorage stays consistent. Attract mode is verified first, and
// its resume after the final auto reset is verified last.
// Run: node playtest/soak-v0.6.mjs (server must be up on 127.0.0.1:8765).
// Takes about 32 minutes. Writes playtest/soak-v0.6.json.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/pwtest/node_modules/playwright-core');
const fs = require('node:fs');

const EXE = '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';
const BASE = 'http://127.0.0.1:8765/';
const LOG_PATH = new URL('./soak-v0.6.json', import.meta.url).pathname;

const profiles = [];
for (let i = 0; i < 10; i++) {
  profiles.push(
    { name: 'skilled', delayMs: 120, missEvery: 0 },
    { name: 'average', delayMs: 300, missEvery: 0 },
    { name: 'casual', delayMs: 550, missEvery: 5 },
  );
}

function rankForScore(score) {
  if (score >= 15000) return 'S';
  if (score >= 11000) return 'A';
  if (score >= 7500) return 'B';
  if (score >= 4500) return 'C';
  return 'D';
}

const log = { version: '0.6.0', startedAt: new Date().toISOString(), rounds: [], errors: [], checks: {} };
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

  // Frames per second, one count per second, for the whole run.
  await page.evaluate(() => {
    window.__fps = [];
    window.__frames = 0;
    const tick = () => { window.__frames += 1; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    window.setInterval(() => { window.__fps.push(window.__frames); window.__frames = 0; }, 1000);
  });

  // Spawn and popup observers, reset per round.
  await page.evaluate(() => {
    window.__spawns = [];
    window.__popups = 0;
    window.__demoSpawns = 0;
    const layer = document.getElementById('targetLayer');
    new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.classList && node.classList.contains('target')) {
            const r = node.getBoundingClientRect();
            if (node.classList.contains('demo')) window.__demoSpawns += 1;
            else window.__spawns.push({ x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) });
          }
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

  // Attract mode first: 5 seconds of self play, then a real start.
  await page.waitForTimeout(6000);
  const attractBefore = await page.evaluate(() => ({
    demoSpawns: window.__demoSpawns,
    ghostCursor: !!document.querySelector('.ghost-cursor'),
    line: document.getElementById('attractLine').textContent,
    board: JSON.parse(localStorage.getItem('flickline-board-v1') || '[]').length,
    log: JSON.parse(localStorage.getItem('flickline-rounds-v1') || '[]').length,
  }));
  log.checks.attract = attractBefore;
  console.log('attract: ' + JSON.stringify(attractBefore));
  if (attractBefore.demoSpawns < 4) failures.push('attract spawned too few demo targets: ' + attractBefore.demoSpawns);
  if (!attractBefore.ghostCursor) failures.push('attract ghost cursor missing');
  if (attractBefore.board !== 0 || attractBefore.log !== 0) failures.push('attract wrote to storage');
  await page.click('#startBtn');
  await page.waitForTimeout(1500);
  const attractAfter = await page.evaluate(() => ({
    demoTargets: document.querySelectorAll('.target.demo').length,
    ghostCursor: !!document.querySelector('.ghost-cursor'),
    realTargets: document.querySelectorAll('.target:not(.demo)').length,
  }));
  log.checks.attractAfterStart = attractAfter;
  console.log('attract after start: ' + JSON.stringify(attractAfter));
  if (attractAfter.demoTargets !== 0 || attractAfter.ghostCursor) failures.push('demo did not stop cleanly on start');

  async function playRound(profile, index) {
    const fpsBefore = await page.evaluate(() => window.__fps.length);
    await page.evaluate(() => { window.__spawns = []; window.__popups = 0; });
    let actions = 0;
    // Regression check for the stale auto reset bug: a Play again click
    // inside the 8 second reset window must not drop the start screen
    // over the live round. Check once, 10 seconds in, past the window.
    const roundStart = Date.now();
    let midCheck = null;
    for (;;) {
      const done = await page.evaluate(() => !document.getElementById('endScreen').classList.contains('hidden'));
      if (done) break;
      if (!midCheck && Date.now() - roundStart > 10000) {
        midCheck = await page.evaluate(() => ({
          startHidden: document.getElementById('startScreen').classList.contains('hidden'),
          liveTargets: document.querySelectorAll('.target:not(.demo)').length,
        }));
      }
      const box = await page.evaluate(() => {
        const el = document.querySelector('.target:not(.demo)');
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
      spawns: window.__spawns,
      popups: window.__popups,
      fps: window.__fps,
    }));
    const fpsRound = end.fps.slice(fpsBefore);
    const fpsAvg = fpsRound.length ? Math.round(fpsRound.reduce((a, b) => a + b, 0) / fpsRound.length) : 0;
    const fpsMin = fpsRound.length ? Math.min(...fpsRound) : 0;
    const score = Number((end.line.match(/Score (\d+)/) || [])[1] || 0);
    const rank = (end.title.match(/Rank (\w)/) || [])[1] || '?';
    const gaps = [];
    for (let i = 1; i < end.spawns.length; i++) {
      gaps.push(Math.round(Math.hypot(end.spawns[i].x - end.spawns[i - 1].x, end.spawns[i].y - end.spawns[i - 1].y)));
    }
    const farEnough = gaps.filter((g) => g >= 140).length;
    const roundLog = {
      round: index + 1, profile: profile.name, score, rank,
      detail: end.detail, flick: end.flick,
      spawns: end.spawns.length, spawnGapOk: gaps.length ? farEnough + '/' + gaps.length : '0/0',
      popups: end.popups, actions, fpsAvg, fpsMin,
      startScreenHiddenAt10s: midCheck ? midCheck.startHidden : null,
    };
    log.rounds.push(roundLog);
    console.log('round ' + roundLog.round + ' ' + profile.name + ' score ' + score + ' rank ' + rank + ' spawns ' + end.spawns.length + ' gapOk ' + roundLog.spawnGapOk + ' popups ' + end.popups + ' fps avg ' + fpsAvg + ' min ' + fpsMin);
    console.log('  ' + end.detail + ' | ' + end.flick);
    if (midCheck && !midCheck.startHidden) failures.push('round ' + (index + 1) + ' start screen reappeared mid round (stale auto reset)');
    if (rank !== rankForScore(score)) failures.push('round ' + (index + 1) + ' rank ' + rank + ' does not match score ' + score);
    if (gaps.length && farEnough !== gaps.length) failures.push('round ' + (index + 1) + ' spawn gap failed ' + farEnough + '/' + gaps.length);
    if (fpsMin < 30) failures.push('round ' + (index + 1) + ' fps dipped to ' + fpsMin);
    return roundLog;
  }

  for (let i = 0; i < profiles.length; i++) {
    if (i > 0) {
      // Play again right away, no 8 second wait, to keep the soak moving.
      await page.click('#againBtn');
      await page.waitForTimeout(500);
    }
    await playRound(profiles[i], i);
    // Mid soak storage check every 10 rounds.
    if ((i + 1) % 10 === 0) {
      const mid = await page.evaluate(() => ({
        board: JSON.parse(localStorage.getItem('flickline-board-v1') || '[]'),
        log: JSON.parse(localStorage.getItem('flickline-rounds-v1') || '[]'),
      }));
      const sorted = [...mid.board].sort((a, b) => b.score - a.score);
      const boardOk = mid.board.length === Math.min(i + 1, 10) && JSON.stringify(mid.board) === JSON.stringify(sorted);
      const logOk = mid.log.length === Math.min(i + 1, 20);
      log.checks['midSoakRound' + (i + 1)] = { board: mid.board.length, log: mid.log.length, boardSorted: boardOk, logCapped: logOk };
      console.log('mid soak round ' + (i + 1) + ': board ' + mid.board.length + ' sorted ' + boardOk + ' | log ' + mid.log.length + ' capped ' + logOk);
      if (!boardOk) failures.push('board wrong at round ' + (i + 1));
      if (!logOk) failures.push('log wrong at round ' + (i + 1));
    }
  }

  // Final storage state after 30 rounds.
  const finalState = await page.evaluate(() => ({
    board: JSON.parse(localStorage.getItem('flickline-board-v1') || '[]'),
    log: JSON.parse(localStorage.getItem('flickline-rounds-v1') || '[]'),
    boardRaw: localStorage.getItem('flickline-board-v1') || '',
    logRaw: localStorage.getItem('flickline-rounds-v1') || '',
    summary: document.getElementById('roundSummary').textContent,
    boardRows: [...document.querySelectorAll('#boardList li')].map((li) => li.textContent),
    logRows: [...document.querySelectorAll('#roundLog li')].map((li) => li.textContent),
  }));
  const maxScore = Math.max(...log.rounds.map((r) => r.score));
  const finalChecks = {
    boardLength: finalState.board.length,
    boardTop: finalState.board[0] ? finalState.board[0].score : 0,
    boardSorted: JSON.stringify(finalState.board) === JSON.stringify([...finalState.board].sort((a, b) => b.score - a.score)),
    boardTopIsMax: finalState.board[0] ? finalState.board[0].score === maxScore : false,
    boardRanksOk: finalState.board.every((e, i) => finalState.boardRows[i] && finalState.boardRows[i].includes('Rank ' + rankForScore(e.score))),
    logLength: finalState.log.length,
    logNewestFirst: finalState.log.length > 1 ? finalState.log[0].at >= finalState.log[finalState.log.length - 1].at : true,
    logNewestScore: finalState.log[0] ? finalState.log[0].score : 0,
    lastRoundScore: log.rounds[29].score,
    summary: finalState.summary,
    boardRowsShown: finalState.boardRows.length,
    logRowsShown: finalState.logRows.length,
    boardJsonRoundTrip: JSON.stringify(JSON.parse(finalState.boardRaw)) === finalState.boardRaw,
    logJsonRoundTrip: JSON.stringify(JSON.parse(finalState.logRaw)) === finalState.logRaw,
  };
  log.checks.final = finalChecks;
  console.log('final: ' + JSON.stringify(finalChecks, null, 2));
  if (finalState.board.length !== 10) failures.push('final board length ' + finalState.board.length + ', expected 10');
  if (!finalChecks.boardSorted) failures.push('final board not sorted');
  if (!finalChecks.boardTopIsMax) failures.push('final board top is not the max round score');
  if (!finalChecks.boardRanksOk) failures.push('rendered board ranks do not match scores');
  if (finalState.log.length !== 20) failures.push('final log length ' + finalState.log.length + ', expected 20');
  if (!finalChecks.logNewestFirst) failures.push('final log not newest first');
  if (finalState.log[0].score !== log.rounds[29].score) failures.push('final log newest is not round 30');
  if (!finalChecks.boardJsonRoundTrip || !finalChecks.logJsonRoundTrip) failures.push('storage JSON round trip failed');

  // CSV download after the soak.
  const downloadPromise = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
  await page.click('#csvBtn');
  const download = await downloadPromise;
  log.checks.csv = download ? download.suggestedFilename() : null;
  console.log('csv download: ' + (log.checks.csv || 'NONE'));
  if (!download) failures.push('CSV download failed after soak');

  // Auto reset returns to the start screen and attract resumes, with
  // the board and log untouched.
  await page.waitForTimeout(9500);
  const afterReset = await page.evaluate(() => ({
    startVisible: !document.getElementById('startScreen').classList.contains('hidden'),
    attractClass: document.getElementById('startScreen').classList.contains('attract'),
    ghostCursor: !!document.querySelector('.ghost-cursor'),
    demoSpawns: window.__demoSpawns,
    board: JSON.parse(localStorage.getItem('flickline-board-v1') || '[]').length,
    log: JSON.parse(localStorage.getItem('flickline-rounds-v1') || '[]').length,
  }));
  log.checks.afterReset = afterReset;
  console.log('after auto reset: ' + JSON.stringify(afterReset));
  if (!afterReset.startVisible) failures.push('auto reset did not return to start screen');
  if (!afterReset.attractClass || !afterReset.ghostCursor) failures.push('attract did not resume after auto reset');
  if (afterReset.board !== 10 || afterReset.log !== 20) failures.push('storage changed during attract after reset');

  const allFps = log.rounds.flatMap((r) => [r.fpsAvg]);
  log.checks.fpsOverall = {
    avgOfAvgs: Math.round(allFps.reduce((a, b) => a + b, 0) / allFps.length),
    lowestRoundMin: Math.min(...log.rounds.map((r) => r.fpsMin)),
    lowestRoundAvg: Math.min(...log.rounds.map((r) => r.fpsAvg)),
  };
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
  console.error('SOAK FAILED: ' + err.message);
  try { fs.writeFileSync(LOG_PATH, JSON.stringify(log, null, 2)); } catch {}
  process.exit(1);
});
