import {
  MIN_SPAWN_GAP_PX,
  ROUND_SECONDS,
  ROUNDS_LOG_LIMIT,
  accuracy,
  appendRoundLog,
  applyHit,
  applyMiss,
  applyExpiry,
  attractHit,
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
} from './src/logic.js';
import { createSound } from './src/sound.js';

const BOARD_KEY = 'flickline-board-v1';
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
  const entries = readRounds();
  const summary = summarizeRounds(entries);
  const summaryEl = document.getElementById('roundSummary');
  if (summaryEl) {
    summaryEl.textContent = summary.rounds === 0
      ? 'No rounds played yet on this machine.'
      : summary.rounds + ' rounds - best ' + summary.bestScore + ' - average ' + summary.averageScore + ' - best accuracy ' + summary.bestAccuracy + '%';
  }
  list.innerHTML = '';
  entries.forEach((entry) => {
    const li = document.createElement('li');
    const when = entry.at ? new Date(entry.at).toLocaleTimeString() : '';
    li.textContent = entry.score + ' points - Rank ' + entry.rank + ' - ' + entry.accuracy + '% accuracy - ' + entry.avgMs + ' ms - avg flick ' + entry.flickPx + 'px' + (when ? ' - ' + when : '');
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
let lastBoardAt = '';
let pickedInitials = '';

// Attract mode: the game plays itself on the start screen so a booth
// visitor sees live play without touching anything. It keeps its own
// demo score and combo, never touches the real round, the leaderboard,
// or the round log. It stops the moment a real player starts a round.
let attractActive = false;
let attractTimer = 0;
let attractCursor = null;
let attractScore = 0;
let attractCombo = 0;
let lastDemoPos = null;

function updateAttractLine() {
  if (!attractLine) return;
  attractLine.textContent = 'Demo playing. Score ' + attractScore + '. Tap Start or press Space, or tap anywhere, to play.';
}

function attractStep() {
  if (!attractActive) return;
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
  el.setAttribute('aria-label', 'Demo target');
  layer.appendChild(el);
  if (attractCursor) {
    attractCursor.style.left = x + 'px';
    attractCursor.style.top = y + 'px';
  }
  // A missed demo target fades away on its own, like a real one, and
  // breaks the demo combo, so the demo cannot sit on a long combo
  // while targets fade past it.
  window.setTimeout(() => {
    if (el.isConnected) attractCombo = 0;
    el.remove();
  }, 1100);
  const reactionMs = Math.round(180 + Math.random() * 220);
  const willHit = attractHit(Math.random());
  window.setTimeout(() => {
    if (!attractActive || !el.isConnected) return;
    if (willHit) {
      attractCombo += 1;
      const gained = pointsForHit({ kind: isGold ? 'gold' : 'normal' }, attractCombo, reactionMs);
      attractScore += gained;
      showPopup(x, y, '+' + gained, isGold ? 'gold' : '');
      el.remove();
    } else {
      attractCombo = 0;
    }
    updateAttractLine();
  }, reactionMs);
  attractTimer = window.setTimeout(attractStep, 550 + Math.random() * 250);
}

function startAttract() {
  if (attractActive || playing) return;
  if (startScreen.classList.contains('hidden')) return;
  if (!endScreen.classList.contains('hidden')) return;
  attractActive = true;
  attractScore = 0;
  attractCombo = 0;
  lastDemoPos = null;
  startScreen.classList.add('attract');
  if (attractLine) attractLine.classList.remove('hidden');
  updateAttractLine();
  attractCursor = document.createElement('div');
  attractCursor.className = 'ghost-cursor';
  attractCursor.setAttribute('aria-hidden', 'true');
  arena.appendChild(attractCursor);
  attractStep();
}

function stopAttract() {
  if (!attractActive) return;
  attractActive = false;
  window.clearTimeout(attractTimer);
  startScreen.classList.remove('attract');
  if (attractLine) attractLine.classList.add('hidden');
  if (attractCursor) {
    attractCursor.remove();
    attractCursor = null;
  }
  layer.querySelectorAll('.target.demo').forEach((el) => el.remove());
  arena.querySelectorAll('.popup').forEach((el) => el.remove());
}

// Arcade initials picker, tap or click: A to Z plus a back key. Picking the
// third letter saves at once, so it fits inside the 8 second auto reset.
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
  if (initialsSavedEl) initialsSavedEl.textContent = 'Saved as ' + pickedInitials + ' on the board.';
}
if (initialsGrid) {
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'letter';
    btn.textContent = letter;
    btn.addEventListener('click', () => {
      if (pickedInitials.length >= 3) return;
      pickedInitials += letter;
      renderInitials();
      if (pickedInitials.length === 3) saveInitials();
    });
    initialsGrid.appendChild(btn);
  }
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'letter back';
  back.textContent = 'Back';
  back.addEventListener('click', () => {
    pickedInitials = pickedInitials.slice(0, -1);
    if (initialsSavedEl) initialsSavedEl.textContent = '';
    renderInitials();
  });
  initialsGrid.appendChild(back);
}

function readBoard() {
  try {
    return JSON.parse(localStorage.getItem(BOARD_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveBoard(entries) {
  localStorage.setItem(BOARD_KEY, JSON.stringify(topScores(entries, 10)));
}

function renderBoard() {
  const entries = topScores(readBoard(), 10);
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
  if (phaseEl) phaseEl.textContent = currentPhase + ' of 3';
}

// Floating points popup at the hit spot, so the crowd sees each hit pay.
function showPopup(x, y, text, kind) {
  const el = document.createElement('div');
  el.className = 'popup' + (kind ? ' ' + kind : '');
  el.style.left = x + 'px';
  el.style.top = y + 'px';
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
  el.className = 'target' + (isGoldRoll(Math.random()) ? ' gold' : '');
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  // Touch screens get the 48px floor from effectiveTargetSizePx, so the
  // phase 3 target is 48px under a finger and 40px under a mouse.
  const targetSize = effectiveTargetSizePx(ramp.sizePx, isTouchDevice);
  el.style.width = targetSize + 'px';
  el.style.height = targetSize + 'px';
  el.setAttribute('aria-label', 'Target');
  const bornAt = performance.now();
  el.addEventListener('pointerdown', (event) => {
    event.stopPropagation();
    const reactionMs = Math.round(performance.now() - bornAt);
    const pos = { x, y };
    const flickPx = lastHit ? flickDistance(lastHit, pos) : 0;
    lastHit = pos;
    const isGold = el.classList.contains('gold');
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

function endRound() {
  playing = false;
  window.clearInterval(timerId);
  window.clearTimeout(spawnId);
  layer.innerHTML = '';
  const avg = averageReactionMs(round);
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
  // A fast player can hit Play again inside the 8 second auto reset
  // window. Kill that pending reset, or it fires mid round and drops
  // the start screen over the live arena, swallowing every click.
  window.clearTimeout(resetId);
  round = newRound();
  playing = true;
  lastHit = null;
  lastSpawnPos = null;
  currentPhase = 1;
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
  renderStats();
  timeEl.textContent = String(ROUND_SECONDS);
  spawnTarget();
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
    showPopup(event.clientX - arena.getBoundingClientRect().left, event.clientY - arena.getBoundingClientRect().top, 'Shield saved you', 'shield');
    sound.play('shield');
  } else {
    sound.play('miss');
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
  localStorage.removeItem(BOARD_KEY);
  renderBoard();
});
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
  if (event.code === 'Space' && !playing && startScreen.classList.contains('hidden') === false) {
    event.preventDefault();
    startRound();
  }
});
renderBoard();
renderRounds();
renderStats();
renderInitials();
updateSoundBtn();
// Let the plain start screen show for a beat, then the demo starts.
window.setTimeout(startAttract, 1000);
