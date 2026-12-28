import type { LiveTelemetrySnapshot } from '../types/orrery';
import {
  clampVolume,
  computeTimeScaleSonificationFreq,
  computeVelocityDroneModulation,
  createApsideCrossingState,
  DEFAULT_AUDIO_PREFERENCES,
  detectApsideCrossing,
  getSpectralAudioProfile,
  type ApsideCrossingState,
  type ApsideEvent,
  type AudioPreferences,
} from './audioConfig';

interface TelemetrySubscribable {
  getSnapshot(): LiveTelemetrySnapshot;
  subscribe(listener: () => void): () => void;
}

type AudioContextCtor = new () => AudioContext;

function resolveAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

/**
 * Zero-asset procedural Web Audio API synthesizer for Helios Orrery.
 * - Defaults to `muted: true` on every session (never creates AudioContext before user gesture).
 * - Smooth parameter ramping (`setTargetAtTime` / `linearRampToValueAtTime`) prevents clicks/pops.
 * - Soft `DynamicsCompressorNode` limiter guards master output against clipping.
 * - Auto-suspends on `visibilitychange` when tab is hidden.
 * - Completely safe no-op fallback in Node / headless / restricted environments.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sonificationGain: GainNode | null = null;

  // Ambient space bed oscillators (never stopped until dispose so crossfades stay click-free)
  private ambFilter: BiquadFilterNode | null = null;
  private oscBase: OscillatorNode | null = null;
  private oscFifth: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private harmonicGain: GainNode | null = null;
  private ambLfo: OscillatorNode | null = null;
  private ambLfoGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private muted = true;
  private prefs: AudioPreferences;
  private spectralClass: string;
  private disposed = false;

  // Non-React telemetry subscription for perihelion/aphelion sonification & velocity modulation
  private telemetryUnsub: (() => void) | null = null;
  private apsideState: ApsideCrossingState = createApsideCrossingState();
  private lastScrubPingMs = 0;
  private currentTimeScale = 12;
  private currentVelocityKmS = 0;
  private currentMeanSpeedKmS = 0;

  private readonly onVisibilityChange = () => {
    if (this.disposed || !this.ctx) return;
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      if (this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else if (!this.muted && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
      this.applyMixGains(0.18);
    }
  };

  constructor(
    initialPrefs: AudioPreferences = DEFAULT_AUDIO_PREFERENCES,
    initialSpectralClass = 'G2V',
  ) {
    this.prefs = {
      masterVolume: clampVolume(initialPrefs.masterVolume),
      ambientEnabled: Boolean(initialPrefs.ambientEnabled),
      sfxEnabled: Boolean(initialPrefs.sfxEnabled),
      sonificationEnabled: Boolean(initialPrefs.sonificationEnabled),
    };
    this.spectralClass = initialSpectralClass;
  }

  public isSupported(): boolean {
    return resolveAudioContextCtor() !== null;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getPreferences(): AudioPreferences {
    return { ...this.prefs };
  }

  /** Lazily initializes Web Audio graph ONLY on explicit user unmute gesture. */
  private ensureGraph(): AudioContext | null {
    if (this.disposed) return null;
    if (this.ctx) return this.ctx;
    const Ctor = resolveAudioContextCtor();
    if (!Ctor) return null;

    try {
      const ctx = new Ctor();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 18;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.18;
      limiter.connect(ctx.destination);

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0;
      masterGain.connect(limiter);

      const ambientGain = ctx.createGain();
      ambientGain.gain.value = 0;
      ambientGain.connect(masterGain);

      const sfxGain = ctx.createGain();
      sfxGain.gain.value = this.prefs.sfxEnabled ? 1 : 0;
      sfxGain.connect(masterGain);

      const sonificationGain = ctx.createGain();
      sonificationGain.gain.value = this.prefs.sonificationEnabled ? 0.85 : 0;
      sonificationGain.connect(masterGain);

      // Ambient pad: 2 pure sine oscillators + 1 warm triangle harmonic blended by spectral class
      const profile = getSpectralAudioProfile(this.spectralClass);
      const ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = profile.filterCutoffHz;
      ambFilter.Q.value = profile.filterQ;
      ambFilter.connect(ambientGain);

      const oscBase = ctx.createOscillator();
      oscBase.type = 'sine';
      oscBase.frequency.value = profile.baseFreqHz;
      const baseGain = ctx.createGain();
      baseGain.gain.value = 0.11;
      oscBase.connect(baseGain);
      baseGain.connect(ambFilter);

      const oscFifth = ctx.createOscillator();
      oscFifth.type = 'sine';
      oscFifth.frequency.value = profile.fifthFreqHz;
      const fifthGain = ctx.createGain();
      fifthGain.gain.value = 0.065;
      oscFifth.connect(fifthGain);
      fifthGain.connect(ambFilter);

      const oscHarmonic = ctx.createOscillator();
      oscHarmonic.type = 'triangle';
      oscHarmonic.frequency.value = profile.octaveFreqHz;
      const harmonicGain = ctx.createGain();
      harmonicGain.gain.value = 0.04 * profile.harmonicTrim;
      oscHarmonic.connect(harmonicGain);
      harmonicGain.connect(ambFilter);

      // Slow filter breathing LFO
      const ambLfo = ctx.createOscillator();
      ambLfo.type = 'sine';
      ambLfo.frequency.value = profile.lfoRateHz;
      const ambLfoGain = ctx.createGain();
      ambLfoGain.gain.value = 46;
      ambLfo.connect(ambLfoGain);
      ambLfoGain.connect(ambFilter.frequency);

      oscBase.start();
      oscFifth.start();
      oscHarmonic.start();
      ambLfo.start();

      // Reusable 0.4s mono white-noise buffer for subtle brass clicks & focus whoosh
      const sampleRate = ctx.sampleRate || 44100;
      const length = Math.floor(sampleRate * 0.4);
      const noiseBuffer = ctx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }

      this.ctx = ctx;
      this.limiter = limiter;
      this.masterGain = masterGain;
      this.ambientGain = ambientGain;
      this.sfxGain = sfxGain;
      this.sonificationGain = sonificationGain;
      this.ambFilter = ambFilter;
      this.oscBase = oscBase;
      this.oscFifth = oscFifth;
      this.oscHarmonic = oscHarmonic;
      this.harmonicGain = harmonicGain;
      this.ambLfo = ambLfo;
      this.ambLfoGain = ambLfoGain;
      this.noiseBuffer = noiseBuffer;

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', this.onVisibilityChange);
      }
      return ctx;
    } catch {
      return null;
    }
  }

  private applyMixGains(timeConstant = 0.08) {
    if (!this.ctx || !this.masterGain || !this.ambientGain || !this.sfxGain || !this.sonificationGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const profile = getSpectralAudioProfile(this.spectralClass);
    const targetMaster = this.muted ? 0 : this.prefs.masterVolume * 0.85;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, timeConstant);
    this.ambientGain.gain.setTargetAtTime(
      this.prefs.ambientEnabled && !this.muted ? profile.gainTrim : 0,
      now,
      timeConstant * 2.4,
    );
    this.sfxGain.gain.setTargetAtTime(this.prefs.sfxEnabled ? 1 : 0, now, 0.04);
    this.sonificationGain.gain.setTargetAtTime(
      this.prefs.sonificationEnabled ? 0.85 : 0,
      now,
      0.04,
    );
  }

  public setMuted(muted: boolean) {
    if (this.disposed) return;
    this.muted = muted;
    if (!muted) {
      const ctx = this.ensureGraph();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      this.applyMixGains(0.14);
      this.playBrassClick();
    } else if (this.ctx) {
      this.applyMixGains(0.06);
    }
  }

  public setPreferences(next: AudioPreferences) {
    this.prefs = {
      masterVolume: clampVolume(next.masterVolume, this.prefs.masterVolume),
      ambientEnabled: Boolean(next.ambientEnabled),
      sfxEnabled: Boolean(next.sfxEnabled),
      sonificationEnabled: Boolean(next.sonificationEnabled),
    };
    this.applyMixGains(0.07);
  }

  /** Crossfades ambient bed smoothly to match the active host star's spectral class. */
  public setSpectralClass(spectralClass: string) {
    this.spectralClass = spectralClass;
    if (!this.ctx || !this.oscBase || !this.oscFifth || !this.oscHarmonic || !this.ambFilter || !this.harmonicGain || !this.ambLfo) {
      return;
    }
    const profile = getSpectralAudioProfile(spectralClass);
    const now = this.ctx.currentTime;
    const tau = 0.45;
    this.oscBase.frequency.setTargetAtTime(profile.baseFreqHz, now, tau);
    this.oscFifth.frequency.setTargetAtTime(profile.fifthFreqHz, now, tau);
    this.oscHarmonic.frequency.setTargetAtTime(profile.octaveFreqHz, now, tau);
    this.harmonicGain.gain.setTargetAtTime(0.04 * profile.harmonicTrim, now, tau);
    this.ambFilter.frequency.setTargetAtTime(profile.filterCutoffHz, now, tau);
    this.ambFilter.Q.setTargetAtTime(profile.filterQ, now, tau);
    this.ambLfo.frequency.setTargetAtTime(profile.lfoRateHz, now, tau);
    this.applyMixGains(0.18);
    this.applyDroneModulation(this.currentVelocityKmS, this.currentMeanSpeedKmS, 0.35);
  }

  /** Updates simulation time scale for smooth ambient filter/detune responsiveness. */
  public setTimeScale(daysPerSecond: number) {
    this.currentTimeScale = Number.isFinite(daysPerSecond) ? daysPerSecond : 0;
    this.applyDroneModulation(this.currentVelocityKmS, this.currentMeanSpeedKmS, 0.25);
  }

  /** Smoothly modulates ambient drone filter cutoff & subtle detune via vis-viva ratio. */
  public applyDroneModulation(velocityKmS: number, meanSpeedKmS: number, timeConstant = 0.28) {
    this.currentVelocityKmS = Number.isFinite(velocityKmS) ? velocityKmS : 0;
    this.currentMeanSpeedKmS = Number.isFinite(meanSpeedKmS) ? meanSpeedKmS : 0;
    if (
      this.disposed ||
      this.muted ||
      !this.prefs.ambientEnabled ||
      !this.ctx ||
      !this.ambFilter ||
      !this.oscBase ||
      !this.oscFifth ||
      !this.oscHarmonic
    ) {
      return;
    }
    const profile = getSpectralAudioProfile(this.spectralClass);
    const mod = computeVelocityDroneModulation(
      this.currentVelocityKmS,
      this.currentMeanSpeedKmS,
      this.currentTimeScale,
      profile.filterCutoffHz,
    );
    const now = this.ctx.currentTime;
    const tau = Math.max(0.08, timeConstant);
    this.ambFilter.frequency.setTargetAtTime(mod.cutoffHz, now, tau);
    this.oscBase.detune.setTargetAtTime(mod.detuneCents * 0.6, now, tau);
    this.oscFifth.detune.setTargetAtTime(mod.detuneCents * 0.85, now, tau);
    this.oscHarmonic.detune.setTargetAtTime(mod.detuneCents, now, tau);
  }

  /** Subscribes directly to external telemetryStore outside React render tree. */
  public connectTelemetryStore(
    store: TelemetrySubscribable,
    isPlanetBodyId: (bodyId: string) => boolean,
    getMeanSpeedKmS?: (bodyId: string) => number,
  ) {
    this.telemetryUnsub?.();
    this.apsideState = createApsideCrossingState();
    this.telemetryUnsub = store.subscribe(() => {
      if (this.disposed || this.muted) {
        return;
      }
      const snap = store.getSnapshot();
      const isPlanet = isPlanetBodyId(snap.bodyId);

      // Subtle velocity-ratio drone modulation (ambientEnabled guarded internally)
      const meanSpeed = isPlanet && getMeanSpeedKmS ? getMeanSpeedKmS(snap.bodyId) : 0;
      this.applyDroneModulation(isPlanet ? snap.velocityKmS : 0, meanSpeed, 0.3);

      if (!this.prefs.sonificationEnabled) {
        return;
      }
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const { event, nextState } = detectApsideCrossing(this.apsideState, {
        bodyId: snap.bodyId,
        trueAnomalyDeg: snap.trueAnomalyDeg,
        nowMs,
        isPlanet,
      });
      this.apsideState = nextState;
      if (event) {
        this.playApsidePing(event);
      }
    });
  }

  private canPlaySfx(): boolean {
    return !this.disposed && !this.muted && this.prefs.sfxEnabled && Boolean(this.ctx && this.sfxGain);
  }

  /** Soft mechanical brass observatory click (brief filtered noise burst + muted ping). */
  public playBrassClick() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.Q.setValueAtTime(3.6, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.09, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.032);

    const tick = ctx.createOscillator();
    tick.type = 'triangle';
    tick.frequency.setValueAtTime(520, now);
    tick.frequency.exponentialRampToValueAtTime(300, now + 0.022);
    const tEnv = ctx.createGain();
    tEnv.gain.setValueAtTime(0.0001, now);
    tEnv.gain.linearRampToValueAtTime(0.045, now + 0.003);
    tEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    tick.connect(tEnv);
    tEnv.connect(this.sfxGain);
    tick.start(now);
    tick.stop(now + 0.034);
  }

  /** Thin resonant camera whoosh (shortened & softened when reduceMotion is active). */
  public playFocusWhoosh(reduceMotion = false) {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = reduceMotion ? 0.11 : 0.28;
    const peak = reduceMotion ? 0.03 : 0.068;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(reduceMotion ? 560 : 940, now + dur * 0.55);
    filter.frequency.exponentialRampToValueAtTime(340, now + dur);
    filter.Q.setValueAtTime(2.4, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + dur * 0.22);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  /** Gentle pentatonic shimmer played when switching star systems. */
  public playSystemChime() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5

    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.075;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.055 - idx * 0.008, t0 + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85);

      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t0);
      osc.stop(t0 + 0.9);
    });
  }

  /** Warm resolution chord for completing a Mini-Challenge or finishing a Guided Tour. */
  public playResolutionChord() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freqs = [261.63, 329.63, 392.0, 587.33]; // Cadd9 soft voicing

    freqs.forEach((freq, idx) => {
      const t0 = now + idx * 0.035;
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.048, t0 + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.35);

      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t0);
      osc.stop(t0 + 1.4);
    });
  }

  /** Optional subtle feedback ping when scrubbing the time-scale slider. */
  public playTimeScaleTick(daysPerSecond: number) {
    if (
      this.disposed ||
      this.muted ||
      !this.prefs.sonificationEnabled ||
      !this.ctx ||
      !this.sonificationGain
    ) {
      return;
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastScrubPingMs < 95) return;
    this.lastScrubPingMs = nowMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = computeTimeScaleSonificationFreq(daysPerSecond);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.032, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(env);
    env.connect(this.sonificationGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Delicate ping when the focused planet crosses perihelion or aphelion. */
  public playApsidePing(event: ApsideEvent) {
    if (
      this.disposed ||
      this.muted ||
      !this.prefs.sonificationEnabled ||
      !this.ctx ||
      !this.sonificationGain
    ) {
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = event === 'perihelion' ? 880 : 659.25; // A5 warm vs E5 cool

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.05, now + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

    osc.connect(env);
    env.connect(this.sonificationGain);
    osc.start(now);
    osc.stop(now + 0.66);
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.telemetryUnsub?.();
    this.telemetryUnsub = null;

    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }

    const oscs = [this.oscBase, this.oscFifth, this.oscHarmonic, this.ambLfo];
    for (const osc of oscs) {
      if (osc) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore already stopped oscillators
        }
      }
    }
    this.oscBase = null;
    this.oscFifth = null;
    this.oscHarmonic = null;
    this.ambLfo = null;

    const nodes = [
      this.harmonicGain,
      this.ambLfoGain,
      this.ambFilter,
      this.ambientGain,
      this.sfxGain,
      this.sonificationGain,
      this.masterGain,
      this.limiter,
    ];
    for (const node of nodes) {
      if (node) {
        try {
          node.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }
    }

    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      void ctx.close().catch(() => {});
    }
  }
}
