// Flickline sound, WebAudio tones only, no audio files, no network.
// toneFor is pure and tested. The player needs a user gesture first,
// so the AudioContext is created lazily on the first play call.

export function toneFor(event) {
  const tones = {
    start: { freq: 523, freqEnd: 784, durationMs: 140, type: 'sine', gain: 0.15 },
    hit: { freq: 880, freqEnd: 880, durationMs: 60, type: 'sine', gain: 0.12 },
    gold: { freq: 1046, freqEnd: 1568, durationMs: 160, type: 'triangle', gain: 0.18 },
    miss: { freq: 220, freqEnd: 160, durationMs: 120, type: 'sawtooth', gain: 0.08 },
    shield: { freq: 660, freqEnd: 660, durationMs: 100, type: 'sine', gain: 0.12 },
    end: { freq: 392, freqEnd: 523, durationMs: 220, type: 'sine', gain: 0.15 },
    rank: { freq: 784, freqEnd: 1046, durationMs: 200, type: 'triangle', gain: 0.15 },
    phase: { freq: 988, freqEnd: 988, durationMs: 80, type: 'sine', gain: 0.1 },
  };
  return tones[event] || null;
}

export function createSound() {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  return {
    setMuted(value) { muted = Boolean(value); },
    isMuted() { return muted; },
    play(event) {
      if (muted) return false;
      const tone = toneFor(event);
      if (!tone) return false;
      const audio = ensureCtx();
      if (!audio) return false;
      if (audio.state === 'suspended') audio.resume();
      const osc = audio.createOscillator();
      const amp = audio.createGain();
      osc.type = tone.type;
      osc.frequency.setValueAtTime(tone.freq, audio.currentTime);
      if (tone.freqEnd !== tone.freq) {
        osc.frequency.exponentialRampToValueAtTime(tone.freqEnd, audio.currentTime + tone.durationMs / 1000);
      }
      amp.gain.setValueAtTime(tone.gain, audio.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + tone.durationMs / 1000);
      osc.connect(amp);
      amp.connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + tone.durationMs / 1000);
      return true;
    },
  };
}
