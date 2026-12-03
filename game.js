import {
  CHAIN_BONUS,
  CHAIN_LENGTH,
  CROSSHAIR_COLORS,
  CROSSHAIR_PRESETS,
  DECOY_PENALTY,
  MIN_SPAWN_GAP_PX,
  OVERDRIVE_MULT,
  ROUNDS_LOG_LIMIT,
  BOT_DIFFICULTIES,
  accuracy,
  appendRoundLog,
  applyChainClear,
  applyDecoyHit,
  applyHit,
  applyMiss,
  applyExpiry,
  attractHit,
  attractPhaseAt,
  averageFlickPx,
  averageReactionMs,
  effectiveTargetSizePx,
  encodeCardPayload,
  evaluateTempoCadence,
  flickDistance,
  isGoldRoll,
  isOverdrive,
  isStreakMilestone,
  isValidInitials,
  newRound,
  pointsForHit,
  pointsToNextRank,
  rampForElapsed,
  rankForScore,
  roundsToCsv,
  shakeOffsetPx,
  shouldReplaceGhost,
  spawnFarEnough,
  summarizeRounds,
  tierForRank,
  tierInfoForScore,
  topScores,
  walkAwayState,
  withInitials,
} from './src/logic.js';
import { createSound } from './src/sound.js';

const BOARD_KEY = 'flickline-board-v1';
const EASY_BOARD_KEY = 'flickline-easy-board-v1';
const BLITZ_BOARD_KEY = 'flickline-blitz-board-v1';
const VS_BOARD_KEY = 'flickline-vs-board-v1';
const BOARD_MIGRATION_KEY = 'flickline-board-migrated-v2';
const ROUNDS_KEY = 'flickline-rounds-v1';
const scoreEl = document.getElementById('score');
const timeEl = document.getElementById('time');
const comboEl = document.getElementById('combo');
const accuracyEl = document.getElementById('accuracy');
const flickEl = document.getElementById('flick');
const shieldEl = document.getElementById('shield');
const phaseEl = document.getElementById('phase');
const phaseBanner = document.getElementById('phaseBanner');
const csvBtn = document.getElementById('csvBtn');
const arena = document.getElementById('arena');
const layer = document.getElementById('targetLayer');
const startScreen = document.getElementById('startScreen');
const endScreen = document.getElementById('endScreen');
const startBtn = document.getElementById('startBtn');
const againBtn = document.getElementById('againBtn');
const clearBtn = document.getElementById('clearBtn');
const boardList = document.getElementById('boardList');
const historyBtn = document.getElementById('historyBtn');
const historyModal = document.getElementById('historyModal');
const historyCloseBtn = document.getElementById('historyCloseBtn');
const shieldHud = document.getElementById('shieldHud');
const soundBtn = document.getElementById('soundBtn');
const attractLine = document.getElementById('attractLine');

// Touch play: a coarse pointer or a touch screen gets bigger targets.
// The desktop ramp is untouched. The game already listens for
// pointerdown, which covers touch, mouse, and pen with one handler,
// so no second input path is needed. A touch body class lets the CSS
// grow buttons and letter keys to finger size.
const isTouchDevice = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
  || 'ontouchstart' in window;
if (isTouchDevice) document.body.classList.add('touch');

// Booth mode, from ?booth=1, hides the clear board button and enlarges the
// text for a crowd. The second screen board lives in board.html.
const boothMode = new URLSearchParams(window.location.search).get('booth') === '1';
if (boothMode) {
  document.body.classList.add('booth');
  if (clearBtn) clearBtn.classList.add('hidden');
}

// Sound is on by default, except in booth mode, where it stays off until
// a player starts a round. The button toggles it, and a manual mute
// stays muted even when a booth round starts.
const sound = createSound();
let soundMuted = boothMode;
let userMuted = false;
sound.setMuted(soundMuted);

function updateSoundBtn() {
  if (!soundBtn) return;
  soundBtn.textContent = soundMuted ? 'Sound: off' : 'Sound: on';
}

function recordModeId() {
  return duelMode ? 'vs' : currentMode;
}

function readRounds() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ROUNDS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRounds(entries) {
  localStorage.setItem(ROUNDS_KEY, JSON.stringify(entries.slice(0, ROUNDS_LOG_LIMIT)));
}

function renderRounds() {
  const list = document.getElementById('roundLog');
  if (!list) return;
  const selectedMode = recordModeId();
  const entries = readRounds().filter((entry) => !entry.abandoned && !entry.idleAbandoned && !(Number(entry.score) === 0 && Number(entry.hits || 0) === 0 && Number(entry.shots || 0) === 0));
  const summary = summarizeRounds(entries.filter((entry) => (entry.mode || 'classic') === selectedMode));
  const summaryEl = document.getElementById('roundSummary');
  if (summaryEl) {
    summaryEl.textContent = summary.rounds === 0
      ? 'No rounds played yet on this machine.'
      : summary.rounds + ' ' + modeConfig(selectedMode).label + ' rounds - best ' + summary.bestScore + ' - average ' + summary.averageScore + ' - best accuracy ' + summary.bestAccuracy + '%';
  }
  list.innerHTML = '';
  entries.forEach((entry) => {
    const li = document.createElement('li');
    const when = entry.at ? new Date(entry.at).toLocaleTimeString() : '';
    li.textContent = modeConfig(entry.mode || 'classic').label + ' · ' + Number(entry.score || 0).toLocaleString() + ' points · Rank ' + rankForScore(entry.score, entry.mode || 'classic') + ' · ' + entry.accuracy + '% accuracy · ' + entry.avgMs + ' ms · avg flick ' + entry.flickPx + 'px' + (when ? ' · ' + when : '');
    list.appendChild(li);
  });
}

let round = newRound();
let playing = false;
let timerId = 0;
let spawnId = 0;
let resetId = 0;
let roundStartMs = 0;
let lastHit = null;
let lastSpawnPos = null;
let currentPhase = 1;
let lastSecondLeft = 0;
let lastBoardAt = '';
let pickedInitials = '';

// Attract mode: the game plays itself on the start screen so a booth
// visitor sees live play without touching anything. It keeps its own
// demo score and combo, never touches the real round, the leaderboard,
// or the round log. It stops the moment a real player starts a round.
let attractActive = false;
let attractTimer = 0;
let attractCycleTick = 0;
let attractStartedAt = 0;
let attractCurrentPhase = 'ghost';
let attractCursor = null;
let attractScore = 0;
let attractCombo = 0;
let lastDemoPos = null;

function updateAttractLine() {
  if (!attractLine) return;
  attractLine.textContent = 'Demo playing. Score ' + attractScore + '. Tap Start or press Space, or tap anywhere, to play.';
}

function syncAttractCycle() {
  if (!attractActive) return;
  const { phase } = attractPhaseAt(performance.now() - attractStartedAt);
  if (phase !== attractCurrentPhase) {
    attractCurrentPhase = phase;
    if (phase === 'ghost') {
      attractScore = 0;
      attractCombo = 0;
      if (attractOverlay) attractOverlay.classList.add('hidden');
      if (attractTop5Card) attractTop5Card.classList.add('hidden');
      if (attractCtaCard) attractCtaCard.classList.add('hidden');
      if (attractHud) attractHud.classList.remove('hidden');
      window.clearTimeout(attractTimer);
      attractStep();
    } else if (phase === 'top5') {
      window.clearTimeout(attractTimer);
      layer.querySelectorAll('.target.demo').forEach((el) => el.remove());
      renderAttractTop5();
      if (attractHud) attractHud.classList.add('hidden');
      if (attractOverlay) attractOverlay.classList.remove('hidden');
      if (attractTop5Card) attractTop5Card.classList.remove('hidden');
      if (attractCtaCard) attractCtaCard.classList.add('hidden');
    } else {
      window.clearTimeout(attractTimer);
      layer.querySelectorAll('.target.demo').forEach((el) => el.remove());
      if (attractHud) attractHud.classList.add('hidden');
      if (attractOverlay) attractOverlay.classList.remove('hidden');
      if (attractTop5Card) attractTop5Card.classList.add('hidden');
      if (attractCtaCard) attractCtaCard.classList.remove('hidden');
    }
    broadcastLiveState({
      status: 'attract',
      mode: currentMode,
      attractPhase: phase,
      score: attractScore,
      combo: attractCombo,
      timeLeft: modeConfig(currentMode).seconds,
    }, true);
  }
}

function attractStep() {
  if (!attractActive || attractCurrentPhase !== 'ghost') return;
  const rect = arena.getBoundingClientRect();
  const margin = 48;
  let x = margin;
  let y = margin;
  for (let attempt = 0; attempt < 12; attempt++) {
    x = margin + Math.random() * (rect.width - margin * 2);
    y = margin + Math.random() * (rect.height - margin * 2);
    if (spawnFarEnough(lastDemoPos, { x, y }, MIN_SPAWN_GAP_PX)) break;
  }
  lastDemoPos = { x, y };
  const isGold = isGoldRoll(Math.random());
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'target demo' + (isGold ? ' gold' : '');
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  el.style.width = '64px';
  el.style.height = '64px';
  el.style.animationDuration = '1100ms';
  el.setAttribute('aria-label', 'Demo target');
  layer.appendChild(el);
  if (attractCursor) {
    attractCursor.style.left = x + 'px';
    attractCursor.style.top = y + 'px';
  }
  window.setTimeout(() => {
    if (el.isConnected) attractCombo = 0;
    el.remove();
  }, 1100);
  const reactionMs = Math.round(170 + Math.random() * 190);
  const willHit = attractHit(Math.random());
  window.setTimeout(() => {
    if (!attractActive || attractCurrentPhase !== 'ghost' || !el.isConnected) return;
    if (willHit) {
      attractCombo += 1;
      const gained = pointsForHit({ kind: isGold ? 'gold' : 'normal' }, attractCombo, reactionMs);
      attractScore += gained;
      addHitFx(lastDemoHitPos, { x, y }, isGold);
      lastDemoHitPos = { x, y };
      showPopup(x, y, '+' + gained + ' · ' + reactionMs + 'ms', isGold ? 'gold' : '');
      el.remove();
    } else {
      attractCombo = 0;
    }
    updateAttractLine();
  }, reactionMs);
  attractTimer = window.setTimeout(attractStep, 480 + Math.random() * 220);
}

function startAttract() {
  if (attractActive || playing) return;
  if (startScreen.classList.contains('hidden')) return;
  if (!endScreen.classList.contains('hidden')) return;
  attractActive = true;
  attractScore = 0;
  attractCombo = 0;
  lastDemoPos = null;
  lastDemoHitPos = null;
  startScreen.classList.add('attract');
  if (attractLine) attractLine.classList.remove('hidden');
  if (attractHud) attractHud.classList.remove('hidden');
  if (attractOverlay) attractOverlay.classList.add('hidden');
  updateAttractLine();
  attractCursor = document.createElement('div');
  attractCursor.className = 'ghost-cursor';
  attractCursor.setAttribute('aria-hidden', 'true');
  arena.appendChild(attractCursor);
  attractStep();
  window.clearInterval(attractCycleTick);
  attractCycleTick = window.setInterval(syncAttractCycle, 400);
  broadcastLiveState({
    status: 'attract',
    mode: currentMode,
    attractPhase: 'ghost',
    score: 0,
    combo: 0,
    timeLeft: modeConfig(currentMode).seconds,
  }, true);
}

function stopAttract() {
  if (!attractActive) return;
  attractActive = false;
  arena.classList.remove('attracting');
  window.clearTimeout(attractTimer);
  window.clearInterval(attractCycleTick);
  startScreen.classList.remove('attract');
  if (attractLine) attractLine.classList.add('hidden');
  if (attractHud) attractHud.classList.add('hidden');
  if (attractOverlay) attractOverlay.classList.add('hidden');
  if (attractTop5Card) attractTop5Card.classList.add('hidden');
  if (attractCtaCard) attractCtaCard.classList.add('hidden');
  if (attractCursor) {
    attractCursor.remove();
    attractCursor = null;
  }
  layer.querySelectorAll('.target.demo').forEach((el) => el.remove());
  arena.querySelectorAll('.popup').forEach((el) => el.remove());
}

// Arcade initials picker, tap or click: A to Z plus a back key. Picking the
// third letter saves at once, so it fits inside the 12 second auto reset.
const initialsGrid = document.getElementById('initialsGrid');
const initialsPickedEl = document.getElementById('initialsPicked');
const initialsSavedEl = document.getElementById('initialsSaved');
function renderInitials() {
  if (!initialsPickedEl) return;
  const shown = (pickedInitials + '___').slice(0, 3).split('').join(' ');
  initialsPickedEl.textContent = shown;
}
function saveInitials() {
  if (!isValidInitials(pickedInitials) || !lastBoardAt) return;
  const entries = withInitials(readBoard(), lastBoardAt, pickedInitials);
  saveBoard(entries);
  renderBoard();
  if (lastRoundCardData) {
    lastRoundCardData.name = pickedInitials;
    renderEndQr(lastRoundCardData);
  }
  if (crownedNewGhost) {
    const g = getGhostForMode(currentMode);
    if (g && !g.isPro) {
      saveGhostForMode(currentMode, { ...g, name: pickedInitials, label: pickedInitials + ' (Booth Champ)' });
      updateGhostToggleLabel();
    }
  }
  if (initialsSavedEl) initialsSavedEl.textContent = 'Saved as ' + pickedInitials + ' on the board.';
}
function addInitialLetter(letter) {
  if (pickedInitials.length >= 3) return;
  pickedInitials += letter;
  renderInitials();
  if (pickedInitials.length === 3) {
    saveInitials();
    scheduleAutoReset(6000);
  } else {
    scheduleAutoReset(10000);
  }
}
function backspaceInitial() {
  if (!pickedInitials.length) return;
  pickedInitials = pickedInitials.slice(0, -1);
  if (initialsSavedEl) initialsSavedEl.textContent = '';
  renderInitials();
  scheduleAutoReset(10000);
}
if (initialsGrid) {
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'letter';
    btn.textContent = letter;
    btn.addEventListener('click', () => addInitialLetter(letter));
    initialsGrid.appendChild(btn);
  }
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'letter back';
  back.textContent = 'Back';
  back.addEventListener('click', backspaceInitial);
  initialsGrid.appendChild(back);
}

function readStoredBoard(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function boardKeyForMode(modeId) {
  if (modeId === 'easy') return EASY_BOARD_KEY;
  if (modeId === 'blitz') return BLITZ_BOARD_KEY;
  if (modeId === 'vs') return VS_BOARD_KEY;
  return BOARD_KEY;
}

function migrateLegacyBoards() {
  if (localStorage.getItem(BOARD_MIGRATION_KEY) === '1') return;
  const legacy = readStoredBoard(BOARD_KEY);
  if (legacy.some((entry) => entry.mode === 'easy' || entry.mode === 'blitz')) {
    if (localStorage.getItem(EASY_BOARD_KEY) === null) {
      localStorage.setItem(EASY_BOARD_KEY, JSON.stringify(topScores(entriesForMode(legacy, 'easy'), 10)));
    }
    if (localStorage.getItem(BLITZ_BOARD_KEY) === null) {
      localStorage.setItem(BLITZ_BOARD_KEY, JSON.stringify(topScores(entriesForMode(legacy, 'blitz'), 10)));
    }
    localStorage.setItem(BOARD_KEY, JSON.stringify(topScores(entriesForMode(legacy, 'classic'), 10)));
  }
  localStorage.setItem(BOARD_MIGRATION_KEY, '1');
}

function readBoard() {
  migrateLegacyBoards();
  return entriesForMode(readStoredBoard(boardKeyForMode(recordModeId())), recordModeId());
}

function saveBoard(entries) {
  migrateLegacyBoards();
  localStorage.setItem(boardKeyForMode(recordModeId()), JSON.stringify(topScores(entriesForMode(entries, recordModeId()), 10)));
}

function renderBoard() {
  const entries = topScores(readBoard(), 10);
  const boardHeading = document.querySelector('.board h2');
  const boardDescription = document.querySelector('.board p');
  if (boardHeading) boardHeading.textContent = modeConfig(recordModeId()).label + ' leaderboard';
  if (boardDescription) boardDescription.textContent = 'Top 10 for this mode on this machine. No account, no network, no sign in.';
  boardList.innerHTML = '';
  if (entries.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'No scores yet. Be the first.';
    boardList.appendChild(li);
    return;
  }
  entries.forEach((entry, index) => {
    const li = document.createElement('li');
    const flick = entry.flickPx ? ' - avg flick ' + entry.flickPx + 'px' : '';
    const name = entry.name || 'YOU';
    const rank = rankForScore(entry.score);
    const gap = index === 0 ? '' : ' - ' + (entries[0].score - entry.score) + ' behind leader';
    li.textContent = (index + 1) + '. ' + name + ' - ' + entry.score + ' points - Rank ' + rank + ' - ' + entry.accuracy + '% accuracy - ' + entry.avgMs + ' ms' + flick + gap;
    boardList.appendChild(li);
  });
}

function renderStats() {
  scoreEl.textContent = String(round.score);
  comboEl.textContent = String(round.combo);
  accuracyEl.textContent = accuracy(round) + '%';
  if (flickEl) flickEl.textContent = averageFlickPx(round) + 'px';
  if (shieldEl) shieldEl.textContent = String(round.shields);
  if (shieldHud) shieldHud.textContent = round.shields > 0 ? 'Shield ready' : 'No shield';
  if (phaseEl) phaseEl.textContent = currentPhase + ' of 3';
}

// Floating points popup at the hit spot, so the crowd sees each hit pay.
function showPopup(x, y, text, kind) {
  const el = document.createElement('div');
  el.className = 'popup' + (kind ? ' ' + kind : '');
  el.style.left = x + 'px';
  el.style.top = Math.max(20, y - 32) + 'px';
  el.textContent = text;
  arena.appendChild(el);
  window.setTimeout(() => el.remove(), 800);
}

function showPhaseBanner(phase) {
  if (!phaseBanner) return;
  phaseBanner.textContent = phase === 2
    ? 'Phase 2: smaller and faster'
    : 'Phase 3: smallest and fastest';
  phaseBanner.classList.remove('hidden');
  window.setTimeout(() => phaseBanner.classList.add('hidden'), 2000);
}

function elapsedSeconds() {
  return (performance.now() - roundStartMs) / 1000;
}

function spawnTarget() {
  if (!playing) return;
  const ramp = rampForElapsed(elapsedSeconds());
  const rect = arena.getBoundingClientRect();
  const margin = 48;
  // Try a few spots and keep the first one far enough from the last
  // spawn to force a real flick. If none qualifies, take the last try.
  let x = margin;
  let y = margin;
  for (let attempt = 0; attempt < 12; attempt++) {
    x = margin + Math.random() * (rect.width - margin * 2);
    y = margin + Math.random() * (rect.height - margin * 2);
    if (spawnFarEnough(lastSpawnPos, { x, y }, MIN_SPAWN_GAP_PX)) break;
  }
  lastSpawnPos = { x, y };
  const el = document.createElement('button');
  el.type = 'button';
  const isGoldTarget = !warmup && isGoldRoll(Math.random());
  el.className = 'target' + (isGoldTarget ? ' gold' : '') + (warmup ? ' warmup' : '');
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  el.style.width = targetSize + 'px';
  el.style.height = targetSize + 'px';
  if (!warmup) {
    const ring = document.createElement('span');
    ring.className = 'target-ring';
    ring.style.setProperty('--life-ms', ramp.lifetimeMs + 'ms');
    el.appendChild(ring);
  }
  el.setAttribute('aria-label', isGoldTarget ? 'Gold bonus target' : 'Target');
  const bornAt = performance.now();
  el.addEventListener('pointerdown', (event) => {
    event.stopPropagation();
    if (!playing || duelState.winner) return;
    markPlayerActivity();
    const reactionMs = Math.round(performance.now() - bornAt);
    const pos = { x, y };
    const prevHit = lastHit;
    const flickPx = prevHit ? flickDistance(prevHit, pos) : 0;
    const arenaRect = arena.getBoundingClientRect();
    const normPos = {
      nx: Math.max(0, Math.min(1, x / Math.max(1, arenaRect.width))),
      ny: Math.max(0, Math.min(1, y / Math.max(1, arenaRect.height))),
    };
    if (prevHit && flickPx > round.longestFlickPx) {
      longestFlickSegment = {
        from: {
          nx: Math.max(0, Math.min(1, prevHit.x / Math.max(1, arenaRect.width))),
          ny: Math.max(0, Math.min(1, prevHit.y / Math.max(1, arenaRect.height))),
        },
        to: normPos,
      };
    }
    lastHit = pos;
    const isGold = el.classList.contains('gold');
    roundShots.push({ ...normPos, kind: isGold ? 'gold' : 'hit' });
    const shieldsBefore = round.shieldsEarned;
    const gained = pointsForHit({ kind: isGold ? 'gold' : 'normal' }, round.combo + 1, reactionMs);
    round = applyHit(round, { kind: isGold ? 'gold' : 'normal' }, reactionMs, flickPx);
    showPopup(x, y, '+' + gained, isGold ? 'gold' : '');
    sound.play(isGold ? 'gold' : 'hit');
    renderStats();
    el.remove();
  });
  layer.appendChild(el);
  window.setTimeout(() => {
    // A target that fades unclicked breaks the combo. No score penalty,
    // no shield use, no shot counted. Skip it when the target was hit,
    // since a hit already removed the element.
    if (el.isConnected) {
      round = applyExpiry(round);
      renderStats();
    }
    el.remove();
  }, ramp.lifetimeMs);
  // Spawn on a chain, so the interval follows the ramp as the round goes on.
  spawnId = window.setTimeout(spawnTarget, ramp.spawnMs);
}

function finishDuel(winner) {
  if (!duelMode || !playing || duelFinisherTimer) return;
  duelState = { ...duelState, winner };
  window.clearInterval(timerId);
  window.clearTimeout(spawnId);
  duelTargets.forEach((target) => {
    if (target.lockTimer) window.clearTimeout(target.lockTimer);
    target.lockTimer = 0;
    target.el.classList.remove('bot-locked');
  });
  if (activeChain) window.clearTimeout(activeChain.timerId);
  duelBotFocus = null;
  arena.classList.add('ko-finisher');
  if (duelFinisher) {
    duelFinisherText.textContent = winner === 'player' ? 'VICTORY' : (winner === 'bot' ? 'DEFEATED' : 'DRAW');
    duelFinisher.classList.remove('hidden');
  }
  renderDuelHud();
  sound.play('dethrone');
  if (reducedMotion) {
    if (duelFinisher) duelFinisher.classList.add('hidden');
    arena.classList.remove('ko-finisher');
    endRound();
    return;
  }
  duelFinisherTimer = window.setTimeout(() => {
    duelFinisherTimer = 0;
    if (duelFinisher) duelFinisher.classList.add('hidden');
    arena.classList.remove('ko-finisher');
    endRound();
  }, 350);
}

function endRound() {
  if (!playing) return;
  if (duelMode && !duelState.winner) duelState = { ...duelState, winner: duelWinnerAtTime(duelState) };
  playing = false;
  window.clearTimeout(duelFinisherTimer);
  duelFinisherTimer = 0;
  arena.classList.remove('ko-finisher');
  if (duelFinisher) duelFinisher.classList.add('hidden');
  window.clearInterval(timerId);
  window.clearTimeout(spawnId);
  layer.innerHTML = '';
  arena.classList.remove('combo-hot', 'shield-active', 'overdrive', 'miss-flash');
  if (overdriveBadge) overdriveBadge.classList.add('hidden');
  if (ghostPaceEl) ghostPaceEl.classList.add('hidden');
  if (ghostReticle) ghostReticle.classList.add('hidden');
  if (walkAwayBanner) walkAwayBanner.classList.add('hidden');
  const timeStat = timeEl.closest('.stat');
  if (timeStat) timeStat.classList.remove('urgent');
  if (timerFill) {
    timerFill.style.width = '0%';
    timerFill.classList.remove('warn', 'urgent');
  }
  const avg = averageReactionMs(round);
  const medianMs = medianReactionMs(round);
  const bestMs = round.bestReactionMs || 0;
  const acc = accuracy(round);
  const rank = rankForScore(round.score);
  document.getElementById('endTitle').textContent = 'Round over - Rank ' + rank;
  document.getElementById('endLine').textContent = 'Score ' + round.score + ' - Rank ' + rank + ' - Best combo ' + round.bestCombo;
  document.getElementById('endDetail').textContent = round.hits + ' hits - ' + acc + '% accuracy - ' + avg + ' ms average reaction';
  document.getElementById('endFlick').textContent = 'Average flick ' + averageFlickPx(round) + 'px - Longest flick ' + round.longestFlickPx + 'px - Shields used ' + round.shieldsUsed;
  const bestBefore = topScores(readBoard(), 10);
  const isNewBest = round.score > 0 && (bestBefore.length === 0 || round.score > bestBefore[0].score);
  document.getElementById('endBest').textContent = isNewBest ? 'New best score on this machine.' : 'Best on this machine: ' + (bestBefore.length ? bestBefore[0].score + ' points' : 'none yet');
  const next = pointsToNextRank(round.score);
  document.getElementById('endNext').textContent = next
    ? next.points + ' points to rank ' + next.nextRank + '.'
    : 'Top rank. Nothing above S.';
  pickedInitials = '';
  if (initialsSavedEl) initialsSavedEl.textContent = '';
  renderInitials();
  endScreen.classList.remove('hidden');
  renderStats();
  const entries = readBoard();
  const boardAt = new Date().toISOString();
  lastBoardAt = boardAt;
  entries.push({ name: 'YOU', score: round.score, accuracy: acc, avgMs: avg, flickPx: averageFlickPx(round), longestPx: round.longestFlickPx, at: boardAt });
  saveBoard(entries);
  renderBoard();
  const logEntry = { score: round.score, rank, accuracy: acc, avgMs: avg, flickPx: averageFlickPx(round), longestPx: round.longestFlickPx, bestCombo: round.bestCombo, at: new Date().toISOString() };
  saveRounds(appendRoundLog(readRounds(), logEntry));
  renderRounds();
  sound.play(rank === 'S' ? 'rank' : 'end');
  window.clearTimeout(resetId);
  resetId = window.setTimeout(() => {
    if (playing) return;
    endScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
    startAttract();
  }, 8000);
}

function startRound() {
  if (playing) return;
  stopAttract();
  // A fast player can hit Play again inside the 12 second auto reset
  // window. Kill that pending reset, or it fires mid round and drops
  // the start screen over the live arena, swallowing every click.
  window.clearTimeout(resetId);
  round = newRound();
  playing = true;
  lastHit = null;
  lastSpawnPos = null;
  lastHitSoundAt = 0;
  final15Shown = false;
  shakeTrauma = 0;
  applyPlayfieldShake(0, 0);
  roundShots = [];
  roundHitTimesMs = [];
  longestFlickSegment = null;
  currentPhase = rampForElapsed(0, currentMode).phase;
  lastSecondLeft = mode.seconds;
  pickedInitials = '';
  if (initialsSavedEl) initialsSavedEl.textContent = '';
  renderInitials();
  renderStats();
  if (boothMode && soundMuted && !userMuted) {
    soundMuted = false;
    sound.setMuted(false);
    updateSoundBtn();
  }
  sound.play('start');
  roundStartMs = performance.now();
  startScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  layer.innerHTML = '';
  const timeStat = timeEl.closest('.stat');
  if (timeStat) timeStat.classList.remove('urgent');
  if (timerFill) {
    timerFill.style.width = '100%';
    timerFill.classList.remove('warn', 'urgent');
  }
  renderStats();
  timeEl.textContent = String(mode.seconds);
  spawnTarget();
  startFxLoop();
  timerId = window.setInterval(() => {
    const left = ROUND_SECONDS - Math.floor((performance.now() - roundStartMs) / 1000);
    timeEl.textContent = String(Math.max(0, left));
    const phaseNow = rampForElapsed(elapsedSeconds()).phase;
    if (phaseNow !== currentPhase) {
      currentPhase = phaseNow;
      renderStats();
      showPhaseBanner(phaseNow);
      sound.play('phase');
    }
    if (left <= 0) endRound();
  }, 100);
}

arena.addEventListener('pointerdown', (event) => {
  // Any touch on the arena during the demo starts a real round.
  if (attractActive) {
    startRound();
    return;
  }
  if (!playing) return;
  if (event.target !== arena && event.target !== layer) return;
  const usedBefore = round.shieldsUsed;
  round = applyMiss(round);
  if (round.shieldsUsed > usedBefore) {
    addMissFx(mx, my, true);
    showPopup(mx, my, 'Shield saved you', 'shield');
    sound.play('shield');
  } else {
    addMissFx(mx, my, false);
    showPopup(mx, my, '-25', 'miss');
    sound.play('miss');
    arena.classList.remove('miss-flash');
    void arena.offsetWidth;
    arena.classList.add('miss-flash');
  }
  renderStats();
});

startBtn.addEventListener('click', startRound);
againBtn.addEventListener('click', startRound);
if (soundBtn) {
  soundBtn.addEventListener('click', () => {
    soundMuted = !soundMuted;
    userMuted = soundMuted;
    sound.setMuted(soundMuted);
    updateSoundBtn();
  });
}
clearBtn.addEventListener('click', () => {
  migrateLegacyBoards();
  localStorage.removeItem(boardKeyForMode(currentMode));
  renderBoard();
});
if (historyBtn && historyModal) {
  historyBtn.addEventListener('click', () => {
    if (playing) return;
    renderBoard();
    renderRounds();
    historyModal.classList.remove('hidden');
    if (historyCloseBtn) historyCloseBtn.focus();
  });
}
if (historyCloseBtn && historyModal) historyCloseBtn.addEventListener('click', () => historyModal.classList.add('hidden'));
if (historyModal) {
  historyModal.addEventListener('click', (event) => {
    if (event.target === historyModal) historyModal.classList.add('hidden');
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !historyModal.classList.contains('hidden')) historyModal.classList.add('hidden');
  });
}
if (csvBtn) {
  csvBtn.addEventListener('click', () => {
    const csv = roundsToCsv(readRounds());
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'flickline-rounds.csv';
    a.click();
    URL.revokeObjectURL(url);
  });
}
document.addEventListener('keydown', (event) => {
  if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'o') {
    event.preventDefault();
    toggleOperatorPanel();
    return;
  }
  if (event.key === 'Escape') {
    if (operatorModal && !operatorModal.classList.contains('hidden')) {
      operatorModal.classList.add('hidden');
      return;
    }
    if (sharedCardModal && !sharedCardModal.classList.contains('hidden')) {
      sharedCardModal.classList.add('hidden');
      return;
    }
  }
  if (operatorModal && !operatorModal.classList.contains('hidden')) return;
  if (sharedCardModal && !sharedCardModal.classList.contains('hidden')) return;
  if (event.code === 'Space' && !playing && startScreen.classList.contains('hidden') === false) {
    event.preventDefault();
    startRound();
  }
});
renderBoard();
renderRounds();
renderStats();
renderInitials();
syncModeControls();
updateSoundBtn();
updateCbBtn();
updateGhostToggleLabel();
maybeShowSharedCard();
// Let the plain start screen show for a beat, then the demo starts.
window.setTimeout(startAttract, 1000);
