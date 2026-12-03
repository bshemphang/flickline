// Broadcast-grade 9:16 Vertical (1080x1920) PNG Share Card & Highlight Video generator (zero dependencies).
// Designed with safe-area margins for Stories/Reels, Named Flickline Tier + points-to-next-tier,
// Personal Best delta, Today's Line comparison, full-resolution shot map, and large offline QR code.
import { drawQrToCanvas } from './qr.js';

const RANK_COLORS = {
  S: ['#fef08a', '#f59e0b', '#3b1d02'],
  A: ['#7dd3fc', '#0284c7', '#052035'],
  B: ['#6ee7b7', '#059669', '#022c22'],
  C: ['#cbd5e1', '#64748b', '#0f172a'],
  D: ['#334155', '#1e293b', '#94a3b8'],
};

const SHOT_MAP_RECT = { x: 84, y: 1030, w: 912, h: 330 };

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function renderScoutCardCanvas(data) {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep esports navy backdrop.
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#050c1a');
  bg.addColorStop(0.5, '#0b1830');
  bg.addColorStop(1, '#040812');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle tactical grid.
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 48; x < W; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 48; y < H; y += 48) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // Top & bottom brand accent bars.
  const accent = ctx.createLinearGradient(0, 0, W, 0);
  accent.addColorStop(0, '#38bdf8');
  accent.addColorStop(0.5, '#a855f7');
  accent.addColorStop(1, '#facc15');
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, H - 10, W, 10);

  // Outer card frame (respecting Story 9:16 top/bottom safe zones).
  drawRoundedRect(ctx, 44, 96, W - 88, H - 192, 32);
  ctx.fillStyle = 'rgba(8, 17, 34, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Header brand line + Mode pill.
  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FLICKLINE  •  BOOTH CHALLENGE 2026', 84, 156);

  const modeText = (data.modeLabel || 'Classic 60s').toUpperCase();
  drawRoundedRect(ctx, W - 278, 126, 194, 42, 21);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#bae6fd';
  ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(modeText, W - 181, 154);
  ctx.textAlign = 'left';

  // Hero block: Score + Named Flickline Tier + Player Tag.
  const rank = data.rank || 'D';
  const [rc1, rc2, rText] = RANK_COLORS[rank] || RANK_COLORS.D;
  const tierInfo = data.tierInfo || null;
  const tierName = (tierInfo && tierInfo.name) || data.tier || 'SPARK';
  const playerTag = (data.name && data.name.trim()) ? data.name.toUpperCase() : 'PLAYER';
  const scoreStr = Number(data.score || 0).toLocaleString();

  // Rank emblem on left.
  const rGrad = ctx.createLinearGradient(84, 198, 224, 338);
  rGrad.addColorStop(0, rc1);
  rGrad.addColorStop(1, rc2);
  drawRoundedRect(ctx, 84, 198, 140, 140, 28);
  ctx.fillStyle = rGrad;
  ctx.fill();
  ctx.fillStyle = rText;
  ctx.font = '900 84px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(rank, 154, 296);
  ctx.textAlign = 'left';

  // Player tag + tier pill.
  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PLAYER TAG', 252, 228);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(playerTag, 252, 286);

  // Named Cloud9 Tier badge.
  drawRoundedRect(ctx, 252, 302, 280, 40, 14);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('TIER: ' + tierName, 272, 330);

  // Giant Hero Score card.
  drawRoundedRect(ctx, 84, 368, 912, 192, 24);
  const heroBg = ctx.createLinearGradient(84, 368, 996, 560);
  heroBg.addColorStop(0, 'rgba(15, 29, 54, 0.96)');
  heroBg.addColorStop(1, 'rgba(11, 22, 44, 0.92)');
  ctx.fillStyle = heroBg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', 118, 412);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 94px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(scoreStr, 118, 502);

  // Points to next tier bar inside hero card (right side).
  const nextLabel = tierInfo
    ? (tierInfo.isMax ? 'MAX TIER UNLOCKED' : (tierInfo.pointsToNext.toLocaleString() + ' PTS TO ' + tierInfo.nextName))
    : ('TIER ' + tierName);
  ctx.textAlign = 'right';
  ctx.fillStyle = tierInfo && tierInfo.isMax ? '#facc15' : '#7dd3fc';
  ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(nextLabel, 962, 456);
  ctx.textAlign = 'left';

  const barX = 576;
  const barY = 478;
  const barW = 386;
  const barH = 18;
  drawRoundedRect(ctx, barX, barY, barW, barH, 9);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.fill();
  const prog = tierInfo ? Math.max(0.06, tierInfo.progress) : 0.5;
  drawRoundedRect(ctx, barX, barY, Math.round(barW * prog), barH, 9);
  ctx.fillStyle = tierInfo && tierInfo.isMax ? '#facc15' : '#38bdf8';
  ctx.fill();

  // Comparison & Personal Best banners.
  const pct = Math.max(1, Math.min(99, Number(data.percentile) || 1));
  const compLine = data.ghostVerdict
    ? data.ghostVerdict.slice(0, 62)
    : ('FASTER THAN ' + pct + '% OF FANS TODAY');
  drawRoundedRect(ctx, 84, 582, 912, 62, 16);
  ctx.fillStyle = data.ghostWon ? 'rgba(52, 211, 153, 0.16)' : 'rgba(168, 85, 247, 0.16)';
  ctx.fill();
  ctx.strokeStyle = data.ghostWon ? 'rgba(52, 211, 153, 0.55)' : 'rgba(192, 132, 252, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = data.ghostWon ? '#6ee7b7' : '#e9d5ff';
  ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(compLine, 114, 621);

  const benchLine = data.benchmark
    ? (`MEDIAN FLICK ${data.benchmark.flickMs} MS  •  ${data.benchmark.band}  •  400 MS AIM MEDIAN`)
    : ((typeof data.pbDelta === 'number' && data.pbDelta > 0)
      ? ('NEW PERSONAL BEST  •  +' + data.pbDelta.toLocaleString() + ' VS YOUR LAST BEST')
      : ('FASTER THAN ' + pct + '% OF FANS  •  ' + ((data.playstyle && data.playstyle.title) || 'FLICKLINE CONTENDER').toUpperCase()));
  drawRoundedRect(ctx, 84, 658, 912, 54, 14);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(benchLine.slice(0, 68), 114, 692);

  // 2x2 Telemetry Grid.
  const medianVal = data.medianMs || data.avgMs || 0;
  const stats = [
    ['MEDIAN FLICK', medianVal + ' ms', 'Avg ' + (data.avgMs || 0) + ' ms · Best ' + (data.bestMs || 0) + ' ms'],
    ['ACCURACY', (data.accuracy || 0) + '%', (data.hits || 0) + ' targets hit'],
    ['BEST STREAK', (data.bestCombo || 0) + '×', (data.chainsCleared || 0) + ' Flick Chains cleared'],
    [data.tempo && data.tempo.isGridDerived ? 'GRID PACE' : 'SYNTH PACE', data.tempo ? (data.tempo.matchedSeconds + 's / ' + data.tempo.totalSeconds + 's') : ((data.avgFlick || 0) + ' px'), data.tempo ? (data.tempo.hitsOnCadence + '/' + data.tempo.totalHits + ' cadence hits' + (data.tempo.isGridDerived ? ' · n=' + data.tempo.seriesCount + ' series' : ' · simulation')) : ('Longest: ' + (data.longestFlickPx || 0) + ' px')],
  ];
  stats.forEach(([label, val, sub], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = 84 + col * 468;
    const sy = 736 + row * 136;
    drawRoundedRect(ctx, sx, sy, 444, 120, 18);
    ctx.fillStyle = 'rgba(15, 29, 54, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(38, 57, 87, 0.95)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, sx + 26, sy + 34);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 44px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(val, sx + 26, sy + 82);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(sub, sx + 26, sy + 106);
  });

  // Shot Map Showcase.
  const { x: mapX, y: mapY, w: mapW, h: mapH } = SHOT_MAP_RECT;
  drawRoundedRect(ctx, mapX, mapY, mapW, mapH, 20);
  ctx.fillStyle = '#050b18';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('ARENA SHOT MAP  •  FLICK VECTORS', mapX + 20, mapY + 28);

  const shots = Array.isArray(data.shots) ? data.shots : [];
  let prevHit = null;
  shots.forEach((s) => {
    const sx = mapX + 18 + s.nx * (mapW - 36);
    const sy = mapY + 38 + s.ny * (mapH - 56);
    if (s.kind !== 'miss' && prevHit) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(prevHit.x, prevHit.y);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }
    if (s.kind === 'miss') {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 5, sy - 5); ctx.lineTo(sx + 5, sy + 5);
      ctx.moveTo(sx + 5, sy - 5); ctx.lineTo(sx - 5, sy + 5);
      ctx.stroke();
    } else {
      ctx.fillStyle = s.kind === 'gold' ? '#facc15' : (s.kind === 'chain' ? '#c084fc' : '#38bdf8');
      ctx.beginPath();
      ctx.arc(sx, sy, s.kind === 'gold' ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      prevHit = { x: sx, y: sy };
    }
  });
  if (data.longestFlickSegment) {
    const seg = data.longestFlickSegment;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(mapX + 18 + seg.from.nx * (mapW - 36), mapY + 38 + seg.from.ny * (mapH - 56));
    ctx.lineTo(mapX + 18 + seg.to.nx * (mapW - 36), mapY + 38 + seg.to.ny * (mapH - 56));
    ctx.stroke();
  }

  // Bottom Handoff Block: Large High-Contrast QR Code + Offline Screenshot Fallback.
  const qrBlockY = 1390;
  drawRoundedRect(ctx, 84, qrBlockY, 912, 290, 24);
  ctx.fillStyle = 'rgba(15, 29, 54, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const qrSize = 236;
  const qrX = 114;
  const qrY = qrBlockY + 27;
  if (data.qrUrl) {
    drawQrToCanvas(canvas, data.qrUrl, {
      resize: false,
      x: qrX,
      y: qrY,
      size: qrSize,
      quietZone: 2,
      fg: '#050c1a',
      bg: '#ffffff',
    });
  }

  const textX = qrX + qrSize + 36;
  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('TAKE-HOME BOOTH CARD', textX, qrBlockY + 72);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SCAN TO CHALLENGE', textX, qrBlockY + 120);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Open your card on mobile - no login,', textX, qrBlockY + 164);
  ctx.fillText('no app install. Offline? Screenshot', textX, qrBlockY + 194);
  ctx.fillText('this card to share your run.', textX, qrBlockY + 224);

  const dateStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  ctx.fillStyle = '#64748b';
  ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FLICKLINE BOOTH  •  ' + dateStr.toUpperCase(), textX, qrBlockY + 264);

  // Footer lockup inside safe zone.
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('400 MS AIM MEDIAN · 273 MS REACTION ONLY (HUMAN BENCHMARK, 81M+ CLICKS)', W / 2, 1742);
  ctx.textAlign = 'left';

  return canvas;
}

export function downloadScoutCard(data) {
  const canvas = renderScoutCardCanvas(data);
  if (!canvas) return false;
  const tag = (data.name && data.name.trim()) ? data.name.toUpperCase() : 'PLAYER';
  const rank = data.rank || 'D';
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = 'flickline-card-' + tag + '-' + rank + '.png';
  a.click();
  return true;
}

export async function shareOrDownloadScoutCard(data) {
  const canvas = renderScoutCardCanvas(data);
  if (!canvas) return { ok: false, method: 'none' };
  const tag = (data.name && data.name.trim()) ? data.name.toUpperCase() : 'PLAYER';
  const rank = data.rank || 'D';
  const filename = 'flickline-card-' + tag + '-' + rank + '.png';

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob) {
        const file = new File([blob], filename, { type: 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'Flickline Booth Card - ' + tag,
            text: `Scored ${Number(data.score || 0).toLocaleString()} pts (${(data.tierInfo && data.tierInfo.name) || data.tier || 'SPARK'}) in Flickline!`,
            files: [file],
          });
          return { ok: true, method: 'share' };
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return { ok: false, method: 'cancelled' };
    }
  }

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = filename;
  a.click();
  return { ok: true, method: 'download' };
}

// Pure replay helpers, tested in Node: match each spawn to the first
// player hit at the same spot, and total the score at a replay time.
export function matchSpawnHits(spawns, actions) {
  const hitAt = new Map();
  for (let i = 0; i < spawns.length; i += 1) {
    const s = spawns[i];
    let best = Infinity;
    for (const a of actions) {
      if (a.type !== 'hit' && a.type !== 'decoy') continue;
      if (a.t < s.t || a.t >= s.t + s.life) continue;
      if (Math.abs(a.nx - s.nx) < 0.02 && Math.abs(a.ny - s.ny) < 0.02) {
        best = Math.min(best, a.t);
      }
    }
    hitAt.set(i, best);
  }
  return hitAt;
}

export function replayScoreAt(actions, t) {
  let score = 0;
  for (const a of actions) {
    if (a.t > t) continue;
    if (a.type === 'hit' || a.type === 'bonus') score += Number(a.points) || 0;
    else if (a.type === 'decoy') score -= 150;
  }
  return Math.max(0, score);
}

export function exportHighlightVideo(data, onProgress) {
  return new Promise((resolve) => {
    if (typeof MediaRecorder === 'undefined') {
      resolve({ ok: false, reason: 'MediaRecorder is not supported in this browser.' });
      return;
    }
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve({ ok: false, reason: '2D canvas context unavailable.' });
      return;
    }

    const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const stream = canvas.captureStream(30);
    let recorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch {
      resolve({ ok: false, reason: 'Could not initialize video recorder.' });
      return;
    }

    const chunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const tag = (data.name && data.name.trim()) ? data.name.trim().toUpperCase() : 'PLAYER';
      const rank = data.rank || 'D';
      const a = document.createElement('a');
      a.href = url;
      a.download = 'flickline-replay-' + tag + '-' + rank + '.webm';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      resolve({ ok: true, bytes: blob.size });
    };

    // Full round replay: every target spawn and every player action,
    // played back in real time on a 9:16 canvas.
    const replay = Array.isArray(data.replay) ? data.replay : [];
    const durationMs = Math.max(3000, Math.min(60000, Number(data.durationMs) || 60000));
    const endCardMs = 1200;
    const totalMs = durationMs + endCardMs;
    const spawns = replay.filter((e) => e.type === 'spawn');
    const actions = replay.filter((e) => e.type !== 'spawn');
    // Match each spawn to the first player hit at the same spot, so the
    // replay hides a target the moment it was actually clicked.
    const spawnHitAt = matchSpawnHits(spawns, actions);
    const scoreAt = (t) => replayScoreAt(actions, t);
    const arena = { x: 0, y: 300, w: W, h: 607 };
    const startedAt = performance.now();

    recorder.start();

    function drawFrame(now) {
      const elapsed = now - startedAt;
      const t = Math.min(durationMs, elapsed);
      const pct = Math.min(1, elapsed / totalMs);
      if (typeof onProgress === 'function') onProgress(Math.round(pct * 100));

      ctx.fillStyle = '#070d19';
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 34px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('FLICKLINE', 48, 84);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 30px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText((data.modeLabel || 'Classic 60s').toUpperCase(), W - 48, 84);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 96px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(scoreAt(t).toLocaleString(), 48, 200);
      ctx.fillStyle = '#facc15';
      ctx.font = '800 44px system-ui, sans-serif';
      ctx.textAlign = 'right';
      const secsLeft = Math.max(0, Math.ceil((durationMs - t) / 1000));
      ctx.fillText(secsLeft + 's', W - 48, 200);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(48, 236, W - 96, 10);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(48, 236, (W - 96) * (t / durationMs), 10);

      ctx.fillStyle = '#0b1528';
      ctx.fillRect(arena.x, arena.y, arena.w, arena.h);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 1;
      for (let gx = arena.x; gx <= arena.x + arena.w; gx += 54) {
        ctx.beginPath(); ctx.moveTo(gx, arena.y); ctx.lineTo(gx, arena.y + arena.h); ctx.stroke();
      }
      for (let gy = arena.y; gy <= arena.y + arena.h; gy += 54) {
        ctx.beginPath(); ctx.moveTo(arena.x, gy); ctx.lineTo(arena.x + arena.w, gy); ctx.stroke();
      }

      for (let i = 0; i < spawns.length; i += 1) {
        const s = spawns[i];
        if (t < s.t) continue;
        const hitAt = spawnHitAt.get(i);
        if (t >= hitAt || t >= s.t + s.life) continue;
        const px = arena.x + s.nx * arena.w;
        const py = arena.y + s.ny * arena.h;
        const remain = 1 - (t - s.t) / s.life;
        const alpha = 0.55 + 0.45 * remain;
        ctx.save();
        ctx.globalAlpha = alpha;
        if (s.kind === 'gold') {
          ctx.fillStyle = '#facc15';
          ctx.beginPath(); ctx.arc(px, py, 40, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#041022';
          ctx.font = '900 40px system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('★', px, py + 2);
        } else if (s.kind === 'chain') {
          ctx.fillStyle = '#c084fc';
          ctx.beginPath(); ctx.arc(px, py, 38, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 38px system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(s.label || 1), px, py + 1);
        } else if (s.kind === 'decoy') {
          ctx.fillStyle = '#be123c';
          ctx.save();
          ctx.translate(px, py); ctx.rotate(Math.PI / 4);
          ctx.fillRect(-26, -26, 52, 52);
          ctx.restore();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 34px system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('✕', px, py + 1);
        } else {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath(); ctx.arc(px, py, 36, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px, py, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remain); ctx.stroke();
        ctx.restore();
      }

      for (const a of actions) {
        const age = t - a.t;
        if (age < 0 || age > 600) continue;
        const px = arena.x + a.nx * arena.w;
        const py = arena.y + a.ny * arena.h;
        if (a.type === 'hit' || a.type === 'bonus') {
          const k = Math.min(1, age / 350);
          ctx.save();
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = a.kind === 'gold' ? '#facc15' : (a.kind === 'chain' ? '#c084fc' : '#38bdf8');
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(px, py, 20 + 44 * k, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = a.kind === 'gold' ? '#facc15' : '#ffffff';
          ctx.font = '900 36px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('+' + (Number(a.points) || 0), px, py - 52);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalAlpha = age > 350 ? 0 : 1;
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(px - 14, py - 14); ctx.lineTo(px + 14, py + 14);
          ctx.moveTo(px + 14, py - 14); ctx.lineTo(px - 14, py + 14);
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 40px system-ui, sans-serif';
      ctx.fillText('Rank ' + (data.rank || 'D') + ' · ' + (data.hits || 0) + ' hits · ' + (data.accuracy || 0) + '% accuracy', 48, arena.y + arena.h + 90);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 30px system-ui, sans-serif';
      ctx.fillText('FULL ROUND REPLAY · FLICKLINE', 48, arena.y + arena.h + 150);

      if (elapsed >= durationMs) {
        ctx.fillStyle = 'rgba(3, 9, 20, 0.82)';
        ctx.fillRect(0, arena.y, W, arena.h);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 110px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ROUND OVER', W / 2, arena.y + arena.h / 2 - 30);
        ctx.fillStyle = '#facc15';
        ctx.font = '900 84px system-ui, sans-serif';
        ctx.fillText(Number(data.score || 0).toLocaleString() + ' PTS', W / 2, arena.y + arena.h / 2 + 80);
      }

      if (elapsed < totalMs) {
        requestAnimationFrame(drawFrame);
      } else {
        recorder.stop();
      }
    }

    requestAnimationFrame(drawFrame);
  });
}
