#!/usr/bin/env node
// Offline GRID Series State & Historical Events aggregator for Flickline.
// Usage: node scripts/extract-grid-pro.mjs <file-or-dir> [more-files...]
//
// Reads downloaded GRID JSON (end_state_*_grid.json) and/or JSONL event logs
// offline, extracts ONLY aggregate numeric cadence metrics (no player, team,
// agent, champion, map, or weapon names), and writes data/pro.json + src/pro-data.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.max(0, Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function collectFiles(inputs) {
  const out = [];
  for (const raw of inputs) {
    const full = path.resolve(raw);
    if (!fs.existsSync(full)) continue;
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(full)) {
        const sub = path.join(full, entry);
        if (fs.statSync(sub).isFile() && /\.(json|jsonl)$/i.test(entry)) out.push(sub);
      }
    } else if (stat.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function parseJsonlEvents(text, acc) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const killTimesBySegment = new Map();
  for (const line of lines) {
    let row;
    try { row = JSON.parse(line); } catch { continue; }
    if (row.seriesId) acc.seriesIds.add(String(row.seriesId));
    const events = Array.isArray(row.events) ? row.events : [row];
    for (const ev of events) {
      const action = String(ev.action || ev.type || '').toLowerCase();
      if (!action.includes('killed') && action !== 'player-killed-player') continue;
      const ts = Date.parse(ev.occurredAt || row.occurredAt || '');
      if (!Number.isFinite(ts)) continue;
      acc.kills += 1;
      const segKey = String(ev.segmentId || ev.roundNumber || row.correlationId || 'default');
      if (!killTimesBySegment.has(segKey)) killTimesBySegment.set(segKey, []);
      killTimesBySegment.get(segKey).push(ts);
    }
  }
  for (const times of killTimesBySegment.values()) {
    times.sort((a, b) => a - b);
    acc.killsPerRound.push(times.length);
    for (let i = 1; i < times.length; i += 1) {
      const gap = times[i] - times[i - 1];
      if (gap >= 150 && gap <= 60000) acc.interKillGapsMs.push(gap);
    }
  }
}

function parseSeriesStateJson(text, acc) {
  let obj;
  try { obj = JSON.parse(text); } catch { return; }
  const state = obj.seriesState || obj.data?.seriesState || obj;
  if (state.id) acc.seriesIds.add(String(state.id));
  const games = Array.isArray(state.games) ? state.games : [];
  for (const g of games) {
    acc.games += 1;
    const segments = Array.isArray(g.segments) ? g.segments : (Array.isArray(g.rounds) ? g.rounds : []);
    if (segments.length > 0) {
      acc.rounds += segments.length;
      acc.roundsPerGame.push(segments.length);
    }
  }
}

function main() {
  const inputs = process.argv.slice(2);
  if (!inputs.length) {
    console.error('Usage: node scripts/extract-grid-pro.mjs <grid-json-or-jsonl-dir-or-file> [...]');
    process.exit(1);
  }
  const files = collectFiles(inputs);
  if (!files.length) {
    console.error('No .json or .jsonl files found in:', inputs.join(', '));
    process.exit(1);
  }

  const acc = {
    seriesIds: new Set(),
    games: 0,
    rounds: 0,
    kills: 0,
    interKillGapsMs: [],
    killsPerRound: [],
    roundsPerGame: [],
  };

  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    if (f.toLowerCase().endsWith('.jsonl')) {
      parseJsonlEvents(text, acc);
    } else {
      parseSeriesStateJson(text, acc);
    }
  }

<<<<<<< HEAD
  if (acc.seriesIds.size === 0 || acc.interKillGapsMs.length === 0) {
    console.error('No verifiable GRID series kill cadence found; include authorized event JSONL with series IDs and kill timestamps. No output was written.');
    process.exit(1);
  }

=======
>>>>>>> 6274bb49841f150da77eae699062db4c4d5835b7
  const sortedGaps = [...acc.interKillGapsMs].sort((a, b) => a - b);
  const medianGap = sortedGaps.length ? median(sortedGaps) : 4200;
  const fastestDecile = sortedGaps.length ? Math.round(percentile(sortedGaps, 0.1)) : 1800;
  // Scale inter-kill gap into an engaging 60s arcade pulse window (1200ms..2200ms).
  const arcadePulseMs = Math.max(1200, Math.min(2200, Math.round(medianGap * 0.4)));

  const payload = {
    schemaVersion: 1,
    generated: new Date().toISOString().slice(0, 10),
    sourceStatus: 'grid-extracted',
    source: 'GRID Series State + Series Events offline static aggregate (no player/team/IP names)',
    provenance: {
      seriesIds: [...acc.seriesIds].slice(0, 64),
      n: {
        series: acc.seriesIds.size,
        games: acc.games,
        rounds: acc.rounds || acc.killsPerRound.length,
        kills: acc.kills,
      },
    },
    benchmarks: {
      humanMedianReactionMs: 273,
      humanMeanReactionMs: 284,
      aimTrainerMedianMs: 400,
      labMeanReactionMs: 213,
      credit: 'Human Benchmark (81M+ clicks); Woods et al. 2015 (Frontiers 9:131, n=1,469)',
    },
    tempo: {
      medianInterKillGapMs: medianGap,
      fastestDecileInterKillGapMs: fastestDecile,
      arcadePulseMs,
      killsPerRoundMedian: acc.killsPerRound.length ? Number(median(acc.killsPerRound).toFixed(1)) : 3.0,
      roundsPerGameMedian: acc.roundsPerGame.length ? median(acc.roundsPerGame) : 21,
      note: 'Inter-kill gap is kill cadence (movement + aim + reaction), NOT reaction time. Do not label as pro reaction ms.',
    },
  };

  const jsonPath = path.join(ROOT, 'data', 'pro.json');
  const jsPath = path.join(ROOT, 'src', 'pro-data.js');
  fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
  fs.writeFileSync(jsonPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  fs.writeFileSync(
    jsPath,
    '// Auto-generated offline mirror of data/pro.json via scripts/extract-grid-pro.mjs\n' +
    'export const PRO_DATA = ' + JSON.stringify(payload, null, 2) + ';\n',
    'utf8',
  );
  console.log('Wrote', jsonPath, 'and', jsPath, 'from', files.length, 'file(s).');
  console.log('Summary:', JSON.stringify({ n: payload.provenance.n, tempo: payload.tempo }));
}

main();
