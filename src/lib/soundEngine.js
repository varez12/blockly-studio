const NOTE_FREQS = {
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
};

const INSTRUMENT_PROFILES = {
  piano: { wave: 'triangle', gain: 0.28, cutoff: 0 },
  flute: { wave: 'sine', gain: 0.26, cutoff: 0 },
  violin: { wave: 'sawtooth', gain: 0.16, cutoff: 1450 },
  guitar: { wave: 'triangle', gain: 0.27, cutoff: 1800 },
  marimba: { wave: 'sine', gain: 0.32, cutoff: 0 },
  trumpet: { wave: 'sawtooth', gain: 0.2, cutoff: 1800 },
  banjo: { wave: 'triangle', gain: 0.28, cutoff: 2600 },
  drum: { wave: 'triangle', gain: 0.32, cutoff: 340 },
  choir: { wave: 'sine', gain: 0.25, cutoff: 1200 },
};

let sharedCtx = null;

function getOrCreateCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new Ctx();
  }
  return sharedCtx;
}

/**
 * Harus dipanggil sinkron di dalam handler klik pengguna (mis. tombol Jalankan)
 * agar browser tidak memblokir AudioContext saat nada diputar setelah await/delay.
 */
export function unlockAudio() {
  try {
    const ctx = getOrCreateCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    // Putar buffer senyap 1-sampel untuk membuka kunci WebAudio di Chromium/Safari/WebView
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    /* abaikan bila audio tidak tersedia */
  }
}

async function ensureRunningCtx() {
  try {
    const ctx = getOrCreateCtx();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      await Promise.race([
        ctx.resume().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 80)),
      ]);
    }
    return ctx;
  } catch {
    return null;
  }
}

function scheduleTone(
  ctx,
  freq,
  startOffsetSec = 0,
  durationSec = 0.25,
  type = 'triangle',
  gainLevel = 0.28,
  cutoffHz = 0
) {
  const start = ctx.currentTime + Math.max(0, startOffsetSec);
  const dur = Math.max(0.05, Math.min(2.5, Number(durationSec) || 0.25));
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  // Envelope Attack-Sustain-Release agar nada terdengar jelas dan tidak terlalu pelan
  const attackEnd = start + Math.min(0.015, dur * 0.25);
  const holdEnd = start + Math.max(attackEnd - start + 0.005, dur * 0.72);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainLevel, attackEnd);
  gain.gain.linearRampToValueAtTime(gainLevel * 0.85, holdEnd);
  gain.gain.exponentialRampToValueAtTime(0.0008, start + dur);

  if (cutoffHz > 0 && ctx.createBiquadFilter) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, start);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export async function playToneHz(
  freq,
  durationSec = 0.25,
  type = 'triangle',
  gainLevel = 0.28,
  cutoffHz = 0
) {
  try {
    const ctx = await ensureRunningCtx();
    if (!ctx) return;
    scheduleTone(ctx, freq, 0, durationSec, type, gainLevel, cutoffHz);
  } catch {
    /* abaikan bila audio diblokir browser */
  }
}

export async function playInstrumentNote(
  noteName = 'C4',
  durationSec = 0.25,
  instrument = 'piano',
  muted = false
) {
  if (muted) return;
  const freq = NOTE_FREQS[String(noteName).toUpperCase()] || NOTE_FREQS.C4;
  const prof = INSTRUMENT_PROFILES[instrument] || INSTRUMENT_PROFILES.piano;
  await playToneHz(freq, durationSec, prof.wave, prof.gain, prof.cutoff);
}

export async function playMusicalNote(noteName = 'C4', durationSec = 0.25, muted = false) {
  await playInstrumentNote(noteName, durationSec, 'piano', muted);
}

export async function playSoundFx(kind = 'pop', muted = false) {
  if (muted) return;
  try {
    const ctx = await ensureRunningCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'coin') {
      scheduleTone(ctx, 987.77, 0, 0.09, 'sine', 0.24);
      scheduleTone(ctx, 1318.51, 0.075, 0.18, 'sine', 0.24);
      return;
    }
    if (kind === 'win') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        scheduleTone(ctx, f, idx * 0.095, 0.18, 'triangle', 0.25);
      });
      return;
    }
    if (kind === 'bump') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
      return;
    }

    // default 'pop'
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    /* abaikan */
  }
}
