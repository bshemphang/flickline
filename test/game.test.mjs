import {
  ATTRACT_HIT_CHANCE,
  GOLD_CHANCE,
  MIN_SPAWN_GAP_PX,
  ROUND_SECONDS,
  ROUNDS_LOG_LIMIT,
  TARGET_LIFETIME_MS,
  TOUCH_MIN_TARGET_PX,
  appendRoundLog,
  applyExpiry,
  applyHit,
  applyMiss,
  attractHit,
  accuracy,
  averageFlickPx,
  averageReactionMs,
  effectiveTargetSizePx,
  flickDistance,
  isGoldRoll,
  isValidInitials,
  newRound,
  pointsForHit,
  pointsToNextRank,
  rampForElapsed,
  rankForScore,
  roundsToCsv,
  spawnFarEnough,
  summarizeRounds,
  topScores,
  withInitials,
} from '../src/logic.js';
import { toneFor } from '../src/sound.js';
import assert from 'node:assert/strict';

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
  assert.deepEqual([early.sizePx, early.lifetimeMs, early.spawnMs], [64, 1100, 650]);
  assert.deepEqual([mid.sizePx, mid.lifetimeMs, mid.spawnMs], [52, 850, 520]);
  assert.deepEqual([late.sizePx, late.lifetimeMs, late.spawnMs], [40, 700, 400]);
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

console.log('passed: ' + passed + ' checks, 0 failed');
