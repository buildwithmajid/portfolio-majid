import { scrollStore } from './scrollStore';

let audioCtx = null;
let enabled = false;
let ambientNodes = null;
let musicTrack = null; // { el, source, filter, gain, analyser, bins, usingWebAudio }
let fadePauseTimer = 0;

const MUSIC_SRC = '/media/atelier-felt-piano.mp3';
const MUSIC_TARGET_GAIN = 0.44;
const DARK_FILTER_HZ = 2350;
const LIGHT_FILTER_HZ = 14000;

function getContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getTargetFilterFreq(isLight) {
  return isLight ? LIGHT_FILTER_HZ : DARK_FILTER_HZ;
}

// Procedural D-minor-9 drone fallback if MP3 fails offline
function startFallbackDrone() {
  const ctx = getContext();
  if (!ctx || ambientNodes) return;

  const master = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(320, ctx.currentTime);
  filter.Q.setValueAtTime(1.2, ctx.currentTime);

  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.022, ctx.currentTime + 1.4);

  const freqs = [73.42, 110.0, 164.81, 220.0];
  const oscs = freqs.map((f, i) => {
    const osc = ctx.createOscillator();
    osc.type = i % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(f, ctx.currentTime);
    osc.detune.setValueAtTime((i - 1.5) * 3.5, ctx.currentTime);

    const g = ctx.createGain();
    g.gain.setValueAtTime(i === 0 ? 0.45 : 0.18, ctx.currentTime);
    osc.connect(g);
    g.connect(filter);
    osc.start();
    return osc;
  });

  filter.connect(master);
  master.connect(ctx.destination);
  ambientNodes = { master, filter, oscs };
}

function stopFallbackDrone() {
  if (!ambientNodes || !audioCtx) return;
  const { master, oscs } = ambientNodes;
  ambientNodes = null;
  const now = audioCtx.currentTime;
  try {
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    window.setTimeout(() => {
      oscs.forEach((o) => {
        try {
          o.stop();
          o.disconnect();
        } catch {}
      });
    }, 560);
  } catch {}
}

// Lazy-load bespoke Felt Piano & Warm Analog Pad soundtrack only on explicit user opt-in
function ensureMusicTrack() {
  if (typeof window === 'undefined') return null;
  if (musicTrack) return musicTrack;

  const el = new Audio(MUSIC_SRC);
  el.loop = true;
  el.preload = 'auto';
  el.crossOrigin = 'anonymous';

  el.addEventListener('error', () => {
    if (enabled) startFallbackDrone();
  });

  // Pause gently when tab goes into background, resume smoothly when returning
  document.addEventListener('visibilitychange', () => {
    if (!musicTrack) return;
    if (document.hidden && !musicTrack.el.paused) {
      musicTrack.el.pause();
    } else if (!document.hidden && enabled) {
      musicTrack.el.play().catch(() => {});
    }
  });

  const ctx = getContext();
  if (ctx) {
    try {
      const source = ctx.createMediaElementSource(el);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(
        getTargetFilterFreq(scrollStore.theme === 'light'),
        ctx.currentTime
      );
      filter.Q.setValueAtTime(0.65, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      const bins = new Uint8Array(analyser.frequencyBinCount);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(analyser);
      analyser.connect(ctx.destination);

      musicTrack = { el, source, filter, gain, analyser, bins, usingWebAudio: true };
      return musicTrack;
    } catch {
      // Fallback to direct HTMLAudio volume if Web Audio media source is restricted
    }
  }

  el.volume = 0;
  musicTrack = { el, source: null, filter: null, gain: null, analyser: null, bins: null, usingWebAudio: false };
  return musicTrack;
}

function startAtelierSoundtrack() {
  const track = ensureMusicTrack();
  if (!track) {
    startFallbackDrone();
    return;
  }

  if (fadePauseTimer) {
    window.clearTimeout(fadePauseTimer);
    fadePauseTimer = 0;
  }

  const ctx = getContext();
  const playPromise = track.el.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      if (enabled) startFallbackDrone();
    });
  }

  if (track.usingWebAudio && ctx && track.gain && track.filter) {
    const now = ctx.currentTime;
    const isLight = scrollStore.theme === 'light';
    track.filter.frequency.cancelScheduledValues(now);
    track.filter.frequency.setValueAtTime(getTargetFilterFreq(isLight), now);

    track.gain.gain.cancelScheduledValues(now);
    track.gain.gain.setValueAtTime(Math.max(0.0001, track.gain.gain.value), now);
    track.gain.gain.linearRampToValueAtTime(MUSIC_TARGET_GAIN, now + 1.35);
  } else {
    track.el.volume = MUSIC_TARGET_GAIN;
  }
}

function stopAtelierSoundtrack() {
  stopFallbackDrone();
  if (!musicTrack) return;

  const ctx = audioCtx;
  if (musicTrack.usingWebAudio && ctx && musicTrack.gain) {
    const now = ctx.currentTime;
    musicTrack.gain.gain.cancelScheduledValues(now);
    musicTrack.gain.gain.setValueAtTime(Math.max(0.0001, musicTrack.gain.gain.value), now);
    musicTrack.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
    fadePauseTimer = window.setTimeout(() => {
      if (!enabled && musicTrack) {
        musicTrack.el.pause();
      }
      fadePauseTimer = 0;
    }, 560);
  } else {
    musicTrack.el.pause();
  }
}

// Smoothly morphs room acoustics when pulling the brass lamp cord (Warm Night Studio <-> Bright Daylight Gallery)
export function syncAudioThemeAcoustics(isLight) {
  if (!musicTrack || !musicTrack.usingWebAudio || !musicTrack.filter || !audioCtx) return;
  const now = audioCtx.currentTime;
  const targetFreq = getTargetFilterFreq(Boolean(isLight));
  try {
    musicTrack.filter.frequency.cancelScheduledValues(now);
    musicTrack.filter.frequency.setValueAtTime(
      Math.max(200, musicTrack.filter.frequency.value),
      now
    );
    musicTrack.filter.frequency.exponentialRampToValueAtTime(targetFreq, now + 0.65);
  } catch {}
}

export function isSoundEnabled() {
  return enabled;
}

// Returns 3 normalized live frequency bands (0.2..1.0) for the Navbar micro-equalizer
export function getAudioBands() {
  if (!enabled) return [0.22, 0.22, 0.22];
  if (musicTrack?.usingWebAudio && musicTrack.analyser && musicTrack.bins) {
    musicTrack.analyser.getByteFrequencyData(musicTrack.bins);
    const b = musicTrack.bins;
    const low = ((b[1] + b[2] + b[3]) / (3 * 255)) * 1.45;
    const mid = ((b[4] + b[6] + b[8]) / (3 * 255)) * 1.7;
    const high = ((b[10] + b[13] + b[16]) / (3 * 255)) * 2.1;
    const activeEnergy = low + mid + high;
    if (activeEnergy > 0.04) {
      return [
        Math.max(0.22, Math.min(1, 0.22 + low)),
        Math.max(0.28, Math.min(1, 0.25 + mid)),
        Math.max(0.22, Math.min(1, 0.2 + high)),
      ];
    }
  }
  // Gentle organic breathing fallback while audio buffers or in direct HTMLAudio mode
  const t = performance.now() * 0.0032;
  return [
    0.34 + 0.34 * Math.abs(Math.sin(t)),
    0.42 + 0.44 * Math.abs(Math.sin(t * 1.35 + 1.1)),
    0.3 + 0.36 * Math.abs(Math.sin(t * 0.92 + 2.2)),
  ];
}

export function setSoundEnabled(next) {
  enabled = Boolean(next);
  if (enabled) {
    playShutterClick();
    startAtelierSoundtrack();
  } else {
    stopAtelierSoundtrack();
  }
}

export function playShutterClick() {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(140, now + 0.045);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.055, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.06);
}

export function playHoverResonance() {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(310, now);
  osc.frequency.exponentialRampToValueAtTime(360, now + 0.09);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.018, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

export function playChapterSwell() {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(92, now);
  osc.frequency.exponentialRampToValueAtTime(118, now + 0.28);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(260, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.04, now + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.36);
}

export function playCopyChime() {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  [440, 659.25].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.055);
    gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
    gain.gain.linearRampToValueAtTime(0.032, now + idx * 0.055 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.055);
    osc.stop(now + idx * 0.055 + 0.26);
  });
}

// Two-stage brass pull-chain mechanical switch ("tick-clack")
export function playLampSwitch(turningLightOn = true) {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const stages = turningLightOn
    ? [
        { offset: 0, startFreq: 1320, endFreq: 420, dur: 0.028, gain: 0.055 },
        { offset: 0.042, startFreq: 980, endFreq: 260, dur: 0.045, gain: 0.068 },
      ]
    : [
        { offset: 0, startFreq: 960, endFreq: 340, dur: 0.028, gain: 0.052 },
        { offset: 0.042, startFreq: 680, endFreq: 190, dur: 0.048, gain: 0.064 },
      ];

  stages.forEach((s) => {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(s.startFreq, now + s.offset);
    osc.frequency.exponentialRampToValueAtTime(s.endFreq, now + s.offset + s.dur);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(turningLightOn ? 1600 : 1100, now + s.offset);
    filter.Q.setValueAtTime(1.4, now + s.offset);

    gain.gain.setValueAtTime(0.0001, now + s.offset);
    gain.gain.linearRampToValueAtTime(s.gain, now + s.offset + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + s.offset + s.dur + 0.01);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + s.offset);
    osc.stop(now + s.offset + s.dur + 0.015);
  });
}

// Subtle architectural keyframe tick for Agent Tour layer lock-in
export function playBlueprintTick(step = 0) {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  const baseFreq = 620 + (step % 5) * 65;
  osc.type = 'sine';
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, now + 0.022);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.018, now + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.03);
}
