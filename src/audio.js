import { CONFIG } from './config.js';

function loadMuted() {
  try {
    return window.localStorage.getItem(CONFIG.MUTED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMuted(muted) {
  try {
    window.localStorage.setItem(CONFIG.MUTED_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function createAudioController() {
  let ctx = null;
  let muted = loadMuted();

  function getContext() {
    if (muted) {
      return null;
    }
    try {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
          return null;
        }
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function unlock() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return;
      }
      if (!ctx) {
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore audio errors in headless/restricted browsers
    }
  }

  function playTone({
    freq = 440,
    endFreq = null,
    duration = 0.1,
    type = 'square',
    gain = 0.12,
    delay = 0,
  }) {
    const audioCtx = getContext();
    if (!audioCtx) {
      return;
    }
    try {
      const now = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const amp = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freq), now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.linearRampToValueAtTime(gain, now + Math.min(0.012, duration * 0.25));
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(amp);
      amp.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore oscillator errors
    }
  }

  function playNoise({ duration = 0.12, gain = 0.1, freq = 600, delay = 0 }) {
    const audioCtx = getContext();
    if (!audioCtx) {
      return;
    }
    try {
      const sampleRate = audioCtx.sampleRate;
      const length = Math.max(1, Math.floor(sampleRate * duration));
      const buffer = audioCtx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }

      const now = audioCtx.currentTime + delay;
      const source = audioCtx.createBufferSource();
      source.buffer = buffer;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq, now);

      const amp = audioCtx.createGain();
      amp.gain.setValueAtTime(gain, now);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      source.connect(filter);
      filter.connect(amp);
      amp.connect(audioCtx.destination);
      source.start(now);
      source.stop(now + duration + 0.02);
    } catch {
      // Ignore noise buffer errors
    }
  }

  function playStart() {
    playTone({ freq: 330, endFreq: 520, duration: 0.09, type: 'square', gain: 0.09, delay: 0 });
    playTone({ freq: 520, endFreq: 784, duration: 0.13, type: 'square', gain: 0.10, delay: 0.08 });
  }

  function playJump() {
    playTone({ freq: 240, endFreq: 610, duration: 0.12, type: 'square', gain: 0.09 });
  }

  function playLand(fastFall = false) {
    if (fastFall) {
      playNoise({ duration: 0.14, gain: 0.14, freq: 340 });
      playTone({ freq: 150, endFreq: 65, duration: 0.11, type: 'triangle', gain: 0.14 });
    } else {
      playNoise({ duration: 0.06, gain: 0.06, freq: 420 });
      playTone({ freq: 130, endFreq: 75, duration: 0.06, type: 'triangle', gain: 0.07 });
    }
  }

  function playLaneSwitch() {
    playTone({ freq: 280, endFreq: 400, duration: 0.05, type: 'triangle', gain: 0.08 });
  }

  function playGem(combo = 1) {
    const semitoneBoost = Math.min(8, Math.max(0, combo - 1));
    const base = 740 * Math.pow(2, semitoneBoost / 12);
    playTone({ freq: base, endFreq: base * 1.25, duration: 0.08, type: 'triangle', gain: 0.11 });
    playTone({ freq: base * 1.5, duration: 0.09, type: 'sine', gain: 0.08, delay: 0.045 });
  }

  function playNearMiss(combo = 1) {
    const pitch = 520 + Math.min(5, Math.max(0, combo - 1)) * 65;
    playTone({ freq: pitch, endFreq: pitch * 1.35, duration: 0.07, type: 'sawtooth', gain: 0.07 });
    playTone({ freq: pitch * 1.35, endFreq: pitch * 1.65, duration: 0.09, type: 'triangle', gain: 0.08, delay: 0.06 });
  }

  function playPowerUp(kind) {
    if (kind === 'apple') {
      const notes = [523, 659, 784, 1046];
      notes.forEach((f, idx) => {
        playTone({ freq: f, duration: 0.11, type: 'square', gain: 0.085, delay: idx * 0.055 });
      });
    } else if (kind === 'shield') {
      const notes = [440, 587, 880];
      notes.forEach((f, idx) => {
        playTone({ freq: f, duration: 0.12, type: 'triangle', gain: 0.11, delay: idx * 0.06 });
      });
    } else {
      playTone({ freq: 392, endFreq: 784, duration: 0.14, type: 'sawtooth', gain: 0.065 });
      playTone({ freq: 587, endFreq: 988, duration: 0.14, type: 'triangle', gain: 0.09, delay: 0.08 });
    }
  }

  function playSmash() {
    playNoise({ duration: 0.18, gain: 0.16, freq: 900 });
    playTone({ freq: 210, endFreq: 68, duration: 0.16, type: 'square', gain: 0.11 });
  }

  function playShieldBreak() {
    playNoise({ duration: 0.22, gain: 0.14, freq: 1800 });
    playTone({ freq: 880, endFreq: 260, duration: 0.2, type: 'sawtooth', gain: 0.1 });
  }

  function playMilestone() {
    playTone({ freq: 659, duration: 0.08, type: 'square', gain: 0.09, delay: 0 });
    playTone({ freq: 880, duration: 0.14, type: 'square', gain: 0.1, delay: 0.085 });
  }

  function playBiomeChange() {
    playTone({ freq: 392, duration: 0.12, type: 'triangle', gain: 0.09, delay: 0 });
    playTone({ freq: 494, duration: 0.12, type: 'triangle', gain: 0.09, delay: 0.09 });
    playTone({ freq: 659, duration: 0.22, type: 'triangle', gain: 0.1, delay: 0.18 });
  }

  function playGameOver() {
    playNoise({ duration: 0.24, gain: 0.16, freq: 520 });
    playTone({ freq: 260, endFreq: 110, duration: 0.22, type: 'sawtooth', gain: 0.11 });
    playTone({ freq: 145, endFreq: 55, duration: 0.34, type: 'square', gain: 0.09, delay: 0.12 });
  }

  // Mario SFX
  function playQuestionBlock() {
    playTone({ freq: 988, duration: 0.07, type: 'square', gain: 0.095, delay: 0 });
    playTone({ freq: 1319, duration: 0.18, type: 'square', gain: 0.10, delay: 0.065 });
  }

  function playMegaMushroom() {
    const notes = [262, 330, 392, 523, 392, 523, 659, 784, 1046];
    notes.forEach((f, idx) => {
      playTone({ freq: f, duration: 0.065, type: 'square', gain: 0.085, delay: idx * 0.05 });
    });
  }

  // Raiden SFX
  function playVulcanShot() {
    playTone({ freq: 520, endFreq: 190, duration: 0.045, type: 'square', gain: 0.032 });
  }

  function playLaserShot() {
    playTone({ freq: 1280, endFreq: 420, duration: 0.095, type: 'sawtooth', gain: 0.036 });
  }

  function playHitEnemy() {
    playTone({ freq: 340, endFreq: 180, duration: 0.035, type: 'triangle', gain: 0.055 });
  }

  function playEnemyDestroy() {
    playNoise({ duration: 0.16, gain: 0.11, freq: 720 });
    playTone({ freq: 190, endFreq: 55, duration: 0.15, type: 'sawtooth', gain: 0.075 });
  }

  function playWeaponUpgrade() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, idx) => {
      playTone({ freq: f, duration: 0.09, type: 'sawtooth', gain: 0.07, delay: idx * 0.06 });
    });
  }

  function playBossWarning() {
    playTone({ freq: 196, endFreq: 147, duration: 0.24, type: 'sawtooth', gain: 0.11, delay: 0 });
    playTone({ freq: 196, endFreq: 147, duration: 0.24, type: 'sawtooth', gain: 0.11, delay: 0.28 });
    playTone({ freq: 110, duration: 0.36, type: 'square', gain: 0.09, delay: 0.56 });
  }

  function playBossDefeat() {
    playNoise({ duration: 0.35, gain: 0.16, freq: 500, delay: 0 });
    playNoise({ duration: 0.35, gain: 0.14, freq: 800, delay: 0.18 });
    const fanfare = [523, 659, 784, 1046, 1319];
    fanfare.forEach((f, idx) => {
      playTone({ freq: f, duration: 0.14, type: 'square', gain: 0.09, delay: 0.28 + idx * 0.08 });
    });
  }

  function playDoubleJump() {
    playTone({ freq: 392, endFreq: 880, duration: 0.11, type: 'triangle', gain: 0.10 });
  }

  function playRampLaunch() {
    playTone({ freq: 294, endFreq: 988, duration: 0.22, type: 'square', gain: 0.09 });
    playTone({ freq: 587, endFreq: 1319, duration: 0.18, type: 'triangle', gain: 0.08, delay: 0.07 });
  }

  function playBoostPad() {
    playTone({ freq: 440, endFreq: 1175, duration: 0.16, type: 'sawtooth', gain: 0.08 });
    playTone({ freq: 660, endFreq: 1397, duration: 0.18, type: 'square', gain: 0.06, delay: 0.05 });
  }

  function playMissileShot() {
    playNoise({ duration: 0.08, gain: 0.045, freq: 1400 });
    playTone({ freq: 620, endFreq: 240, duration: 0.09, type: 'sawtooth', gain: 0.032 });
  }

  function playMegaBomb() {
    playNoise({ duration: 0.55, gain: 0.20, freq: 620, delay: 0 });
    playTone({ freq: 180, endFreq: 42, duration: 0.52, type: 'sawtooth', gain: 0.14 });
    playTone({ freq: 880, endFreq: 120, duration: 0.40, type: 'square', gain: 0.07, delay: 0.04 });
  }

  function playMeteorWarn() {
    playTone({ freq: 880, endFreq: 660, duration: 0.12, type: 'triangle', gain: 0.06, delay: 0 });
    playTone({ freq: 880, endFreq: 660, duration: 0.12, type: 'triangle', gain: 0.06, delay: 0.15 });
  }

  function playMeteorImpact() {
    playNoise({ duration: 0.18, gain: 0.12, freq: 380 });
    playTone({ freq: 140, endFreq: 55, duration: 0.16, type: 'triangle', gain: 0.09 });
  }

  function playLaserBeam() {
    playTone({ freq: 180, endFreq: 760, duration: 0.18, type: 'sawtooth', gain: 0.09 });
    playNoise({ duration: 0.35, gain: 0.10, freq: 2200, delay: 0.04 });
  }

  function playFeverStart() {
    const notes = [523, 659, 784, 988, 1046, 1319];
    notes.forEach((f, idx) => {
      playTone({ freq: f, duration: 0.11, type: 'square', gain: 0.095, delay: idx * 0.055 });
    });
  }

  function playMissionComplete() {
    playTone({ freq: 659, duration: 0.09, type: 'triangle', gain: 0.10, delay: 0 });
    playTone({ freq: 784, duration: 0.09, type: 'triangle', gain: 0.10, delay: 0.08 });
    playTone({ freq: 1046, duration: 0.22, type: 'triangle', gain: 0.11, delay: 0.16 });
  }

  function playUnlock() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, idx) => {
      playTone({ freq: f, duration: 0.12, type: 'square', gain: 0.09, delay: idx * 0.07 });
    });
  }

  function playCritHit() {
    playTone({ freq: 1180, endFreq: 1680, duration: 0.06, type: 'triangle', gain: 0.09, delay: 0 });
    playTone({ freq: 1560, endFreq: 2090, duration: 0.09, type: 'square', gain: 0.07, delay: 0.045 });
  }

  function playRevive() {
    const notes = [392, 494, 587, 784, 988];
    notes.forEach((f, idx) => {
      playTone({ freq: f, duration: 0.14, type: 'triangle', gain: 0.11, delay: idx * 0.065 });
    });
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    saveMuted(muted);
    if (!muted) {
      unlock();
      playTone({ freq: 660, duration: 0.06, type: 'triangle', gain: 0.08 });
    }
    return muted;
  }

  function dispose() {
    if (ctx) {
      try {
        ctx.close();
      } catch {
        // Ignore close errors
      }
      ctx = null;
    }
  }

  return {
    unlock,
    isMuted,
    toggleMute,
    playStart,
    playJump,
    playLand,
    playLaneSwitch,
    playGem,
    playNearMiss,
    playPowerUp,
    playSmash,
    playShieldBreak,
    playMilestone,
    playBiomeChange,
    playGameOver,
    playQuestionBlock,
    playMegaMushroom,
    playVulcanShot,
    playLaserShot,
    playHitEnemy,
    playEnemyDestroy,
    playWeaponUpgrade,
    playBossWarning,
    playBossDefeat,
    playDoubleJump,
    playRampLaunch,
    playBoostPad,
    playMissileShot,
    playMegaBomb,
    playMeteorWarn,
    playMeteorImpact,
    playLaserBeam,
    playFeverStart,
    playMissionComplete,
    playUnlock,
    playCritHit,
    playRevive,
    dispose,
  };
}
