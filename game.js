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
  buildBotGhost,
  buildProGhost,
  chainSpawnWindow,
  classifyPlaystyle,
  comboPitchMultiplier,
  compareFlickToBenchmarks,
  createChainPoints,
  crosshairPresetById,
  decayTrauma,
  decodeCardPayload,
  decoyChanceFor,
  duelTargetScore,
  effectiveTargetSizePx,
  encodeCardPayload,
  evaluateTempoCadence,
  flickDistance,
  flickVelocityPxPerSec,
  ghostHitDelta,
  ghostStateAt,
  hasMeaningfulPointerMovement,
  isGoldRoll,
  isOverdrive,
  isStreakMilestone,
  isValidInitials,
  isWarmupTargetForMode,
  leaderboardToCsv,
  medianReactionMs,
  modeConfig,
  newRound,
  nextTrauma,
  offlineCardSummary,
  paceDelta,
  percentileForScore,
  pointsForHit,
  pointsToNextRank,
  rampForElapsed,
  rankForScore,
  roundsToCsv,
  shakeOffsetPx,
  shouldReplaceGhost,
  spawnFarEnough,
  targetPositionIsClear,
  entriesForMode,
  summarizeBoardSession,
  summarizeRounds,
  tierForRank,
  tierInfoForScore,
  topScores,
  walkAwayState,
  withInitials,
} from './src/logic.js';
import { createSound } from './src/sound.js';
import { downloadScoutCard, exportHighlightVideo, shareOrDownloadScoutCard } from './src/card.js';
import { createStage3D } from './src/stage3d.js';
import { drawQrToCanvas } from './src/qr.js';
import { PRO_DATA } from './src/pro-data.js';
import { applyDuelFault, applyDuelHit, createDuelState, duelBotShouldHit, duelLockDurationMs, duelWinnerAtTime, isTooLateForSteal } from './src/duel.js';

const BOARD_KEY = 'flickline-board-v1';
const EASY_BOARD_KEY = 'flickline-easy-board-v1';
const BLITZ_BOARD_KEY = 'flickline-blitz-board-v1';
const VS_BOARD_KEY = 'flickline-vs-board-v1';
const BOARD_MIGRATION_KEY = 'flickline-board-migrated-v2';
const ROUNDS_KEY = 'flickline-rounds-v1';
const GUEST_COUNTER_KEY = 'flickline-guest-counter-v1';
const GHOST_KEY = 'flickline-ghost-v1';
const OPPONENT_KEY = 'flickline-opponent-v2';
const DUEL_MODE_KEY = 'flickline-duel-mode-v1';
const PLAY_STYLE_KEY = 'flickline-play-style-v1';
const LIVE_KEY = 'flickline-live-v1';
const PB_KEY = 'flickline-pb-v1';
const boothChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('flickline-booth') : null;
let lastBroadcastAt = 0;

function broadcastLiveState(payload, force = false) {
  const now = performance.now();
  if (!force && now - lastBroadcastAt < 180) return;
  lastBroadcastAt = now;
  const packet = { ...payload, updatedAt: Date.now() };
  try {
    localStorage.setItem(LIVE_KEY, JSON.stringify(packet));
  } catch {
    // ignore storage quota
  }
  if (boothChannel) {
    try {
      boothChannel.postMessage(packet);
    } catch {
      // ignore channel errors
    }
  }
}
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
const homeBtn = document.getElementById('homeBtn');
const clearBtn = document.getElementById('clearBtn');
const boardList = document.getElementById('boardList');
const historyBtn = document.getElementById('historyBtn');
const historyModal = document.getElementById('historyModal');
const historyCloseBtn = document.getElementById('historyCloseBtn');
const shieldHud = document.getElementById('shieldHud');
const soundBtn = document.getElementById('soundBtn');
const attractLine = document.getElementById('attractLine');
const timerFill = document.getElementById('timerFill');
const stage3dCanvas = document.getElementById('stage3dCanvas');
const crosshair = document.getElementById('crosshair');
const hitmarkerEl = document.getElementById('hitmarker');
const crosshairBtn = document.getElementById('crosshairBtn');
const crosshairPresetBtns = document.getElementById('crosshairPresetBtns');
const crosshairColorBtns = document.getElementById('crosshairColorBtns');
const fxCanvas = document.getElementById('fxCanvas');
const shotMapCanvas = document.getElementById('shotMap');
const startHeading = document.getElementById('startHeading');
const modeSwitch = document.getElementById('modeSwitch');
const playStyleSwitch = document.getElementById('playStyleSwitch');
const duelHud = document.getElementById('duelHud');
const duelFinisher = document.getElementById('duelFinisher');
const duelFinisherText = document.getElementById('duelFinisherText');
const modeNote = document.getElementById('modeNote');
const playerHpBar = document.getElementById('playerHpBar');
const botHpBar = document.getElementById('botHpBar');
const playerHpText = document.getElementById('playerHpText');
const botHpText = document.getElementById('botHpText');
const opponentSelect = document.getElementById('opponentSelect');
const ghostPaceEl = document.getElementById('ghostPace');
const ghostScoreStat = document.getElementById('ghostScoreStat');
const ghostScoreEl = document.getElementById('ghostScore');
const ghostScoreLabelEl = document.getElementById('ghostScoreLabel');
const overdriveBadge = document.getElementById('overdriveBadge');
const ghostReticle = document.getElementById('ghostReticle');
const ghostTagEl = document.getElementById('ghostTag');
const ghostVerdictEl = document.getElementById('ghostVerdict');
const cardBtn = document.getElementById('cardBtn');
const videoBtn = document.getElementById('videoBtn');
const replayMapBtn = document.getElementById('replayMapBtn');
const resetHint = document.getElementById('resetHint');
const resetBarFill = document.getElementById('resetBarFill');
const resetWrap = document.getElementById('resetWrap');
const cbBtn = document.getElementById('cbBtn');
const brandTitle = document.getElementById('brandTitle');
const qrCanvas = document.getElementById('qrCanvas');
const qrTierEl = document.getElementById('qrTier');
const qrPctEl = document.getElementById('qrPct');
const sharedCardModal = document.getElementById('sharedCardModal');
const operatorModal = document.getElementById('operatorModal');
const attractHud = document.getElementById('attractHud');
const attractHudScore = document.getElementById('attractHudScore');
const attractHudStreak = document.getElementById('attractHudStreak');
const attractOverlay = document.getElementById('attractOverlay');
const attractTop5Card = document.getElementById('attractTop5Card');
const attractTop5List = document.getElementById('attractTop5List');
const attractFastestLine = document.getElementById('attractFastestLine');
const attractCtaCard = document.getElementById('attractCtaCard');
const walkAwayBanner = document.getElementById('walkAwayBanner');
const walkAwayText = document.getElementById('walkAwayText');
const reducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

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

const stage3d = stage3dCanvas ? createStage3D(stage3dCanvas, { reducedMotion }) : null;
if (stage3d) stage3d.start();

const CROSSHAIR_PRESET_KEY = 'flickline-crosshair-preset-v1';
const CROSSHAIR_COLOR_KEY = 'flickline-crosshair-color-v1';
const REDUCE_SHAKE_KEY = 'flickline-reduce-shake-v1';

let crosshairPresetId = localStorage.getItem(CROSSHAIR_PRESET_KEY) || CROSSHAIR_PRESETS[0].id;
let crosshairColorHex = localStorage.getItem(CROSSHAIR_COLOR_KEY) || '';
let reduceShake = localStorage.getItem(REDUCE_SHAKE_KEY) === '1';
let shakeTrauma = 0;
let lastFxTickMs = 0;
let lastHitSoundAt = 0;
let final15Shown = false;
let pointerPos = { x: 0, y: 0 };

function activeCrosshairColor() {
  const preset = crosshairPresetById(crosshairPresetId);
  return crosshairColorHex || preset.defaultColor;
}

function renderCrosshairSvg() {
  if (!crosshair) return;
  const p = crosshairPresetById(crosshairPresetId);
  const color = activeCrosshairColor();
  const c = 18;
  const parts = [];
  if (p.shape === 'cross') {
    const g = p.gap;
    const len = p.length;
    const th = p.thickness;
    const rects = [
      [c - th / 2, c - g - len, th, len],
      [c - th / 2, c + g, th, len],
      [c - g - len, c - th / 2, len, th],
      [c + g, c - th / 2, len, th],
    ];
    for (const [rx, ry, rw, rh] of rects) {
      parts.push(`<rect x="${rx - 1}" y="${ry - 1}" width="${rw + 2}" height="${rh + 2}" fill="#000000" opacity="0.92"/>`);
      parts.push(`<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${color}"/>`);
    }
  } else if (p.shape === 'circle') {
    const r = p.radius || 8;
    const th = p.thickness || 2;
    parts.push(`<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#000000" stroke-width="${th + 2}" opacity="0.92"/>`);
    parts.push(`<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${color}" stroke-width="${th}"/>`);
  }
  if (p.dot) {
    const dr = (p.dotSize || 2) / 2;
    parts.push(`<circle cx="${c}" cy="${c}" r="${dr + 1}" fill="#000000" opacity="0.95"/>`);
    parts.push(`<circle cx="${c}" cy="${c}" r="${dr}" fill="${color}"/>`);
  }
  crosshair.innerHTML = `<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">${parts.join('')}</svg>`;
  if (crosshairBtn) crosshairBtn.textContent = `${p.key}: ${p.label}`;
  if (crosshairPresetBtns) {
    crosshairPresetBtns.querySelectorAll('.ch-pill').forEach((btn) => {
      const active = btn.dataset.preset === p.id;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }
  if (crosshairColorBtns) {
    crosshairColorBtns.querySelectorAll('.ch-swatch').forEach((btn) => {
      const active = btn.dataset.color.toLowerCase() === color.toLowerCase();
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }
}

function selectCrosshairPreset(presetId) {
  if (playing || startScreen.classList.contains('hidden')) return;
  const p = crosshairPresetById(presetId);
  crosshairPresetId = p.id;
  localStorage.setItem(CROSSHAIR_PRESET_KEY, p.id);
  renderCrosshairSvg();
}

function selectCrosshairColor(hex) {
  if (playing || startScreen.classList.contains('hidden')) return;
  crosshairColorHex = hex;
  localStorage.setItem(CROSSHAIR_COLOR_KEY, hex);
  renderCrosshairSvg();
}

function initCrosshairControls() {
  if (crosshairPresetBtns) {
    crosshairPresetBtns.innerHTML = '';
    for (const p of CROSSHAIR_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ch-pill';
      btn.dataset.preset = p.id;
      btn.textContent = `${p.key} ${p.label}`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectCrosshairPreset(p.id);
      });
      crosshairPresetBtns.appendChild(btn);
    }
  }
  if (crosshairColorBtns) {
    crosshairColorBtns.innerHTML = '';
    for (const col of CROSSHAIR_COLORS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ch-swatch';
      btn.dataset.color = col.hex;
      btn.style.background = col.hex;
      btn.title = 'Crosshair colour: ' + col.label;
      btn.setAttribute('aria-label', 'Crosshair colour ' + col.label);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectCrosshairColor(col.hex);
      });
      crosshairColorBtns.appendChild(btn);
    }
  }
  if (crosshairBtn) {
    crosshairBtn.addEventListener('click', () => {
      const idx = CROSSHAIR_PRESETS.findIndex((p) => p.id === crosshairPresetId);
      const next = CROSSHAIR_PRESETS[(idx + 1) % CROSSHAIR_PRESETS.length];
      selectCrosshairPreset(next.id);
    });
  }
  renderCrosshairSvg();
}
initCrosshairControls();

let hitmarkerTimer = 0;
function flashHitmarker(kind, x, y) {
  if (!hitmarkerEl) return;
  const hx = Number.isFinite(x) ? x : pointerPos.x;
  const hy = Number.isFinite(y) ? y : pointerPos.y;
  hitmarkerEl.style.left = hx + 'px';
  hitmarkerEl.style.top = hy + 'px';
  hitmarkerEl.className = 'hitmarker' + (kind && kind !== 'hit' ? ' ' + kind : '');
  window.clearTimeout(hitmarkerTimer);
  // Crisp 120ms data pulse (< 200ms), instant on/off, never fired on misses.
  hitmarkerTimer = window.setTimeout(() => {
    hitmarkerEl.classList.add('hidden');
  }, 120);
}

function addShakeTrauma(amount, cap = 0.35) {
  if (playing || reducedMotion || reduceShake) return;
  shakeTrauma = nextTrauma(shakeTrauma, amount, cap);
  startFxLoop();
}

function applyPlayfieldShake(dx, dy) {
  const tf = (dx !== 0 || dy !== 0) ? `translate3d(${dx}px, ${dy}px, 0)` : '';
  if (layer) layer.style.transform = tf;
  if (fxCanvas) fxCanvas.style.transform = tf;
  if (stage3dCanvas) stage3dCanvas.style.transform = tf;
}

function markPlayerActivity(now = performance.now(), event = null) {
  if (!playing) return;
  lastPlayerInputAt = now;
  if (event) lastActivityPointer = { x: event.clientX, y: event.clientY };
  if (walkAwayBanner) walkAwayBanner.classList.add('hidden');
}

let guestCodeCounter = Number(localStorage.getItem(GUEST_COUNTER_KEY)) || 0;
function nextGuestCode() {
  guestCodeCounter += 1;
  localStorage.setItem(GUEST_COUNTER_KEY, String(guestCodeCounter));
  return 'G' + String(guestCodeCounter).padStart(2, '0');
}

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
let currentMode = 'classic';
// One play style picker drives the old ghost and duel toggles: solo is
// just you and the clock, race is the pace ghost, duel is the HP duel.
const storedPlayStyle = localStorage.getItem(PLAY_STYLE_KEY);
let duelMode = localStorage.getItem(DUEL_MODE_KEY) === '1';
let playStyle = duelMode ? 'duel' : (['solo', 'race', 'duel'].includes(storedPlayStyle) ? storedPlayStyle : 'race');
let ghostEnabled = playStyle === 'race';
let duelState = createDuelState();
let duelBotRound = newRound();
let duelTargets = new Set();
let duelBotFocus = null;
let duelBotPosition = null;
let recentBotSteals = [];
let duelFinisherTimer = 0;
let opponentId = ['line', 'casual', 'easy', 'medium', 'pro'].includes(localStorage.getItem(OPPONENT_KEY))
  ? localStorage.getItem(OPPONENT_KEY)
  : 'casual';
let activeGhost = null;
let lastGhostEventIndex = -1;
let lastGhostPos = null;
let playerGhostEvents = [];
let crownedNewGhost = false;
let spawnCount = 0;
let activeChain = null;
let chainPending = false;
let wasOverdrive = false;
let lastRoundCardData = null;
let shotMapReplayTimer = 0;
let playing = false;
let timerId = 0;
let spawnId = 0;
let resetId = 0;
let resetTickId = 0;
// Walk-away auto-reset is off by default: the end screen waits for the
// player to tap Home or Play again. Booth staff can turn it back on in
// the operator panel (Ctrl+Shift+O) if the booth needs it.
let operatorResetMs = 0;
let lastPlayerInputAt = 0;
let lastActivityPointer = null;
let kioskLocked = false;
let wakeLockSentinel = null;
let cbSafe = localStorage.getItem('flickline-cb-safe') === '1';
if (cbSafe) document.body.classList.add('cb-safe');
let roundStartMs = 0;
let lastHit = null;
let lastSpawnPos = null;
let currentPhase = 1;
let lastSecondLeft = 0;
let lastBoardAt = '';
let pickedInitials = '';
let roundShots = [];
let roundHitTimesMs = [];
let roundReplay = [];
// Full-gameplay replay log: every target spawn plus every player action,
// with normalized positions and ms timestamps. Exported as the WebM clip.
function recordReplaySpawn(nx, ny, kind, radiusPx, lifeMs, label) {
  if (!playing) return;
  roundReplay.push({ type: 'spawn', t: Math.max(0, performance.now() - roundStartMs), nx, ny, kind, r: radiusPx, life: lifeMs, label: label || 0 });
}
function recordReplayAction(type, nx, ny, kind, points) {
  if (!playing) return;
  roundReplay.push({ type, t: Math.max(0, performance.now() - roundStartMs), nx, ny, kind, points: points || 0 });
}
let longestFlickSegment = null;

function readGhosts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(GHOST_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function getGhostForMode(modeId) {
  if (opponentId === 'casual') return buildProGhost(modeId, 'casual');
  if (opponentId !== 'line') return buildBotGhost(modeId, opponentId);
  const all = readGhosts();
  const saved = all[modeId];
  if (saved && Array.isArray(saved.events) && saved.events.length > 0) return saved;
  return buildProGhost(modeId);
}

function saveGhostForMode(modeId, ghostObj) {
  const all = readGhosts();
  all[modeId] = ghostObj;
  localStorage.setItem(GHOST_KEY, JSON.stringify(all));
}

function updatePlayStyleLabel() {
  if (playStyleSwitch) {
    playStyleSwitch.querySelectorAll('.style-btn').forEach((btn) => {
      const active = btn.dataset.style === playStyle;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.disabled = playing;
    });
  }
  if (opponentSelect) opponentSelect.disabled = playing || playStyle === 'solo';
}

function syncModeControls() {
  if (modeSwitch) {
    modeSwitch.querySelectorAll('.mode-btn').forEach((btn) => {
      const active = btn.dataset.mode === currentMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.disabled = playing || (duelMode && btn.dataset.mode !== 'classic');
    });
  }
  const selectedMode = modeConfig(duelMode ? 'vs' : currentMode);
  if (startBtn) startBtn.textContent = 'TAP TO PLAY - ' + selectedMode.seconds + ' SECONDS';
  if (modeNote) modeNote.textContent = duelMode
    ? 'Shared targets · first click scores and damages the rival · Rival sets the bot · highest HP at 0:00 wins.'
    : (playStyle === 'solo'
      ? 'Just you, the targets, and the clock. Top the local board.'
      : (opponentId === 'casual'
        ? 'Race the casual line. A relaxed pace, built for first-time players.'
        : 'Race the pace ghost. Highest score when the clock ends wins.'));
}

function setPlayStyle(style) {
  if (playing) return;
  if (!['solo', 'race', 'duel'].includes(style)) return;
  playStyle = style;
  localStorage.setItem(PLAY_STYLE_KEY, playStyle);
  ghostEnabled = playStyle === 'race';
  duelMode = playStyle === 'duel';
  if (duelMode) currentMode = 'classic';
  localStorage.setItem(DUEL_MODE_KEY, duelMode ? '1' : '0');
  syncModeControls();
  updatePlayStyleLabel();
  updateAttractLine();
  timeEl.textContent = String(modeConfig(duelMode ? 'vs' : currentMode).seconds);
  currentPhase = rampForElapsed(0, currentMode).phase;
  renderStats();
  renderBoard();
  renderRounds();
  broadcastLiveState({ status: 'attract', mode: recordModeId(), score: attractScore, combo: attractCombo, timeLeft: modeConfig(duelMode ? 'vs' : currentMode).seconds }, true);
}

// Flickline FX layer: draws fading flick-vector beams between hits,
// expanding shockwave rings, and spark particles on a single canvas.
const fxLines = [];
const fxRings = [];
const fxSparks = [];
let fxRafId = 0;

function syncFxCanvas() {
  if (!fxCanvas) return null;
  const rect = arena.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (fxCanvas.width !== w || fxCanvas.height !== h) {
    fxCanvas.width = w;
    fxCanvas.height = h;
  }
  const ctx = fxCanvas.getContext('2d');
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function startFxLoop() {
  if (fxRafId || reducedMotion || !fxCanvas) return;
  // One clock for the whole FX layer: rings are born with
  // performance.now(), so the frame time must come from the same clock.
  // The rAF timestamp can lag it (throttled frames, headless), which made
  // ring progress negative and arc() throw with a negative radius.
  const tick = () => {
    const now = performance.now();
    const ctx = syncFxCanvas();
    if (!ctx) { fxRafId = 0; return; }
    const rect = arena.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    const dtSec = lastFxTickMs ? Math.min(0.05, Math.max(0, (now - lastFxTickMs) / 1000)) : 0.016;
    lastFxTickMs = now;
    if (shakeTrauma > 0) {
      shakeTrauma = decayTrauma(shakeTrauma, dtSec, 1.5);
      const off = shakeOffsetPx(shakeTrauma, 3, now * 0.001);
      applyPlayfieldShake(off.dx, off.dy);
    } else {
      applyPlayfieldShake(0, 0);
    }

    // Subtle synthetic pace pulse ring; GRID data is opt-in and must be provenance-backed.
    if (playing) {
      const tempoPulseMs = (PRO_DATA.tempo && PRO_DATA.tempo.arcadePulseMs) || 1650;
      const elapsedMs = Math.max(0, now - roundStartMs);
      const phase = (elapsedMs % tempoPulseMs) / tempoPulseMs;
      const maxR = Math.min(rect.width, rect.height) * 0.44;
      const radius = 26 + phase * maxR;
      const alpha = (1 - phase) * 0.22;
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rect.width / 2, rect.height / 2, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw active Flick Chain laser guide connecting remaining nodes.
    if (playing && activeChain && activeChain.nodes.length) {
      const remaining = activeChain.nodes.slice(activeChain.nextIndex);
      if (remaining.length >= 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.shadowColor = 'rgba(168, 85, 247, 0.85)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(remaining[0].x, remaining[0].y);
        for (let i = 1; i < remaining.length; i++) {
          ctx.lineTo(remaining[i].x, remaining[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // Update live Ghost Reticle during play.
    if (playing && ghostEnabled && activeGhost) {
      const elapsedMs = now - roundStartMs;
      const gs = ghostStateAt(activeGhost, elapsedMs);
      if (gs.active && ghostReticle) {
        const gx = gs.nx * rect.width;
        const gy = gs.ny * rect.height;
        ghostReticle.style.left = gx + 'px';
        ghostReticle.style.top = gy + 'px';
        if (gs.eventIndex > lastGhostEventIndex && gs.eventIndex >= 0) {
          const curPos = { x: gx, y: gy };
          if (lastGhostPos) {
            fxLines.push({ from: lastGhostPos, to: curPos, ghost: true, born: now, life: 420 });
          }
          // Visible ghost-echo pop: the ghost only scores when its reticle
          // is on a hit, with a violet burst and floating points at the
          // exact spot, so the crowd sees how it earns every point.
          const hit = ghostHitDelta(activeGhost, gs.eventIndex);
          if (hit) {
            addGhostHitFx(curPos, hit.kind);
            showPopup(gx, gy, 'LINE ' + (hit.delta >= 0 ? '+' : '') + hit.delta, 'ghost');
            if (ghostReticle && !reducedMotion) {
              ghostReticle.classList.remove('ghost-hit');
              void ghostReticle.offsetWidth;
              ghostReticle.classList.add('ghost-hit');
            }
          }
          lastGhostPos = curPos;
          lastGhostEventIndex = gs.eventIndex;
        }
      }
    }
    renderDuelBotVisual(now, ctx, rect);

    for (let i = fxLines.length - 1; i >= 0; i--) {
      const l = fxLines[i];
      const t = (now - l.born) / l.life;
      if (t >= 1) { fxLines.splice(i, 1); continue; }
      const alpha = (1 - t) * (l.ghost ? 0.45 : 0.85);
      ctx.save();
      if (l.ghost) {
        ctx.strokeStyle = `rgba(192, 132, 252, ${alpha})`;
        ctx.lineWidth = 2 * (1 - t * 0.4);
        ctx.shadowColor = 'rgba(168, 85, 247, 0.5)';
        ctx.shadowBlur = 8;
      } else if (l.chain) {
        ctx.strokeStyle = `rgba(216, 180, 254, ${alpha})`;
        ctx.lineWidth = 4 * (1 - t * 0.4);
        ctx.shadowColor = 'rgba(192, 132, 252, 0.9)';
        ctx.shadowBlur = 14;
      } else {
        ctx.strokeStyle = l.gold ? `rgba(250, 204, 21, ${alpha})` : `rgba(56, 189, 248, ${alpha})`;
        ctx.lineWidth = l.gold ? 3.5 * (1 - t * 0.5) : 2.5 * (1 - t * 0.5);
        ctx.shadowColor = l.gold ? 'rgba(250, 204, 21, 0.7)' : 'rgba(56, 189, 248, 0.7)';
        ctx.shadowBlur = 10;
      }
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(l.from.x, l.from.y);
      ctx.lineTo(l.to.x, l.to.y);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = fxRings.length - 1; i >= 0; i--) {
      const r = fxRings[i];
      const t = (now - r.born) / r.life;
      if (t >= 1) { fxRings.splice(i, 1); continue; }
      // A ring born a frame ahead of this tick has negative progress;
      // clamp it, or the cubic ease overshoots below zero and arc() throws.
      const tc = Math.max(0, t);
      const alpha = (1 - tc) * 0.85;
      const radius = r.startR + (r.endR - r.startR) * (1 - Math.pow(1 - tc, 3));
      ctx.save();
      ctx.strokeStyle = r.color.replace('ALPHA', alpha.toFixed(3));
      ctx.lineWidth = 3 * (1 - tc * 0.6);
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = fxSparks.length - 1; i >= 0; i--) {
      const s = fxSparks[i];
      const t = (now - s.born) / s.life;
      if (t >= 1) { fxSparks.splice(i, 1); continue; }
      const alpha = 1 - t;
      const x = s.x + s.vx * t;
      const y = s.y + s.vy * t;
      ctx.save();
      ctx.fillStyle = s.color.replace('ALPHA', alpha.toFixed(3));
      ctx.beginPath();
      ctx.arc(x, y, s.size * (1 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (fxLines.length || fxRings.length || fxSparks.length || shakeTrauma > 0 || playing) {
      fxRafId = window.requestAnimationFrame(tick);
    } else {
      fxRafId = 0;
      lastFxTickMs = 0;
      applyPlayfieldShake(0, 0);
    }
  };
  fxRafId = window.requestAnimationFrame(tick);
}

function addHitFx(from, to, isGold, isChain = false, isMilestone = false) {
  const pulseKind = isMilestone ? 'milestone' : (isChain ? 'chain' : (isGold ? 'gold' : 'hit'));
  if (stage3d) stage3d.pulse(isChain ? 'chain' : (isGold ? 'gold' : 'hit'));
  if (to) flashHitmarker(pulseKind, to.x, to.y);
  if (isMilestone || isChain) {
    addShakeTrauma(0.5, 0.95);
  } else {
    addShakeTrauma(0.15, 0.35);
  }
  if (reducedMotion || !fxCanvas) return;
  const now = performance.now();
  if (from && to) {
    fxLines.push({ from, to, gold: isGold, chain: isChain, born: now, life: isChain ? 540 : 440 });
  }
  const color = isChain
    ? 'rgba(192, 132, 252, ALPHA)'
    : (isGold ? 'rgba(250, 204, 21, ALPHA)' : 'rgba(0, 229, 255, ALPHA)');
  // 65ms crisp white impact flash ring + expanding shockwave ring.
  fxRings.push({ x: to.x, y: to.y, startR: 18, endR: 32, color: 'rgba(255, 255, 255, ALPHA)', born: now, life: 65 });
  fxRings.push({ x: to.x, y: to.y, startR: 12, endR: (isGold || isChain || isMilestone) ? 58 : 42, color, born: now, life: 320 });
  // 12 directional particles on normal hits, 16 on gold/chain/milestone.
  const count = (isGold || isChain || isMilestone) ? 16 : 12;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const dist = ((isGold || isChain || isMilestone) ? 56 : 42) + Math.random() * 22;
    fxSparks.push({
      x: to.x,
      y: to.y,
      vx: Math.cos(angle) * dist,
      vy: Math.sin(angle) * dist,
      size: (isGold || isChain || isMilestone) ? 3.5 : 2.6,
      color,
      born: now,
      life: 280,
    });
  }
  startFxLoop();
}

function addGhostHitFx(to, kind) {
  if (reducedMotion || !fxCanvas || !to) return;
  const now = performance.now();
  const color = kind === 'decoy' ? 'rgba(251, 113, 133, ALPHA)' : 'rgba(192, 132, 252, ALPHA)';
  fxRings.push({ x: to.x, y: to.y, startR: 16, endR: 30, color: 'rgba(255, 255, 255, ALPHA)', born: now, life: 65 });
  fxRings.push({ x: to.x, y: to.y, startR: 10, endR: 56, color, born: now, life: 800 });
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.35;
    const dist = 40 + Math.random() * 20;
    fxSparks.push({
      x: to.x,
      y: to.y,
      vx: Math.cos(angle) * dist,
      vy: Math.sin(angle) * dist,
      size: 2.6,
      color,
      born: now,
      life: 280,
    });
  }
  startFxLoop();
}

function addMissFx(x, y, shielded) {
  // Honest hitmarker rule: NEVER fire the hitmarker on a miss or empty click.
  if (stage3d && !playing) stage3d.pulse(shielded ? 'hit' : 'miss');
  if (reducedMotion || !fxCanvas) return;
  const now = performance.now();
  const color = shielded ? 'rgba(74, 222, 128, ALPHA)' : 'rgba(251, 113, 133, ALPHA)';
  fxRings.push({ x, y, startR: 6, endR: shielded ? 46 : 28, color, born: now, life: 260 });
  startFxLoop();
}

function clearFx() {
  fxLines.length = 0;
  fxRings.length = 0;
  fxSparks.length = 0;
  if (fxCanvas) {
    const ctx = fxCanvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  }
}

function renderShotMap(limitCount = null) {
  if (!shotMapCanvas) return;
  const ctx = shotMapCanvas.getContext('2d');
  if (!ctx) return;
  const w = shotMapCanvas.width;
  const h = shotMapCanvas.height;
  ctx.clearRect(0, 0, w, h);

  // Subtle grid inside the shot map.
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
  ctx.lineWidth = 1;
  for (let x = 36; x < w; x += 36) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 28; y < h; y += 28) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  const shots = limitCount === null ? roundShots : roundShots.slice(0, limitCount);

  // Highlight longest flick vector in gold when showing the full map.
  if (limitCount === null && longestFlickSegment && longestFlickSegment.from && longestFlickSegment.to) {
    const fx = longestFlickSegment.from.nx * w;
    const fy = longestFlickSegment.from.ny * h;
    const tx = longestFlickSegment.to.nx * w;
    const ty = longestFlickSegment.to.ny * h;
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();
  }

  let prevHitShot = null;
  for (const s of shots) {
    const x = s.nx * w;
    const y = s.ny * h;
    if (s.kind === 'miss') {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3);
      ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3);
      ctx.stroke();
    } else {
      if (limitCount !== null && prevHitShot) {
        ctx.strokeStyle = s.kind === 'chain' ? 'rgba(192, 132, 252, 0.65)' : 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(prevHitShot.nx * w, prevHitShot.ny * h);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      prevHitShot = s;
      ctx.fillStyle = s.kind === 'chain' ? '#c084fc' : (s.kind === 'gold' ? '#facc15' : '#38bdf8');
      ctx.beginPath();
      ctx.arc(x, y, s.kind === 'gold' || s.kind === 'chain' ? 3.5 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function replayShotMap() {
  window.clearInterval(shotMapReplayTimer);
  if (!roundShots.length) return;
  scheduleAutoReset(14000);
  let i = 1;
  renderShotMap(i);
  const stepMs = Math.max(35, Math.min(120, Math.round(3200 / roundShots.length)));
  shotMapReplayTimer = window.setInterval(() => {
    i += 1;
    if (i >= roundShots.length) {
      window.clearInterval(shotMapReplayTimer);
      renderShotMap(null);
      return;
    }
    renderShotMap(i);
  }, stepMs);
}

function buildTakeHomeUrl(cardData) {
  const hostname = window.location.hostname.toLowerCase();
  const isLocalHost = hostname === 'localhost' || hostname === '::1' || /^127\./.test(hostname);
  if (window.location.protocol === 'file:' || isLocalHost) return offlineCardSummary(cardData);
  const payload = encodeCardPayload({
    name: cardData.name,
    score: cardData.score,
    rank: cardData.rank,
    accuracy: cardData.accuracy,
    avgMs: cardData.avgMs,
    bestMs: cardData.bestMs,
    percentile: cardData.percentile,
    mode: cardData.mode,
  });
  const base = window.location.origin + window.location.pathname;
  return base + '?card=' + encodeURIComponent(payload);
}

function renderEndQr(cardData) {
  if (!cardData) return;
  const qrUrl = buildTakeHomeUrl(cardData);
  cardData.qrUrl = qrUrl;
  if (qrCanvas) drawQrToCanvas(qrCanvas, qrUrl, { size: 120, quietZone: 2 });
  const qrCaption = document.querySelector('.qr-caption');
  if (qrCaption) qrCaption.textContent = /^https?:\/\//i.test(qrUrl) ? 'Scan for share card' : 'Offline score text · screenshot this card';
  const tierName = (cardData.tierInfo && cardData.tierInfo.name) || cardData.tier || 'SPARK';
  if (qrTierEl) qrTierEl.textContent = tierName;
  if (qrPctEl) {
    qrPctEl.textContent = 'Faster than ' + (cardData.percentile || 1) + '% of fans';
  }
}

function scheduleAutoReset(delayMs = operatorResetMs) {
  window.clearTimeout(resetId);
  window.clearInterval(resetTickId);
  const effectiveMs = operatorResetMs === 0 ? 0 : delayMs;
  if (!effectiveMs || effectiveMs <= 0) {
    if (resetWrap) resetWrap.classList.add('hidden');
    return;
  }
  if (resetWrap) resetWrap.classList.remove('hidden');
  const deadline = performance.now() + effectiveMs;
  const updateCountdown = () => {
    const remMs = Math.max(0, deadline - performance.now());
    const remSec = Math.ceil(remMs / 1000);
    if (resetHint) {
      resetHint.textContent = 'Walk-away reset in ' + remSec + 's - press Play again or enter initials.';
    }
    if (resetBarFill) {
      resetBarFill.style.width = Math.max(0, Math.min(100, (remMs / effectiveMs) * 100)) + '%';
    }
  };
  updateCountdown();
  resetTickId = window.setInterval(updateCountdown, 250);
  resetId = window.setTimeout(() => {
    window.clearInterval(resetTickId);
    if (playing) return;
    endScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
    startAttract();
  }, effectiveMs);
}

// 30-second unattended booth Attract Loop:
// 0..15s live ghost flick run, 15..25s Top 5 + fastest today, 25..30s Title + CTA.
let attractActive = false;
let attractTimer = 0;
let attractCycleTick = 0;
let attractStartedAt = 0;
let attractCurrentPhase = 'ghost';
let attractCursor = null;
let attractScore = 0;
let attractCombo = 0;
let lastDemoPos = null;
let lastDemoHitPos = null;

function renderAttractTop5() {
  if (!attractTop5List) return;
  const entries = topScores(readBoard(), 5);
  const summary = summarizeBoardSession(entries, readRounds().filter((entry) => (entry.mode || 'classic') === currentMode));
  if (attractFastestLine) {
    attractFastestLine.textContent = summary.fastestAvgMs
      ? ('FASTEST AVG HIT TODAY: ' + summary.fastestAvgMs + ' ms')
      : 'PACE GHOST: ' + duelTargetScore(currentMode).toLocaleString() + ' PTS - SET THE FIRST SCORE';
  }
  attractTop5List.innerHTML = '';
  if (!entries.length) {
    const li = document.createElement('li');
    const lineTarget = duelTargetScore(currentMode);
    li.innerHTML = '<span>SYNTH PACE GHOST</span><strong>' + lineTarget.toLocaleString() + ' PTS</strong>';
    attractTop5List.appendChild(li);
    return;
  }
  entries.forEach((e, idx) => {
    const li = document.createElement('li');
    const ti = tierInfoForScore(e.score, e.mode || 'classic');
    li.innerHTML = `<span>#${idx + 1} ${e.name || 'YOU'} · ${ti.name}</span><strong>${Number(e.score || 0).toLocaleString()} PTS · ${e.avgMs || 0} ms</strong>`;
    attractTop5List.appendChild(li);
  });
}

function updateAttractLine() {
  const duration = modeConfig(currentMode).seconds;
  if (attractLine) {
    attractLine.textContent = 'ATTRACT MODE · DEMO ' + attractScore.toLocaleString() + ' PTS · TAP TO PLAY - ' + duration + ' SECONDS';
  }
  const ctaEyebrow = document.getElementById('attractCtaEyebrow');
  const ctaSub = document.getElementById('attractCtaSub');
  const ctaButton = document.getElementById('attractCtaButton');
  const top5Cta = document.getElementById('attractTop5Cta');
  if (ctaEyebrow) ctaEyebrow.textContent = 'FLICKLINE · ' + duration + '-SECOND BOOTH CHALLENGE';
  if (ctaSub) ctaSub.textContent = 'CLICK THE TARGETS. FAST. ' + duration + ' SECONDS.';
  if (ctaButton) ctaButton.textContent = 'TAP TO PLAY - ' + duration + ' SECONDS';
  if (top5Cta) top5Cta.textContent = 'TAP TO PLAY - ' + duration + ' SECONDS';
  if (attractHudScore) attractHudScore.textContent = attractScore.toLocaleString() + ' PTS';
  if (attractHudStreak) attractHudStreak.textContent = attractCombo + '× STREAK';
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
  arena.classList.add('attracting');
  attractStartedAt = performance.now();
  attractCurrentPhase = 'ghost';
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
  // Booth music runs during attract too, once the audio context is live
  // (after the visitor's first click); the browser blocks it before that.
  sound.setMusicState({ active: true, phase: 1, overdrive: false });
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
  clearFx();
}

function instantResetToAttract() {
  playing = false;
  window.clearInterval(timerId);
  window.clearTimeout(spawnId);
  window.clearTimeout(resetId);
  window.clearInterval(resetTickId);
  window.clearInterval(shotMapReplayTimer);
  clearActiveChain();
  layer.innerHTML = '';
  clearFx();
  arena.classList.remove('combo-hot', 'shield-active', 'overdrive', 'miss-flash', 'custom-cursor');
  if (overdriveBadge) overdriveBadge.classList.add('hidden');
  if (ghostPaceEl) ghostPaceEl.classList.add('hidden');
  if (ghostReticle) ghostReticle.classList.add('hidden');
  if (crosshair) crosshair.classList.add('hidden');
  if (walkAwayBanner) walkAwayBanner.classList.add('hidden');
  if (timerFill) {
    timerFill.style.width = '100%';
    timerFill.classList.remove('warn', 'urgent');
  }
  sound.stopMusic();
  if (stage3d) stage3d.setState({ playing: false, phase: 1, overdrive: false, combo: 0 });
  endScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
  renderStats();
  stopAttract();
  startAttract();
}

// Arcade initials picker, tap or click: A to Z plus a back key. Picking the
// third letter saves at once.
const initialsGrid = document.getElementById('initialsGrid');
const initialsPickedEl = document.getElementById('initialsPicked');
const initialsSavedEl = document.getElementById('initialsSaved');
const initialsInput = document.getElementById('initialsInput');
const endBoardList = document.getElementById('endBoardList');
const endBoardHeading = document.getElementById('endBoardHeading');
function renderInitials() {
  if (!initialsPickedEl) return;
  const shown = (pickedInitials + '___').slice(0, 3).split('').join(' ');
  initialsPickedEl.textContent = shown;
  if (initialsInput) initialsInput.value = pickedInitials;
}
// Top 5 for this mode, shown on the end screen itself, so the board is
// visible without opening Local results and without scrolling.
function renderEndBoard() {
  if (!endBoardList) return;
  const entries = topScores(readBoard(), 5);
  if (endBoardHeading) endBoardHeading.textContent = modeConfig(recordModeId()).label + ' leaderboard · Top 5';
  endBoardList.innerHTML = '';
  if (entries.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'No scores yet. Be the first.';
    endBoardList.appendChild(li);
    return;
  }
  entries.forEach((entry, index) => {
    const li = document.createElement('li');
    const you = Boolean(entry.at && lastBoardAt && entry.at === lastBoardAt);
    li.textContent = (index + 1) + '. ' + (entry.name || 'GUEST') + ' · ' + entry.score.toLocaleString() + ' pts · Rank ' + rankForScore(entry.score, entry.mode || 'classic') + (you ? ' · YOU' : '');
    if (you) li.classList.add('you');
    endBoardList.appendChild(li);
  });
}
function saveInitials() {
  if (!isValidInitials(pickedInitials) || !lastBoardAt) return;
  const entries = withInitials(readBoard(), lastBoardAt, pickedInitials);
  saveBoard(entries);
  renderBoard();
  renderEndBoard();
  if (lastRoundCardData) {
    lastRoundCardData.name = pickedInitials;
    renderEndQr(lastRoundCardData);
  }
  if (crownedNewGhost) {
    const g = getGhostForMode(currentMode);
    if (g && !g.isPro) {
      saveGhostForMode(currentMode, { ...g, name: pickedInitials, label: pickedInitials + ' (Booth Champ)' });
      updatePlayStyleLabel();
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
if (initialsInput) {
  initialsInput.addEventListener('input', () => {
    const clean = initialsInput.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    initialsInput.value = clean;
    pickedInitials = clean;
    renderInitials();
    if (pickedInitials.length === 3) {
      saveInitials();
      scheduleAutoReset(6000);
    } else {
      scheduleAutoReset(10000);
    }
  });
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
    const name = entry.name || 'GUEST';
    const modeLabel = modeConfig(entry.mode || 'classic').label;
    const rank = rankForScore(entry.score, entry.mode || 'classic');
    const gap = index === 0 ? '' : ' - ' + (entries[0].score - entry.score) + ' behind leader';
    li.textContent = name + ' · ' + modeLabel + ' · ' + entry.score.toLocaleString() + ' pts · Rank ' + rank + ' · ' + entry.accuracy + '% accuracy · ' + entry.avgMs + ' ms' + flick + gap;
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
  const comboStat = comboEl.closest('.stat');
  if (comboStat) comboStat.classList.toggle('hot', round.combo >= 10);
  const shieldStat = shieldEl ? shieldEl.closest('.stat') : null;
  if (shieldStat) shieldStat.classList.toggle('shielded', round.shields > 0);
  const od = playing && isOverdrive(round);
  if (overdriveBadge) overdriveBadge.classList.toggle('hidden', !od);
  arena.classList.toggle('overdrive', od);
  arena.classList.toggle('combo-hot', playing && !od && round.combo >= 10 && round.shields === 0);
  arena.classList.toggle('shield-active', playing && !od && round.shields > 0);
  arena.classList.toggle('custom-cursor', playing && !isTouchDevice);
  document.body.classList.toggle('is-playing', playing);
  renderDuelHud();
  if (!playing && crosshair) crosshair.classList.add('hidden');
  if (crosshairBtn) crosshairBtn.disabled = playing || startScreen.classList.contains('hidden');
  if (cbBtn) cbBtn.disabled = playing || startScreen.classList.contains('hidden');
  const lockOptions = playing || startScreen.classList.contains('hidden');
  if (crosshairPresetBtns) crosshairPresetBtns.querySelectorAll('button').forEach((btn) => { btn.disabled = lockOptions; });
  if (crosshairColorBtns) crosshairColorBtns.querySelectorAll('button').forEach((btn) => { btn.disabled = lockOptions; });
  if (opponentSelect) opponentSelect.disabled = playing || playStyle === 'solo';
  if (ghostScoreStat) ghostScoreStat.classList.toggle('hidden', !playing || (!duelMode && !activeGhost));
  if (ghostScoreLabelEl) ghostScoreLabelEl.textContent = duelMode ? 'BOT' : (activeGhost ? activeGhost.name : 'LINE');
  if (ghostScoreEl && duelMode) ghostScoreEl.textContent = Number(duelBotRound.score || 0).toLocaleString();
  renderDuelHud();
  if (stage3d) stage3d.setState({ playing, phase: currentPhase, overdrive: od, combo: round.combo });
  sound.setMusicState({ active: playing, phase: currentPhase, overdrive: od });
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

function clearActiveChain() {
  if (!activeChain) return;
  window.clearTimeout(activeChain.timerId);
  activeChain.nodes.forEach((n) => {
    const target = n.el && n.el.__flicklineDuelTarget;
    if (target) releaseDuelTarget(target, false);
    if (n.el && n.el.isConnected) n.el.remove();
  });
  activeChain = null;
  if (duelMode) duelState = { ...duelState, chainOwner: null, chainOwnerUntil: 0, botChainIndex: 0 };
}

function recordPlayerGhostEvent(normPos, kind) {
  playerGhostEvents.push({
    tMs: Math.round(performance.now() - roundStartMs),
    nx: Number(normPos.nx.toFixed(3)),
    ny: Number(normPos.ny.toFixed(3)),
    score: round.score,
    kind,
  });
}

function checkOverdriveTransition(x, y) {
  const nowOd = isOverdrive(round);
  if (nowOd && !wasOverdrive) {
    showPopup(x, Math.max(28, y - 34), 'OVERDRIVE 1.25×!', 'gold');
    sound.play('overdrive');
  }
  wasOverdrive = nowOd;
}

function activeTargetPositions(excludedElements = []) {
  if (!layer) return [];
  const excluded = new Set(excludedElements);
  return Array.from(layer.querySelectorAll('.target'))
    .filter((el) => !excluded.has(el))
    .map((el) => ({
      x: Number.parseFloat(el.style.left),
      y: Number.parseFloat(el.style.top),
      radius: Number.parseFloat(el.style.width) / 2,
    }))
    .filter((target) => Number.isFinite(target.x) && Number.isFinite(target.y) && Number.isFinite(target.radius));
}

function duelBotProfile() {
  const profileId = opponentId === 'line' ? 'medium' : (opponentId === 'casual' ? 'easy' : (opponentId === 'hard' ? 'pro' : opponentId));
  const profile = BOT_DIFFICULTIES[profileId] || BOT_DIFFICULTIES.medium;
  const labels = { easy: 'ROOKIE', medium: 'RIVAL', pro: 'PRO TEMPO' };
  return { ...profile, label: labels[profileId] || profile.label };
}

function renderDuelHud() {
  const active = playing && duelMode;
  if (duelHud) duelHud.classList.toggle('hidden', !active);
  if (playerHpText) playerHpText.textContent = String(duelState.playerHp);
  if (botHpText) botHpText.textContent = String(duelState.botHp);
  if (playerHpBar) playerHpBar.style.width = duelState.playerHp + '%';
  if (botHpBar) botHpBar.style.width = duelState.botHp + '%';
  if (ghostScoreStat) ghostScoreStat.classList.toggle('hidden', !playing || (!duelMode && (!ghostEnabled || !activeGhost)));
  if (ghostScoreEl && duelMode) ghostScoreEl.textContent = Number(duelBotRound.score || 0).toLocaleString();
  if (ghostScoreLabelEl) ghostScoreLabelEl.textContent = duelMode ? 'BOT' : (activeGhost ? activeGhost.name : 'LINE');
  if (ghostReticle) ghostReticle.classList.toggle('hidden', !playing || (!duelMode && (!ghostEnabled || !activeGhost)));
  if (ghostTagEl) ghostTagEl.textContent = duelMode ? 'BOT' : (activeGhost ? activeGhost.name : 'LINE');
  if (ghostReticle) ghostReticle.classList.toggle('duel-bot', active);
}

function chainTargetBlockedForPlayer(target, now) {
  return duelMode && target && target.chainObj && duelState.chainOwner === 'bot' && now < duelState.chainOwnerUntil;
}

function claimDuelChain(side, target, now) {
  if (!duelMode || !target || !target.chainObj || target.chainIndex !== 0) return;
  duelState = { ...duelState, chainOwner: side, chainOwnerUntil: now + 1500, botChainIndex: 1 };
  if (side === 'player' && duelBotFocus && duelBotFocus.target.chainObj === target.chainObj) {
    window.clearTimeout(duelBotFocus.target.lockTimer);
    duelBotFocus.target.el.classList.remove('bot-locked');
    duelBotFocus.target = null;
    duelBotFocus = null;
  }
}

function renderDuelBotVisual(now, ctx, rect) {
  if (!duelMode || !playing || !duelBotFocus || !duelBotFocus.target || !duelBotFocus.target.el.isConnected) return;
  const focus = duelBotFocus;
  const progress = Math.max(0, Math.min(1, (now - focus.startedAt) / focus.durationMs));
  const eased = progress * progress * (3 - 2 * progress);
  const x = focus.from.x + (focus.to.x - focus.from.x) * eased;
  const y = focus.from.y + (focus.to.y - focus.from.y) * eased;
  duelBotPosition = { x, y };
  ghostReticle.style.left = x + 'px';
  ghostReticle.style.top = y + 'px';
  focus.target.el.style.setProperty('--bot-lock-progress', Math.round(progress * 100) + '%');
  if (ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(focus.to.x, focus.to.y);
    ctx.stroke();
    ctx.restore();
  }
}

function selectNextDuelTarget(now = performance.now()) {
  if (!duelMode || !playing || duelState.winner || duelBotFocus) return;
  const candidates = Array.from(duelTargets).filter((target) => target.el.isConnected && !target.lockTimer);
  const eligible = candidates.filter((target) => {
    if (target.kind === 'decoy') return opponentId === 'easy' && target.botMayMisclick;
    if (target.chainObj) {
      if (duelState.chainOwner === 'player' && now < duelState.chainOwnerUntil) return false;
      const expectedIndex = duelState.botChainIndex;
      return target.chainIndex === expectedIndex;
    }
    return true;
  });
  eligible.sort((a, b) => {
    if (a.chainObj && b.chainObj && a.chainObj === b.chainObj) return a.chainIndex - b.chainIndex;
    return a.bornAt - b.bornAt;
  });
  const target = eligible[0];
  if (!target) return;
  const from = duelBotPosition || { x: arena.clientWidth / 2, y: arena.clientHeight / 2 };
  const to = { x: target.x, y: target.y };
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const durationMs = duelLockDurationMs(duelBotProfile(), distance);
  target.distancePx = Math.round(distance);
  target.lockTimer = window.setTimeout(() => resolveDuelTargetForBot(target), durationMs);
  target.el.classList.add('bot-locked');
  duelBotFocus = { target, from, to, startedAt: now, durationMs };
  ghostReticle.classList.remove('hidden');
  ghostTagEl.textContent = 'BOT';
  startFxLoop();
}

function registerDuelTarget(target) {
  if (!duelMode || !target || !target.el) return;
  target.bornAt = performance.now();
  target.lockTimer = 0;
  target.el.__flicklineDuelTarget = target;
  duelTargets.add(target);
  selectNextDuelTarget(target.bornAt);
}

function releaseDuelTarget(target, scheduleNext = true) {
  if (!target) return;
  if (target.lockTimer) window.clearTimeout(target.lockTimer);
  target.lockTimer = 0;
  target.el.classList.remove('bot-locked');
  duelTargets.delete(target);
  if (duelBotFocus && duelBotFocus.target === target) duelBotFocus = null;
  if (scheduleNext) selectNextDuelTarget();
}

function updateDuelAfterAction() {
  renderDuelHud();
  if (duelMode && duelState.winner) finishDuel(duelState.winner);
}

function resolveDuelTargetForBot(target) {
  if (!playing || !duelMode || duelState.winner || !target.el.isConnected) {
    releaseDuelTarget(target);
    return;
  }
  const now = performance.now();
  const pointsBefore = duelBotRound.score;
  if (target.kind === 'decoy') {
    duelBotRound = applyDecoyHit(duelBotRound);
    duelState = applyDuelFault(duelState, 'bot', 'decoy');
    showPopup(target.x, target.y, 'BOT HIT DECOY · -150', 'decoy');
    sound.play('decoy');
  } else {
    const profile = duelBotProfile();
    if (!duelBotShouldHit(profile, duelBotRound.shots + 1)) {
      duelBotRound = applyMiss(duelBotRound);
      duelState = applyDuelFault(duelState, 'bot', 'miss');
      showPopup(target.x, target.y, 'BOT MISS', 'neutral');
      sound.play('miss');
      releaseDuelTarget(target, false);
      updateDuelAfterAction();
      selectNextDuelTarget(now);
      renderStats();
      return;
    }
    claimDuelChain('bot', target, now);
    if (target.chainObj && target.chainIndex > 0 && duelState.chainOwner !== 'bot' && now >= duelState.chainOwnerUntil) {
      duelState = { ...duelState, chainOwner: 'bot', chainOwnerUntil: now + 1500, botChainIndex: target.chainIndex };
    }
    duelBotRound = applyHit(duelBotRound, { kind: target.kind }, duelBotFocus ? duelBotFocus.durationMs : 700, target.distancePx || 0);
    const completesChain = target.chainObj && target.chainIndex === CHAIN_LENGTH - 1 && duelState.chainOwner === 'bot';
    if (target.chainObj && target.chainIndex > 0) duelState = { ...duelState, botChainIndex: target.chainIndex + 1 };
    if (completesChain) {
      duelBotRound = applyChainClear(duelBotRound);
      duelState = { ...duelState, chainOwner: null, botChainIndex: 0 };
      showPopup(target.x, target.y, 'BOT CHAIN +350', 'gold');
    }
    duelState = applyDuelHit(duelState, 'bot', completesChain ? 'chain' : target.kind);
    const points = Math.max(0, duelBotRound.score - pointsBefore);
    showPopup(target.x, target.y, 'BOT +' + points.toLocaleString() + ' · STOLEN!', 'bot-steal');
    sound.play('hit');
  }
  recentBotSteals.push({ x: target.x, y: target.y, radius: target.radius, at: now });
  recentBotSteals = recentBotSteals.filter((steal) => now - steal.at <= 250);
  if (target.chainObj && target.chainIndex === 0) claimDuelChain('bot', target, now);
  if (target.chainObj && target.chainIndex === CHAIN_LENGTH - 1 && activeChain === target.chainObj) {
    window.clearTimeout(target.chainObj.timerId);
    target.chainObj.nodes.forEach((node) => {
      if (node.el === target.el) return;
      const linkedTarget = node.el && node.el.__flicklineDuelTarget;
      if (linkedTarget) releaseDuelTarget(linkedTarget, false);
      if (node.el && node.el.isConnected) node.el.remove();
    });
    activeChain = null;
  }
  releaseDuelTarget(target, false);
  target.el.remove();
  if (target.chainObj && target.chainIndex === CHAIN_LENGTH - 1) duelState = { ...duelState, chainOwner: null, botChainIndex: 0 };
  updateDuelAfterAction();
  selectNextDuelTarget(now);
  renderStats();
}

function recordDuelPlayerTarget(target, kind) {
  if (!duelMode || !target) return;
  const now = performance.now();
  if (chainTargetBlockedForPlayer(target, now)) {
    showPopup(target.x, target.y, 'BOT CHAIN LOCK', 'neutral');
    return;
  }
  if (target.chainObj && target.chainIndex === 0) claimDuelChain('player', target, now);
  const completesChain = target.chainObj && target.chainIndex === CHAIN_LENGTH - 1 && activeChain && activeChain.nextIndex === CHAIN_LENGTH - 1;
  if (target.chainObj && target.chainIndex > 0) {
    duelState = { ...duelState, chainOwner: 'player', chainOwnerUntil: now + 1500, botChainIndex: target.chainIndex + 1 };
  }
  duelState = applyDuelHit(duelState, 'player', completesChain ? 'chain' : kind, isOverdrive(round));
  releaseDuelTarget(target, false);
  if (target.chainObj && target.chainIndex === CHAIN_LENGTH - 1) duelState = { ...duelState, chainOwner: null, botChainIndex: 0 };
  updateDuelAfterAction();
  selectNextDuelTarget(now);
}

function findClearTargetPosition(rect, targetSize, margin, avoidPos = null, minGap = 0, centerWeighted = false) {
  const active = activeTargetPositions();
  const radius = targetSize / 2;
  const minX = Math.min(margin, rect.width / 2);
  const maxX = Math.max(minX, rect.width - margin);
  const minY = Math.min(Math.max(margin, 92), rect.height / 2);
  const maxY = Math.max(minY, rect.height - margin);
  for (let attempt = 0; attempt < 32; attempt += 1) {
    const spanX = Math.max(80, rect.width * 0.44);
    const spanY = Math.max(60, rect.height * 0.44);
    const candidate = {
      x: centerWeighted
        ? Math.max(minX, Math.min(maxX, rect.width / 2 + (Math.random() - 0.5) * spanX))
        : minX + Math.random() * Math.max(0, maxX - minX),
      y: centerWeighted
        ? Math.max(minY, Math.min(maxY, rect.height / 2 + (Math.random() - 0.5) * spanY))
        : minY + Math.random() * Math.max(0, maxY - minY),
    };
    if (avoidPos && !spawnFarEnough(avoidPos, candidate, minGap)) continue;
    if (targetPositionIsClear(candidate, radius, active, 28)) return candidate;
  }
  return null;
}

function spawnFlickChain(ramp) {
  const rect = arena.getBoundingClientRect();
  const points = createChainPoints(rect.width, rect.height, 96, CHAIN_LENGTH);
  const lifetimeMs = Math.round(ramp.lifetimeMs * 2.15);
  const targetSize = effectiveTargetSizePx(ramp.sizePx, isTouchDevice);
  const active = activeTargetPositions();
  const planned = [];
  for (const point of points) {
    if (!targetPositionIsClear(point, targetSize / 2, active.concat(planned), 28)) return false;
    planned.push({ x: point.x, y: point.y, radius: targetSize / 2 });
  }
  const bornAt = performance.now();
  const chainObj = { nodes: [], nextIndex: 0, timerId: 0 };

  points.forEach((pt, idx) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'target chain ' + (idx === 0 ? 'next-node' : 'locked');
    el.textContent = String(idx + 1);
    el.style.left = pt.x + 'px';
    el.style.top = pt.y + 'px';
    el.style.width = targetSize + 'px';
    el.style.height = targetSize + 'px';
    const chainRing = document.createElement('span');
    chainRing.className = 'target-ring';
    chainRing.style.setProperty('--life-ms', lifetimeMs + 'ms');
    el.appendChild(chainRing);
    el.setAttribute('aria-label', 'Flick chain target ' + (idx + 1));

    el.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
      if (!playing || duelState.winner || activeChain !== chainObj) return;
      markPlayerActivity();
      const duelTarget = el.__flicklineDuelTarget;
      if (chainTargetBlockedForPlayer(duelTarget, performance.now())) {
        showPopup(pt.x, pt.y, 'BOT CHAIN LOCK', 'neutral');
        return;
      }
      if (idx !== chainObj.nextIndex) return;
      const reactionMs = Math.round(performance.now() - bornAt);
      const pos = { x: pt.x, y: pt.y };
      const prevHit = lastHit;
      const flickPx = prevHit ? flickDistance(prevHit, pos) : 0;
      const arenaRect = arena.getBoundingClientRect();
      const normPos = {
        nx: Math.max(0, Math.min(1, pt.x / Math.max(1, arenaRect.width))),
        ny: Math.max(0, Math.min(1, pt.y / Math.max(1, arenaRect.height))),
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
      roundShots.push({ ...normPos, kind: 'chain' });
      const shieldsBefore = round.shieldsEarned;
      const gained = pointsForHit({ kind: 'normal' }, round.combo + 1, reactionMs);
      round = applyHit(round, { kind: 'normal' }, reactionMs, flickPx);
      if (duelMode) recordDuelPlayerTarget(duelTarget, 'normal');
      recordReplayAction('hit', normPos.nx, normPos.ny, 'chain', gained);
      roundHitTimesMs.push(Math.max(0, performance.now() - roundStartMs));
      addHitFx(prevHit, pos, false, true);
      showPopup(pt.x, pt.y, '+' + gained + ' · ' + reactionMs + 'ms', 'chain');
      el.remove();
      chainObj.nextIndex += 1;

      if (chainObj.nextIndex < chainObj.nodes.length) {
        const nextNode = chainObj.nodes[chainObj.nextIndex];
        if (nextNode && nextNode.el) {
          nextNode.el.classList.remove('locked');
          nextNode.el.classList.add('next-node');
        }
        sound.play('chainNode', 1 + idx * 0.16);
      } else {
        window.clearTimeout(chainObj.timerId);
        activeChain = null;
        const bonus = isOverdrive(round) ? Math.round(CHAIN_BONUS * OVERDRIVE_MULT) : CHAIN_BONUS;
        round = applyChainClear(round);
        showPopup(pt.x, Math.max(28, pt.y - 30), 'CHAIN CLEAR +' + bonus, 'chain');
        recordReplayAction('bonus', normPos.nx, normPos.ny, 'chain', bonus);
        sound.play('chainClear');
      }
      if (round.shieldsEarned > shieldsBefore) {
        showPopup(pt.x, Math.max(24, pt.y - 54), 'Shield +1', 'shield');
        sound.play('shieldEarn');
      }
      checkOverdriveTransition(pt.x, pt.y);
      recordPlayerGhostEvent(normPos, 'chain');
      renderStats();
    });

    layer.appendChild(el);
    chainObj.nodes.push({ x: pt.x, y: pt.y, el });
    registerDuelTarget({ el, x: pt.x, y: pt.y, radius: targetSize / 2, kind: 'chain', chainObj, chainIndex: idx });
    recordReplaySpawn(pt.x / Math.max(1, rect.width), pt.y / Math.max(1, rect.height), 'chain', targetSize / 2, lifetimeMs, idx + 1);
  });

  chainObj.timerId = window.setTimeout(() => {
    if (activeChain === chainObj) {
      clearActiveChain();
      round = applyExpiry(round);
      wasOverdrive = isOverdrive(round);
      renderStats();
    }
  }, lifetimeMs);

  activeChain = chainObj;
  startFxLoop();
  return true;
}

function spawnDecoyTarget(ramp, avoidPos) {
  const rect = arena.getBoundingClientRect();
  const decoySize = Math.round(effectiveTargetSizePx(ramp.sizePx, isTouchDevice) * 0.92);
  const position = findClearTargetPosition(rect, decoySize, 52, avoidPos, 115);
  if (!position) return false;
  const { x: dx, y: dy } = position;
  const decoy = document.createElement('button');
  decoy.type = 'button';
  decoy.className = 'target decoy';
  decoy.innerHTML = '<span>✕</span>';
  decoy.style.left = dx + 'px';
  decoy.style.top = dy + 'px';
  decoy.style.width = decoySize + 'px';
  decoy.style.height = decoySize + 'px';
  const decoyLife = Math.round(ramp.lifetimeMs * 1.05);
  decoy.style.animationDuration = decoyLife + 'ms';
  decoy.setAttribute('aria-label', 'Decoy hazard target - do not click');
  decoy.addEventListener('pointerdown', (event) => {
    event.stopPropagation();
    if (!playing || duelState.winner) return;
    markPlayerActivity();
    const arenaRect = arena.getBoundingClientRect();
    roundShots.push({
      nx: Math.max(0, Math.min(1, dx / Math.max(1, arenaRect.width))),
      ny: Math.max(0, Math.min(1, dy / Math.max(1, arenaRect.height))),
      kind: 'miss',
    });
    round = applyDecoyHit(round);
    recordReplayAction('decoy', Math.max(0, Math.min(1, dx / Math.max(1, arenaRect.width))), Math.max(0, Math.min(1, dy / Math.max(1, arenaRect.height))), 'decoy', 0);
    if (duelMode) {
      duelState = applyDuelFault(duelState, 'player', 'decoy');
      releaseDuelTarget(decoy.__flicklineDuelTarget, false);
      updateDuelAfterAction();
    }
    wasOverdrive = isOverdrive(round);
    addMissFx(dx, dy, false);
    showPopup(dx, dy, 'DECOY -' + DECOY_PENALTY, 'decoy');
    sound.play('decoy');
    arena.classList.remove('miss-flash');
    void arena.offsetWidth;
    arena.classList.add('miss-flash');
    renderStats();
    decoy.remove();
  });
  layer.appendChild(decoy);
  registerDuelTarget({ el: decoy, x: dx, y: dy, radius: decoySize / 2, kind: 'decoy', botMayMisclick: opponentId === 'easy' && spawnCount % 6 === 0 });
  recordReplaySpawn(dx / Math.max(1, rect.width), dy / Math.max(1, rect.height), 'decoy', decoySize / 2, decoyLife);
  window.setTimeout(() => {
    if (decoy.isConnected) {
      if (decoy.__flicklineDuelTarget) releaseDuelTarget(decoy.__flicklineDuelTarget);
      decoy.remove();
    }
  }, decoyLife);
  return true;
}

function spawnTarget() {
  if (!playing || duelState.winner) return;
  const elapsed = elapsedSeconds();
  const ramp = rampForElapsed(elapsed, currentMode);
  const activeCount = layer.querySelectorAll('.target').length;
  const chainDue = !activeChain && (chainPending || chainSpawnWindow(spawnCount + 1, elapsed, currentMode));
  if (chainDue) {
    chainPending = true;
    if (activeCount === 0 && spawnFlickChain(ramp)) {
      spawnCount += 1;
      chainPending = false;
      spawnId = window.setTimeout(spawnTarget, Math.round(ramp.spawnMs * 1.9));
      return;
    }
    spawnId = window.setTimeout(spawnTarget, Math.min(120, ramp.spawnMs));
    return;
  }
  const maxTargets = ramp.maxTargets || 3;
  if (activeCount >= maxTargets) {
    spawnId = window.setTimeout(spawnTarget, Math.min(120, ramp.spawnMs));
    return;
  }
  const rect = arena.getBoundingClientRect();
  const warmup = isWarmupTargetForMode(spawnCount + 1, elapsed, currentMode);
  const targetSize = warmup
    ? effectiveTargetSizePx(Math.max(64, ramp.sizePx), isTouchDevice)
    : effectiveTargetSizePx(ramp.sizePx, isTouchDevice);
  const margin = Math.max(48, Math.round(targetSize * 0.9));
  const minGap = Math.max(MIN_SPAWN_GAP_PX, Math.round(targetSize * 1.25));
  const position = findClearTargetPosition(rect, targetSize, margin, lastSpawnPos, minGap, warmup);
  if (!position) {
    spawnId = window.setTimeout(spawnTarget, Math.min(120, ramp.spawnMs));
    return;
  }
  spawnCount += 1;
  const { x, y } = position;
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
    if (duelMode) recordDuelPlayerTarget(el.__flicklineDuelTarget, isGold ? 'gold' : 'normal');
    recordReplayAction('hit', normPos.nx, normPos.ny, isGold ? 'gold' : 'hit', gained);
    roundHitTimesMs.push(Math.max(0, performance.now() - roundStartMs));
    const isMilestone = isStreakMilestone(round.combo);
    addHitFx(prevHit, pos, isGold, false, isMilestone);
    showPopup(x, y, (isGold ? '★ ' : '') + '+' + gained + ' · ' + reactionMs + 'ms', isGold ? 'gold' : '');
    const nowHitMs = performance.now();
    const msSincePrevHit = lastHitSoundAt > 0 ? (nowHitMs - lastHitSoundAt) : 0;
    lastHitSoundAt = nowHitMs;
    if (round.shieldsEarned > shieldsBefore) {
      showPopup(x, Math.max(24, y - 28), 'Shield +1', 'shield');
      sound.play('shieldEarn');
    } else if (isMilestone) {
      showPopup(x, Math.max(24, y - 28), round.combo + '× STREAK!', 'gold');
      sound.play('milestone');
    } else {
      const jitter = (Math.random() - 0.5) * 0.08;
      const pitch = isGold ? 1 : comboPitchMultiplier(round.combo, msSincePrevHit, jitter);
      sound.play(isGold ? 'gold' : 'hit', pitch);
    }
    checkOverdriveTransition(x, y);
    recordPlayerGhostEvent(normPos, isGold ? 'gold' : 'hit');
    renderStats();
    el.remove();
  });
  layer.appendChild(el);
  registerDuelTarget({ el, x, y, radius: targetSize / 2, kind: isGoldTarget ? 'gold' : 'normal' });
  recordReplaySpawn(x / Math.max(1, rect.width), y / Math.max(1, rect.height), isGoldTarget ? 'gold' : 'normal', targetSize / 2, ramp.lifetimeMs);
  if (spawnCount >= 4 && layer.querySelectorAll('.target').length < maxTargets && Math.random() < decoyChanceFor(currentMode, elapsed)) {
    spawnDecoyTarget(ramp, { x, y });
  }
  if (!warmup) {
    window.setTimeout(() => {
      // A target that fades unclicked breaks the combo. No score penalty,
      // no shield use, no shot counted. Skip it when the target was hit,
      // since a hit already removed the element.
      if (el.isConnected) {
        if (el.__flicklineDuelTarget) releaseDuelTarget(el.__flicklineDuelTarget);
        round = applyExpiry(round);
        wasOverdrive = isOverdrive(round);
        renderStats();
      }
      el.remove();
    }, ramp.lifetimeMs);
  }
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
  }, 1400);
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
  window.clearInterval(shotMapReplayTimer);
  clearActiveChain();
  duelTargets.forEach((target) => releaseDuelTarget(target, false));
  duelTargets.clear();
  duelBotFocus = null;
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
  const resultMode = recordModeId();
  const rank = rankForScore(round.score, resultMode);
  const tierInfo = tierInfoForScore(round.score, resultMode);
  const tier = tierInfo.name;
  const pct = percentileForScore(round.score, resultMode);
  const avgFlick = averageFlickPx(round);
  const velocity = flickVelocityPxPerSec(avgFlick, avg);
  const playstyle = classifyPlaystyle(round);
  const mode = modeConfig(resultMode);
  const benchmark = compareFlickToBenchmarks(medianMs, PRO_DATA.benchmarks);
  const tempo = evaluateTempoCadence(
    roundHitTimesMs,
    mode.seconds,
    (PRO_DATA.tempo && PRO_DATA.tempo.arcadePulseMs) || 1650,
  );

  const benchHeadlineEl = document.getElementById('benchHeadline');
  const benchTempoEl = document.getElementById('benchTempoLine');
  const benchDetailEl = document.getElementById('benchDetail');
  if (benchHeadlineEl) benchHeadlineEl.textContent = benchmark.headline;
  const nSeries = PRO_DATA.provenance && PRO_DATA.provenance.n && PRO_DATA.provenance.n.series;
  const isGridTempo = PRO_DATA.sourceStatus === 'grid-extracted' && Number(nSeries) > 0;
  if (benchTempoEl) {
    const tempoSrc = isGridTempo ? `GRID kill cadence · n=${nSeries} series` : 'Flickline simulation';
    benchTempoEl.textContent = `${isGridTempo ? 'GRID tempo' : 'Synthetic pace'}: matched ${tempo.matchedSeconds}s of ${tempo.totalSeconds}s (${tempo.hitsOnCadence}/${tempo.totalHits} hits on cadence) · ${tempoSrc}`;
  }
  if (benchDetailEl) benchDetailEl.textContent = `${benchmark.detailLine} · ${benchmark.credit}`;

  // Track local Personal Best delta (stored only on this booth).
  let prevPb = 0;
  try {
    const pbs = JSON.parse(localStorage.getItem(PB_KEY) || '{}');
    prevPb = Number(pbs[resultMode]) || 0;
    if (round.score > prevPb) {
      pbs[resultMode] = round.score;
      localStorage.setItem(PB_KEY, JSON.stringify(pbs));
    }
  } catch {
    prevPb = 0;
  }
  const pbDelta = prevPb > 0 && round.score > prevPb ? (round.score - prevPb) : 0;

  const rankBadge = document.getElementById('endRankBadge');
  if (rankBadge) {
    rankBadge.textContent = rank;
    rankBadge.className = 'rank-badge rank-' + rank;
  }
  const duelOutcome = duelMode ? (duelState.winner === 'player' ? 'K.O.! VICTORY' : (duelState.winner === 'bot' ? 'K.O.! DEFEATED' : 'TIME · DRAW')) : '';
  document.getElementById('endTitle').textContent = duelMode ? duelOutcome : (tier + ' · Rank ' + rank);
  document.getElementById('endLine').textContent = duelMode
    ? ('YOU ' + round.score.toLocaleString() + ' PTS · BOT ' + duelBotRound.score.toLocaleString() + ' PTS · YOU ' + duelState.playerHp + ' HP / BOT ' + duelState.botHp + ' HP')
    : ('Score ' + round.score.toLocaleString() + ' · Faster than ' + pct + '% of fans · Best streak ' + round.bestCombo + (pbDelta > 0 ? (' · NEW PB +' + pbDelta.toLocaleString()) : ''));
  document.getElementById('endDetail').textContent = round.hits + ' hits - ' + acc + '% accuracy - avg ' + avg + ' ms (best ' + bestMs + ' ms)' + (round.decoysHit ? ' - ' + round.decoysHit + ' decoys hit' : '');
  document.getElementById('endFlick').textContent = 'Average flick ' + avgFlick + 'px - Longest flick ' + round.longestFlickPx + 'px' + (velocity ? ' (' + velocity + ' px/s)' : '') + ' - Shields used ' + round.shieldsUsed;

  // Live Ghost Duel verdict + crowning a new Booth Champion Ghost.
  crownedNewGhost = false;
  let ghostVerdictText = '';
  let ghostWon = false;
  if (!duelMode && ghostEnabled && activeGhost) {
    const elapsedMs = Math.max(0, performance.now() - roundStartMs);
    const finalGhostScore = ghostStateAt(activeGhost, elapsedMs).score;
    const finalDelta = paceDelta(round.score, finalGhostScore);
    const canSetBoothGhost = opponentId === 'line' && shouldReplaceGhost(activeGhost, round.score) && playerGhostEvents.length > 0;
    if (canSetBoothGhost) {
      crownedNewGhost = true;
      ghostWon = true;
      ghostVerdictText = 'DETHRONED ' + activeGhost.name + ' BY +' + Math.abs(finalDelta.delta) + '! YOU ARE THE NEW BOOTH GHOST!';
      saveGhostForMode(currentMode, {
        name: 'YOU',
        label: 'Booth Champ',
        mode: currentMode,
        score: round.score,
        isPro: false,
        events: playerGhostEvents.slice(0, 260),
      });
      updatePlayStyleLabel();
    } else if (finalDelta.delta === 0) {
      ghostVerdictText = 'DEAD HEAT WITH ' + activeGhost.name + ' (' + finalGhostScore.toLocaleString() + ' PTS)!';
    } else if (finalDelta.delta > 0) {
      ghostWon = true;
      ghostVerdictText = 'YOU WIN THE RACE · ' + round.score.toLocaleString() + ' TO ' + finalGhostScore.toLocaleString();
    } else {
      ghostVerdictText = activeGhost.name + ' WINS · ' + finalGhostScore.toLocaleString() + ' TO ' + round.score.toLocaleString();
    }
    if (ghostVerdictEl) {
      ghostVerdictEl.textContent = ghostVerdictText;
      ghostVerdictEl.classList.remove('hidden');
      ghostVerdictEl.classList.toggle('won', ghostWon);
      ghostVerdictEl.classList.add('race-result');
    }
  } else if (ghostVerdictEl) {
    ghostVerdictEl.classList.add('hidden');
    ghostVerdictEl.classList.remove('race-result', 'won');
  }
  if (duelMode && ghostVerdictEl) {
    ghostVerdictText = duelOutcome + ' · ' + (duelState.winner === 'player' ? 'BOT HP DEPLETED' : (duelState.winner === 'bot' ? 'YOUR HP DEPLETED' : 'HIGHER HP WINS AT 0:00'));
    ghostVerdictEl.textContent = ghostVerdictText;
    ghostVerdictEl.classList.remove('hidden');
    ghostVerdictEl.classList.toggle('won', duelState.winner === 'player');
  }

  const scoutBadge = document.getElementById('scoutBadge');
  const scoutTitle = document.getElementById('scoutTitle');
  const scoutSummary = document.getElementById('scoutSummary');
  const scoutTip = document.getElementById('scoutTip');
  if (scoutBadge) scoutBadge.textContent = playstyle.badge;
  if (scoutTitle) scoutTitle.textContent = playstyle.title;
  if (scoutSummary) scoutSummary.textContent = playstyle.summary;
  if (scoutTip) scoutTip.textContent = 'Coach tip: ' + playstyle.tip;
  renderShotMap();

  const guestCode = nextGuestCode();
  lastRoundCardData = {
    name: guestCode,
    rank,
    tier,
    tierInfo,
    pbDelta,
    percentile: pct,
    mode: resultMode,
    modeLabel: mode.label,
    score: round.score,
    hits: round.hits,
    accuracy: acc,
    avgMs: avg,
    medianMs,
    bestMs,
    benchmark,
    tempo: { ...tempo, isGridDerived: isGridTempo, seriesCount: Number(nSeries) || 0 },
    bestCombo: round.bestCombo,
    avgFlick,
    longestFlickPx: round.longestFlickPx,
    velocity,
    chainsCleared: round.chainsCleared || 0,
    playstyle,
    ghostVerdict: ghostVerdictText,
    ghostWon,
    shots: roundShots.slice(),
    longestFlickSegment,
    replay: roundReplay.slice(),
    durationMs: Math.min(mode.seconds * 1000, Math.max(0, Math.round(performance.now() - roundStartMs))),
  };
  renderEndQr(lastRoundCardData);

  const bestBefore = topScores(readBoard(), 10);
  const isNewBest = round.score > 0 && (bestBefore.length === 0 || round.score > bestBefore[0].score);
  document.getElementById('endBest').textContent = isNewBest
    ? (duelMode ? 'NEW #1 VS DUEL!' : (currentMode === 'easy' ? 'NEW #1 EASY TODAY!' : "NEW #1 TODAY'S BEST!"))
    : ((duelMode ? "Today's VS Duel best: " : (currentMode === 'easy' ? "Today's Easy best: " : "Today's best: ")) + (bestBefore.length ? bestBefore[0].score.toLocaleString() + ' pts' : 'none yet'));
  document.getElementById('endNext').textContent = tierInfo.isMax
    ? 'APEX FLICK - Max tier unlocked!'
    : (tierInfo.pointsToNext.toLocaleString() + ' pts to ' + tierInfo.nextName);
  pickedInitials = '';
  if (initialsSavedEl) initialsSavedEl.textContent = '';
  renderInitials();
  endScreen.classList.remove('hidden');
  renderStats();
  const entries = readBoard();
  const boardAt = new Date().toISOString();
  lastBoardAt = boardAt;
  entries.push({ name: guestCode, score: round.score, accuracy: acc, avgMs: avg, flickPx: avgFlick, longestPx: round.longestFlickPx, mode: resultMode, at: boardAt });
  saveBoard(entries);
  renderBoard();
  renderEndBoard();
  const logEntry = { score: round.score, rank, accuracy: acc, avgMs: avg, flickPx: avgFlick, longestPx: round.longestFlickPx, bestCombo: round.bestCombo, mode: resultMode, ...(duelMode ? { playerHp: duelState.playerHp, botHp: duelState.botHp, botScore: duelBotRound.score, duelWinner: duelState.winner } : {}), at: boardAt };
  saveRounds(appendRoundLog(readRounds(), logEntry));
  renderRounds();
  sound.stopMusic();
  if (crosshair) crosshair.classList.add('hidden');
  arena.classList.remove('custom-cursor');
  if (stage3d) stage3d.setState({ playing: false, phase: 1, overdrive: false, combo: 0 });
  sound.play(crownedNewGhost ? 'dethrone' : (rank === 'S' ? 'rank' : 'end'));
  broadcastLiveState({
    status: 'end',
    mode: resultMode,
    score: round.score,
    rank,
    tier,
    combo: round.bestCombo,
    timeLeft: 0,
    newEntryAt: boardAt,
    newLeaderAt: isNewBest ? boardAt : '',
    qrUrl: lastRoundCardData.qrUrl || '',
    ghostName: duelMode ? 'BOT' : (activeGhost ? (activeGhost.isPro ? 'PACE GHOST' : activeGhost.name) : ''),
    ghostScore: duelMode ? duelBotRound.score : (activeGhost ? ghostStateAt(activeGhost, performance.now() - roundStartMs).score : null),
    paceDelta: duelMode ? round.score - duelBotRound.score : (activeGhost ? round.score - ghostStateAt(activeGhost, performance.now() - roundStartMs).score : null),
    playerHp: duelMode ? duelState.playerHp : null,
    botHp: duelMode ? duelState.botHp : null,
    duelWinner: duelMode ? duelState.winner : null,
    botDifficulty: duelMode ? duelBotProfile().label : null,
  }, true);
  scheduleAutoReset(operatorResetMs);
}

function startRound() {
  if (playing) return;
  sound.resume();
  stopAttract();
  // A fast player can hit Play again while a walk-away reset is pending.
  // Kill that pending reset, or it fires mid round and drops
  // the start screen over the live arena, swallowing every click.
  window.clearTimeout(resetId);
  window.clearInterval(resetTickId);
  window.clearInterval(shotMapReplayTimer);
  window.clearTimeout(duelFinisherTimer);
  clearActiveChain();
  clearFx();
  const mode = modeConfig(duelMode ? 'vs' : currentMode);
  round = newRound();
  duelState = createDuelState();
  duelBotRound = newRound();
  duelTargets.clear();
  duelBotFocus = null;
  duelBotPosition = null;
  recentBotSteals = [];
  duelFinisherTimer = 0;
  if (duelFinisher) duelFinisher.classList.add('hidden');
  arena.classList.remove('ko-finisher');
  round.endsAtMs = mode.seconds * 1000;
  playing = true;
  spawnCount = 0;
  chainPending = false;
  activeChain = null;
  wasOverdrive = false;
  crownedNewGhost = false;
  playerGhostEvents = [];
  lastGhostEventIndex = -1;
  lastGhostPos = null;
  activeGhost = !duelMode && ghostEnabled ? getGhostForMode(currentMode) : null;
  if (ghostReticle && ghostTagEl) {
    if (activeGhost) {
      ghostTagEl.textContent = activeGhost.name;
      ghostReticle.classList.remove('hidden');
    } else {
      ghostReticle.classList.add('hidden');
    }
  }
  if (ghostPaceEl) {
    if (activeGhost) {
      ghostPaceEl.textContent = 'VS ' + activeGhost.name + ': TIED';
      ghostPaceEl.className = 'arena-pill ghost-pace';
    } else {
      ghostPaceEl.classList.add('hidden');
    }
  }
  renderDuelHud();
  if (ghostScoreEl) ghostScoreEl.textContent = '0';
  lastHit = null;
  lastSpawnPos = null;
  lastHitSoundAt = 0;
  final15Shown = false;
  shakeTrauma = 0;
  applyPlayfieldShake(0, 0);
  roundShots = [];
  roundHitTimesMs = [];
  roundReplay = [];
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
  lastPlayerInputAt = roundStartMs;
  lastActivityPointer = null;
  if (walkAwayBanner) walkAwayBanner.classList.add('hidden');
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
    const elapsedMs = performance.now() - roundStartMs;
    const elapsed = elapsedMs / 1000;
    const leftFloat = Math.max(0, mode.seconds - elapsed);
    const left = Math.max(0, mode.seconds - Math.floor(elapsed));
    timeEl.textContent = String(left);
    if (activeGhost && ghostPaceEl) {
      const gs = ghostStateAt(activeGhost, elapsedMs);
      const pd = paceDelta(round.score, gs.score);
      ghostPaceEl.textContent = 'VS ' + activeGhost.name + ': ' + pd.label;
      ghostPaceEl.className = 'arena-pill ghost-pace' + (pd.status === 'ahead' ? ' ahead' : (pd.status === 'behind' ? ' behind' : ''));
      if (ghostScoreEl) ghostScoreEl.textContent = gs.score.toLocaleString();
      if (ghostScoreLabelEl) ghostScoreLabelEl.textContent = activeGhost.name;
      if (reducedMotion && ghostReticle && gs.active) {
        const rect = arena.getBoundingClientRect();
        ghostReticle.style.left = (gs.nx * rect.width) + 'px';
        ghostReticle.style.top = (gs.ny * rect.height) + 'px';
      }
    }
    if (duelMode && ghostPaceEl) {
      const gap = round.score - duelBotRound.score;
      ghostPaceEl.textContent = gap >= 0 ? ('VS BOT · +' + gap.toLocaleString() + ' PTS') : ('VS BOT · ' + gap.toLocaleString() + ' PTS');
      ghostPaceEl.className = 'arena-pill ghost-pace' + (gap > 0 ? ' ahead' : (gap < 0 ? ' behind' : ''));
      renderDuelHud();
    }
    if (timerFill) {
      const pct = Math.max(0, Math.min(100, (leftFloat / mode.seconds) * 100));
      timerFill.style.width = pct + '%';
      timerFill.classList.toggle('warn', left <= 15 && left > 8);
      timerFill.classList.toggle('urgent', left <= 8);
    }
    if (timeStat) timeStat.classList.toggle('urgent', left <= 8);
    if (left < lastSecondLeft && left > 0 && left <= 5) {
      sound.play('tick');
    }
    if (!final15Shown && currentMode === 'classic' && left === 15) {
      final15Shown = true;
      if (phaseBanner) {
        phaseBanner.textContent = 'FINAL 15 - GOLD RUSH!';
        phaseBanner.classList.remove('hidden');
        window.setTimeout(() => phaseBanner.classList.add('hidden'), 1800);
      }
    }
    lastSecondLeft = left;
    const phaseNow = rampForElapsed(elapsed, currentMode).phase;
    if (phaseNow !== currentPhase) {
      currentPhase = phaseNow;
      renderStats();
      showPhaseBanner(phaseNow);
      sound.play('phase');
    }
    // Mid-round walk-away protection: 10s idle -> 5s warning -> abandon at 15s (discard score).
    const idleMs = performance.now() - lastPlayerInputAt;
    const wa = walkAwayState(idleMs);
    if (wa.status === 'abandon') {
      instantResetToAttract();
      return;
    }
    if (walkAwayBanner) {
      if (wa.status === 'warn') {
        walkAwayBanner.classList.remove('hidden');
        if (walkAwayText) {
          walkAwayText.textContent = 'Abandoning round in ' + wa.secondsLeft + 's - tap anywhere to keep playing.';
        }
      } else {
        walkAwayBanner.classList.add('hidden');
      }
    }
    const ghostScoreNow = duelMode ? duelBotRound.score : (activeGhost ? ghostStateAt(activeGhost, elapsedMs).score : 0);
    const liveTier = tierInfoForScore(round.score, recordModeId());
    broadcastLiveState({
      status: 'playing',
      mode: recordModeId(),
      score: round.score,
      timeLeft: left,
      duration: mode.seconds,
      combo: round.combo,
      overdrive: isOverdrive(round),
      tier: liveTier.name,
      paceDelta: duelMode || activeGhost ? (round.score - ghostScoreNow) : null,
      ghostScore: duelMode || activeGhost ? ghostScoreNow : null,
      ghostName: duelMode ? 'BOT' : (activeGhost ? (activeGhost.isPro ? 'PACE GHOST' : activeGhost.name) : ''),
      playerHp: duelMode ? duelState.playerHp : null,
      botHp: duelMode ? duelState.botHp : null,
      botDifficulty: duelMode ? duelBotProfile().label : null,
    });
    if (!duelMode && activeGhost && (round.score >= duelTargetScore(currentMode) || ghostScoreNow >= duelTargetScore(currentMode))) {
      endRound();
      return;
    }
    if (left <= 0) {
      if (duelMode) finishDuel(duelWinnerAtTime(duelState));
      else endRound();
    }
  }, 100);
}

const customizePanel = document.getElementById('customizePanel');
if (customizePanel) {
  customizePanel.addEventListener('toggle', () => {
    document.body.classList.toggle('customizing', customizePanel.open);
  });
}

arena.addEventListener('pointerdown', (event) => {
  if (!playing) return;
  markPlayerActivity(performance.now(), event);
}, true);

arena.addEventListener('pointerdown', (event) => {
  // Don't hijack clicks on start-screen controls (mode switcher / ghost toggle / customize panel).
  if (event.target && event.target.closest && event.target.closest('.start-controls, #customizePanel')) return;
  // A round starts only on an explicit start control (TAP TO PLAY, the
  // attract CTA, or Space). Taps elsewhere on the arena during attract
  // do nothing, so customizing never starts a round by accident.
  if (!playing) return;
  if (event.target !== arena && event.target !== layer) return;
  const rect = arena.getBoundingClientRect();
  const mx = event.clientX - rect.left;
  const my = event.clientY - rect.top;
  const clickAt = performance.now();
  if (duelMode && isTooLateForSteal({ x: mx, y: my }, recentBotSteals, clickAt, 200)) {
    showPopup(mx, my, 'TOO LATE · 0 PTS', 'neutral');
    return;
  }
  roundShots.push({
    nx: Math.max(0, Math.min(1, mx / Math.max(1, rect.width))),
    ny: Math.max(0, Math.min(1, my / Math.max(1, rect.height))),
    kind: 'miss',
  });
  const usedBefore = round.shieldsUsed;
  round = applyMiss(round);
  recordReplayAction('miss', Math.max(0, Math.min(1, mx / Math.max(1, rect.width))), Math.max(0, Math.min(1, my / Math.max(1, rect.height))), 'miss', 0);
  if (duelMode && round.shieldsUsed === usedBefore) {
    duelState = applyDuelFault(duelState, 'player', 'miss');
    updateDuelAfterAction();
  }
  wasOverdrive = isOverdrive(round);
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

if (modeSwitch) {
  modeSwitch.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      if (playing || duelMode) return;
      const nextMode = modeConfig(btn.dataset.mode).id;
      currentMode = nextMode;
      const cfg = modeConfig(currentMode);
      modeSwitch.querySelectorAll('.mode-btn').forEach((b) => {
        const active = b.dataset.mode === currentMode;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      if (startHeading) {
        startHeading.textContent = 'HIT TARGETS. FOLLOW 1→2→3.';
      }
      if (startBtn) {
        startBtn.textContent = 'TAP TO PLAY - ' + cfg.seconds + ' SECONDS';
      }
      syncModeControls();
      updateAttractLine();
      if (!playing) {
        timeEl.textContent = String(cfg.seconds);
        currentPhase = rampForElapsed(0, currentMode).phase;
        renderStats();
        renderBoard();
      }
      updatePlayStyleLabel();
      renderBoard();
      renderRounds();
      broadcastLiveState({ status: 'attract', mode: recordModeId(), score: attractScore, combo: attractCombo, timeLeft: cfg.seconds }, true);
    });
  });
}

if (opponentSelect) {
  opponentSelect.value = opponentId;
  opponentSelect.addEventListener('change', (event) => {
    if (playing) return;
    opponentId = ['line', 'casual', 'easy', 'medium', 'pro'].includes(event.target.value) ? event.target.value : 'casual';
    localStorage.setItem(OPPONENT_KEY, opponentId);
    syncModeControls();
    updatePlayStyleLabel();
    broadcastLiveState({ status: 'attract', mode: currentMode, score: attractScore, combo: attractCombo, timeLeft: modeConfig(currentMode).seconds }, true);
  });
}

if (playStyleSwitch) {
  playStyleSwitch.querySelectorAll('.style-btn').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      setPlayStyle(btn.dataset.style);
    });
  });
}

arena.addEventListener('pointermove', (event) => {
  const rect = arena.getBoundingClientRect();
  const mx = event.clientX - rect.left;
  const my = event.clientY - rect.top;
  pointerPos = { x: mx, y: my };
  if (playing) {
    const nextActivityPointer = { x: event.clientX, y: event.clientY };
    if (!lastActivityPointer) lastActivityPointer = nextActivityPointer;
    else if (hasMeaningfulPointerMovement(lastActivityPointer, nextActivityPointer)) markPlayerActivity(performance.now(), event);
  }
  if (stage3d && rect.width > 0 && rect.height > 0) {
    stage3d.setPointer(mx / rect.width, my / rect.height);
  }
  if (crosshair && playing && event.pointerType !== 'touch') {
    crosshair.classList.remove('hidden');
    crosshair.style.left = mx + 'px';
    crosshair.style.top = my + 'px';
  }
});

arena.addEventListener('pointerleave', () => {
  if (stage3d) stage3d.setPointer(0.5, 0.5);
  if (crosshair) crosshair.classList.add('hidden');
});

if (cardBtn) {
  cardBtn.addEventListener('click', async () => {
    if (!lastRoundCardData) return;
    await shareOrDownloadScoutCard(lastRoundCardData);
    scheduleAutoReset(operatorResetMs);
  });
}

if (videoBtn) {
  videoBtn.addEventListener('click', async () => {
    if (!lastRoundCardData || videoBtn.disabled) return;
    videoBtn.disabled = true;
    const origLabel = videoBtn.textContent;
    videoBtn.textContent = 'Rendering 0%...';
    window.clearTimeout(resetId);
    window.clearInterval(resetTickId);
    if (resetHint) resetHint.textContent = 'Rendering full round clip - auto-reset paused.';
    if (resetBarFill) resetBarFill.style.width = '100%';
    const result = await exportHighlightVideo(lastRoundCardData, (pct) => {
      videoBtn.textContent = 'Rendering ' + pct + '%...';
    });
    videoBtn.textContent = result && result.ok ? 'Full Round Clip Saved!' : 'Video export unsupported';
    scheduleAutoReset(12000);
    window.setTimeout(() => {
      videoBtn.textContent = origLabel;
      videoBtn.disabled = false;
    }, 2400);
  });
}

if (replayMapBtn) {
  replayMapBtn.addEventListener('click', () => {
    replayShotMap();
  });
}

// Any touch on the end screen means the player is still using it, so the
// walk-away reset waits instead of stealing the screen mid scroll or mid click.
const extendEndReset = () => {
  if (!playing && endScreen && !endScreen.classList.contains('hidden')) scheduleAutoReset(15000);
};
if (endScreen) {
  endScreen.addEventListener('pointerdown', extendEndReset);
  endScreen.addEventListener('wheel', extendEndReset, { passive: true });
}

startBtn.addEventListener('click', startRound);
againBtn.addEventListener('click', startRound);
if (homeBtn) homeBtn.addEventListener('click', instantResetToAttract);
const attractCtaBtn = document.getElementById('attractCtaButton');
if (attractCtaBtn) attractCtaBtn.addEventListener('click', startRound);
const attractTop5Btn = document.getElementById('attractTop5Cta');
if (attractTop5Btn) attractTop5Btn.addEventListener('click', startRound);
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
  // Typing in the initials box is handled by the input itself; the global
  // shortcuts below must not double-enter the same letter.
  if (event.target && event.target.id === 'initialsInput') {
    if (event.code === 'Enter') {
      event.preventDefault();
      startRound();
    }
    return;
  }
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
    return;
  }
  // Reticle shortcuts are available only before a round begins.
  if (/^[1-5]$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
    if (!playing && startScreen.classList.contains('hidden') === false) {
      const idx = Number(event.key) - 1;
      if (CROSSHAIR_PRESETS[idx]) {
        selectCrosshairPreset(CROSSHAIR_PRESETS[idx].id);
      }
      return;
    }
  }
  // 1-key staff instant reset ('R') when not typing initials.
  if (event.key.toLowerCase() === 'r' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    if (playing || startScreen.classList.contains('hidden') === false) {
      event.preventDefault();
      instantResetToAttract();
      return;
    }
  }
  if (!playing && endScreen.classList.contains('hidden') === false) {
    if (event.key === 'Backspace') {
      event.preventDefault();
      backspaceInitial();
    } else if (/^[a-zA-Z]$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      addInitialLetter(event.key.toUpperCase());
    } else if (event.code === 'Enter') {
      if (event.target && event.target.tagName === 'BUTTON') return;
      event.preventDefault();
      startRound();
    }
  }
});

// Color-Blind Safe toggle.
function updateCbBtn() {
  if (!cbBtn) return;
  cbBtn.textContent = cbSafe ? 'Color-blind safe: On' : 'Color-blind safe: Off';
  cbBtn.setAttribute('aria-pressed', String(cbSafe));
}
if (cbBtn) {
  cbBtn.addEventListener('click', () => {
    if (playing || startScreen.classList.contains('hidden')) return;
    cbSafe = !cbSafe;
    document.body.classList.toggle('cb-safe', cbSafe);
    localStorage.setItem('flickline-cb-safe', cbSafe ? '1' : '0');
    updateCbBtn();
  });
}

// Hidden Booth Operator Panel (Ctrl+Shift+O or 5 rapid taps on Flickline title).
let titleTapCount = 0;
let titleTapTimer = 0;
let clearConfirmArmed = false;
if (brandTitle) {
  brandTitle.addEventListener('click', () => {
    titleTapCount += 1;
    window.clearTimeout(titleTapTimer);
    if (titleTapCount >= 5) {
      titleTapCount = 0;
      toggleOperatorPanel(true);
    } else {
      titleTapTimer = window.setTimeout(() => { titleTapCount = 0; }, 1400);
    }
  });
}

function renderOperatorPanel() {
  const statsEl = document.getElementById('opStats');
  const badgeEl = document.getElementById('opOfflineBadge');
  if (badgeEl) {
    badgeEl.textContent = navigator.onLine ? 'OFFLINE READY (NET ON)' : 'OFFLINE ACTIVE (0 NET)';
  }
  if (!statsEl) return;
  const board = readBoard();
  const rounds = readRounds();
  const ghost = getGhostForMode(currentMode);
  const topScore = board.length ? topScores(board, 1)[0].score : 0;
  statsEl.innerHTML = [
    `<div class="op-tile"><span>Rounds Logged</span><strong>${rounds.length}</strong></div>`,
    `<div class="op-tile"><span>Board Entries</span><strong>${board.length}</strong></div>`,
    `<div class="op-tile"><span>Top Booth Score</span><strong>${topScore}</strong></div>`,
    `<div class="op-tile"><span>Active Ghost</span><strong>${ghost.name} (${ghost.score})</strong></div>`,
  ].join('');
}

function toggleOperatorPanel(forceOpen) {
  if (!operatorModal) return;
  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : operatorModal.classList.contains('hidden');
  operatorModal.classList.toggle('hidden', !shouldOpen);
  clearConfirmArmed = false;
  const clearOpBtn = document.getElementById('opClearBoardBtn');
  if (clearOpBtn) clearOpBtn.textContent = 'Clear Leaderboard';
  const statusEl = document.getElementById('opStatus');
  if (statusEl) statusEl.textContent = '';
  if (shouldOpen) renderOperatorPanel();
}

const opCloseBtn = document.getElementById('opCloseBtn');
if (opCloseBtn) opCloseBtn.addEventListener('click', () => toggleOperatorPanel(false));

const opInstantResetBtn = document.getElementById('opInstantResetBtn');
if (opInstantResetBtn) {
  opInstantResetBtn.addEventListener('click', () => {
    toggleOperatorPanel(false);
    instantResetToAttract();
  });
}

const opMuteBtn = document.getElementById('opMuteBtn');
function syncOpMuteBtn() {
  if (opMuteBtn) opMuteBtn.textContent = soundMuted ? 'Staff Mute: On' : 'Staff Mute: Off';
}
if (opMuteBtn) {
  opMuteBtn.addEventListener('click', () => {
    soundMuted = !soundMuted;
    userMuted = soundMuted;
    sound.setMuted(soundMuted);
    updateSoundBtn();
    syncOpMuteBtn();
    const statusEl = document.getElementById('opStatus');
    if (statusEl) statusEl.textContent = soundMuted ? 'Booth audio muted by staff.' : 'Booth audio enabled.';
  });
}

const opKioskBtn = document.getElementById('opKioskBtn');
if (opKioskBtn) {
  opKioskBtn.addEventListener('click', () => {
    kioskLocked = !kioskLocked;
    document.body.classList.toggle('kiosk-lock', kioskLocked);
    opKioskBtn.textContent = kioskLocked ? 'Kiosk Lock: On' : 'Kiosk Lock: Off';
    const statusEl = document.getElementById('opStatus');
    if (statusEl) statusEl.textContent = kioskLocked ? 'Kiosk lock enabled (footer & clear button hidden).' : 'Kiosk lock disabled.';
  });
}

const opWakeBtn = document.getElementById('opWakeBtn');
if (opWakeBtn) {
  opWakeBtn.addEventListener('click', async () => {
    const statusEl = document.getElementById('opStatus');
    if (wakeLockSentinel) {
      try { await wakeLockSentinel.release(); } catch { /* ignore */ }
      wakeLockSentinel = null;
      opWakeBtn.textContent = 'Keep Screen Awake: Off';
      if (statusEl) statusEl.textContent = 'Screen wake lock released.';
      return;
    }
    if (navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
      try {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        opWakeBtn.textContent = 'Keep Screen Awake: On';
        if (statusEl) statusEl.textContent = 'Screen wake lock active - display will stay awake.';
      } catch {
        if (statusEl) statusEl.textContent = 'Wake lock blocked by browser permissions.';
      }
    } else if (statusEl) {
      statusEl.textContent = 'Wake Lock API not supported in this browser.';
    }
  });
}

const opShakeBtn = document.getElementById('opShakeBtn');
if (opShakeBtn) {
  opShakeBtn.textContent = reduceShake ? 'Reduce Shake: On' : 'Reduce Shake: Off';
  opShakeBtn.addEventListener('click', () => {
    reduceShake = !reduceShake;
    localStorage.setItem(REDUCE_SHAKE_KEY, reduceShake ? '1' : '0');
    opShakeBtn.textContent = reduceShake ? 'Reduce Shake: On' : 'Reduce Shake: Off';
    if (reduceShake) {
      shakeTrauma = 0;
      applyPlayfieldShake(0, 0);
    }
    const statusEl = document.getElementById('opStatus');
    if (statusEl) statusEl.textContent = reduceShake ? 'Screen shake reduced to 0 px.' : 'Trauma-squared screen shake enabled (<= 3 px).';
  });
}

const opResetSelect = document.getElementById('opResetSelect');
if (opResetSelect) {
  opResetSelect.value = '0';
  operatorResetMs = 0;
  opResetSelect.addEventListener('change', () => {
    operatorResetMs = Number(opResetSelect.value) || 0;
    const statusEl = document.getElementById('opStatus');
    if (statusEl) {
      statusEl.textContent = operatorResetMs > 0
        ? ('Walk-away reset set to ' + Math.round(operatorResetMs / 1000) + 's.')
        : 'Walk-away auto-reset disabled.';
    }
  });
}

function downloadTextFile(filename, content, mime = 'text/csv') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const opExportBoardBtn = document.getElementById('opExportBoardBtn');
if (opExportBoardBtn) {
  opExportBoardBtn.addEventListener('click', () => {
    downloadTextFile('flickline-leaderboard.csv', leaderboardToCsv(readBoard()));
    const statusEl = document.getElementById('opStatus');
    if (statusEl) statusEl.textContent = 'Exported leaderboard CSV.';
  });
}

const opExportRoundsBtn = document.getElementById('opExportRoundsBtn');
if (opExportRoundsBtn) {
  opExportRoundsBtn.addEventListener('click', () => {
    downloadTextFile('flickline-rounds.csv', roundsToCsv(readRounds()));
    const statusEl = document.getElementById('opStatus');
    if (statusEl) statusEl.textContent = 'Exported last 20 rounds CSV.';
  });
}

const opResetGhostBtn = document.getElementById('opResetGhostBtn');
if (opResetGhostBtn) {
  opResetGhostBtn.addEventListener('click', () => {
    localStorage.removeItem(GHOST_KEY);
    updatePlayStyleLabel();
    renderOperatorPanel();
    const statusEl = document.getElementById('opStatus');
    if (statusEl) statusEl.textContent = 'Restored default Booth Line Ghost (LINE).';
  });
}

const opClearBoardBtn = document.getElementById('opClearBoardBtn');
if (opClearBoardBtn) {
  opClearBoardBtn.addEventListener('click', () => {
    if (!clearConfirmArmed) {
      clearConfirmArmed = true;
      opClearBoardBtn.textContent = 'Confirm Clear Leaderboard';
      return;
    }
    clearConfirmArmed = false;
    opClearBoardBtn.textContent = 'Clear Leaderboard';
    localStorage.removeItem(BOARD_KEY);
    localStorage.removeItem(EASY_BOARD_KEY);
    localStorage.removeItem(BLITZ_BOARD_KEY);
    localStorage.removeItem(VS_BOARD_KEY);
    renderBoard();
    renderOperatorPanel();
    const statusEl = document.getElementById('opStatus');
    if (statusEl) statusEl.textContent = 'Leaderboard cleared.';
  });
}

// Take-Home QR Achievement Card viewer (?card=...)
function maybeShowSharedCard() {
  if (!sharedCardModal) return;
  const raw = new URLSearchParams(window.location.search).get('card');
  if (!raw) return;
  const card = decodeCardPayload(raw);
  if (!card) return;
  const badge = document.getElementById('sharedRankBadge');
  const title = document.getElementById('sharedCardTitle');
  const sub = document.getElementById('sharedCardSub');
  const grid = document.getElementById('sharedCardGrid');
  if (badge) {
    badge.textContent = card.rank;
    badge.className = 'rank-badge rank-' + card.rank;
  }
  if (title) title.textContent = card.name + ' - ' + card.score.toLocaleString() + ' PTS';
  const topPct = Math.max(1, 100 - card.percentile);
  if (sub) sub.textContent = card.tier + ' · Top ' + topPct + '% (' + card.percentile + 'th pct) · ' + card.modeLabel;
  if (grid) {
    grid.innerHTML = [
      `<div class="shared-tile"><span>Accuracy</span><strong>${card.accuracy}%</strong></div>`,
      `<div class="shared-tile"><span>Avg Reaction</span><strong>${card.avgMs} ms</strong></div>`,
      `<div class="shared-tile"><span>Best Reaction</span><strong>${card.bestMs} ms</strong></div>`,
      `<div class="shared-tile"><span>Rank / Tier</span><strong>${card.rank} · ${card.tier}</strong></div>`,
    ].join('');
  }
  sharedCardModal.classList.remove('hidden');
}

const sharedBeatBtn = document.getElementById('sharedBeatBtn');
if (sharedBeatBtn) {
  sharedBeatBtn.addEventListener('click', () => {
    if (sharedCardModal) sharedCardModal.classList.add('hidden');
    startRound();
  });
}
const sharedCloseBtn = document.getElementById('sharedCloseBtn');
if (sharedCloseBtn) {
  sharedCloseBtn.addEventListener('click', () => {
    if (sharedCardModal) sharedCardModal.classList.add('hidden');
  });
}

renderBoard();
renderRounds();
renderStats();
renderInitials();
syncModeControls();
updateSoundBtn();
updateCbBtn();
updatePlayStyleLabel();
maybeShowSharedCard();
// Let the plain start screen show for a beat, then the demo starts.
window.setTimeout(startAttract, 1000);
