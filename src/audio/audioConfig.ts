export interface AudioPreferences {
  masterVolume: number; // 0..1
  ambientEnabled: boolean;
  sfxEnabled: boolean;
  sonificationEnabled: boolean;
}

export const AUDIO_PREFS_STORAGE_KEY = 'helios-orrery:audio-v1';

export const DEFAULT_AUDIO_PREFERENCES: AudioPreferences = {
  masterVolume: 0.5,
  ambientEnabled: true,
  sfxEnabled: true,
  sonificationEnabled: false,
};

export interface SpectralAudioProfile {
  id: 'sol' | 'm-early' | 'm-mid' | 'm-ultracool';
  baseFreqHz: number;
  fifthFreqHz: number;
  octaveFreqHz: number;
  filterCutoffHz: number;
  filterQ: number;
  lfoRateHz: number;
  harmonicTrim: number; // blends warm triangle layer for brighter stars
  gainTrim: number;
}

const SPECTRAL_PROFILES: Record<SpectralAudioProfile['id'], SpectralAudioProfile> = {
  sol: {
    id: 'sol',
    baseFreqHz: 65.41, // C2
    fifthFreqHz: 98.0, // G2
    octaveFreqHz: 130.81, // C3
    filterCutoffHz: 360,
    filterQ: 1.4,
    lfoRateHz: 0.08,
    harmonicTrim: 0.42,
    gainTrim: 1.0,
  },
  'm-early': {
    id: 'm-early',
    baseFreqHz: 55.0, // A1 (M1V Kepler-186)
    fifthFreqHz: 82.41, // E2
    octaveFreqHz: 110.0, // A2
    filterCutoffHz: 270,
    filterQ: 1.8,
    lfoRateHz: 0.065,
    harmonicTrim: 0.18,
    gainTrim: 0.96,
  },
  'm-mid': {
    id: 'm-mid',
    baseFreqHz: 49.0, // G1 (M5.5Ve Proxima Centauri)
    fifthFreqHz: 73.42, // D2
    octaveFreqHz: 98.0, // G2
    filterCutoffHz: 225,
    filterQ: 2.0,
    lfoRateHz: 0.09,
    harmonicTrim: 0.1,
    gainTrim: 0.92,
  },
  'm-ultracool': {
    id: 'm-ultracool',
    baseFreqHz: 43.65, // F1 (M8V TRAPPIST-1)
    fifthFreqHz: 65.41, // C2
    octaveFreqHz: 87.31, // F2
    filterCutoffHz: 185,
    filterQ: 2.2,
    lfoRateHz: 0.05,
    harmonicTrim: 0.04,
    gainTrim: 0.9,
  },
};

/**
 * Maps a star spectral classification (e.g. G2V, M1V, M5.5Ve, M8V) to a harmonic
 * ambient bed profile. Warmer/brighter stars open the low-pass filter and add a
 * gentle triangle harmonic; ultra-cool red dwarfs stay deeper and softer.
 */
export function getSpectralAudioProfile(spectralClass: string): SpectralAudioProfile {
  const normalized = (spectralClass ?? '').trim().toUpperCase();
  if (normalized.startsWith('M')) {
    const numMatch = normalized.match(/^M(\d+(?:\.\d+)?)/);
    const subClass = numMatch ? Number.parseFloat(numMatch[1]) : 5;
    if (subClass >= 7) return SPECTRAL_PROFILES['m-ultracool'];
    if (subClass >= 4) return SPECTRAL_PROFILES['m-mid'];
    return SPECTRAL_PROFILES['m-early'];
  }
  return SPECTRAL_PROFILES.sol;
}

export function clampVolume(
  value: unknown,
  fallback = DEFAULT_AUDIO_PREFERENCES.masterVolume,
): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(1, num));
}

/**
 * Parses persisted audio preferences safely (never stores `muted`, which is
 * always forced to `true` on every page load for autoplay safety).
 */
export function parseAudioPreferences(raw: string | null | undefined): AudioPreferences {
  if (!raw || typeof raw !== 'string') {
    return { ...DEFAULT_AUDIO_PREFERENCES };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_AUDIO_PREFERENCES };
    }
    const obj = parsed as Record<string, unknown>;
    return {
      masterVolume: clampVolume(obj.masterVolume, DEFAULT_AUDIO_PREFERENCES.masterVolume),
      ambientEnabled:
        typeof obj.ambientEnabled === 'boolean'
          ? obj.ambientEnabled
          : DEFAULT_AUDIO_PREFERENCES.ambientEnabled,
      sfxEnabled:
        typeof obj.sfxEnabled === 'boolean'
          ? obj.sfxEnabled
          : DEFAULT_AUDIO_PREFERENCES.sfxEnabled,
      sonificationEnabled:
        typeof obj.sonificationEnabled === 'boolean'
          ? obj.sonificationEnabled
          : DEFAULT_AUDIO_PREFERENCES.sonificationEnabled,
    };
  } catch {
    return { ...DEFAULT_AUDIO_PREFERENCES };
  }
}

export function serializeAudioPreferences(prefs: AudioPreferences): string {
  return JSON.stringify({
    masterVolume: clampVolume(prefs.masterVolume),
    ambientEnabled: Boolean(prefs.ambientEnabled),
    sfxEnabled: Boolean(prefs.sfxEnabled),
    sonificationEnabled: Boolean(prefs.sonificationEnabled),
  });
}

export type ApsideEvent = 'perihelion' | 'aphelion';

export interface ApsideCrossingState {
  lastBodyId: string | null;
  lastAnomalyDeg: number | null;
  lastEventTimeMs: number;
  lastCheckTimeMs: number;
}

export interface ApsideSample {
  bodyId: string;
  trueAnomalyDeg: number;
  nowMs: number;
  isPlanet: boolean;
}

export interface ApsideGuardOptions {
  cooldownMs?: number;
  maxDegPerSec?: number;
  maxStepJumpDeg?: number;
}

export function createApsideCrossingState(): ApsideCrossingState {
  return {
    lastBodyId: null,
    lastAnomalyDeg: null,
    lastEventTimeMs: -Infinity,
    lastCheckTimeMs: -Infinity,
  };
}

function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

/**
 * Signed shortest angular delta from `prevDeg` to `currDeg` in (-180, 180].
 */
function shortestSignedDeltaDeg(prevDeg: number, currDeg: number): number {
  const raw = normalizeDeg(currDeg) - normalizeDeg(prevDeg);
  if (raw > 180) return raw - 360;
  if (raw <= -180) return raw + 360;
  return raw;
}

/**
 * Detects perihelion (0° / 360° wrap-around) and aphelion (180°) crossings
 * with jump suppression, angular speed rate-limiting, and cooldown gating so
 * high simulation speeds on Mercury or TRAPPIST-1 never turn into noisy chime spam.
 */
export function detectApsideCrossing(
  state: ApsideCrossingState,
  sample: ApsideSample,
  options?: ApsideGuardOptions,
): { event: ApsideEvent | null; nextState: ApsideCrossingState } {
  const cooldownMs = options?.cooldownMs ?? 1600;
  const maxDegPerSec = options?.maxDegPerSec ?? 180;
  const maxStepJumpDeg = options?.maxStepJumpDeg ?? 110;

  if (!sample.isPlanet || !Number.isFinite(sample.trueAnomalyDeg)) {
    return {
      event: null,
      nextState: {
        lastBodyId: sample.bodyId,
        lastAnomalyDeg: null,
        lastEventTimeMs: state.lastEventTimeMs,
        lastCheckTimeMs: sample.nowMs,
      },
    };
  }

  const currDeg = normalizeDeg(sample.trueAnomalyDeg);
  if (state.lastBodyId !== sample.bodyId || state.lastAnomalyDeg === null) {
    return {
      event: null,
      nextState: {
        lastBodyId: sample.bodyId,
        lastAnomalyDeg: currDeg,
        lastEventTimeMs: state.lastEventTimeMs,
        lastCheckTimeMs: sample.nowMs,
      },
    };
  }

  const prevDeg = state.lastAnomalyDeg;
  const deltaDeg = shortestSignedDeltaDeg(prevDeg, currDeg);
  const absDelta = Math.abs(deltaDeg);
  const dtSec = Number.isFinite(state.lastCheckTimeMs)
    ? Math.max((sample.nowMs - state.lastCheckTimeMs) / 1000, 0)
    : 0;

  const baseNext: ApsideCrossingState = {
    lastBodyId: sample.bodyId,
    lastAnomalyDeg: currDeg,
    lastEventTimeMs: state.lastEventTimeMs,
    lastCheckTimeMs: sample.nowMs,
  };

  // Ignore manual epoch jumps / scrubbing leaps and ultra-fast orbital speeds
  if (absDelta < 0.001 || absDelta > maxStepJumpDeg) {
    return { event: null, nextState: baseNext };
  }
  if (dtSec > 0.005 && absDelta / dtSec > maxDegPerSec) {
    return { event: null, nextState: baseNext };
  }

  // Enforce cooldown between chimes
  if (sample.nowMs - state.lastEventTimeMs < cooldownMs) {
    return { event: null, nextState: baseNext };
  }

  let detected: ApsideEvent | null = null;

  // Perihelion wraps across 0° ↔ 360° (forward: prev high -> curr low, reverse: prev low -> curr high)
  if ((deltaDeg > 0 && prevDeg > currDeg) || (deltaDeg < 0 && prevDeg < currDeg)) {
    detected = 'perihelion';
  } else {
    // Aphelion crosses 180° smoothly without wrap-around
    const crossedForward = deltaDeg > 0 && prevDeg < 180 && currDeg >= 180;
    const crossedReverse = deltaDeg < 0 && prevDeg > 180 && currDeg <= 180;
    if (crossedForward || crossedReverse) {
      detected = 'aphelion';
    }
  }

  if (!detected) {
    return { event: null, nextState: baseNext };
  }

  return {
    event: detected,
    nextState: {
      ...baseNext,
      lastEventTimeMs: sample.nowMs,
    },
  };
}

/**
 * Maps absolute simulation time scale (days/sec) logarithmically to a gentle
 * crystalline feedback frequency for optional slider scrubbing sonification.
 */
export function computeTimeScaleSonificationFreq(daysPerSecond: number): number {
  const mag = Math.max(0.01, Math.min(400, Math.abs(daysPerSecond) || 0.01));
  const norm = (Math.log10(mag) + 2) / 4.6; // ~[0..1] across 0.01..400 d/s
  const clamped = Math.max(0, Math.min(1, norm));
  return 180 + clamped * 360;
}

export interface VelocityDroneModulation {
  /** Clamped vis-viva velocity ratio relative to mean orbital speed [0.5..2.0] */
  velocityRatio: number;
  /** Target low-pass filter cutoff frequency in Hz [90..1200] */
  cutoffHz: number;
  /** Subtle harmonic detune offset in cents [-14..14] */
  detuneCents: number;
}

/**
 * Computes smooth, bounded spectral drone modulation from the active planet's
 * instantaneous vis-viva speed ratio (`v / v_mean`) and simulation time scale.
 * Safely guards against NaN, Infinity, zero, and extreme orbital speeds.
 */
export function computeVelocityDroneModulation(
  velocityKmS: number,
  meanSpeedKmS: number,
  daysPerSecond: number,
  baseCutoffHz: number,
): VelocityDroneModulation {
  const safeBase = Number.isFinite(baseCutoffHz) ? Math.max(110, Math.min(900, baseCutoffHz)) : 320;
  const hasValidRatio =
    Number.isFinite(velocityKmS) &&
    Number.isFinite(meanSpeedKmS) &&
    velocityKmS > 0 &&
    meanSpeedKmS > 0;
  const rawRatio = hasValidRatio ? velocityKmS / meanSpeedKmS : 1.0;
  const velocityRatio = Math.max(0.5, Math.min(2.0, rawRatio));

  // Centered logarithmic offset in [-1..+1] around v = v_mean
  const ratioNorm = Math.max(-1, Math.min(1, Math.log2(velocityRatio)));

  // Gentle time-scale opening factor in [0..1]
  const absRate = Number.isFinite(daysPerSecond) ? Math.abs(daysPerSecond) : 0;
  const speedNorm =
    absRate > 0.05
      ? Math.max(0, Math.min(1, (Math.log10(Math.min(400, absRate)) + 1.3) / 3.9))
      : 0;

  const cutoffHz = Math.max(
    90,
    Math.min(1200, safeBase * (1 + ratioNorm * 0.42 + speedNorm * 0.16)),
  );
  const detuneCents = Math.max(-14, Math.min(14, ratioNorm * 9.0 + speedNorm * 4.0));

  return {
    velocityRatio,
    cutoffHz,
    detuneCents,
  };
}

