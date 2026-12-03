// Flickline sound: WebAudio layered SFX + adaptive esports synth soundtrack.
// Zero audio files, zero network. Pure specs are tested in Node.

export function toneFor(event) {
  const tones = {
    start: { freq: 523, freqEnd: 784, durationMs: 140, type: 'sine', gain: 0.15, harmonic: 1.5 },
    hit: { freq: 880, freqEnd: 840, durationMs: 55, type: 'triangle', gain: 0.14 },
    milestone: { freq: 587, freqEnd: 880, durationMs: 190, type: 'triangle', gain: 0.16, harmonic: 1.5 },
    gold: { freq: 1046, freqEnd: 1568, durationMs: 160, type: 'triangle', gain: 0.18, harmonic: 1.5 },
    miss: { freq: 150, freqEnd: 95, durationMs: 95, type: 'sine', gain: 0.065 },
    shield: { freq: 660, freqEnd: 660, durationMs: 100, type: 'sine', gain: 0.12 },
    end: { freq: 392, freqEnd: 523, durationMs: 220, type: 'sine', gain: 0.15, harmonic: 1.25 },
    rank: { freq: 784, freqEnd: 1046, durationMs: 200, type: 'triangle', gain: 0.15, harmonic: 1.5 },
    phase: { freq: 988, freqEnd: 988, durationMs: 80, type: 'sine', gain: 0.1 },
    shieldEarn: { freq: 587, freqEnd: 880, durationMs: 150, type: 'triangle', gain: 0.14, harmonic: 1.5 },
    tick: { freq: 660, freqEnd: 620, durationMs: 45, type: 'sine', gain: 0.06 },
    chainNode: { freq: 740, freqEnd: 988, durationMs: 90, type: 'triangle', gain: 0.13 },
    chainClear: { freq: 587, freqEnd: 1175, durationMs: 240, type: 'triangle', gain: 0.18, harmonic: 1.5 },
    overdrive: { freq: 440, freqEnd: 880, durationMs: 260, type: 'sawtooth', gain: 0.1, harmonic: 2.0 },
    dethrone: { freq: 523, freqEnd: 1046, durationMs: 320, type: 'triangle', gain: 0.17, harmonic: 1.5 },
    decoy: { freq: 175, freqEnd: 92, durationMs: 180, type: 'sawtooth', gain: 0.13 },
  };
  return tones[event] || null;
}

export function musicPatternFor(phase = 1, overdrive = false) {
  const clamped = Math.max(1, Math.min(3, Number(phase) || 1));
  const bpm = overdrive ? 136 : (118 + (clamped - 1) * 6);
  const bassNotes = [110, 0, 110, 0, 130.81, 0, 146.83, 0, 110, 0, 110, 0, 98, 0, 130.81, 0];
  const arpNotes = clamped >= 2 || overdrive
    ? [440, 523.25, 659.25, 523.25, 587.33, 659.25, 783.99, 659.25, 440, 523.25, 659.25, 880, 783.99, 659.25, 587.33, 523.25]
    : [];
  const hatSteps = clamped >= 3 || overdrive ? [0, 2, 4, 6, 8, 10, 12, 14, 15] : (clamped === 2 ? [2, 6, 10, 14] : []);
  return { bpm, stepMs: Math.round((60000 / bpm) / 4), bassNotes, arpNotes, hatSteps, overdrive: Boolean(overdrive) };
}

export function createSound() {
  let ctx = null;
  let muted = false;
  let musicTimer = 0;
  let musicStep = 0;
  let musicState = { active: false, phase: 1, overdrive: false };

  function ensureCtx() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function playVoice(audio, type, startFreq, endFreq, durationSec, gainLevel, startOffset = 0) {
    const t0 = audio.currentTime + startOffset;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, startFreq), t0);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + durationSec);
    }
    amp.gain.setValueAtTime(gainLevel, t0);
    amp.gain.exponentialRampToValueAtTime(0.0008, t0 + durationSec);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.01);
  }

  function triggerMusicStep() {
    if (!musicState.active || muted) return;
    const audio = ensureCtx();
    if (!audio) return;
    if (audio.state === 'suspended') {
      audio.resume();
      return;
    }
    if (audio.state !== 'running') return;
    const pat = musicPatternFor(musicState.phase, musicState.overdrive);
    const step = musicStep % 16;
    musicStep += 1;

    // Kick on quarter notes (0, 4, 8, 12).
    if (step % 4 === 0) {
      playVoice(audio, 'sine', 135, 42, 0.11, 0.16);
    }
    // Driving synth bassline.
    const bass = pat.bassNotes[step];
    if (bass) {
      playVoice(audio, 'triangle', bass, bass * 0.99, 0.12, 0.13);
    }
    // Phase 2+ / Overdrive arpeggio.
    if (pat.arpNotes.length) {
      const arp = pat.arpNotes[step % pat.arpNotes.length];
      if (arp) {
        const mult = pat.overdrive ? 1.5 : 1;
        playVoice(audio, pat.overdrive ? 'sawtooth' : 'sine', arp * mult, arp * mult, 0.075, pat.overdrive ? 0.06 : 0.07);
      }
    }
    // Crisp high tick / hat on active steps.
    if (pat.hatSteps.includes(step)) {
      playVoice(audio, 'square', pat.overdrive ? 4200 : 3200, 1800, 0.025, 0.035);
    }
  }

  function scheduleMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = 0;
    }
    if (!musicState.active || muted) return;
    const pat = musicPatternFor(musicState.phase, musicState.overdrive);
    musicTimer = setInterval(triggerMusicStep, pat.stepMs);
  }

  return {
    resume() {
      const audio = ensureCtx();
      if (audio && audio.state === 'suspended') audio.resume();
    },
    setMuted(value) {
      muted = Boolean(value);
      if (muted && musicTimer) {
        clearInterval(musicTimer);
        musicTimer = 0;
      } else if (!muted && musicState.active) {
        scheduleMusic();
      }
    },
    isMuted() { return muted; },
    setMusicState(next) {
      const prev = musicState;
      musicState = { ...musicState, ...next };
      if (!musicState.active) {
        if (musicTimer) {
          clearInterval(musicTimer);
          musicTimer = 0;
        }
        musicStep = 0;
        return;
      }
      if (!prev.active || prev.phase !== musicState.phase || prev.overdrive !== musicState.overdrive) {
        scheduleMusic();
      }
    },
    stopMusic() {
      musicState = { ...musicState, active: false };
      if (musicTimer) {
        clearInterval(musicTimer);
        musicTimer = 0;
      }
      musicStep = 0;
    },
    play(event, pitchMultiplier = 1) {
      if (muted) return false;
      const tone = toneFor(event);
      if (!tone) return false;
      const audio = ensureCtx();
      if (!audio) return false;
      if (audio.state === 'suspended') audio.resume();
      const mult = Math.max(0.5, Math.min(2, Number(pitchMultiplier) || 1));
      const durSec = tone.durationMs / 1000;
      playVoice(audio, tone.type, tone.freq * mult, tone.freqEnd * mult, durSec, tone.gain);
      if (tone.harmonic) {
        playVoice(audio, 'sine', tone.freq * mult * tone.harmonic, tone.freqEnd * mult * tone.harmonic, durSec * 0.9, tone.gain * 0.42, 0.015);
      }
      return true;
    },
  };
}
