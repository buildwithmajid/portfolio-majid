let audioCtx = null;
let enabled = false;
let ambientNodes = null;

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

function startAmbientGalleryPad() {
  const ctx = getContext();
  if (!ctx || ambientNodes) return;

  const master = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(320, ctx.currentTime);
  filter.Q.setValueAtTime(1.2, ctx.currentTime);

  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.022, ctx.currentTime + 1.4);

  // Subtle warm architectural D-minor-9 harmonic drone (zero distraction, gallery serenity)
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

function stopAmbientGalleryPad() {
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

export function isSoundEnabled() {
  return enabled;
}

export function setSoundEnabled(next) {
  enabled = Boolean(next);
  if (enabled) {
    playShutterClick();
    startAmbientGalleryPad();
  } else {
    stopAmbientGalleryPad();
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
