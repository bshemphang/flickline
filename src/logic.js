// Flickline scoring logic, pure functions with no browser calls.
// This file is tested by test/game.test.mjs with node.

export const ROUND_SECONDS = 60;
export const TARGET_LIFETIME_MS = 1100;
export const GOLD_CHANCE = 0.12;
export const SHIELD_STREAK = 10;
// Attract mode, the self-playing demo on the start screen. It hits about
// 85 percent of its demo targets and misses the rest, so a booth visitor
// sees live play with hits and misses. Attract points never reach the
// leaderboard or the round log, the demo keeps its own score.
export const ATTRACT_HIT_CHANCE = 0.85;
export function attractHit(roll) {
  return roll < ATTRACT_HIT_CHANCE;
}
export const MAX_SHIELDS_HELD = 1;
// Touch play: a fingertip needs a bigger target than a mouse pointer.
// On a touch screen the smallest target is lifted to 48px, which clears
// the 44px minimum tap size with room to spare. Phase 1 (64px) and
// phase 2 (52px) are already big enough, so only phase 3 (40px) changes.
// The desktop ramp in rampForElapsed is untouched, so desktop play and
// every existing test keep the same numbers.
export const TOUCH_MIN_TARGET_PX = 48;
export function effectiveTargetSizePx(sizePx, isTouch) {
  if (!isTouch) return sizePx;
  return Math.max(sizePx, TOUCH_MIN_TARGET_PX);
}
// A new target must spawn at least this far from the previous one, so a
// player has to flick for real instead of tapping the same spot twice.
export const MIN_SPAWN_GAP_PX = 140;

// Rank bands, tuned in v0.5 from a 200 round simulation per skill profile.
// v0.4 bands made S free: a casual player averaged 4855 and an average
// player scored S in 200 of 200 simulated rounds. v0.5 bands give a clean
// spread: casual averages about 4600 (C or D), average about 10800
// (B or A, never S), skilled about 17200 (S in 96 of 100), elite all S.
export const RANK_BANDS = [
  { rank: 'S', min: 15000 },
  { rank: 'A', min: 11000 },
  { rank: 'B', min: 7500 },
  { rank: 'C', min: 4500 },
];

// Flick distance is the straight line the pointer travels from the last hit
// to the next hit, in pixels. It is the skill a coach watches, so it is
// measured on every hit and shown live.
export function flickDistance(from, to) {
  if (!from || !to) return 0;
  return Math.round(Math.hypot(to.x - from.x, to.y - from.y));
}

// Difficulty ramp, three phases across the 60 second round. Late round
// targets are smaller, live shorter, and spawn faster. v0.5 hardened
// phases 2 and 3 (52px/850ms/520ms, then 40px/700ms/400ms) so the late
// round separates skilled players from average ones. Phase 1 is unchanged
// so a first time player gets a friendly opening 20 seconds.
export function rampForElapsed(elapsedSeconds) {
  if (elapsedSeconds < 20) return { phase: 1, sizePx: 64, lifetimeMs: 1100, spawnMs: 650 };
  if (elapsedSeconds < 40) return { phase: 2, sizePx: 52, lifetimeMs: 850, spawnMs: 520 };
  return { phase: 3, sizePx: 40, lifetimeMs: 700, spawnMs: 400 };
}

// True when the next spawn is far enough from the previous one to force
// a real flick. No previous target means any spot is fine.
export function spawnFarEnough(prev, next, minPx = MIN_SPAWN_GAP_PX) {
  if (!prev || !next) return true;
  return flickDistance(prev, next) >= minPx;
}

export function pointsForHit(target, combo, reactionMs) {
  // Base 100, gold target pays 250, combo adds up to 50, fast hits add
  // up to 35. The sub 150 ms tier is new in v0.8: the v0.6 soak showed
  // a 65 ms player and a 160 ms player earning the same 25 point speed
  // bonus, so the fastest reactions earned nothing extra. Now a hit at
  // 150 ms or under pays 35, at 250 ms or under pays 25, at 400 ms or
  // under pays 10.
  let points = target.kind === 'gold' ? 250 : 100;
  points += Math.min(combo, 10) * 5;
  if (reactionMs <= 150) points += 35;
  else if (reactionMs <= 250) points += 25;
  else if (reactionMs <= 400) points += 10;
  return points;
}

export function pointsForMiss() {
  return -25;
}

export function newRound() {
  return {
    score: 0,
    hits: 0,
    shots: 0,
    combo: 0,
    bestCombo: 0,
    reactionTotalMs: 0,
    startedAtMs: 0,
    endsAtMs: ROUND_SECONDS * 1000,
    flickTotalPx: 0,
    flickCount: 0,
    longestFlickPx: 0,
    shields: 0,
    shieldsEarned: 0,
    shieldsUsed: 0,
  };
}

// flickPx is the distance from the previous hit to this hit, 0 on the first
// hit. Every 10 hit streak earns one streak shield, at most one held.
export function applyHit(round, target, reactionMs, flickPx = 0) {
  const nextCombo = round.combo + 1;
  const gained = pointsForHit(target, nextCombo, reactionMs);
  const flick = Math.max(0, Math.round(flickPx) || 0);
  let shields = round.shields;
  let shieldsEarned = round.shieldsEarned;
  if (nextCombo % SHIELD_STREAK === 0 && shields < MAX_SHIELDS_HELD) {
    shields += 1;
    shieldsEarned += 1;
  }
  return {
    ...round,
    score: Math.max(0, round.score + gained),
    hits: round.hits + 1,
    shots: round.shots + 1,
    combo: nextCombo,
    bestCombo: Math.max(round.bestCombo, nextCombo),
    reactionTotalMs: round.reactionTotalMs + reactionMs,
    flickTotalPx: round.flickTotalPx + flick,
    flickCount: round.flickCount + (round.hits === 0 ? 0 : 1),
    longestFlickPx: Math.max(round.longestFlickPx, flick),
    shields,
    shieldsEarned,
  };
}

// A held streak shield absorbs one miss: combo and score are untouched.
export function applyMiss(round) {
  if (round.shields > 0) {
    return {
      ...round,
      shots: round.shots + 1,
      shields: round.shields - 1,
      shieldsUsed: round.shieldsUsed + 1,
    };
  }
  return {
    ...round,
    score: Math.max(0, round.score + pointsForMiss()),
    shots: round.shots + 1,
    combo: 0,
  };
}

// A target that fades unclicked breaks the combo, with no score
// penalty and no shield use. Before v0.8 a faded target did nothing at
// all, so a passive player could keep a 10 hit combo alive forever by
// waiting for easy targets. The v0.6 soak showed the gap: casual bots
// let about 32 of 118 targets fade each round and still kept their
// combo bonus on the next hit. Shots are untouched, so accuracy still
// counts clicks only, and a held shield stays held, since expiry is
// not a clicked miss.
export function applyExpiry(round) {
  return { ...round, combo: 0 };
}

export function averageFlickPx(round) {
  if (round.flickCount === 0) return 0;
  return Math.round(round.flickTotalPx / round.flickCount);
}

export function accuracy(round) {
  if (round.shots === 0) return 0;
  return Math.round((round.hits / round.shots) * 100);
}

export function averageReactionMs(round) {
  if (round.hits === 0) return 0;
  return Math.round(round.reactionTotalMs / round.hits);
}

export function rankForScore(score) {
  for (const band of RANK_BANDS) {
    if (score >= band.min) return band.rank;
  }
  return 'D';
}

// Points still needed for the next rank up, or null at S. Bands are
// stored highest first, so scan from the lowest band upward.
export function pointsToNextRank(score) {
  for (let i = RANK_BANDS.length - 1; i >= 0; i--) {
    const band = RANK_BANDS[i];
    if (score < band.min) return { nextRank: band.rank, points: band.min - score };
  }
  return null;
}

// Arcade initials: exactly 3 letters A to Z, picked by mouse on the end
// screen. Stored with the board entry so the crowd sees who holds a score.
export function isValidInitials(name) {
  return typeof name === 'string' && /^[A-Z]{3}$/.test(name);
}

export function withInitials(entries, at, name) {
  if (!isValidInitials(name)) return entries;
  return entries.map((e) => (e.at === at ? { ...e, name } : e));
}

// CSV export of the round log, for the booth staff to announce winners.
// Plain comma join is safe here: every field is a number, a rank letter,
// or an ISO timestamp, none of which contain commas.
export function roundsToCsv(entries) {
  const header = 'score,rank,accuracy,avgMs,flickPx,longestPx,bestCombo,at';
  const rows = entries.map((e) =>
    [e.score, e.rank, e.accuracy, e.avgMs, e.flickPx, e.longestPx, e.bestCombo, e.at].join(',')
  );
  return [header, ...rows].join('\n');
}

export function topScores(entries, limit = 10) {
  return [...entries]
    .filter((e) => typeof e.score === 'number' && e.score > 0)
    .sort((a, b) => b.score - a.score || a.avgMs - b.avgMs)
    .slice(0, limit);
}

export function isGoldRoll(roll) {
  return roll < GOLD_CHANCE;
}

// Round log, the last 20 finished rounds, newest first. Stored in
// localStorage by the page, capped so the log never grows without bound.
export const ROUNDS_LOG_LIMIT = 20;

export function appendRoundLog(entries, entry, limit = ROUNDS_LOG_LIMIT) {
  const next = [entry, ...entries];
  return next.slice(0, limit);
}

export function summarizeRounds(entries) {
  if (entries.length === 0) return { rounds: 0, bestScore: 0, averageScore: 0, bestAccuracy: 0 };
  const bestScore = Math.max(...entries.map((e) => e.score));
  const averageScore = Math.round(entries.reduce((sum, e) => sum + e.score, 0) / entries.length);
  const bestAccuracy = Math.max(...entries.map((e) => e.accuracy));
  return { rounds: entries.length, bestScore, averageScore, bestAccuracy };
}
