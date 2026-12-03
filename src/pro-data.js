// Bundled offline mirror of data/pro.json so Flickline runs with zero network
// fetches and zero API keys at a booth kiosk. Regenerated automatically by
// scripts/extract-grid-pro.mjs whenever new GRID files are processed.
export const PRO_DATA = {
  schemaVersion: 1,
  generated: '2026-12-03',
<<<<<<< HEAD
  sourceStatus: 'no-grid-sample',
  source: 'No GRID match extract was supplied; reaction references are published aggregates and tempo values are simulation placeholders only.',
=======
  sourceStatus: 'reference-calibrated',
  source: 'Published Human Benchmark & lab reaction aggregates; kill-cadence tempo defaults ready for GRID Series State + Series Events extraction via scripts/extract-grid-pro.mjs',
>>>>>>> 6274bb49841f150da77eae699062db4c4d5835b7
  provenance: {
    seriesIds: [],
    n: {
      series: 0,
      games: 0,
      rounds: 0,
      kills: 0,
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
    medianInterKillGapMs: 4200,
    fastestDecileInterKillGapMs: 1800,
    arcadePulseMs: 1650,
    killsPerRoundMedian: 3.0,
    roundsPerGameMedian: 21,
<<<<<<< HEAD
    note: 'Simulation placeholder only; zero GRID series supplied. Inter-kill gap is kill cadence (movement + aim + reaction), NOT reaction time.',
=======
    note: 'Inter-kill gap is kill cadence (movement + aim + reaction), NOT reaction time. Do not label as pro reaction ms.',
>>>>>>> 6274bb49841f150da77eae699062db4c4d5835b7
  },
};
