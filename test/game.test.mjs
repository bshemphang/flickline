import {
  ATTRACT_HIT_CHANCE,
  BLITZ_SECONDS,
  BOT_DIFFICULTIES,
  CHAIN_BONUS,
  CHAIN_LENGTH,
  DECOY_CHANCE,
  DECOY_PENALTY,
  GOLD_CHANCE,
  MIN_SPAWN_GAP_PX,
  OVERDRIVE_MULT,
  OVERDRIVE_STREAK,
  ROUND_SECONDS,
  ROUNDS_LOG_LIMIT,
  TARGET_LIFETIME_MS,
  TOUCH_MIN_TARGET_PX,
  appendRoundLog,
  applyChainClear,
  applyDecoyHit,
  applyExpiry,
  applyHit,
  applyMiss,
  attractHit,
  attractPhaseAt,
  accuracy,
  averageFlickPx,
  averageReactionMs,
  buildCrowdPrompts,
  buildBotGhost,
  buildProGhost,
  chainSpawnWindow,
  classifyPlaystyle,
  compareFlickToBenchmarks,
  createChainPoints,
  decodeCardPayload,
  decoyChanceFor,
  effectiveTargetSizePx,
  encodeCardPayload,
  evaluateTempoCadence,
  entriesForMode,
  duelTargetScore,
  flickDistance,
  flickVelocityPxPerSec,
  ghostHitDelta,
  ghostStateAt,
  hasMeaningfulPointerMovement,
  isDecoyRoll,
  isGoldRoll,
  isOverdrive,
  isValidInitials,
  isWarmupTargetForMode,
  leaderboardToCsv,
  medianReactionMs,
  modeConfig,
  newRound,
  offlineCardSummary,
  paceDelta,
  percentileForScore,
  pointsForHit,
  pointsToNextRank,
  rampForElapsed,
  rankForScore,
  roundsToCsv,
  shouldReplaceGhost,
  spawnFarEnough,
  summarizeBoardSession,
  summarizeRounds,
  targetPositionIsClear,
  tierForRank,
  tierInfoForScore,
  topScores,
  walkAwayState,
  withInitials,
  CROSSHAIR_COLORS,
  CROSSHAIR_PRESETS,
} from '../src/logic.js';
import {
  applyDuelFault,
  applyDuelHit,
  createDuelState,
  duelBotShouldHit,
  duelLockDurationMs,
  duelWinnerAtTime,
  isTooLateForSteal,
} from '../src/duel.js';
import { toneFor, musicPatternFor } from '../src/sound.js';
import { buildIcosahedron, buildOctahedron, rotatePoint3D, project3D } from '../src/stage3d.js';
import { encodeQrMatrix } from '../src/qr.js';
import { matchSpawnHits, replayScoreAt } from '../src/card.js';
import { PRO_DATA } from '../src/pro-data.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok - ' + name);
}

check('round is 60 seconds', () => {
  assert.equal(ROUND_SECONDS, 60);
});

check('normal fast hit pays 100 plus combo plus speed bonus', () => {
  assert.equal(pointsForHit({ kind: 'normal' }, 1, 200), 130);
});

check('VS Duel HP math, lock timing, win bounds, and steal grace are deterministic', () => {
  let state = createDuelState();
  assert.equal(state.playerHp, 100);
  assert.equal(state.botHp, 100);
  state = applyDuelHit(state, 'player', 'normal', true);
  assert.equal(state.botHp, 90);
  state = applyDuelHit(state, 'bot', 'gold');
  assert.equal(state.playerHp, 86);
  state = applyDuelFault(state, 'player', 'decoy');
  assert.equal(state.playerHp, 68);
  assert.equal(duelWinnerAtTime(state), 'bot');
  assert.ok(duelLockDurationMs({ reactionMs: 520, travelMsPer300Px: 380 }, 300) > duelLockDurationMs({ reactionMs: 230, travelMsPer300Px: 150 }, 300));
  assert.equal(duelBotShouldHit({ accuracyPct: 60 }, 1), true);
  assert.equal(duelBotShouldHit({ accuracyPct: 60 }, 1), true);
  assert.equal(duelBotShouldHit({ accuracyPct: 60 }, 2), false);
  assert.equal(isTooLateForSteal({ x: 100, y: 100 }, [{ x: 100, y: 100, radius: 32, at: 1000 }], 1199), true);
  assert.equal(isTooLateForSteal({ x: 180, y: 100 }, [{ x: 100, y: 100, radius: 32, at: 1000 }], 1100), false);
  assert.equal(isTooLateForSteal({ x: 100, y: 100 }, [{ x: 100, y: 100, radius: 32, at: 1000 }], 1201), false);
});

check('gold hit pays more than normal hit', () => {
  assert.equal(pointsForHit({ kind: 'gold' }, 1, 200), 280);
  assert.ok(pointsForHit({ kind: 'gold' }, 1, 500) > pointsForHit({ kind: 'normal' }, 1, 500));
});

check('fastest hits pay more: 35 at 150 ms or under, 25 at 250, 10 at 400', () => {
  assert.equal(pointsForHit({ kind: 'normal' }, 1, 100), 140);
  assert.equal(pointsForHit({ kind: 'normal' }, 1, 150), 140);
  assert.equal(pointsForHit({ kind: 'normal' }, 1, 151), 130);
  assert.equal(pointsForHit({ kind: 'normal' }, 1, 250), 130);
  assert.equal(pointsForHit({ kind: 'normal' }, 1, 251), 115);
  assert.equal(pointsForHit({ kind: 'normal' }, 1, 400), 115);
  assert.equal(pointsForHit({ kind: 'normal' }, 1, 401), 105);
  assert.equal(pointsForHit({ kind: 'gold' }, 1, 100), 290);
});

check('hit raises score, hits, shots and combo', () => {
  const after = applyHit(newRound(), { kind: 'normal' }, 300);
  assert.equal(after.hits, 1);
  assert.equal(after.shots, 1);
  assert.equal(after.combo, 1);
  assert.equal(after.score, 115);
});

check('miss costs 25, resets combo, never goes below zero', () => {
  const round = { ...newRound(), score: 10, combo: 4, shots: 2 };
  const after = applyMiss(round);
  assert.equal(after.score, 0);
  assert.equal(after.combo, 0);
  assert.equal(after.shots, 3);
});

check('accuracy and average reaction are correct', () => {
  let round = newRound();
  round = applyHit(round, { kind: 'normal' }, 200);
  round = applyHit(round, { kind: 'normal' }, 400);
  round = applyMiss(round);
  assert.equal(accuracy(round), 67);
  assert.equal(averageReactionMs(round), 300);
});

check('rank bands are S A B C D, tuned in v0.5 so S is earned', () => {
  assert.equal(rankForScore(15000), 'S');
  assert.equal(rankForScore(14999), 'A');
  assert.equal(rankForScore(11000), 'A');
  assert.equal(rankForScore(10999), 'B');
  assert.equal(rankForScore(7500), 'B');
  assert.equal(rankForScore(7499), 'C');
  assert.equal(rankForScore(4500), 'C');
  assert.equal(rankForScore(4499), 'D');
  assert.equal(rankForScore(0), 'D');
});

check('points to next rank is correct, null at S', () => {
  assert.deepEqual(pointsToNextRank(0), { nextRank: 'C', points: 4500 });
  assert.deepEqual(pointsToNextRank(5000), { nextRank: 'B', points: 2500 });
  assert.deepEqual(pointsToNextRank(12000), { nextRank: 'S', points: 3000 });
  assert.equal(pointsToNextRank(15000), null);
  assert.equal(pointsToNextRank(20000), null);
});

check('leaderboard sorts by score and keeps top 10', () => {
  const entries = Array.from({ length: 12 }, (_, i) => ({ score: (i + 1) * 100, avgMs: 300 }));
  const top = topScores(entries, 10);
  assert.equal(top.length, 10);
  assert.equal(top[0].score, 1200);
  assert.equal(top[9].score, 300);
});

check('gold chance is 12 percent', () => {
  assert.equal(isGoldRoll(0.11), true);
  assert.equal(isGoldRoll(0.12), false);
  assert.ok(TARGET_LIFETIME_MS > 0);
});

check('flick distance is straight line pixels', () => {
  assert.equal(flickDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  assert.equal(flickDistance(null, { x: 3, y: 4 }), 0);
  assert.equal(flickDistance({ x: 10, y: 10 }, { x: 10, y: 10 }), 0);
});

check('first hit records no flick, later hits record flick distance', () => {
  let round = newRound();
  round = applyHit(round, { kind: 'normal' }, 200, 0);
  assert.equal(round.flickCount, 0);
  assert.equal(averageFlickPx(round), 0);
  round = applyHit(round, { kind: 'normal' }, 200, 250);
  round = applyHit(round, { kind: 'normal' }, 200, 150);
  assert.equal(round.flickCount, 2);
  assert.equal(round.flickTotalPx, 400);
  assert.equal(round.longestFlickPx, 250);
  assert.equal(averageFlickPx(round), 200);
});

check('ramp has three phases, targets shrink and speed up', () => {
  const early = rampForElapsed(0);
  const mid = rampForElapsed(25);
  const late = rampForElapsed(50);
  assert.equal(early.phase, 1);
  assert.equal(mid.phase, 2);
  assert.equal(late.phase, 3);
  assert.deepEqual([early.sizePx, early.lifetimeMs, early.spawnMs], [64, 1200, 650]);
  assert.deepEqual([mid.sizePx, mid.lifetimeMs, mid.spawnMs], [60, 1150, 600]);
  assert.deepEqual([late.sizePx, late.lifetimeMs, late.spawnMs], [56, 1050, 550]);
  assert.ok(early.sizePx > mid.sizePx && mid.sizePx > late.sizePx);
  assert.ok(early.lifetimeMs > mid.lifetimeMs && mid.lifetimeMs > late.lifetimeMs);
  assert.ok(early.spawnMs > mid.spawnMs && mid.spawnMs > late.spawnMs);
});

check('spawn gap forces a real flick between targets', () => {
  assert.equal(MIN_SPAWN_GAP_PX, 140);
  assert.equal(spawnFarEnough(null, { x: 100, y: 100 }), true);
  assert.equal(spawnFarEnough({ x: 100, y: 100 }, { x: 100, y: 100 }), false);
  assert.equal(spawnFarEnough({ x: 0, y: 0 }, { x: 100, y: 0 }), false);
  assert.equal(spawnFarEnough({ x: 0, y: 0 }, { x: 140, y: 0 }), true);
  assert.equal(spawnFarEnough({ x: 0, y: 0 }, { x: 3, y: 4 }, 5), true);
});

check('initials are exactly 3 letters A to Z', () => {
  assert.equal(isValidInitials('ABC'), true);
  assert.equal(isValidInitials('AB'), false);
  assert.equal(isValidInitials('ABCD'), false);
  assert.equal(isValidInitials('ab1'), false);
  assert.equal(isValidInitials(''), false);
  assert.equal(isValidInitials(null), false);
});

check('initials attach to the matching board entry only', () => {
  const entries = [
    { name: 'YOU', score: 5000, at: 't1' },
    { name: 'YOU', score: 3000, at: 't2' },
  ];
  const named = withInitials(entries, 't1', 'ACE');
  assert.equal(named[0].name, 'ACE');
  assert.equal(named[1].name, 'YOU');
  assert.deepEqual(withInitials(entries, 't1', 'AB'), entries);
  assert.deepEqual(withInitials(entries, 't9', 'ACE'), entries);
});

check('round log exports as CSV with a header', () => {
  assert.equal(roundsToCsv([]), 'score,rank,accuracy,avgMs,flickPx,longestPx,bestCombo,at');
  const csv = roundsToCsv([{ score: 5000, rank: 'C', accuracy: 90, avgMs: 300, flickPx: 200, longestPx: 400, bestCombo: 12, at: '2026-12-01T00:00:00Z' }]);
  assert.equal(csv.split('\n').length, 2);
  assert.ok(csv.startsWith('score,rank,accuracy,avgMs,flickPx,longestPx,bestCombo,at\n5000,C,90,300,200,400,12,2026-12-01T00:00:00Z'));
});

check('10 hit streak earns one shield, at most one held', () => {
  let round = newRound();
  for (let i = 0; i < 10; i++) round = applyHit(round, { kind: 'normal' }, 200);
  assert.equal(round.shields, 1);
  assert.equal(round.shieldsEarned, 1);
  for (let i = 0; i < 10; i++) round = applyHit(round, { kind: 'normal' }, 200);
  assert.equal(round.shields, 1);
  assert.equal(round.shieldsEarned, 1);
});

check('shield absorbs one miss, combo and score untouched', () => {
  let round = newRound();
  for (let i = 0; i < 10; i++) round = applyHit(round, { kind: 'normal' }, 200);
  const scoreBefore = round.score;
  round = applyMiss(round);
  assert.equal(round.shields, 0);
  assert.equal(round.shieldsUsed, 1);
  assert.equal(round.combo, 10);
  assert.equal(round.score, scoreBefore);
  assert.equal(round.shots, 11);
});

check('miss without a shield costs 25 and resets combo', () => {
  let round = newRound();
  round = applyHit(round, { kind: 'normal' }, 200);
  const after = applyMiss(round);
  assert.equal(after.combo, 0);
  assert.equal(after.shieldsUsed, 0);
});

check('faded target breaks combo, no score or shot cost, shield stays held', () => {
  let round = newRound();
  for (let i = 0; i < 10; i++) round = applyHit(round, { kind: 'normal' }, 200);
  assert.equal(round.combo, 10);
  assert.equal(round.shields, 1);
  const scoreBefore = round.score;
  const shotsBefore = round.shots;
  round = applyExpiry(round);
  assert.equal(round.combo, 0);
  assert.equal(round.score, scoreBefore);
  assert.equal(round.shots, shotsBefore);
  assert.equal(round.shields, 1);
  assert.equal(round.shieldsUsed, 0);
  assert.equal(round.bestCombo, 10);
});

check('expiry on a fresh round with no combo changes nothing', () => {
  const round = applyExpiry(newRound());
  assert.equal(round.combo, 0);
  assert.equal(round.score, 0);
  assert.equal(round.shots, 0);
});

check('sound tones exist for every game event', () => {
  for (const event of ['start', 'hit', 'gold', 'miss', 'shield', 'end', 'rank', 'phase']) {
    const tone = toneFor(event);
    assert.ok(tone, event + ' has a tone');
    assert.ok(tone.freq > 0, event + ' has a frequency');
    assert.ok(tone.durationMs > 0, event + ' has a duration');
  }
  assert.notEqual(toneFor('gold').freq, toneFor('hit').freq);
});

check('unknown sound event returns null', () => {
  assert.equal(toneFor('nope'), null);
  assert.equal(toneFor(''), null);
});

check('round log caps at 20, newest first', () => {
  assert.equal(ROUNDS_LOG_LIMIT, 20);
  let log = [];
  for (let i = 1; i <= 25; i++) {
    log = appendRoundLog(log, { score: i * 100, rank: 'D', accuracy: 90, avgMs: 300, flickPx: 100, longestPx: 200, bestCombo: 5, at: '2026-11-30T00:00:00Z' });
  }
  assert.equal(log.length, 20);
  assert.equal(log[0].score, 2500);
  assert.equal(log[19].score, 600);
});

check('round summary math is correct', () => {
  const summary = summarizeRounds([
    { score: 100, accuracy: 80 },
    { score: 300, accuracy: 100 },
  ]);
  assert.equal(summary.rounds, 2);
  assert.equal(summary.bestScore, 300);
  assert.equal(summary.averageScore, 200);
  assert.equal(summary.bestAccuracy, 100);
  assert.deepEqual(summarizeRounds([]), { rounds: 0, bestScore: 0, averageScore: 0, bestAccuracy: 0 });
});

check('attract mode hits 85 percent of demo targets', () => {
  assert.equal(ATTRACT_HIT_CHANCE, 0.85);
  assert.equal(attractHit(0), true);
  assert.equal(attractHit(0.84), true);
  assert.equal(attractHit(0.85), false);
  assert.equal(attractHit(0.99), false);
});

check('attract demo points use the same hit math as a real round', () => {
  // Ten demo hits with a growing combo, one gold in the middle.
  let score = 0;
  let combo = 0;
  for (let i = 0; i < 10; i++) {
    combo += 1;
    score += pointsForHit({ kind: i === 4 ? 'gold' : 'normal' }, combo, 250);
  }
  assert.equal(score, 1675);
  assert.ok(score > 0);
});

check('attract hit rate over 1000 rolls lands near 85 percent', () => {
  let seed = 20261201;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  let hits = 0;
  for (let i = 0; i < 1000; i++) if (attractHit(rand())) hits += 1;
  assert.ok(hits >= 800 && hits <= 900, 'hits were ' + hits);
});

// 30 player soak, node side: 30 full rounds back to back across three
// skill profiles, feeding the same leaderboard and round log the page
// uses. Mirrors the WAVEMIND soak: stability, correct scores and ranks,
// board capped at 10, log capped at 20, storage round trips clean.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SOAK_PROFILES = [
  { name: 'skilled', hitChance: 0.98, reactionBase: 120, reactionJitter: 40, missChance: 0 },
  { name: 'average', hitChance: 0.9, reactionBase: 300, reactionJitter: 80, missChance: 0.01 },
  { name: 'casual', hitChance: 0.75, reactionBase: 550, reactionJitter: 120, missChance: 0.05 },
];

function simulateSoakRound(profile, rand, index) {
  let round = newRound();
  let lastFlick = null;
  for (let spawn = 0; spawn < 120; spawn++) {
    const roll = rand();
    if (roll < profile.hitChance) {
      const reaction = Math.round(profile.reactionBase + (rand() - 0.5) * 2 * profile.reactionJitter);
      const flick = lastFlick === null ? 0 : Math.round(100 + rand() * 700);
      round = applyHit(round, { kind: rand() < GOLD_CHANCE ? 'gold' : 'normal' }, Math.max(40, reaction), flick);
      lastFlick = flick;
    } else if (rand() < profile.missChance) {
      round = applyMiss(round);
    }
    // Any other spawn fades unclicked, which is not a miss.
  }
  const at = new Date(Date.UTC(2026, 11, 1, 0, index, 0)).toISOString();
  return {
    score: round.score,
    rank: rankForScore(round.score),
    accuracy: accuracy(round),
    avgMs: averageReactionMs(round),
    flickPx: averageFlickPx(round),
    longestPx: round.longestFlickPx,
    bestCombo: round.bestCombo,
    hits: round.hits,
    shots: round.shots,
    at,
  };
}

check('touch play lifts small targets to 48px, leaves big targets alone', () => {
  assert.equal(TOUCH_MIN_TARGET_PX, 48);
  assert.equal(effectiveTargetSizePx(40, true), 48);
  assert.equal(effectiveTargetSizePx(52, true), 52);
  assert.equal(effectiveTargetSizePx(64, true), 64);
  assert.equal(effectiveTargetSizePx(40, false), 40);
  assert.equal(effectiveTargetSizePx(64, false), 64);
});

check('touch size for every ramp phase is at least 48px', () => {
  for (const elapsed of [0, 25, 50]) {
    const ramp = rampForElapsed(elapsed);
    assert.ok(effectiveTargetSizePx(ramp.sizePx, true) >= 48, 'phase ' + ramp.phase + ' touch size');
    assert.equal(effectiveTargetSizePx(ramp.sizePx, false), ramp.sizePx);
  }
});

check('soak: 30 rounds back to back keep board at 10, log at 20, ranks correct', () => {
  const rand = mulberry32(20261201);
  let board = [];
  let log = [];
  const allScores = [];
  const ranksSeen = new Set();
  for (let i = 0; i < 30; i++) {
    const entry = simulateSoakRound(SOAK_PROFILES[i % 3], rand, i);
    allScores.push(entry.score);
    ranksSeen.add(entry.rank);
    assert.equal(entry.rank, rankForScore(entry.score));
    assert.ok(entry.score >= 0, 'score never negative');
    assert.ok(entry.accuracy >= 0 && entry.accuracy <= 100, 'accuracy in range');
    assert.equal(entry.accuracy, Math.round((entry.hits / entry.shots) * 100));
    board = topScores([...board, { ...entry, name: 'YOU' }], 10);
    log = appendRoundLog(log, entry);
    assert.ok(board.length <= 10, 'board never over 10 mid soak');
    assert.ok(log.length <= 20, 'log never over 20 mid soak');
  }
  assert.equal(board.length, 10);
  assert.equal(log.length, 20);
  assert.equal(board[0].score, Math.max(...allScores));
  for (let i = 1; i < board.length; i++) assert.ok(board[i - 1].score >= board[i].score, 'board sorted high to low');
  assert.ok(log[0].at > log[19].at, 'log newest first');
  assert.equal(log[0].score, allScores[29]);
  assert.ok(ranksSeen.size >= 2, 'soak covers more than one rank, saw ' + [...ranksSeen].join(','));
  const summary = summarizeRounds(log);
  assert.equal(summary.rounds, 20);
  assert.equal(summary.bestScore, Math.max(...log.map((e) => e.score)));
  assert.equal(summary.bestAccuracy, Math.max(...log.map((e) => e.accuracy)));
  // localStorage consistency: JSON round trip loses nothing.
  assert.deepEqual(JSON.parse(JSON.stringify(board)), board);
  assert.deepEqual(JSON.parse(JSON.stringify(log)), log);
  assert.equal(roundsToCsv(log).split('\n').length, 21);
});

check('blitz mode is 30 seconds and starts at phase 2 speed before phase 3', () => {
  assert.equal(BLITZ_SECONDS, 30);
  assert.equal(modeConfig('blitz').seconds, 30);
  assert.equal(modeConfig('unknown').id, 'classic');
  const firstHalf = rampForElapsed(5, 'blitz');
  const secondHalf = rampForElapsed(20, 'blitz');
  assert.equal(firstHalf.phase, 2);
  assert.equal(firstHalf.sizePx, 56);
  assert.equal(secondHalf.phase, 3);
  assert.equal(secondHalf.sizePx, 48);
  assert.ok(secondHalf.spawnMs < firstHalf.spawnMs);
});

check('blitz mode rank bands and pointsToNextRank scale for 30s sprints', () => {
  assert.equal(rankForScore(8000, 'blitz'), 'S');
  assert.equal(rankForScore(7999, 'blitz'), 'A');
  assert.equal(rankForScore(6000, 'blitz'), 'A');
  assert.equal(rankForScore(4000, 'blitz'), 'B');
  assert.equal(rankForScore(2200, 'blitz'), 'C');
  assert.equal(rankForScore(1000, 'blitz'), 'D');
  assert.deepEqual(pointsToNextRank(7000, 'blitz'), { nextRank: 'S', points: 1000 });
  assert.equal(pointsToNextRank(8000, 'blitz'), null);
});

check('Easy has a separate, forgiving ramp and delays extra pressure', () => {
  assert.equal(modeConfig('easy').seconds, ROUND_SECONDS);
  assert.deepEqual(rampForElapsed(0, 'easy'), { phase: 1, sizePx: 72, lifetimeMs: 1600, spawnMs: 900, maxTargets: 2 });
  assert.deepEqual(rampForElapsed(20, 'easy'), { phase: 2, sizePx: 64, lifetimeMs: 1400, spawnMs: 800, maxTargets: 2 });
  assert.deepEqual(rampForElapsed(40, 'easy'), { phase: 3, sizePx: 52, lifetimeMs: 1100, spawnMs: 650, maxTargets: 3 });
  assert.equal(isWarmupTargetForMode(3, 10, 'easy'), true);
  assert.equal(isWarmupTargetForMode(7, 10, 'easy'), false);
  assert.equal(isWarmupTargetForMode(7, 20, 'easy'), false);
  assert.equal(chainSpawnWindow(2, 1, 'easy'), false);
  assert.equal(chainSpawnWindow(6, 14.9, 'easy'), false);
  assert.equal(chainSpawnWindow(6, 15, 'easy'), true);
  assert.equal(decoyChanceFor('easy', 10), 0);
  assert.equal(decoyChanceFor('easy', 20), 0.05);
  assert.equal(decoyChanceFor('easy', 40), DECOY_CHANCE);
  assert.equal(rankForScore(4500, 'easy'), 'B');
  assert.equal(rankForScore(4500, 'classic'), 'C');
  assert.equal(duelTargetScore('blitz'), 5000);
  assert.equal(duelTargetScore('easy'), 12600);
});

check('synthetic bot pace profiles are deterministic and explicitly distinct from measured players', () => {
  assert.deepEqual(Object.keys(BOT_DIFFICULTIES), ['easy', 'medium', 'hard', 'pro']);
  const easy = buildBotGhost('classic', 'easy');
  const easyAgain = buildBotGhost('classic', 'easy');
  const medium = buildBotGhost('classic', 'medium');
  const hard = buildBotGhost('classic', 'hard');
  const pro = buildBotGhost('classic', 'pro');
  assert.deepEqual(easy, easyAgain);
  assert.equal(easy.isBot, true);
  assert.ok(easy.label.includes('synthetic'));
  assert.ok(easy.score < medium.score && medium.score < hard.score && hard.score < pro.score);
  for (const ghost of [easy, medium, hard, pro]) {
    assert.ok(ghost.events.every((event, index) => event.tMs >= 0 && (index === 0 || event.tMs >= ghost.events[index - 1].tMs)));
    assert.ok(ghost.events.every((event) => event.tMs < 60000));
  }
  const mediumBlitz = buildBotGhost('blitz', 'medium');
  assert.ok(mediumBlitz.score > 0 && mediumBlitz.score < medium.score);
  assert.equal(ghostStateAt(pro, 60000).score, pro.score);
});

check('ghostHitDelta pays the score jump of each ghost event and nothing for bad indexes', () => {
  const ghost = {
    events: [
      { tMs: 540, nx: 0.2, ny: 0.3, score: 105, kind: 'hit' },
      { tMs: 1080, nx: 0.6, ny: 0.4, score: 360, kind: 'gold' },
      { tMs: 1620, nx: 0.4, ny: 0.7, score: 660, kind: 'chain' },
      { tMs: 2160, nx: 0.8, ny: 0.2, score: 510, kind: 'decoy' },
    ],
  };
  assert.deepEqual(ghostHitDelta(ghost, 0), { delta: 105, kind: 'hit', score: 105 });
  assert.deepEqual(ghostHitDelta(ghost, 1), { delta: 255, kind: 'gold', score: 360 });
  assert.deepEqual(ghostHitDelta(ghost, 2), { delta: 300, kind: 'chain', score: 660 });
  assert.deepEqual(ghostHitDelta(ghost, 3), { delta: -150, kind: 'decoy', score: 510 });
  assert.equal(ghostHitDelta(ghost, -1), null);
  assert.equal(ghostHitDelta(ghost, 4), null);
  assert.equal(ghostHitDelta(null, 0), null);
  const line = buildProGhost('classic');
  const deltas = line.events.map((_, index) => ghostHitDelta(line, index).delta);
  assert.ok(deltas.every((delta) => delta >= 0));
  assert.equal(deltas.reduce((sum, delta) => sum + delta, 0), line.score);
});

check('ghost reticle dwells on each hit before flicking to the next', () => {
  const ghost = {
    events: [
      { tMs: 1000, nx: 0.2, ny: 0.3, score: 105, kind: 'hit' },
      { tMs: 2000, nx: 0.8, ny: 0.6, score: 210, kind: 'hit' },
    ],
  };
  assert.equal(ghostStateAt(ghost, 1100).nx, 0.2);
  assert.equal(ghostStateAt(ghost, 1100).ny, 0.3);
  assert.equal(ghostStateAt(ghost, 1100).score, 105);
  assert.equal(ghostStateAt(ghost, 1400).nx, 0.2);
  const mid = ghostStateAt(ghost, 1600);
  assert.ok(mid.nx > 0.2 && mid.nx < 0.8);
  assert.equal(mid.score, 105);
  const late = ghostStateAt(ghost, 1900);
  assert.ok(late.nx > 0.75);
});

check('ghost hits pop visibly: echo burst, floating points, reticle click', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.match(source, /ghostHitDelta\(activeGhost, gs\.eventIndex\)/);
  assert.match(source, /addGhostHitFx\(curPos, hit\.kind\)/);
  assert.match(source, /showPopup\(gx, gy, 'LINE ' \+ \(hit\.delta >= 0 \? '\+' : ''\) \+ hit\.delta, 'ghost'\)/);
  assert.ok(css.includes('.popup.ghost'));
  assert.ok(css.includes('.ghost-reticle.ghost-hit'));
});

check('reticle presets use shape names and all six static color choices are available', () => {
  assert.deepEqual(CROSSHAIR_PRESETS.map((preset) => preset.label), ['Cross', 'Dot', 'Cross + Dot', 'Ring + Dot', 'Small Cross']);
  assert.equal(CROSSHAIR_PRESETS.every((preset) => preset.shape && preset.defaultColor), true);
  assert.deepEqual(CROSSHAIR_COLORS.map((color) => color.label), ['Cyan', 'Green', 'Pink', 'White', 'Orange', 'Blue']);
});

check('flick velocity computes pixels per second and guards invalid input', () => {
  assert.equal(flickVelocityPxPerSec(250, 250), 1000);
  assert.equal(flickVelocityPxPerSec(400, 200), 2000);
  assert.equal(flickVelocityPxPerSec(0, 200), 0);
  assert.equal(flickVelocityPxPerSec(200, 0), 0);
});

check('playstyle profiler classifies distinct archetypes with coaching tips', () => {
  assert.equal(classifyPlaystyle(newRound()).title, 'Warming Up');
  const lightning = { ...newRound(), hits: 50, shots: 52, reactionTotalMs: 50 * 160, flickTotalPx: 49 * 260, flickCount: 49, longestFlickPx: 400, bestCombo: 18 };
  assert.equal(classifyPlaystyle(lightning).title, 'Lightning Flicker');
  const precision = { ...newRound(), hits: 40, shots: 41, reactionTotalMs: 40 * 280, flickTotalPx: 39 * 180, flickCount: 39, longestFlickPx: 300, bestCombo: 15 };
  assert.equal(classifyPlaystyle(precision).title, 'Laser Precision');
  const combo = { ...newRound(), hits: 30, shots: 35, reactionTotalMs: 30 * 260, flickTotalPx: 29 * 190, flickCount: 29, longestFlickPx: 300, bestCombo: 28 };
  assert.equal(classifyPlaystyle(combo).title, 'Combo Machine');
  const sniper = { ...newRound(), hits: 20, shots: 22, reactionTotalMs: 20 * 290, flickTotalPx: 19 * 210, flickCount: 19, longestFlickPx: 460, bestCombo: 8 };
  assert.equal(classifyPlaystyle(sniper).title, 'Long-Range Sniper');
  const speed = { ...newRound(), hits: 15, shots: 22, reactionTotalMs: 15 * 200, flickTotalPx: 14 * 160, flickCount: 14, longestFlickPx: 250, bestCombo: 5 };
  assert.equal(classifyPlaystyle(speed).title, 'Speed Demon');
  const grinder = { ...newRound(), hits: 15, shots: 25, reactionTotalMs: 15 * 340, flickTotalPx: 14 * 180, flickCount: 14, longestFlickPx: 260, bestCombo: 4 };
  assert.equal(classifyPlaystyle(grinder).title, 'Clutch Grinder');
  assert.ok(classifyPlaystyle(grinder).tip.length > 10);
});

check('board session summary computes booth telemetry accurately', () => {
  assert.deepEqual(summarizeBoardSession([], []), {
    totalRounds: 0,
    bestScore: 0,
    fastestAvgMs: 0,
    longestFlickPx: 0,
    averageScore: 0,
    bestAccuracy: 0,
  });
  const board = [{ score: 16200, avgMs: 180 }, { score: 12000, avgMs: 240 }];
  const rounds = [
    { score: 12000, accuracy: 88, avgMs: 240, longestPx: 390 },
    { score: 16200, accuracy: 96, avgMs: 175, longestPx: 510 },
  ];
  const session = summarizeBoardSession(board, rounds);
  assert.equal(session.totalRounds, 2);
  assert.equal(session.bestScore, 16200);
  assert.equal(session.fastestAvgMs, 175);
  assert.equal(session.longestFlickPx, 510);
  assert.equal(session.bestAccuracy, 96);
});

check('v1.0 sound cues shieldEarn and tick have valid tones', () => {
  for (const event of ['shieldEarn', 'tick']) {
    const tone = toneFor(event);
    assert.ok(tone && tone.freq > 0 && tone.durationMs > 0, event + ' tone valid');
  }
});

check('overdrive activates at combo 15 and multiplies hit points by 1.25x', () => {
  assert.equal(OVERDRIVE_STREAK, 15);
  assert.equal(OVERDRIVE_MULT, 1.25);
  assert.equal(isOverdrive({ combo: 14 }), false);
  assert.equal(isOverdrive({ combo: 15 }), true);
  // Base 100 + combo cap 50 + fast 35 = 185 at combo 14; 185 * 1.25 = 231 at combo 15.
  assert.equal(pointsForHit({ kind: 'normal' }, 14, 150), 185);
  assert.equal(pointsForHit({ kind: 'normal' }, 15, 150), 231);
});

check('flick chain generates well-spaced points and awards chain clear bonus', () => {
  const rand = mulberry32(424242);
  const pts = createChainPoints(900, 480, 56, CHAIN_LENGTH, rand);
  assert.equal(pts.length, 3);
  for (const p of pts) {
    assert.ok(p.x >= 56 && p.x <= 844);
    assert.ok(p.y >= 56 && p.y <= 424);
  }
  assert.ok(flickDistance(pts[0], pts[1]) >= MIN_SPAWN_GAP_PX);
  assert.ok(flickDistance(pts[1], pts[2]) >= MIN_SPAWN_GAP_PX);

  let r = newRound();
  r = applyChainClear(r);
  assert.equal(r.score, CHAIN_BONUS);
  assert.equal(r.chainsCleared, 1);

  const odRound = { ...newRound(), combo: 15, score: 1000 };
  const afterOd = applyChainClear(odRound);
  assert.equal(afterOd.score, 1000 + Math.round(CHAIN_BONUS * OVERDRIVE_MULT));
  assert.equal(afterOd.chainsCleared, 1);
});

check('live ghost duel pro benchmark is deterministic and interpolates cleanly', () => {
  const g1 = buildProGhost('classic');
  const g2 = buildProGhost('classic');
  assert.deepEqual(g1, g2);
  assert.equal(g1.name, 'LINE');
  assert.ok(g1.events.length > 50);
  const blitzGhost = buildProGhost('blitz');
  assert.equal(blitzGhost.mode, 'blitz');
  assert.ok(blitzGhost.score < g1.score);

  const startState = ghostStateAt(g1, 0);
  assert.equal(startState.active, true);
  assert.equal(startState.score, 0);

  const midState = ghostStateAt(g1, 30000);
  assert.equal(midState.active, true);
  assert.ok(midState.score > 0 && midState.score < g1.score);
  assert.ok(midState.nx >= 0 && midState.nx <= 1);
  assert.ok(midState.ny >= 0 && midState.ny <= 1);

  const endState = ghostStateAt(g1, 65000);
  assert.equal(endState.score, g1.score);

  assert.deepEqual(paceDelta(1200, 1000), { delta: 200, status: 'ahead', label: '+200 AHEAD' });
  assert.deepEqual(paceDelta(800, 1000), { delta: -200, status: 'behind', label: '-200 BEHIND' });
  assert.deepEqual(paceDelta(1000, 1000), { delta: 0, status: 'tied', label: 'TIED' });

  assert.equal(shouldReplaceGhost(g1, g1.score + 1), true);
  assert.equal(shouldReplaceGhost(g1, g1.score), false);
  assert.equal(shouldReplaceGhost(null, 500), true);
  assert.equal(shouldReplaceGhost(null, 0), false);
});

check('signature feature audio cues chainNode, chainClear, overdrive, dethrone have valid tones', () => {
  for (const event of ['chainNode', 'chainClear', 'overdrive', 'dethrone']) {
    const tone = toneFor(event);
    assert.ok(tone && tone.freq > 0 && tone.durationMs > 0, event + ' tone valid');
  }
});

check('3D holographic stage geometry builds valid icosahedron and octahedron meshes', () => {
  const ico = buildIcosahedron(1.5);
  assert.equal(ico.vertices.length, 12);
  assert.equal(ico.edges.length, 30);
  for (const [x, y, z] of ico.vertices) {
    const len = Math.hypot(x, y, z);
    assert.ok(Math.abs(len - 1.5) < 1e-6, 'icosahedron vertex radius matches');
  }
  const oct = buildOctahedron(0.6);
  assert.equal(oct.vertices.length, 6);
  assert.equal(oct.edges.length, 12);
});

check('3D rotation preserves vector length and perspective projection clips behind camera', () => {
  const pt = [1, 2, 3];
  const rotated = rotatePoint3D(pt, 0.7, 1.1, -0.4);
  const lenBefore = Math.hypot(...pt);
  const lenAfter = Math.hypot(...rotated);
  assert.ok(Math.abs(lenBefore - lenAfter) < 1e-6);

  const center = project3D([0, 0, 0], 800, 480, 400, 4);
  assert.equal(center.visible, true);
  assert.equal(center.x, 400);
  assert.equal(center.y, 240);

  const behind = project3D([0, 0, -5], 800, 480, 400, 4);
  assert.equal(behind.visible, false);
});

check('adaptive soundtrack escalates BPM and layers from phase 1 to 3 and overdrive', () => {
  const p1 = musicPatternFor(1, false);
  const p2 = musicPatternFor(2, false);
  const p3 = musicPatternFor(3, false);
  const od = musicPatternFor(2, true);
  assert.ok(p2.bpm > p1.bpm && p3.bpm > p2.bpm);
  assert.ok(od.bpm > p3.bpm);
  assert.equal(p1.arpNotes.length, 0);
  assert.ok(p2.arpNotes.length > 0);
  assert.ok(p3.hatSteps.length > p2.hatSteps.length);
  assert.equal(od.overdrive, true);
});

check('decoy hit deducts 150, clamps at zero, resets combo even with shield, and tracks decoysHit', () => {
  assert.equal(DECOY_PENALTY, 150);
  assert.equal(isDecoyRoll(0), true);
  assert.equal(isDecoyRoll(DECOY_CHANCE), false);
  const shielded = { ...newRound(), score: 500, combo: 12, shields: 1, shots: 12 };
  const after = applyDecoyHit(shielded);
  assert.equal(after.score, 350);
  assert.equal(after.combo, 0);
  assert.equal(after.shields, 1);
  assert.equal(after.shots, 13);
  assert.equal(after.decoysHit, 1);

  const low = applyDecoyHit({ ...newRound(), score: 40, combo: 3 });
  assert.equal(low.score, 0);
  assert.equal(low.combo, 0);
  const decoyTone = toneFor('decoy');
  assert.ok(decoyTone && decoyTone.freq > 0 && decoyTone.durationMs > 0);
});

check('bestReactionMs tracks fastest positive hit across the round', () => {
  let r = newRound();
  assert.equal(r.bestReactionMs, 0);
  r = applyHit(r, { kind: 'normal' }, 260);
  assert.equal(r.bestReactionMs, 260);
  r = applyHit(r, { kind: 'normal' }, 142);
  assert.equal(r.bestReactionMs, 142);
  r = applyHit(r, { kind: 'normal' }, 195);
  assert.equal(r.bestReactionMs, 142);
});

check('percentile, tier, take-home QR card codec, and leaderboard CSV work cleanly', () => {
  assert.equal(percentileForScore(0), 1);
  assert.ok(percentileForScore(15500, 'classic') >= 90);
  assert.ok(percentileForScore(8200, 'blitz') >= 90);
  assert.equal(tierForRank('S'), 'APEX FLICK');
  assert.equal(tierForRank('A'), 'HYPERLINE');
  assert.equal(tierForRank('D'), 'SPARK');

  const encoded = encodeCardPayload({
    name: 'ACE',
    score: 15420,
    rank: 'S',
    accuracy: 96,
    avgMs: 198,
    bestMs: 124,
    percentile: 96,
    mode: 'classic',
  });
  const decoded = decodeCardPayload(encoded);
  assert.deepEqual(decoded, {
    name: 'ACE',
    score: 15420,
    rank: 'S',
    tier: 'APEX FLICK',
    accuracy: 96,
    avgMs: 198,
    bestMs: 124,
    percentile: 96,
    mode: 'classic',
    modeLabel: 'Classic 60s',
  });
  assert.equal(decodeCardPayload('invalid'), null);
  const offlineSummary = offlineCardSummary({ name: 'G01', score: 15420, tier: 'APEX FLICK', accuracy: 96, avgMs: 198, bestMs: 124, mode: 'classic' });
  assert.ok(offlineSummary.length <= 136);
  assert.ok(!offlineSummary.includes('127.0.0.1'));
  assert.ok(offlineSummary.includes('15420 PTS'));
  const vsCard = decodeCardPayload(encodeCardPayload({ name: 'G02', score: 7200, rank: 'C', accuracy: 82, avgMs: 310, bestMs: 220, percentile: 64, mode: 'vs' }));
  assert.equal(vsCard.mode, 'vs');
  assert.equal(vsCard.modeLabel, 'VS Duel 60s');
  const easyCard = decodeCardPayload(encodeCardPayload({ name: 'NEW', score: 4800, rank: 'B', accuracy: 80, avgMs: 320, bestMs: 220, percentile: 60, mode: 'easy' }));
  assert.equal(easyCard.mode, 'easy');
  assert.equal(easyCard.modeLabel, 'Easy 60s');

  const csv = leaderboardToCsv([
    { name: 'ACE', score: 15420, accuracy: 96, avgMs: 198, flickPx: 260, longestPx: 440, mode: 'classic', at: '2026-01-01T00:00:00Z' },
  ]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('place,name,score,rank,mode,'));
  assert.ok(lines[1].startsWith('1,ACE,15420,S,classic,96,198,260,440,'));
});

check('offline QR encoder builds valid ISO matrix with finder patterns for take-home card URL', () => {
  const url = 'https://flickline.app/?card=v1.ACE.15420.S.96.198.124.96.c';
  const qr1 = encodeQrMatrix(url);
  const qr2 = encodeQrMatrix(url);
  assert.equal(qr1.size, qr2.size);
  assert.ok(qr1.size >= 25 && (qr1.size - 17) % 4 === 0, 'valid QR size ' + qr1.size);
  assert.equal(qr1.modules.length, qr1.size);
  // Check top-left, top-right, bottom-left 7x7 finder center (3,3) is dark and ring (1,1) is light.
  const s = qr1.size;
  for (const [r0, c0] of [[0, 0], [0, s - 7], [s - 7, 0]]) {
    assert.equal(qr1.modules[r0][c0], 1);
    assert.equal(qr1.modules[r0 + 1][c0 + 1], 0);
    assert.equal(qr1.modules[r0 + 3][c0 + 3], 1);
  }
  // Dark module at (size - 8, 8).
  assert.equal(qr1.modules[s - 8][8], 1);
});

check('Flickline named tiers compute exact pointsToNext across all 6 bands and max tier', () => {
  const low = tierInfoForScore(1200, 'classic');
  assert.equal(low.name, 'SPARK');
  assert.equal(low.nextName, 'SNAP');
  assert.equal(low.pointsToNext, 1800);
  assert.equal(low.isMax, false);

  const mid = tierInfoForScore(9500, 'classic');
  assert.equal(mid.name, 'VELOCITY');
  assert.equal(mid.nextName, 'HYPERLINE');
  assert.equal(mid.pointsToNext, 3000);

  const top = tierInfoForScore(16200, 'classic');
  assert.equal(top.name, 'APEX FLICK');
  assert.equal(top.isMax, true);
  assert.equal(top.pointsToNext, 0);

  const blitzTop = tierInfoForScore(8100, 'blitz');
  assert.equal(blitzTop.name, 'APEX FLICK');
  assert.equal(blitzTop.isMax, true);
});

check('30s attract cycle rotates 15s ghost -> 10s top5 -> 5s cta and loops cleanly', () => {
  assert.equal(attractPhaseAt(0).phase, 'ghost');
  assert.equal(attractPhaseAt(14999).phase, 'ghost');
  assert.equal(attractPhaseAt(15000).phase, 'top5');
  assert.equal(attractPhaseAt(24999).phase, 'top5');
  assert.equal(attractPhaseAt(25000).phase, 'cta');
  assert.equal(attractPhaseAt(29999).phase, 'cta');
  assert.equal(attractPhaseAt(30000).phase, 'ghost');
  assert.equal(attractPhaseAt(46000).phase, 'top5');
});

check('mid-round walk-away state warns at 10s and abandons at 15s', () => {
  assert.equal(walkAwayState(0).status, 'active');
  assert.equal(walkAwayState(9999).status, 'active');
  const w1 = walkAwayState(10000);
  assert.equal(w1.status, 'warn');
  assert.equal(w1.secondsLeft, 5);
  const w2 = walkAwayState(14100);
  assert.equal(w2.status, 'warn');
  assert.equal(w2.secondsLeft, 1);
  assert.equal(walkAwayState(15000).status, 'abandon');
});

check('pointer movement only counts as activity after the deliberate 6px threshold', () => {
  assert.equal(hasMeaningfulPointerMovement(null, { x: 0, y: 0 }), false);
  assert.equal(hasMeaningfulPointerMovement({ x: 10, y: 10 }, { x: 14, y: 13 }), false);
  assert.equal(hasMeaningfulPointerMovement({ x: 10, y: 10 }, { x: 16, y: 10 }), true);
});

check('target clearance checks every active target using both radii plus padding', () => {
  const active = [{ x: 100, y: 100, radius: 32 }, { x: 320, y: 180, radius: 24 }];
  assert.equal(targetPositionIsClear({ x: 160, y: 100 }, 32, active), false);
  assert.equal(targetPositionIsClear({ x: 200, y: 100 }, 32, active), true);
  assert.equal(targetPositionIsClear({ x: 320, y: 180 }, 32, active), false);
});

check('round summaries exclude abandoned and empty zero-point records', () => {
  const summary = summarizeRounds([
    { score: 0, accuracy: 0, hits: 0, shots: 0, abandoned: true },
    { score: 0, accuracy: 0, hits: 0, shots: 0 },
    { score: 1200, accuracy: 60, hits: 6, shots: 10 },
    { score: 800, accuracy: 50, hits: 4, shots: 8 },
  ]);
  assert.deepEqual(summary, { rounds: 2, bestScore: 1200, averageScore: 1000, bestAccuracy: 60 });
});

check('mode leaderboard filtering keeps Classic, Easy, and Blitz results separate', () => {
  const entries = [
    { name: 'A', score: 1000, mode: 'classic' },
    { name: 'B', score: 2000, mode: 'blitz' },
    { name: 'C', score: 3000, mode: 'easy' },
    { name: 'D', score: 500, mode: undefined },
  ];
  assert.deepEqual(entriesForMode(entries, 'classic').map((entry) => entry.name), ['A', 'D']);
  assert.deepEqual(entriesForMode(entries, 'blitz').map((entry) => entry.name), ['B']);
  assert.deepEqual(entriesForMode(entries, 'easy').map((entry) => entry.name), ['C']);
});

check('all arena pointerdowns update activity in capture phase before target stopPropagation', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.match(source, /arena\.addEventListener\('pointerdown',\s*\(event\)\s*=>\s*\{\s*if \(!playing\) return;\s*markPlayerActivity\(performance\.now\(\), event\);\s*\}, true\);/);
});

check('game viewport has one HUD, a focused start card, and modal-only history', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(html.includes('id="gameHud"'));
  assert.ok(html.includes('class="start-card"'));
  assert.ok(html.includes('id="historyModal"'));
  assert.match(css, /\.shell\s*\{[^}]*height:\s*100dvh/s);
  assert.match(css, /html, body\s*\{[^}]*overflow:\s*hidden/s);
});

check('attract mode keeps mode, rival, duel and Customize on the start card', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /\.screen\.attract[^{]*\.start-controls/);
  assert.doesNotMatch(css, /\.screen\.attract[^{]*\.customize-panel/);
  assert.match(css, /\.screen\.attract \.howto, \.screen\.attract \.demo-row \{ display: none; \}/);
  assert.match(source, /closest\('\.start-controls, #customizePanel'\)/);
});

check('spectator TV keeps distinct pace and #1 labels inside a fixed-height 16:9 layout', () => {
  const html = fs.readFileSync(new URL('../board.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="paceGhostPill"'));
  assert.ok(html.includes('id="bestScorePill"'));
  assert.ok(html.includes('id="npTimeLabel">ROUND</span>'));
  assert.match(html, /\.tv-shell\s*\{[^}]*height:\s*100dvh/s);
  assert.match(html, /grid-template-rows:\s*auto\s+minmax\(0,\s*1fr\)\s+auto\s+auto/);
});

check('static server handles an occupied port without an unhandled startup error', () => {
  const source = fs.readFileSync(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.match(source, /server\.on\('error'/);
  assert.match(source, /error\.code === 'EADDRINUSE'/);
  assert.match(source, /Port busy, trying http/);
  assert.match(source, /PORT \+= 1;/);
});

check('crowd prompts distinguish a synthetic pace ghost from the real local leader', () => {
  const emptyPrompts = buildCrowdPrompts([], [], 12600);
  assert.ok(emptyPrompts[0].includes('PACE GHOST'));
  assert.ok(emptyPrompts[0].includes('SYNTHETIC'));
  assert.ok(emptyPrompts.some((p) => p.includes('TAP TO PLAY')));

  const board = [
    { name: 'ACE', score: 15200, avgMs: 182 },
    { name: 'ZEN', score: 13100, avgMs: 210 },
    { name: 'KAI', score: 11400, avgMs: 225 },
  ];
  const fullPrompts = buildCrowdPrompts(board, [{ score: 15200, avgMs: 182, accuracy: 94 }], 12600);
  assert.ok(fullPrompts[0].includes("TODAY'S #1"));
  assert.ok(fullPrompts.some((p) => p.includes('#3 (KAI)')));
  assert.ok(fullPrompts.some((p) => p.includes('FASTEST AVG HIT TIME') && p.includes('182 ms')));
});

check('medianReactionMs computes exact odd/even medians from per-hit samples', () => {
  let r = newRound();
  r = applyHit(r, { kind: 'normal' }, 410);
  r = applyHit(r, { kind: 'normal' }, 210);
  r = applyHit(r, { kind: 'normal' }, 310);
  assert.equal(medianReactionMs(r), 310);
  r = applyHit(r, { kind: 'normal' }, 350);
  assert.equal(medianReactionMs(r), 330);
});

check('compareFlickToBenchmarks classifies all 4 bands and keeps 400ms aim vs 273ms reaction separate', () => {
  const b1 = compareFlickToBenchmarks(220, PRO_DATA.benchmarks);
  assert.equal(b1.band, 'PRO TEMPO');
  assert.ok(b1.detailLine.includes('400 ms'));
  assert.ok(b1.detailLine.includes('273 ms'));
  assert.ok(b1.credit.includes('Human Benchmark'));

  assert.equal(compareFlickToBenchmarks(310, PRO_DATA.benchmarks).band, 'ABOVE THE CROWD');
  assert.equal(compareFlickToBenchmarks(400, PRO_DATA.benchmarks).band, 'AROUND THE AIM MEDIAN');
  assert.equal(compareFlickToBenchmarks(510, PRO_DATA.benchmarks).band, 'WARM-UP PACE');
});

check('evaluateTempoCadence measures matched seconds and hits on kill cadence', () => {
  const empty = evaluateTempoCadence([], 60, 1650);
  assert.equal(empty.matchedSeconds, 0);
  assert.equal(empty.hitsOnCadence, 0);

  const hits = [800, 1900, 3200, 4600, 12000];
  const res = evaluateTempoCadence(hits, 60, 1650);
  assert.equal(res.totalHits, 5);
  assert.equal(res.hitsOnCadence, 4);
  assert.ok(res.matchedSeconds >= 5 && res.matchedSeconds <= 10);
});

check('static data/pro.json is under 10KB, matches bundled PRO_DATA, and contains zero Riot IP', () => {
  const raw = fs.readFileSync(new URL('../data/pro.json', import.meta.url), 'utf8');
  assert.ok(Buffer.byteLength(raw, 'utf8') < 10 * 1024, 'pro.json must stay under 10 KB');
  const parsed = JSON.parse(raw);
  assert.deepEqual(parsed, PRO_DATA);
  assert.equal(parsed.benchmarks.humanMedianReactionMs, 273);
  assert.equal(parsed.benchmarks.aimTrainerMedianMs, 400);
  assert.equal(/\b(riot|valorant|spike|radiant|immortal|vandal|phantom|tenz)\b/i.test(raw), false);
});

check('repository-wide Riot & Cloud9 IP compliance sweep passes across all runtime files', () => {
  const forbiddenGameTerms = /\b(valorant|jett|sage|cypher|killjoy|omen|sova|phoenix|raze|reyna|vandal|odin|sheriff|spike|radiant|immortal|ascendant|duelist|sentinel|initiator|controller|tenz|zellsis|v1c|tungsten|din next)\b/i;
  const forbiddenPalette = /(#ff4655|#0f1923|#ece8e1)/i;
  const forbiddenLockup = /CLOUD9\s*[×x]\s*JETBRAINS/i;
  const runtimeFiles = [
    '../index.html',
    '../board.html',
    '../game.js',
    '../style.css',
    '../data/pro.json',
    '../src/logic.js',
    '../src/sound.js',
    '../src/stage3d.js',
    '../src/card.js',
    '../src/qr.js',
    '../src/pro-data.js',
  ];
  for (const rel of runtimeFiles) {
    const content = fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.equal(forbiddenGameTerms.test(content), false, `Forbidden IP term found in ${rel}`);
    assert.equal(forbiddenPalette.test(content), false, `Forbidden palette hex found in ${rel}`);
    // Allow plain-text hackathon event name in the legal disclaimer lines only.
    const withoutDisclaimer = content.replace(/independent hackathon entry for the Cloud9 x JetBrains Hackathon 2026/gi, '');
    assert.equal(forbiddenLockup.test(withoutDisclaimer), false, `Logo lockup wording found in ${rel}`);
  }
  for (const rel of ['../index.html', '../board.html', '../README.md']) {
    const content = fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.ok(content.includes("isn't endorsed by Riot Games"), `Missing Riot General Policies boilerplate in ${rel}`);
    assert.ok(content.includes('not an official Cloud9 product'), `Missing Cloud9 independent entry disclaimer in ${rel}`);
  }
});

check('Casual Line is a slower, beatable pace ghost', () => {
  const casual = buildProGhost('classic', 'casual');
  assert.equal(casual.name, 'CASUAL');
  assert.equal(casual.score, 6300);
  assert.equal(casual.events[1].tMs - casual.events[0].tMs, 950);
  assert.equal(ghostStateAt(casual, 60000).score, 6300);
  const blitz = buildProGhost('blitz', 'casual');
  assert.equal(blitz.score, 3200);
  assert.equal(blitz.events[1].tMs - blitz.events[0].tMs, 900);
  const pro = buildProGhost('classic');
  assert.equal(pro.name, 'LINE');
  assert.equal(pro.score, 12600);
});

check('K.O. finisher holds 1400ms so the result can be seen', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.match(source, /duelFinisherTimer = window\.setTimeout\([\s\S]*?\}, 1400\);/);
});

check('music is audible and runs during attract', () => {
  const sound = fs.readFileSync(new URL('../src/sound.js', import.meta.url), 'utf8');
  assert.ok(sound.includes("playVoice(audio, 'sine', 135, 42, 0.11, 0.16);"));
  assert.ok(sound.includes("playVoice(audio, 'triangle', bass, bass * 0.99, 0.12, 0.13);"));
  assert.ok(sound.includes('audio.resume();'));
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.ok(source.includes('sound.setMusicState({ active: true, phase: 1, overdrive: false });'));
});

check('game is fullscreen and starts only on an explicit start control', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.shell { max-width: none; margin: 0; padding: 0; height: 100dvh;'));
  assert.equal(css.includes('height: 480px;'), false);
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.equal(source.includes('Any touch on the arena during the demo starts a real round.'), false);
  assert.ok(source.includes("attractCtaBtn.addEventListener('click', startRound);"));
  assert.ok(source.includes("attractTop5Btn.addEventListener('click', startRound);"));
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(html.includes('TAP ANYWHERE TO PLAY'), false);
});

check('end screen shows the leaderboard and a typeable initials box', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="endBoardList"'));
  assert.ok(html.includes('id="initialsInput"'));
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.ok(source.includes('function renderEndBoard()'));
  assert.ok(source.includes('renderEndBoard();'));
  assert.ok(source.includes("initialsInput.addEventListener('input'"));
});

check('replay score and spawn matching are pure and correct', () => {
  const actions = [
    { type: 'hit', t: 100, nx: 0.5, ny: 0.5, points: 105 },
    { type: 'hit', t: 200, nx: 0.6, ny: 0.4, points: 110 },
    { type: 'bonus', t: 300, nx: 0.5, ny: 0.5, points: 350 },
    { type: 'decoy', t: 400, nx: 0.7, ny: 0.7, points: 0 },
  ];
  assert.equal(replayScoreAt(actions, 0), 0);
  assert.equal(replayScoreAt(actions, 150), 105);
  assert.equal(replayScoreAt(actions, 250), 215);
  assert.equal(replayScoreAt(actions, 350), 565);
  assert.equal(replayScoreAt(actions, 450), 415);
  const spawns = [
    { type: 'spawn', t: 0, nx: 0.5, ny: 0.5, kind: 'hit', life: 1000 },
    { type: 'spawn', t: 0, nx: 0.2, ny: 0.2, kind: 'hit', life: 1000 },
  ];
  const hits = matchSpawnHits(spawns, actions);
  assert.equal(hits.get(0), 100);
  assert.equal(hits.get(1), Infinity);
});

check('full round replay is recorded and exported as a WebM', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.ok(source.includes('roundReplay = [];'));
  assert.ok(source.includes('recordReplaySpawn('));
  assert.ok(source.includes("recordReplayAction('hit'"));
  assert.ok(source.includes('replay: roundReplay.slice(),'));
  assert.ok(source.includes('durationMs: Math.min(mode.seconds * 1000'));
  const card = fs.readFileSync(new URL('../src/card.js', import.meta.url), 'utf8');
  assert.ok(card.includes('data.replay'));
  assert.ok(card.includes('flickline-replay-'));
  assert.equal(card.includes('flickline-highlight-'), false);
});

check('fullscreen holds: the later shell rule is edge to edge with a slim header', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('padding: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 0;'));
  assert.ok(css.includes('.top h1 { font-size: 30px; }'));
  assert.equal(css.includes('clamp(12px, 2vw, 28px)'), false);
  assert.equal(css.includes('clamp(34px, 4vw, 48px)'), false);
});

check('end screen initials grid is collapsed behind a summary so the actions fit', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<details class="initials-picker">'));
  assert.ok(html.includes('<summary>Pick letters A-Z</summary>'));
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.initials-picker summary'));
});

check('video export pauses the auto-reset and end screen use extends it', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.ok(source.includes('Rendering full round clip - auto-reset paused.'));
  assert.equal(source.includes('scheduleAutoReset(18000);'), false);
  assert.ok(source.includes("endScreen.addEventListener('pointerdown', extendEndReset);"));
  assert.ok(source.includes('scheduleAutoReset(15000)'));
});

check('end screen waits for the player: Home and Play again buttons, no auto-reset by default', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(html.includes('<button id="homeBtn" type="button" class="quiet action-pill">Home</button>'));
  assert.ok(source.includes("if (homeBtn) homeBtn.addEventListener('click', instantResetToAttract);"));
  assert.ok(source.includes('let operatorResetMs = 0;'));
  assert.equal(source.includes('scheduleAutoReset(operatorResetMs || 12000);'), false);
  assert.ok(source.includes("if (resetWrap) resetWrap.classList.add('hidden');"));
  // Wide screens use the grid and never scroll; narrow screens keep scrolling.
  assert.ok(css.includes('.screen#endScreen { overflow-y: auto;'));
  assert.ok(css.includes('.screen#endScreen { overflow: hidden;'));
  assert.ok(css.includes('@media (max-height: 900px)'));
});

check('FX rings never throw on a negative radius: one clock and clamped progress', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.ok(source.includes('const tick = () => {\n    const now = performance.now();'));
  assert.ok(source.includes('const tc = Math.max(0, t);'));
  assert.ok(source.includes('const radius = r.startR + (r.endR - r.startR) * (1 - Math.pow(1 - tc, 3));'));
});

check('scout panel never crushes its text: card keeps 240px and the QR wraps', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.scout-card { flex: 1; min-width: 240px; }'));
  assert.ok(css.includes('flex-wrap: wrap;'));
  assert.ok(css.includes('.screen#endScreen .shot-map { display: none; }'));
  assert.ok(css.includes('.screen#endScreen .qr-meta { display: none; }'));
});

check('play style picker offers Solo, VS Bot Pace and VS Duel as one choice', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.ok(html.includes('id="playStyleSwitch"'));
  assert.ok(html.includes('data-style="solo"'));
  assert.ok(html.includes('data-style="race"'));
  assert.ok(html.includes('data-style="duel"'));
  assert.equal(html.includes('id="ghostToggleBtn"'), false);
  assert.equal(html.includes('id="duelToggleBtn"'), false);
  assert.ok(source.includes('function setPlayStyle(style)'));
  assert.ok(source.includes("ghostEnabled = playStyle === 'race';"));
  assert.ok(source.includes("duelMode = playStyle === 'duel';"));
  assert.ok(source.includes("if (opponentSelect) opponentSelect.disabled = playing || playStyle === 'solo';"));
  // The per-frame render must use the same rule, or it re-enables Rival in Solo on the next tick.
  const soloDisableCount = (source.match(/opponentSelect\.disabled = playing \|\| playStyle === 'solo'/g) || []).length;
  assert.ok(soloDisableCount >= 2);
});

check('header is a single slim row, title plus eyebrow plus tag on one line', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.top .left { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }'));
  assert.ok(css.includes('.top { flex: 0 0 auto; align-items: center; flex-wrap: nowrap; gap: 16px; padding: 8px 18px; }'));
});

check('attract cards dock to the side on wide screens so they never cover TAP TO PLAY', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('justify-content: flex-end;\n  padding: 0 24px;'));
  assert.ok(css.includes('max-width: min(420px, 18vw);'));
  assert.ok(css.includes('@media (max-width: 1200px)'));
  assert.ok(css.includes('.attract-overlay { align-items: flex-end; justify-content: center; padding: 0 24px 20px; }'));
});

check('end screen is a two column grid on wide screens so it fits without scrolling', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('@media (min-width: 900px)'));
  assert.ok(css.includes('.screen#endScreen:not(.hidden) {\n    display: grid;\n    grid-template-columns: 1fr 1fr;'));
  assert.ok(css.includes('.screen#endScreen .end-header { grid-column: 1 / -1; }'));
  assert.ok(css.includes('align-content: safe center;'));
});

check('end screen grid never overrides hidden, the game stays playable', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.screen#endScreen:not(.hidden)'));
  assert.ok(css.includes('.screen#endScreen.hidden { display: none; }'));
  assert.equal(css.includes('.screen#endScreen {\n    display: grid;'), false);
});

check('header text wrapper exists so the single row rule applies', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<div class="left">'));
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.top .left { display: flex; align-items: baseline;'));
});

check('score popups sit below the start screen so they never paint over buttons', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.popup { position: absolute;'));
  assert.ok(/\.popup \{[^}]*z-index: 4;/.test(css));
});

check('customize panel is fully opaque', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('background: #071022;'));
  assert.equal(css.includes('background: rgba(7, 16, 34, 0.98);'), false);
});

check('no GRID stub message reaches the player UI', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.equal(source.includes('no GRID sample supplied'), false);
  assert.ok(source.includes("'Flickline simulation'"));
});

check('music resumes synchronously inside the start gesture', () => {
  const sound = fs.readFileSync(new URL('../src/sound.js', import.meta.url), 'utf8');
  assert.ok(sound.includes('resume() {'));
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.ok(source.includes('sound.resume();'));
});

check('local server retries the next port when the first is busy', () => {
  const server = fs.readFileSync(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.ok(server.includes('portTries < 10'));
  assert.ok(server.includes('PORT += 1;'));
});

check('history list has no nested scrollbar of its own', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.history-card .board ol { max-height: none; overflow-y: visible; }'));
});

check('attract cards never appear while the customize panel is open', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.ok(source.includes("customizePanel.addEventListener('toggle'"));
  assert.ok(source.includes("document.body.classList.toggle('customizing', customizePanel.open);"));
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('body.customizing .attract-overlay { display: none; }'));
});

check('customize panel is roomy, not crowded', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('width: min(680px, 92vw);'));
  assert.ok(css.includes('padding: 22px 24px;'));
  assert.ok(css.includes('gap: 18px;'));
  assert.ok(css.includes('#cbBtn {'));
  assert.ok(css.includes('min-height: 48px;'));
});

check('reticle controls meet the 44px touch target', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(/button\.ch-pill \{[^}]*min-height: 44px;/.test(css));
  assert.ok(/button\.ch-pill \{[^}]*padding: 10px 16px;/.test(css));
  assert.ok(/button\.ch-swatch \{[^}]*width: 28px;/.test(css));
});

check('mode controls are bigger and the start card has room', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('width: min(880px, 100%);'));
  assert.ok(css.includes('padding: 12px 20px; font-size: 15px;'));
  assert.ok(css.includes('padding: 12px 18px;'));
});

check('no walk-away timer by default, Home and Play again are the way back', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.ok(source.includes("opResetSelect.value = '0';"));
  assert.ok(source.includes('operatorResetMs = 0;'));
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="homeBtn"'));
  assert.ok(html.includes('>Home</button>'));
  assert.ok(html.includes('id="againBtn"'));
  assert.ok(source.includes("homeBtn.addEventListener('click', instantResetToAttract)"));
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.screen#endScreen .end-actions { grid-column: 1 / -1; justify-content: center; }'));
  assert.ok(css.includes('.screen#endScreen .privacy-note { display: none; }'));
});

check('game mode is a labelled section, not a buried toggle', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('class="play-style-group"'));
  assert.ok(html.includes('<span class="controls-label">Game mode</span>'));
  assert.ok(html.includes('data-style="solo"'));
  assert.ok(html.includes('data-style="race"'));
  assert.ok(html.includes('data-style="duel"'));
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.play-style-group { flex-basis: 100%;'));
  assert.ok(css.includes('.controls-label {'));
});

check('duel bot defaults to Rookie when the rival is Casual Line', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.ok(source.includes("opponentId === 'casual' ? 'easy'"));
});

check('late round targets stay hittable for a casual player', () => {
  const late = rampForElapsed(50);
  assert.ok(late.lifetimeMs >= 1000);
  assert.ok(late.sizePx >= 56);
  const blitzLate = rampForElapsed(20, 'blitz');
  assert.ok(blitzLate.lifetimeMs >= 900);
});

check('Enter on the end screen does not hijack a focused button', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  assert.ok(source.includes("if (event.target && event.target.tagName === 'BUTTON') return;"));
});

check('changing the rival updates the mode note', () => {
  const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  const changeBlock = source.slice(source.indexOf("opponentSelect.addEventListener('change'"));
  assert.ok(changeBlock.includes('syncModeControls();'));
});

check('walk-away reset bar starts hidden in the markup', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<div id="resetWrap" class="reset-wrap hidden">'));
});

console.log('passed: ' + passed + ' checks, 0 failed');
