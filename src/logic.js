// Flickline scoring logic, pure functions with no browser calls.
// This file is tested by test/game.test.mjs with node.

export const ROUND_SECONDS = 60;
export const BLITZ_SECONDS = 30;
export const TARGET_LIFETIME_MS = 1100;
export const GOLD_CHANCE = 0.12;
export const SHIELD_STREAK = 10;
export const OVERDRIVE_STREAK = 15;
export const OVERDRIVE_MULT = 1.25;
export const CHAIN_LENGTH = 3;
export const CHAIN_BONUS = 350;
export const DECOY_PENALTY = 150;
export const DECOY_CHANCE = 0.16;

export function isDecoyRoll(roll) {
  return roll < DECOY_CHANCE;
}

export const MODES = {
<<<<<<< HEAD
  easy: {
    id: 'easy',
    label: 'Easy 60s',
    seconds: ROUND_SECONDS,
    rankBands: [
      { rank: 'S', min: 9000 },
      { rank: 'A', min: 6600 },
      { rank: 'B', min: 4500 },
      { rank: 'C', min: 2700 },
    ],
  },
=======
>>>>>>> 6274bb49841f150da77eae699062db4c4d5835b7
  classic: {
    id: 'classic',
    label: 'Classic 60s',
    seconds: ROUND_SECONDS,
    rankBands: [
      { rank: 'S', min: 15000 },
      { rank: 'A', min: 11000 },
      { rank: 'B', min: 7500 },
      { rank: 'C', min: 4500 },
    ],
  },
<<<<<<< HEAD
  vs: {
    id: 'vs',
    label: 'VS Duel 60s',
    seconds: ROUND_SECONDS,
    rankBands: [
      { rank: 'S', min: 15000 },
      { rank: 'A', min: 11000 },
      { rank: 'B', min: 7500 },
      { rank: 'C', min: 4500 },
    ],
  },
=======
>>>>>>> 6274bb49841f150da77eae699062db4c4d5835b7
  blitz: {
    id: 'blitz',
    label: 'Blitz 30s',
    seconds: BLITZ_SECONDS,
    rankBands: [
      { rank: 'S', min: 8000 },
      { rank: 'A', min: 6000 },
      { rank: 'B', min: 4000 },
      { rank: 'C', min: 2200 },
    ],
  },
};

export function modeConfig(modeId = 'classic') {
  return MODES[modeId] || MODES.classic;
}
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
export function rampForElapsed(elapsedSeconds, modeId = 'classic') {
<<<<<<< HEAD
  if (modeId === 'easy') {
    if (elapsedSeconds < 15) return { phase: 1, sizePx: 72, lifetimeMs: 1600, spawnMs: 900, maxTargets: 2 };
    if (elapsedSeconds < 35) return { phase: 2, sizePx: 64, lifetimeMs: 1400, spawnMs: 800, maxTargets: 2 };
    return { phase: 3, sizePx: 52, lifetimeMs: 1100, spawnMs: 650, maxTargets: 3 };
  }
=======
>>>>>>> 6274bb49841f150da77eae699062db4c4d5835b7
  if (modeId === 'blitz') {
    if (elapsedSeconds < 15) return { phase: 2, sizePx: 52, lifetimeMs: 850, spawnMs: 500 };
    return { phase: 3, sizePx: 40, lifetimeMs: 680, spawnMs: 380 };
  }
  if (elapsedSeconds < 20) return { phase: 1, sizePx: 64, lifetimeMs: 1100, spawnMs: 650 };
  if (elapsedSeconds < 40) return { phase: 2, sizePx: 52, lifetimeMs: 850, spawnMs: 520 };
  return { phase: 3, sizePx: 40, lifetimeMs: 700, spawnMs: 400 };
}

export function chainSpawnWindow(spawnCount, elapsedSeconds, modeId = 'classic') {
  if (modeId === 'easy' && elapsedSeconds < 15) return false;
  return spawnCount === 2 || (spawnCount % 6 === 0 && elapsedSeconds >= 3);
}

export function decoyChanceFor(modeId, elapsedSeconds) {
  if (modeId !== 'easy') return DECOY_CHANCE;
  if (elapsedSeconds < 15) return 0;
  return elapsedSeconds < 35 ? 0.05 : DECOY_CHANCE;
}

// True when the next spawn is far enough from the previous one to force
// a real flick. No previous target means any spot is fine.
export function spawnFarEnough(prev, next, minPx = MIN_SPAWN_GAP_PX) {
  if (!prev || !next) return true;
  return flickDistance(prev, next) >= minPx;
}

export function hasMeaningfulPointerMovement(previous, next, thresholdPx = 6) {
  if (!previous || !next) return false;
  const values = [previous.x, previous.y, next.x, next.y].map(Number);
  if (!values.every(Number.isFinite)) return false;
  return Math.hypot(values[2] - values[0], values[3] - values[1]) >= Math.max(0, Number(thresholdPx) || 0);
}

export function targetPositionIsClear(candidate, candidateRadius, existingTargets = [], paddingPx = 28) {
  if (!candidate || !Number.isFinite(Number(candidate.x)) || !Number.isFinite(Number(candidate.y))) return false;
  const radius = Math.max(0, Number(candidateRadius) || 0);
  const padding = Math.max(0, Number(paddingPx) || 0);
  return (Array.isArray(existingTargets) ? existingTargets : []).every((target) => {
    if (!target || !Number.isFinite(Number(target.x)) || !Number.isFinite(Number(target.y))) return false;
    const targetRadius = Math.max(0, Number(target.radius) || 0);
    return Math.hypot(Number(candidate.x) - Number(target.x), Number(candidate.y) - Number(target.y)) >= radius + targetRadius + padding;
  });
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
  if (combo >= OVERDRIVE_STREAK && (reactionMs <= 250 || target.kind === 'gold')) {
    points = Math.round(points * OVERDRIVE_MULT);
  }
  return points;
}

export function isOverdrive(round) {
  return Boolean(round && round.combo >= OVERDRIVE_STREAK);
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
    bestReactionMs: 0,
    reactionSamples: [],
    startedAtMs: 0,
    endsAtMs: ROUND_SECONDS * 1000,
    flickTotalPx: 0,
    flickCount: 0,
    longestFlickPx: 0,
    shields: 0,
    shieldsEarned: 0,
    shieldsUsed: 0,
    chainsCleared: 0,
    decoysHit: 0,
  };
}

// flickPx is the distance from the previous hit to this hit, 0 on the first
// hit. Every 10 hit streak earns one streak shield, at most one held.
export function applyHit(round, target, reactionMs, flickPx = 0) {
  const nextCombo = round.combo + 1;
  const gained = pointsForHit(target, nextCombo, reactionMs);
  const flick = Math.max(0, Math.round(flickPx) || 0);
  const ms = Math.max(0, Math.round(reactionMs) || 0);
  const bestReactionMs = ms > 0
    ? (round.bestReactionMs > 0 ? Math.min(round.bestReactionMs, ms) : ms)
    : (round.bestReactionMs || 0);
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
    bestReactionMs,
    reactionSamples: ms > 0 ? [...(round.reactionSamples || []), ms] : (round.reactionSamples || []),
    flickTotalPx: round.flickTotalPx + flick,
    flickCount: round.flickCount + (round.hits === 0 ? 0 : 1),
    longestFlickPx: Math.max(round.longestFlickPx, flick),
    shields,
    shieldsEarned,
  };
}

// Clicking a hazard Decoy target costs DECOY_PENALTY points and always breaks
// the combo (even through a held shield), rewarding trigger discipline.
export function applyDecoyHit(round) {
  return {
    ...round,
    score: Math.max(0, round.score - DECOY_PENALTY),
    shots: round.shots + 1,
    combo: 0,
    decoysHit: (round.decoysHit || 0) + 1,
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

export function rankForScore(score, modeId = 'classic') {
  const bands = modeConfig(modeId).rankBands;
  for (const band of bands) {
    if (score >= band.min) return band.rank;
  }
  return 'D';
}

// Points still needed for the next rank up, or null at S. Bands are
// stored highest first, so scan from the lowest band upward.
export function pointsToNextRank(score, modeId = 'classic') {
  const bands = modeConfig(modeId).rankBands;
  for (let i = bands.length - 1; i >= 0; i--) {
    const band = bands[i];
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

export function entriesForMode(entries, modeId = 'classic') {
  const selectedMode = MODES[modeId] ? modeId : 'classic';
  return (Array.isArray(entries) ? entries : []).filter((entry) => (entry.mode || 'classic') === selectedMode);
}

export function isGoldRoll(roll) {
  return roll < GOLD_CHANCE;
}

// Round log, the last 20 finished rounds, newest first. Stored in
// localStorage by the page, capped so the log never grows without bound.
export const ROUNDS_LOG_LIMIT = 20;

export function appendRoundLog(entries, entry, limit = ROUNDS_LOG_LIMIT) {
  if (entry && (entry.abandoned || entry.idleAbandoned)) return (Array.isArray(entries) ? entries : []).slice(0, limit);
  const next = [entry, ...entries];
  return next.slice(0, limit);
}

export function summarizeRounds(entries) {
  const completed = (Array.isArray(entries) ? entries : []).filter((entry) => {
    if (!entry || entry.abandoned || entry.idleAbandoned) return false;
    return !(Number(entry.score) === 0 && Number(entry.hits || 0) === 0 && Number(entry.shots || 0) === 0);
  });
  if (completed.length === 0) return { rounds: 0, bestScore: 0, averageScore: 0, bestAccuracy: 0 };
  const bestScore = Math.max(...completed.map((e) => Number(e.score) || 0));
  const averageScore = Math.round(completed.reduce((sum, e) => sum + (Number(e.score) || 0), 0) / completed.length);
  const bestAccuracy = Math.max(...completed.map((e) => Number(e.accuracy) || 0));
  return { rounds: completed.length, bestScore, averageScore, bestAccuracy };
}

// Flick velocity in pixels per second, used on the post-round esports scouting card.
export function flickVelocityPxPerSec(flickPx, reactionMs) {
  if (!flickPx || flickPx <= 0 || !reactionMs || reactionMs <= 0) return 0;
  return Math.round((flickPx / reactionMs) * 1000);
}

// Esports coaching archetype derived from a finished round's telemetry.
// Gives every booth player a memorable scouting callout and one actionable tip.
export function classifyPlaystyle(round) {
  const acc = accuracy(round);
  const avgMs = averageReactionMs(round);
  const avgFlick = averageFlickPx(round);
  const longest = round.longestFlickPx || 0;
  const bestCombo = round.bestCombo || 0;
  const hits = round.hits || 0;

  if (hits === 0) {
    return {
      title: 'Warming Up',
      badge: 'ROOKIE',
      summary: 'No targets landed yet — jump back in and lock on.',
      tip: 'Track the glowing centre dot and tap early before the ring shrinks.',
    };
  }
  if (avgMs > 0 && avgMs <= 190 && avgFlick >= 220 && acc >= 85) {
    return {
      title: 'Lightning Flicker',
      badge: 'PRO AIM',
      summary: 'Sub-190 ms reactions across wide flick angles.',
      tip: 'Prioritize gold stars in Phase 3 to push past S-rank records.',
    };
  }
  if (acc >= 95 && hits >= 35) {
    return {
      title: 'Laser Precision',
      badge: 'CLINICAL',
      summary: 'Near-flawless click discipline with almost zero wasted shots.',
      tip: 'Push your flick speed slightly earlier to unlock the 35-point sub-150 ms bonus.',
    };
  }
  if (bestCombo >= 25) {
    return {
      title: 'Combo Machine',
      badge: 'STREAK',
      summary: 'Relentless rhythm that keeps max combo and shields online.',
      tip: 'Watch for expiring targets in Phase 3 so a fade never resets your streak.',
    };
  }
  if (longest >= 420 && acc >= 80) {
    return {
      title: 'Long-Range Sniper',
      badge: 'WIDE FLICK',
      summary: 'Snapping cleanly across full-arena cross-screen flicks.',
      tip: 'Re-centre your gaze after big cross-screen snaps to catch the next spawn faster.',
    };
  }
  if (avgMs > 0 && avgMs <= 220) {
    return {
      title: 'Speed Demon',
      badge: 'FAST HANDS',
      summary: 'Rapid first-contact reactions that rack up speed bonuses.',
      tip: 'Pause a fraction longer on 40 px targets to protect your accuracy and combo.',
    };
  }
  return {
    title: 'Clutch Grinder',
    badge: 'RISING',
    summary: 'Steady fundamentals building momentum across all three phases.',
    tip: 'Hit 10 in a row to bank a Streak Shield before Phase 3 speeds up.',
  };
}

// Booth telemetry summary for the second-screen live leaderboard.
export function summarizeBoardSession(boardEntries = [], roundEntries = []) {
  const validBoard = topScores(boardEntries, 10);
  const validRounds = (Array.isArray(roundEntries) ? roundEntries : []).filter((round) => !round?.abandoned && !round?.idleAbandoned && !(Number(round?.score) === 0 && Number(round?.hits || 0) === 0 && Number(round?.shots || 0) === 0));
  const summary = summarizeRounds(validRounds);
  const reactionCandidates = validRounds.filter((r) => typeof r.avgMs === 'number' && r.avgMs > 0);
  const fastestAvgMs = reactionCandidates.length
    ? Math.min(...reactionCandidates.map((r) => r.avgMs))
    : 0;
  const longestFlickPx = validRounds.length
    ? Math.max(0, ...validRounds.map((r) => r.longestPx || 0))
    : 0;
  return {
    totalRounds: summary.rounds,
    bestScore: validBoard.length ? validBoard[0].score : summary.bestScore,
    fastestAvgMs,
    longestFlickPx,
    averageScore: summary.averageScore,
    bestAccuracy: summary.bestAccuracy,
  };
}

// Flick Chain: generates a numbered sequence of well-spaced targets
// connected by a laser guide line. Clearing all nodes in order awards
// CHAIN_BONUS (scaled by Overdrive when active).
export function createChainPoints(width, height, margin = 56, count = CHAIN_LENGTH, rng = Math.random) {
  const usableW = Math.max(1, width - margin * 2);
  const usableH = Math.max(1, height - margin * 2);
  const points = [];
  for (let i = 0; i < count; i++) {
    let best = { x: margin + rng() * usableW, y: margin + rng() * usableH };
    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = {
        x: Math.round(margin + rng() * usableW),
        y: Math.round(margin + rng() * usableH),
      };
      const farFromAll = points.every((p) => spawnFarEnough(p, candidate, MIN_SPAWN_GAP_PX));
      best = candidate;
      if (farFromAll) break;
    }
    points.push(best);
  }
  return points;
}

export function applyChainClear(round) {
  const bonus = isOverdrive(round) ? Math.round(CHAIN_BONUS * OVERDRIVE_MULT) : CHAIN_BONUS;
  return {
    ...round,
    score: round.score + bonus,
    chainsCleared: (round.chainsCleared || 0) + 1,
  };
}

// Live Ghost Duel: deterministic Booth Line benchmark ghost so even the
// very first booth visitor has a live opponent to race.
export function buildProGhost(modeId = 'classic') {
  const mode = modeConfig(modeId);
  const durationMs = mode.seconds * 1000;
  const stepMs = modeId === 'blitz' ? 500 : 540;
  const targetFinalScore = modeId === 'blitz' ? 6400 : 12600;
  const steps = Math.max(1, Math.floor(durationMs / stepMs));
  const points = [];
  let seed = modeId === 'blitz' ? 90210 : 77709;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let prevNx = 0.5;
  let prevNy = 0.5;
  for (let i = 1; i <= steps; i++) {
    const tMs = Math.min(durationMs, i * stepMs);
    let nx = 0.14 + nextRand() * 0.72;
    let ny = 0.16 + nextRand() * 0.68;
    for (let attempt = 0; attempt < 8; attempt++) {
      if (Math.hypot(nx - prevNx, ny - prevNy) >= 0.24) break;
      nx = 0.14 + nextRand() * 0.72;
      ny = 0.16 + nextRand() * 0.68;
    }
    prevNx = nx;
    prevNy = ny;
    const progress = i / steps;
    const score = Math.round(targetFinalScore * Math.pow(progress, 1.05));
    points.push({
      tMs,
      nx: Number(nx.toFixed(3)),
      ny: Number(ny.toFixed(3)),
      score,
      kind: i % 8 === 0 ? 'gold' : 'hit',
    });
  }
  return {
    name: 'LINE',
    label: "Today's Booth Line",
    mode: mode.id,
    score: targetFinalScore,
    isPro: true,
    events: points,
  };
}

// Fixed synthetic pace profiles for local booth races. These are Flickline
// design parameters, not measured player or professional performance data.
export const BOT_DIFFICULTIES = {
  easy: { id: 'easy', label: 'Easy Bot', reactionMs: 520, spreadMs: 140, accuracyPct: 62, missRatePct: 25, travelMsPer300Px: 380, chainClearPct: 20, decoyHitPct: 15 },
  medium: { id: 'medium', label: 'Medium Bot', reactionMs: 380, spreadMs: 100, accuracyPct: 78, missRatePct: 12, travelMsPer300Px: 280, chainClearPct: 45, decoyHitPct: 8 },
  hard: { id: 'hard', label: 'Hard Bot', reactionMs: 290, spreadMs: 70, accuracyPct: 88, missRatePct: 6, travelMsPer300Px: 200, chainClearPct: 65, decoyHitPct: 4 },
  pro: { id: 'pro', label: 'Flickline Pro Bot', reactionMs: 230, spreadMs: 45, accuracyPct: 94, missRatePct: 3, travelMsPer300Px: 150, chainClearPct: 80, decoyHitPct: 2 },
};

export function duelTargetScore(modeId = 'classic') {
  return modeId === 'blitz' ? 5000 : 12600;
}

export function buildBotGhost(modeId = 'classic', difficultyId = 'medium') {
  const mode = modeConfig(modeId);
  const profile = BOT_DIFFICULTIES[difficultyId] || BOT_DIFFICULTIES.medium;
  const durationMs = mode.seconds * 1000;
  const seedBase = { easy: 18731, medium: 34981, hard: 55231, pro: 80321 }[profile.id];
  let seed = seedBase + durationMs;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const sampleReactionMs = () => {
    const u1 = Math.max(1e-9, nextRand());
    const u2 = nextRand();
    const normal = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const varianceRatio = (profile.spreadMs ** 2) / (profile.reactionMs ** 2);
    const sigma = Math.sqrt(Math.log(1 + varianceRatio));
    const mu = Math.log(profile.reactionMs) - (sigma * sigma) / 2;
    return Math.max(120, Math.min(900, Math.round(Math.exp(mu + sigma * normal))));
  };
  let scoreRound = newRound();
  const events = [];
  let prevNx = 0.5;
  let prevNy = 0.5;
  let spawnAtMs = 0;
  let availableAtMs = 0;
  let spawnCount = 0;
  while (spawnAtMs < durationMs) {
    const elapsedSeconds = spawnAtMs / 1000;
    const ramp = rampForElapsed(elapsedSeconds, mode.id);
    const targetLifetimeMs = isWarmupTarget(spawnCount + 1) ? durationMs : ramp.lifetimeMs;
    const resolutionAtMs = Math.max(spawnAtMs, availableAtMs);
    spawnCount += 1;
    let nx = 0.14 + nextRand() * 0.72;
    let ny = 0.16 + nextRand() * 0.68;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      if (Math.hypot(nx - prevNx, ny - prevNy) >= 0.24) break;
      nx = 0.14 + nextRand() * 0.72;
      ny = 0.16 + nextRand() * 0.68;
    }
    const distancePx = Math.round(Math.hypot((nx - prevNx) * 960, (ny - prevNy) * 540));
    const travelMs = (distancePx / 300) * profile.travelMsPer300Px;
    const reactionMs = sampleReactionMs();
    const actionMs = Math.round(reactionMs + travelMs);
    const actionAtMs = resolutionAtMs + actionMs;
    const actionRoll = nextRand();
    let eventKind = null;
    if (actionRoll < profile.accuracyPct / 100 && actionAtMs <= spawnAtMs + targetLifetimeMs && actionAtMs < durationMs) {
      const target = { kind: isGoldRoll(nextRand()) ? 'gold' : 'normal' };
      scoreRound = applyHit(scoreRound, target, actionMs, distancePx);
      eventKind = target.kind === 'gold' ? 'gold' : 'hit';
      if (chainSpawnWindow(spawnCount, elapsedSeconds, mode.id) && nextRand() < profile.chainClearPct / 100) {
        scoreRound = applyChainClear(scoreRound);
        eventKind = 'chain';
      }
      prevNx = nx;
      prevNy = ny;
      availableAtMs = actionAtMs;
      events.push({ tMs: actionAtMs, nx: Number(nx.toFixed(3)), ny: Number(ny.toFixed(3)), score: scoreRound.score, kind: eventKind });
    } else if (actionRoll < (profile.accuracyPct + profile.missRatePct) / 100 && actionAtMs <= spawnAtMs + targetLifetimeMs && actionAtMs < durationMs) {
      scoreRound = applyMiss(scoreRound);
      availableAtMs = actionAtMs;
    } else {
      scoreRound = applyExpiry(scoreRound);
    }
    if (events.length && nextRand() < decoyChanceFor(mode.id, elapsedSeconds) * profile.decoyHitPct / 100) {
      scoreRound = applyDecoyHit(scoreRound);
      const decoyAtMs = Math.min(durationMs - 1, Math.max(spawnAtMs, availableAtMs));
      const decoyNx = 0.14 + nextRand() * 0.72;
      const decoyNy = 0.16 + nextRand() * 0.68;
      events.push({ tMs: decoyAtMs, nx: Number(decoyNx.toFixed(3)), ny: Number(decoyNy.toFixed(3)), score: scoreRound.score, kind: 'decoy' });
    }
    spawnAtMs += ramp.spawnMs;
  }
  return {
    name: profile.label.toUpperCase().replace(/ BOT$/, ''),
    label: profile.label + ' · synthetic simulation',
    mode: mode.id,
    difficulty: profile.id,
    profile,
    score: scoreRound.score,
    isBot: true,
    events,
  };
}

// Interpolates the ghost's normalized position and score at elapsedMs.
export function ghostStateAt(ghost, elapsedMs) {
  if (!ghost || !Array.isArray(ghost.events) || ghost.events.length === 0) {
    return { active: false, nx: 0.5, ny: 0.5, score: 0, eventIndex: -1 };
  }
  const events = ghost.events;
  const t = Math.max(0, elapsedMs);
  if (t <= events[0].tMs) {
    const frac = events[0].tMs > 0 ? t / events[0].tMs : 1;
    return {
      active: true,
      nx: 0.5 + (events[0].nx - 0.5) * frac,
      ny: 0.5 + (events[0].ny - 0.5) * frac,
      score: t >= events[0].tMs ? events[0].score : 0,
      eventIndex: t >= events[0].tMs ? 0 : -1,
    };
  }
  const last = events[events.length - 1];
  if (t >= last.tMs) {
    return {
      active: true,
      nx: last.nx,
      ny: last.ny,
      score: ghost.score || last.score,
      eventIndex: events.length - 1,
    };
  }
  for (let i = 1; i < events.length; i++) {
    if (t <= events[i].tMs) {
      const a = events[i - 1];
      const b = events[i];
      const span = Math.max(1, b.tMs - a.tMs);
      const frac = (t - a.tMs) / span;
      // Snappy ease-out flick motion: fast snap then brief settle.
      const eased = 1 - Math.pow(1 - frac, 3);
      return {
        active: true,
        nx: a.nx + (b.nx - a.nx) * eased,
        ny: a.ny + (b.ny - a.ny) * eased,
        score: a.score,
        eventIndex: i - 1,
      };
    }
  }
  return { active: true, nx: last.nx, ny: last.ny, score: last.score, eventIndex: events.length - 1 };
}

export function paceDelta(playerScore, ghostScore) {
  const delta = Math.round((playerScore || 0) - (ghostScore || 0));
  if (delta > 0) return { delta, status: 'ahead', label: '+' + delta + ' AHEAD' };
  if (delta < 0) return { delta, status: 'behind', label: delta + ' BEHIND' };
  return { delta: 0, status: 'tied', label: 'TIED' };
}

export function shouldReplaceGhost(currentGhost, newScore) {
  if (!newScore || newScore <= 0) return false;
  if (!currentGhost) return true;
  return newScore > (currentGhost.score || 0);
}


// Booth percentile estimate (1..99) calibrated to our 200-round skill profiles
// so every take-home QR card reports a meaningful standing even on round 1.
export function percentileForScore(score, modeId = 'classic') {
  const s = Math.max(0, Number(score) || 0);
  if (s === 0) return 1;
  const scale = modeId === 'blitz' ? 8000 : (modeId === 'easy' ? 9000 : 15000);
  const ratio = s / scale;
  // Smooth logistic-like curve: 0.30->35%, 0.72->75%, 1.00->93%, 1.15+->99%.
  const pct = Math.round(100 / (1 + Math.exp(-4.2 * (ratio - 0.45))));
  return Math.max(1, Math.min(99, pct));
}

export const TIERS_CLASSIC = [
  { name: 'SPARK', min: 0 },
  { name: 'SNAP', min: 3000 },
  { name: 'SHARP', min: 6000 },
  { name: 'VELOCITY', min: 9500 },
  { name: 'HYPERLINE', min: 12500 },
  { name: 'APEX FLICK', min: 15000 },
];

export const TIERS_BLITZ = [
  { name: 'SPARK', min: 0 },
  { name: 'SNAP', min: 1600 },
  { name: 'SHARP', min: 3200 },
  { name: 'VELOCITY', min: 5000 },
  { name: 'HYPERLINE', min: 6800 },
  { name: 'APEX FLICK', min: 8000 },
];

export const TIERS_EASY = [
  { name: 'SPARK', min: 0 },
  { name: 'SNAP', min: 900 },
  { name: 'SHARP', min: 1800 },
  { name: 'VELOCITY', min: 3000 },
  { name: 'HYPERLINE', min: 4800 },
  { name: 'APEX FLICK', min: 6500 },
];

export function tierInfoForScore(score, modeId = 'classic') {
  const s = Math.max(0, Math.round(Number(score) || 0));
  const tiers = modeId === 'blitz' ? TIERS_BLITZ : (modeId === 'easy' ? TIERS_EASY : TIERS_CLASSIC);
  let idx = 0;
  for (let i = tiers.length - 1; i >= 0; i -= 1) {
    if (s >= tiers[i].min) {
      idx = i;
      break;
    }
  }
  const current = tiers[idx];
  const next = tiers[idx + 1] || null;
  if (!next) {
    return {
      name: current.name,
      index: idx,
      minScore: current.min,
      nextName: null,
      pointsToNext: 0,
      progress: 1,
      isMax: true,
    };
  }
  const span = Math.max(1, next.min - current.min);
  const progress = Math.max(0, Math.min(1, (s - current.min) / span));
  return {
    name: current.name,
    index: idx,
    minScore: current.min,
    nextName: next.name,
    pointsToNext: Math.max(0, next.min - s),
    progress,
    isMax: false,
  };
}

export function tierForRank(rank) {
  const map = {
    S: 'APEX FLICK',
    A: 'HYPERLINE',
    B: 'VELOCITY',
    C: 'SHARP',
    D: 'SPARK',
  };
  return map[rank] || 'SPARK';
}

// 30-second unattended booth attract loop:
// 0..15s ghost flick run, 15..25s Top 5 + fastest today, 25..30s Title + CTA.
export const ATTRACT_CYCLE_MS = 30000;
export function attractPhaseAt(elapsedMs) {
  const t = ((Math.max(0, Number(elapsedMs) || 0)) % ATTRACT_CYCLE_MS);
  if (t < 15000) return { phase: 'ghost', remainingMs: 15000 - t };
  if (t < 25000) return { phase: 'top5', remainingMs: 25000 - t };
  return { phase: 'cta', remainingMs: 30000 - t };
}

// Mid-round walk-away protection: 10s idle -> 5s warning -> abandon at 15s.
export const WALK_AWAY_WARN_MS = 10000;
export const WALK_AWAY_ABANDON_MS = 15000;
export function walkAwayState(idleMs) {
  const ms = Math.max(0, Number(idleMs) || 0);
  if (ms >= WALK_AWAY_ABANDON_MS) return { status: 'abandon', secondsLeft: 0 };
  if (ms >= WALK_AWAY_WARN_MS) {
    return { status: 'warn', secondsLeft: Math.max(1, Math.ceil((WALK_AWAY_ABANDON_MS - ms) / 1000)) };
  }
  return { status: 'active', secondsLeft: Math.ceil((WALK_AWAY_ABANDON_MS - ms) / 1000) };
}

// Actionable crowd prompts for the Spectator TV bottom bar (rotated every ~10s).
export function buildCrowdPrompts(entries = [], rounds = [], boothLineScore = 12600) {
  const top = topScores(entries || [], 5);
  const summary = summarizeBoardSession(entries || [], rounds || []);
  const prompts = [];
  prompts.push(top.length > 0
    ? `TODAY'S #1: ${top[0].score.toLocaleString()} PTS — BEAT ${top[0].name || 'THE LEADER'}`
    : `PACE GHOST: ${Number(boothLineScore).toLocaleString()} PTS — MATCH THE SYNTHETIC PACE`);
  if (top.length >= 3) {
    prompts.push(`BEAT #3 (${top[2].name || 'YOU'}) AT ${top[2].score.toLocaleString()} PTS TO CLAIM THE PODIUM`);
  }
  if (summary.fastestAvgMs > 0) {
    prompts.push(`FASTEST AVG HIT TIME TODAY: ${summary.fastestAvgMs} ms — CAN YOU BEAT IT?`);
  }
  prompts.push('HIT 1→2→3 FLICK CHAINS IN ORDER FOR +350 BONUS POINTS');
  prompts.push('NEXT UP: TAP TO PLAY — 60 SECONDS · NO LOGIN');
  return prompts;
}

// Compact URL-safe take-home QR card codec: v1.NAME.SCORE.RANK.ACC.AVGMS.BESTMS.PCT.MODE
export function encodeCardPayload(card) {
  const name = String(card.name || 'YOU').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'YOU';
  const score = Math.max(0, Math.round(Number(card.score) || 0));
  const rank = ['S', 'A', 'B', 'C', 'D'].includes(card.rank) ? card.rank : 'D';
  const acc = Math.max(0, Math.min(100, Math.round(Number(card.accuracy) || 0)));
  const avgMs = Math.max(0, Math.round(Number(card.avgMs) || 0));
  const bestMs = Math.max(0, Math.round(Number(card.bestMs) || 0));
  const pct = Math.max(1, Math.min(99, Math.round(Number(card.percentile) || 1)));
  const mode = card.mode === 'vs' ? 'v' : (card.mode === 'blitz' ? 'b' : (card.mode === 'easy' ? 'e' : 'c'));
  return ['v1', name, score, rank, acc, avgMs, bestMs, pct, mode].join('.');
}

export function offlineCardSummary(card = {}) {
  const name = String(card.name || 'GUEST').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'GUEST';
  const score = Math.max(0, Math.round(Number(card.score) || 0));
  const tier = String(card.tier || tierForRank(card.rank || 'D')).toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 16);
  const acc = Math.max(0, Math.min(100, Math.round(Number(card.accuracy) || 0)));
  const avgMs = Math.max(0, Math.round(Number(card.avgMs) || 0));
  const bestMs = Math.max(0, Math.round(Number(card.bestMs) || 0));
  const mode = modeConfig(card.mode || 'classic').label.toUpperCase();
  return `FLICKLINE CARD ${name} ${score} PTS ${tier} ${acc}% ACC AVG ${avgMs}MS BEST ${bestMs}MS ${mode}`;
}

export function decodeCardPayload(raw) {
  if (typeof raw !== 'string') return null;
  const parts = raw.trim().split('.');
  if (parts.length !== 9 || parts[0] !== 'v1') return null;
  const name = parts[1].replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6) || 'YOU';
  const score = Number(parts[2]);
  const rank = parts[3];
  const accuracyVal = Number(parts[4]);
  const avgMs = Number(parts[5]);
  const bestMs = Number(parts[6]);
  const percentile = Number(parts[7]);
  const mode = parts[8] === 'v' ? 'vs' : (parts[8] === 'b' ? 'blitz' : (parts[8] === 'e' ? 'easy' : 'classic'));
  if (!Number.isFinite(score) || !Number.isFinite(accuracyVal) || !['S', 'A', 'B', 'C', 'D'].includes(rank)) {
    return null;
  }
  return {
    name,
    score: Math.max(0, Math.round(score)),
    rank,
    tier: tierForRank(rank),
    accuracy: Math.max(0, Math.min(100, Math.round(accuracyVal))),
    avgMs: Math.max(0, Math.round(avgMs) || 0),
    bestMs: Math.max(0, Math.round(bestMs) || 0),
    percentile: Math.max(1, Math.min(99, Math.round(percentile) || 1)),
    mode,
    modeLabel: modeConfig(mode).label,
  };
}

export function leaderboardToCsv(entries) {
  const header = 'place,name,score,rank,mode,accuracy,avg_ms,avg_flick_px,longest_flick_px,at';
  const rows = topScores(entries || [], 100).map((e, idx) => {
    const mode = e.mode || 'classic';
    const rank = rankForScore(e.score, mode);
    const name = String(e.name || 'YOU').replace(/,/g, '');
    return [
      idx + 1,
      name,
      e.score || 0,
      rank,
      mode,
      e.accuracy || 0,
      e.avgMs || 0,
      e.flickPx || 0,
      e.longestPx || 0,
      e.at || '',
    ].join(',');
  });
  return [header, ...rows].join('\n');
}

export function medianReactionMs(round) {
  const samples = Array.isArray(round?.reactionSamples) ? round.reactionSamples.filter((n) => Number.isFinite(n) && n > 0) : [];
  if (samples.length === 0) return averageReactionMs(round || { hits: 0, reactionTotalMs: 0 });
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

// Honest benchmark comparison using published Human Benchmark aggregates.
// Keeps spawn-to-hit flick time (compared to 400ms aim trainer median) clearly
// separated from simple visual reaction time (273ms reaction only).
export function compareFlickToBenchmarks(flickMs, benchmarks = { humanMedianReactionMs: 273, aimTrainerMedianMs: 400 }) {
  const ms = Math.max(0, Math.round(Number(flickMs) || 0));
  const aimMedian = Number(benchmarks?.aimTrainerMedianMs) || 400;
  const reactionMedian = Number(benchmarks?.humanMedianReactionMs) || 273;
  if (ms <= 0) {
    return {
      flickMs: 0,
      band: 'WARM-UP PACE',
      headline: 'No hits recorded yet',
      detailLine: `${aimMedian} ms aim trainer median · ${reactionMedian} ms simple reaction only`,
      credit: 'Reaction & aim medians: Human Benchmark (81M+ clicks)',
    };
  }
  let band = 'WARM-UP PACE';
  let verdict = 'warming up toward the aim median';
  if (ms < 250) {
    band = 'PRO TEMPO';
    verdict = 'well ahead of the typical web player';
  } else if (ms <= 349) {
    band = 'ABOVE THE CROWD';
    verdict = 'faster than the typical web aim trainer';
  } else if (ms <= 449) {
    band = 'AROUND THE AIM MEDIAN';
    verdict = 'right on the web aim trainer median';
  }
  return {
    flickMs: ms,
    band,
    headline: `Your median flick: ${ms} ms — ${band} (${verdict})`,
    detailLine: `${aimMedian} ms is aim trainer median · ${reactionMedian} ms is simple reaction only`,
    credit: 'Reaction & aim medians: Human Benchmark (81M+ clicks)',
  };
}

// Evaluates how long the player kept up with the Pro Tempo kill-cadence pulse.
// Always labeled as kill cadence / pro tempo — never pro reaction time.
export function evaluateTempoCadence(hitElapsedMsList = [], totalSeconds = ROUND_SECONDS, pulseMs = 1650) {
  const pulse = Math.max(400, Math.round(Number(pulseMs) || 1650));
  const durationSec = Math.max(1, Math.round(Number(totalSeconds) || ROUND_SECONDS));
  const durationMs = durationSec * 1000;
  const times = (Array.isArray(hitElapsedMsList) ? hitElapsedMsList : [])
    .filter((t) => Number.isFinite(t) && t >= 0 && t <= durationMs)
    .sort((a, b) => a - b);

  const totalWindows = Math.max(1, Math.floor(durationMs / pulse));
  const hitWindows = new Set();
  let hitsOnCadence = 0;
  let prev = 0;
  for (const t of times) {
    const win = Math.min(totalWindows - 1, Math.floor(t / pulse));
    hitWindows.add(win);
    if (t - prev <= pulse) hitsOnCadence += 1;
    prev = t;
  }
  const matchedSeconds = Math.min(durationSec, Math.round((hitWindows.size * pulse) / 1000));
  const pctMatched = Math.round((hitWindows.size / totalWindows) * 100);
  return {
    pulseMs: pulse,
    matchedSeconds,
    totalSeconds: durationSec,
    hitsOnCadence,
    totalHits: times.length,
    pctMatched,
  };
}

// --- Aim-trainer & arcade game-feel helpers ---

// 5 static FPS crosshair presets (1px black outline, outer lines off).
export const CROSSHAIR_PRESETS = [
  { id: 'cyan-cross', key: '1', label: 'Cross', shape: 'cross', defaultColor: '#00E5FF', length: 8, thickness: 2, gap: 3, dot: false },
  { id: 'pro-dot', key: '2', label: 'Dot', shape: 'dot', defaultColor: '#00FF66', length: 0, thickness: 0, gap: 0, dot: true, dotSize: 4 },
  { id: 'classic-plus', key: '3', label: 'Cross + Dot', shape: 'cross', defaultColor: '#00FF00', length: 6, thickness: 2, gap: 1, dot: true, dotSize: 2 },
  { id: 'circle', key: '4', label: 'Ring + Dot', shape: 'circle', defaultColor: '#FFFFFF', radius: 8, thickness: 2, dot: true, dotSize: 2 },
  { id: 'minimal-cross', key: '5', label: 'Small Cross', shape: 'cross', defaultColor: '#FFFFFF', length: 6, thickness: 1, gap: 4, dot: false },
];

export const CROSSHAIR_COLORS = [
  { id: 'cyan', label: 'Cyan', hex: '#00E5FF' },
  { id: 'green', label: 'Green', hex: '#00FF66' },
  { id: 'pink', label: 'Pink', hex: '#FF66CC' },
  { id: 'white', label: 'White', hex: '#FFFFFF' },
  { id: 'orange', label: 'Orange', hex: '#E69F00' },
  { id: 'blue', label: 'Blue', hex: '#0072B2' },
];

export function crosshairPresetById(id) {
  return CROSSHAIR_PRESETS.find((p) => p.id === id) || CROSSHAIR_PRESETS[0];
}

// Semitone pitch ladder: 1 semitone = 2^(1/12) ~= 1.059463, capped at +12 semitones (1 octave).
// Resets to 1.0 after 1.0s of silence so long pauses start fresh.
export const SEMITONE_RATIO = Math.pow(2, 1 / 12);

export function comboPitchMultiplier(streak, msSinceLastHit = 0, jitter = 0) {
  const s = Math.max(0, Math.round(Number(streak) || 0));
  const silentReset = Number(msSinceLastHit) > 1000;
  const steps = silentReset ? 0 : Math.min(12, s);
  const base = Math.pow(SEMITONE_RATIO, steps);
  const j = Math.max(-0.05, Math.min(0.05, Number(jitter) || 0));
  return Number((base * (1 + j)).toFixed(4));
}

// Trauma-squared screen shake (Eiserloh GDC 2016), capped strictly at <= 3px for aim readability.
export function nextTrauma(current, add, maxCap = 1) {
  const cur = Math.max(0, Number(current) || 0);
  const inc = Math.max(0, Number(add) || 0);
  const cap = Math.max(0, Math.min(1, Number(maxCap) || 1));
  return Math.min(cap, cur + inc);
}

export function decayTrauma(current, dtSec, decayPerSec = 1.5) {
  const cur = Math.max(0, Number(current) || 0);
  const dt = Math.max(0, Number(dtSec) || 0);
  return Math.max(0, cur - dt * decayPerSec);
}

export function shakeOffsetPx(trauma, maxPx = 3, phase = 0) {
  const t = Math.max(0, Math.min(1, Number(trauma) || 0));
  const mag = t * t * Math.max(0, Number(maxPx) || 3);
  if (mag < 0.05) return { dx: 0, dy: 0 };
  const p = Number(phase) || 0;
  return {
    dx: Number((Math.sin(p * 37.3) * mag).toFixed(2)),
    dy: Number((Math.cos(p * 53.7) * mag).toFixed(2)),
  };
}

// First 3 targets in a round are large, central, and non-expiring so every
// first-time booth player lands 2-3 hits immediately without frustration.
export function isWarmupTarget(spawnIndex) {
  const n = Math.round(Number(spawnIndex) || 0);
  return n >= 1 && n <= 3;
}

export function isWarmupTargetForMode(spawnIndex, elapsedSeconds, modeId = 'classic') {
  return isWarmupTarget(spawnIndex);
}

export function isStreakMilestone(combo) {
  const c = Math.round(Number(combo) || 0);
  return c === 5 || c === 10 || c === 20 || (c > 20 && c % 10 === 0);
}

// Flick velocity in pixels per second, used on the post-round esports scouting card.
export function flickVelocityPxPerSec(flickPx, reactionMs) {
  if (!flickPx || flickPx <= 0 || !reactionMs || reactionMs <= 0) return 0;
  return Math.round((flickPx / reactionMs) * 1000);
}

// Esports coaching archetype derived from a finished round's telemetry.
// Gives every booth player a memorable scouting callout and one actionable tip.
export function classifyPlaystyle(round) {
  const acc = accuracy(round);
  const avgMs = averageReactionMs(round);
  const avgFlick = averageFlickPx(round);
  const longest = round.longestFlickPx || 0;
  const bestCombo = round.bestCombo || 0;
  const hits = round.hits || 0;

  if (hits === 0) {
    return {
      title: 'Warming Up',
      badge: 'ROOKIE',
      summary: 'No targets landed yet - jump back in and lock on.',
      tip: 'Track the glowing centre dot and tap early before the ring shrinks.',
    };
  }
  if (avgMs > 0 && avgMs <= 190 && avgFlick >= 220 && acc >= 85) {
    return {
      title: 'Lightning Flicker',
      badge: 'PRO AIM',
      summary: 'Sub-190 ms reactions across wide flick angles.',
      tip: 'Prioritize gold stars in Phase 3 to push past S-rank records.',
    };
  }
  if (acc >= 95 && hits >= 35) {
    return {
      title: 'Laser Precision',
      badge: 'CLINICAL',
      summary: 'Near-flawless click discipline with almost zero wasted shots.',
      tip: 'Push your flick speed slightly earlier to unlock the 35-point sub-150 ms bonus.',
    };
  }
  if (bestCombo >= 25) {
    return {
      title: 'Combo Machine',
      badge: 'STREAK',
      summary: 'Relentless rhythm that keeps max combo and shields online.',
      tip: 'Watch for expiring targets in Phase 3 so a fade never resets your streak.',
    };
  }
  if (longest >= 420 && acc >= 80) {
    return {
      title: 'Long-Range Sniper',
      badge: 'WIDE FLICK',
      summary: 'Snapping cleanly across full-arena cross-screen flicks.',
      tip: 'Re-centre your gaze after big cross-screen snaps to catch the next spawn faster.',
    };
  }
  if (avgMs > 0 && avgMs <= 220) {
    return {
      title: 'Speed Demon',
      badge: 'FAST HANDS',
      summary: 'Rapid first-contact reactions that rack up speed bonuses.',
      tip: 'Pause a fraction longer on 40 px targets to protect your accuracy and combo.',
    };
  }
  return {
    title: 'Clutch Grinder',
    badge: 'RISING',
    summary: 'Steady fundamentals building momentum across all three phases.',
    tip: 'Hit 10 in a row to bank a Streak Shield before Phase 3 speeds up.',
  };
}

// Booth telemetry summary for the second-screen live leaderboard.
export function summarizeBoardSession(boardEntries = [], roundEntries = []) {
  const validBoard = topScores(boardEntries, 10);
  const validRounds = Array.isArray(roundEntries) ? roundEntries : [];
  const summary = summarizeRounds(validRounds);
  const reactionCandidates = validRounds.filter((r) => typeof r.avgMs === 'number' && r.avgMs > 0);
  const fastestAvgMs = reactionCandidates.length
    ? Math.min(...reactionCandidates.map((r) => r.avgMs))
    : 0;
  const longestFlickPx = validRounds.length
    ? Math.max(0, ...validRounds.map((r) => r.longestPx || 0))
    : 0;
  return {
    totalRounds: summary.rounds,
    bestScore: validBoard.length ? validBoard[0].score : summary.bestScore,
    fastestAvgMs,
    longestFlickPx,
    averageScore: summary.averageScore,
    bestAccuracy: summary.bestAccuracy,
  };
}

// Flick Chain: generates a numbered sequence of well-spaced targets
// connected by a laser guide line. Clearing all nodes in order awards
// CHAIN_BONUS (scaled by Overdrive when active).
export function createChainPoints(width, height, margin = 56, count = CHAIN_LENGTH, rng = Math.random) {
  const usableW = Math.max(1, width - margin * 2);
  const usableH = Math.max(1, height - margin * 2);
  const points = [];
  for (let i = 0; i < count; i++) {
    let best = { x: margin + rng() * usableW, y: margin + rng() * usableH };
    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = {
        x: Math.round(margin + rng() * usableW),
        y: Math.round(margin + rng() * usableH),
      };
      const farFromAll = points.every((p) => spawnFarEnough(p, candidate, MIN_SPAWN_GAP_PX));
      best = candidate;
      if (farFromAll) break;
    }
    points.push(best);
  }
  return points;
}

export function applyChainClear(round) {
  const bonus = isOverdrive(round) ? Math.round(CHAIN_BONUS * OVERDRIVE_MULT) : CHAIN_BONUS;
  return {
    ...round,
    score: round.score + bonus,
    chainsCleared: (round.chainsCleared || 0) + 1,
  };
}

// Live Ghost Duel: deterministic Booth Line benchmark ghost so even the
// very first booth visitor has a live opponent to race.
export function buildProGhost(modeId = 'classic') {
  const mode = modeConfig(modeId);
  const durationMs = mode.seconds * 1000;
  const stepMs = modeId === 'blitz' ? 500 : 540;
  const targetFinalScore = modeId === 'blitz' ? 6400 : 12600;
  const steps = Math.max(1, Math.floor(durationMs / stepMs));
  const points = [];
  let seed = modeId === 'blitz' ? 90210 : 77709;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let prevNx = 0.5;
  let prevNy = 0.5;
  for (let i = 1; i <= steps; i++) {
    const tMs = Math.min(durationMs, i * stepMs);
    let nx = 0.14 + nextRand() * 0.72;
    let ny = 0.16 + nextRand() * 0.68;
    for (let attempt = 0; attempt < 8; attempt++) {
      if (Math.hypot(nx - prevNx, ny - prevNy) >= 0.24) break;
      nx = 0.14 + nextRand() * 0.72;
      ny = 0.16 + nextRand() * 0.68;
    }
    prevNx = nx;
    prevNy = ny;
    const progress = i / steps;
    const score = Math.round(targetFinalScore * Math.pow(progress, 1.05));
    points.push({
      tMs,
      nx: Number(nx.toFixed(3)),
      ny: Number(ny.toFixed(3)),
      score,
      kind: i % 8 === 0 ? 'gold' : 'hit',
    });
  }
  return {
    name: 'LINE',
    label: "Today's Booth Line",
    mode: mode.id,
    score: targetFinalScore,
    isPro: true,
    events: points,
  };
}

// Interpolates the ghost's normalized position and score at elapsedMs.
export function ghostStateAt(ghost, elapsedMs) {
  if (!ghost || !Array.isArray(ghost.events) || ghost.events.length === 0) {
    return { active: false, nx: 0.5, ny: 0.5, score: 0, eventIndex: -1 };
  }
  const events = ghost.events;
  const t = Math.max(0, elapsedMs);
  if (t <= events[0].tMs) {
    const frac = events[0].tMs > 0 ? t / events[0].tMs : 1;
    return {
      active: true,
      nx: 0.5 + (events[0].nx - 0.5) * frac,
      ny: 0.5 + (events[0].ny - 0.5) * frac,
      score: t >= events[0].tMs ? events[0].score : 0,
      eventIndex: t >= events[0].tMs ? 0 : -1,
    };
  }
  const last = events[events.length - 1];
  if (t >= last.tMs) {
    return {
      active: true,
      nx: last.nx,
      ny: last.ny,
      score: ghost.score || last.score,
      eventIndex: events.length - 1,
    };
  }
  for (let i = 1; i < events.length; i++) {
    if (t <= events[i].tMs) {
      const a = events[i - 1];
      const b = events[i];
      const span = Math.max(1, b.tMs - a.tMs);
      const frac = (t - a.tMs) / span;
      // Snappy ease-out flick motion: fast snap then brief settle.
      const eased = 1 - Math.pow(1 - frac, 3);
      return {
        active: true,
        nx: a.nx + (b.nx - a.nx) * eased,
        ny: a.ny + (b.ny - a.ny) * eased,
        score: a.score,
        eventIndex: i - 1,
      };
    }
  }
  return { active: true, nx: last.nx, ny: last.ny, score: last.score, eventIndex: events.length - 1 };
}

export function paceDelta(playerScore, ghostScore) {
  const delta = Math.round((playerScore || 0) - (ghostScore || 0));
  if (delta > 0) return { delta, status: 'ahead', label: '+' + delta + ' AHEAD' };
  if (delta < 0) return { delta, status: 'behind', label: delta + ' BEHIND' };
  return { delta: 0, status: 'tied', label: 'TIED' };
}

export function shouldReplaceGhost(currentGhost, newScore) {
  if (!newScore || newScore <= 0) return false;
  if (!currentGhost) return true;
  return newScore > (currentGhost.score || 0);
}


// Booth percentile estimate (1..99) calibrated to our 200-round skill profiles
// so every take-home QR card reports a meaningful standing even on round 1.
export function percentileForScore(score, modeId = 'classic') {
  const s = Math.max(0, Number(score) || 0);
  if (s === 0) return 1;
  const scale = modeId === 'blitz' ? 8000 : 15000;
  const ratio = s / scale;
  // Smooth logistic-like curve: 0.30->35%, 0.72->75%, 1.00->93%, 1.15+->99%.
  const pct = Math.round(100 / (1 + Math.exp(-4.2 * (ratio - 0.45))));
  return Math.max(1, Math.min(99, pct));
}

export const TIERS_CLASSIC = [
  { name: 'SPARK', min: 0 },
  { name: 'SNAP', min: 3000 },
  { name: 'SHARP', min: 6000 },
  { name: 'VELOCITY', min: 9500 },
  { name: 'HYPERLINE', min: 12500 },
  { name: 'APEX FLICK', min: 15000 },
];

export const TIERS_BLITZ = [
  { name: 'SPARK', min: 0 },
  { name: 'SNAP', min: 1600 },
  { name: 'SHARP', min: 3200 },
  { name: 'VELOCITY', min: 5000 },
  { name: 'HYPERLINE', min: 6800 },
  { name: 'APEX FLICK', min: 8000 },
];

export function tierInfoForScore(score, modeId = 'classic') {
  const s = Math.max(0, Math.round(Number(score) || 0));
  const tiers = modeId === 'blitz' ? TIERS_BLITZ : TIERS_CLASSIC;
  let idx = 0;
  for (let i = tiers.length - 1; i >= 0; i -= 1) {
    if (s >= tiers[i].min) {
      idx = i;
      break;
    }
  }
  const current = tiers[idx];
  const next = tiers[idx + 1] || null;
  if (!next) {
    return {
      name: current.name,
      index: idx,
      minScore: current.min,
      nextName: null,
      pointsToNext: 0,
      progress: 1,
      isMax: true,
    };
  }
  const span = Math.max(1, next.min - current.min);
  const progress = Math.max(0, Math.min(1, (s - current.min) / span));
  return {
    name: current.name,
    index: idx,
    minScore: current.min,
    nextName: next.name,
    pointsToNext: Math.max(0, next.min - s),
    progress,
    isMax: false,
  };
}

export function tierForRank(rank) {
  const map = {
    S: 'APEX FLICK',
    A: 'HYPERLINE',
    B: 'VELOCITY',
    C: 'SHARP',
    D: 'SPARK',
  };
  return map[rank] || 'SPARK';
}

// 30-second unattended booth attract loop:
// 0..15s ghost flick run, 15..25s Top 5 + fastest today, 25..30s Title + CTA.
export const ATTRACT_CYCLE_MS = 30000;
export function attractPhaseAt(elapsedMs) {
  const t = ((Math.max(0, Number(elapsedMs) || 0)) % ATTRACT_CYCLE_MS);
  if (t < 15000) return { phase: 'ghost', remainingMs: 15000 - t };
  if (t < 25000) return { phase: 'top5', remainingMs: 25000 - t };
  return { phase: 'cta', remainingMs: 30000 - t };
}

// Mid-round walk-away protection: 10s idle -> 5s warning -> abandon at 15s.
export const WALK_AWAY_WARN_MS = 10000;
export const WALK_AWAY_ABANDON_MS = 15000;
export function walkAwayState(idleMs) {
  const ms = Math.max(0, Number(idleMs) || 0);
  if (ms >= WALK_AWAY_ABANDON_MS) return { status: 'abandon', secondsLeft: 0 };
  if (ms >= WALK_AWAY_WARN_MS) {
    return { status: 'warn', secondsLeft: Math.max(1, Math.ceil((WALK_AWAY_ABANDON_MS - ms) / 1000)) };
  }
  return { status: 'active', secondsLeft: Math.ceil((WALK_AWAY_ABANDON_MS - ms) / 1000) };
}

// Actionable crowd prompts for the Spectator TV bottom bar (rotated every ~10s).
export function buildCrowdPrompts(entries = [], rounds = [], boothLineScore = 12600) {
  const top = topScores(entries || [], 5);
  const summary = summarizeBoardSession(entries || [], rounds || []);
  const prompts = [];
  const lineScore = top.length > 0 ? Math.max(boothLineScore, top[0].score) : boothLineScore;
  const lineLabel = top.length > 0 ? "TODAY'S BEST" : "TODAY'S LINE";
  prompts.push(`${lineLabel}: ${lineScore.toLocaleString()} PTS - BEAT IT TO TOP THE BOARD`);
  if (top.length >= 3) {
    prompts.push(`BEAT #3 (${top[2].name || 'YOU'}) AT ${top[2].score.toLocaleString()} PTS TO CLAIM THE PODIUM`);
  }
  if (summary.fastestAvgMs > 0) {
    prompts.push(`FASTEST AVG REACTION TODAY: ${summary.fastestAvgMs} ms - CAN YOU BEAT IT?`);
  }
  prompts.push('HIT 1→2→3 FLICK CHAINS IN ORDER FOR +350 BONUS POINTS');
  prompts.push('NEXT UP: TAP TO PLAY - 60 SECONDS · NO LOGIN');
  return prompts;
}

// Compact URL-safe take-home QR card codec: v1.NAME.SCORE.RANK.ACC.AVGMS.BESTMS.PCT.MODE
export function encodeCardPayload(card) {
  const name = String(card.name || 'YOU').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'YOU';
  const score = Math.max(0, Math.round(Number(card.score) || 0));
  const rank = ['S', 'A', 'B', 'C', 'D'].includes(card.rank) ? card.rank : 'D';
  const acc = Math.max(0, Math.min(100, Math.round(Number(card.accuracy) || 0)));
  const avgMs = Math.max(0, Math.round(Number(card.avgMs) || 0));
  const bestMs = Math.max(0, Math.round(Number(card.bestMs) || 0));
  const pct = Math.max(1, Math.min(99, Math.round(Number(card.percentile) || 1)));
  const mode = card.mode === 'blitz' ? 'b' : 'c';
  return ['v1', name, score, rank, acc, avgMs, bestMs, pct, mode].join('.');
}

export function decodeCardPayload(raw) {
  if (typeof raw !== 'string') return null;
  const parts = raw.trim().split('.');
  if (parts.length !== 9 || parts[0] !== 'v1') return null;
  const name = parts[1].replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6) || 'YOU';
  const score = Number(parts[2]);
  const rank = parts[3];
  const accuracyVal = Number(parts[4]);
  const avgMs = Number(parts[5]);
  const bestMs = Number(parts[6]);
  const percentile = Number(parts[7]);
  const mode = parts[8] === 'b' ? 'blitz' : 'classic';
  if (!Number.isFinite(score) || !Number.isFinite(accuracyVal) || !['S', 'A', 'B', 'C', 'D'].includes(rank)) {
    return null;
  }
  return {
    name,
    score: Math.max(0, Math.round(score)),
    rank,
    tier: tierForRank(rank),
    accuracy: Math.max(0, Math.min(100, Math.round(accuracyVal))),
    avgMs: Math.max(0, Math.round(avgMs) || 0),
    bestMs: Math.max(0, Math.round(bestMs) || 0),
    percentile: Math.max(1, Math.min(99, Math.round(percentile) || 1)),
    mode,
    modeLabel: modeConfig(mode).label,
  };
}

export function leaderboardToCsv(entries) {
  const header = 'place,name,score,rank,mode,accuracy,avg_ms,avg_flick_px,longest_flick_px,at';
  const rows = topScores(entries || [], 100).map((e, idx) => {
    const mode = e.mode || 'classic';
    const rank = rankForScore(e.score, mode);
    const name = String(e.name || 'YOU').replace(/,/g, '');
    return [
      idx + 1,
      name,
      e.score || 0,
      rank,
      mode,
      e.accuracy || 0,
      e.avgMs || 0,
      e.flickPx || 0,
      e.longestPx || 0,
      e.at || '',
    ].join(',');
  });
  return [header, ...rows].join('\n');
}

export function medianReactionMs(round) {
  const samples = Array.isArray(round?.reactionSamples) ? round.reactionSamples.filter((n) => Number.isFinite(n) && n > 0) : [];
  if (samples.length === 0) return averageReactionMs(round || { hits: 0, reactionTotalMs: 0 });
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

// Honest benchmark comparison using published Human Benchmark aggregates.
// Keeps spawn-to-hit flick time (compared to 400ms aim trainer median) clearly
// separated from simple visual reaction time (273ms reaction only).
export function compareFlickToBenchmarks(flickMs, benchmarks = { humanMedianReactionMs: 273, aimTrainerMedianMs: 400 }) {
  const ms = Math.max(0, Math.round(Number(flickMs) || 0));
  const aimMedian = Number(benchmarks?.aimTrainerMedianMs) || 400;
  const reactionMedian = Number(benchmarks?.humanMedianReactionMs) || 273;
  if (ms <= 0) {
    return {
      flickMs: 0,
      band: 'WARM-UP PACE',
      headline: 'No hits recorded yet',
      detailLine: `${aimMedian} ms aim trainer median · ${reactionMedian} ms simple reaction only`,
      credit: 'Reaction & aim medians: Human Benchmark (81M+ clicks)',
    };
  }
  let band = 'WARM-UP PACE';
  let verdict = 'warming up toward the aim median';
  if (ms < 250) {
    band = 'PRO TEMPO';
    verdict = 'well ahead of the typical web player';
  } else if (ms <= 349) {
    band = 'ABOVE THE CROWD';
    verdict = 'faster than the typical web aim trainer';
  } else if (ms <= 449) {
    band = 'AROUND THE AIM MEDIAN';
    verdict = 'right on the web aim trainer median';
  }
  return {
    flickMs: ms,
    band,
    headline: `Your median flick: ${ms} ms - ${band} (${verdict})`,
    detailLine: `${aimMedian} ms is aim trainer median · ${reactionMedian} ms is simple reaction only`,
    credit: 'Reaction & aim medians: Human Benchmark (81M+ clicks)',
  };
}

// Evaluates how long the player kept up with the Pro Tempo kill-cadence pulse.
// Always labeled as kill cadence / pro tempo - never pro reaction time.
export function evaluateTempoCadence(hitElapsedMsList = [], totalSeconds = ROUND_SECONDS, pulseMs = 1650) {
  const pulse = Math.max(400, Math.round(Number(pulseMs) || 1650));
  const durationSec = Math.max(1, Math.round(Number(totalSeconds) || ROUND_SECONDS));
  const durationMs = durationSec * 1000;
  const times = (Array.isArray(hitElapsedMsList) ? hitElapsedMsList : [])
    .filter((t) => Number.isFinite(t) && t >= 0 && t <= durationMs)
    .sort((a, b) => a - b);

  const totalWindows = Math.max(1, Math.floor(durationMs / pulse));
  const hitWindows = new Set();
  let hitsOnCadence = 0;
  let prev = 0;
  for (const t of times) {
    const win = Math.min(totalWindows - 1, Math.floor(t / pulse));
    hitWindows.add(win);
    if (t - prev <= pulse) hitsOnCadence += 1;
    prev = t;
  }
  const matchedSeconds = Math.min(durationSec, Math.round((hitWindows.size * pulse) / 1000));
  const pctMatched = Math.round((hitWindows.size / totalWindows) * 100);
  return {
    pulseMs: pulse,
    matchedSeconds,
    totalSeconds: durationSec,
    hitsOnCadence,
    totalHits: times.length,
    pctMatched,
  };
}

// --- Aim-trainer & arcade game-feel helpers ---

// 5 static FPS crosshair presets (1px black outline, outer lines off).
export const CROSSHAIR_PRESETS = [
  { id: 'cyan-cross', key: '1', label: 'Cyan Cross', shape: 'cross', defaultColor: '#00E5FF', length: 8, thickness: 2, gap: 3, dot: false },
  { id: 'pro-dot', key: '2', label: 'Pro Dot', shape: 'dot', defaultColor: '#00FF66', length: 0, thickness: 0, gap: 0, dot: true, dotSize: 4 },
  { id: 'classic-plus', key: '3', label: 'Classic+', shape: 'cross', defaultColor: '#00FF00', length: 6, thickness: 2, gap: 1, dot: true, dotSize: 2 },
  { id: 'circle', key: '4', label: 'Circle', shape: 'circle', defaultColor: '#FFFFFF', radius: 8, thickness: 2, dot: true, dotSize: 2 },
  { id: 'minimal-cross', key: '5', label: 'Minimal', shape: 'cross', defaultColor: '#FFFFFF', length: 6, thickness: 1, gap: 4, dot: false },
];

export const CROSSHAIR_COLORS = [
  { id: 'cyan', label: 'Cyan', hex: '#00E5FF' },
  { id: 'green', label: 'Green', hex: '#00FF66' },
  { id: 'pink', label: 'Pink', hex: '#FF66CC' },
  { id: 'white', label: 'White', hex: '#FFFFFF' },
];

export function crosshairPresetById(id) {
  return CROSSHAIR_PRESETS.find((p) => p.id === id) || CROSSHAIR_PRESETS[0];
}

// Semitone pitch ladder: 1 semitone = 2^(1/12) ~= 1.059463, capped at +12 semitones (1 octave).
// Resets to 1.0 after 1.0s of silence so long pauses start fresh.
export const SEMITONE_RATIO = Math.pow(2, 1 / 12);

export function comboPitchMultiplier(streak, msSinceLastHit = 0, jitter = 0) {
  const s = Math.max(0, Math.round(Number(streak) || 0));
  const silentReset = Number(msSinceLastHit) > 1000;
  const steps = silentReset ? 0 : Math.min(12, s);
  const base = Math.pow(SEMITONE_RATIO, steps);
  const j = Math.max(-0.05, Math.min(0.05, Number(jitter) || 0));
  return Number((base * (1 + j)).toFixed(4));
}

// Trauma-squared screen shake (Eiserloh GDC 2016), capped strictly at <= 3px for aim readability.
export function nextTrauma(current, add, maxCap = 1) {
  const cur = Math.max(0, Number(current) || 0);
  const inc = Math.max(0, Number(add) || 0);
  const cap = Math.max(0, Math.min(1, Number(maxCap) || 1));
  return Math.min(cap, cur + inc);
}

export function decayTrauma(current, dtSec, decayPerSec = 1.5) {
  const cur = Math.max(0, Number(current) || 0);
  const dt = Math.max(0, Number(dtSec) || 0);
  return Math.max(0, cur - dt * decayPerSec);
}

export function shakeOffsetPx(trauma, maxPx = 3, phase = 0) {
  const t = Math.max(0, Math.min(1, Number(trauma) || 0));
  const mag = t * t * Math.max(0, Number(maxPx) || 3);
  if (mag < 0.05) return { dx: 0, dy: 0 };
  const p = Number(phase) || 0;
  return {
    dx: Number((Math.sin(p * 37.3) * mag).toFixed(2)),
    dy: Number((Math.cos(p * 53.7) * mag).toFixed(2)),
  };
}

// First 3 targets in a round are large, central, and non-expiring so every
// first-time booth player lands 2-3 hits immediately without frustration.
export function isWarmupTarget(spawnIndex) {
  const n = Math.round(Number(spawnIndex) || 0);
  return n >= 1 && n <= 3;
}

export function isStreakMilestone(combo) {
  const c = Math.round(Number(combo) || 0);
  return c === 5 || c === 10 || c === 20 || (c > 20 && c % 10 === 0);
}
