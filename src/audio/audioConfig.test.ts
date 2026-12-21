import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampVolume,
  computeTimeScaleSonificationFreq,
  createApsideCrossingState,
  DEFAULT_AUDIO_PREFERENCES,
  detectApsideCrossing,
  getSpectralAudioProfile,
  parseAudioPreferences,
  serializeAudioPreferences,
} from './audioConfig';
import { AudioEngine } from './AudioEngine';

test('getSpectralAudioProfile maps G2V vs M-dwarfs with progressive filter darkening', () => {
  const sol = getSpectralAudioProfile('G2V');
  const k186 = getSpectralAudioProfile('M1V');
  const prox = getSpectralAudioProfile('M5.5Ve');
  const t1 = getSpectralAudioProfile('M8V');
  const fallback = getSpectralAudioProfile('unknown-type');

  assert.equal(sol.id, 'sol');
  assert.equal(k186.id, 'm-early');
  assert.equal(prox.id, 'm-mid');
  assert.equal(t1.id, 'm-ultracool');
  assert.equal(fallback.id, 'sol');

  assert.ok(sol.filterCutoffHz > k186.filterCutoffHz);
  assert.ok(k186.filterCutoffHz > prox.filterCutoffHz);
  assert.ok(prox.filterCutoffHz > t1.filterCutoffHz);
  assert.ok(sol.baseFreqHz > t1.baseFreqHz);
});

test('clampVolume and parseAudioPreferences safely sanitize corrupt localStorage data', () => {
  assert.equal(clampVolume(-0.4), 0);
  assert.equal(clampVolume(1.8), 1);
  assert.equal(clampVolume(Number.NaN, 0.3), 0.3);
  assert.equal(clampVolume('not-a-num', 0.4), 0.4);

  assert.deepEqual(parseAudioPreferences(null), DEFAULT_AUDIO_PREFERENCES);
  assert.deepEqual(parseAudioPreferences('{corrupt-json'), DEFAULT_AUDIO_PREFERENCES);
  assert.deepEqual(parseAudioPreferences('[]'), DEFAULT_AUDIO_PREFERENCES);

  const parsed = parseAudioPreferences(
    JSON.stringify({
      masterVolume: 2.5,
      ambientEnabled: false,
      sfxEnabled: 'yes',
      sonificationEnabled: true,
      muted: false, // must NOT be persisted/loaded
    }),
  );
  assert.equal(parsed.masterVolume, 1);
  assert.equal(parsed.ambientEnabled, false);
  assert.equal(parsed.sfxEnabled, true);
  assert.equal(parsed.sonificationEnabled, true);
  assert.equal('muted' in parsed, false);

  const roundTrip = parseAudioPreferences(serializeAudioPreferences(parsed));
  assert.deepEqual(roundTrip, parsed);
});

test('detectApsideCrossing catches 0 <-> 360 wrap-around perihelion and 180 aphelion with cooldown & warp guard', () => {
  let state = createApsideCrossingState();

  // First sample initializes without firing
  let res = detectApsideCrossing(state, {
    bodyId: 'mercury',
    trueAnomalyDeg: 350,
    nowMs: 1000,
    isPlanet: true,
  });
  assert.equal(res.event, null);
  state = res.nextState;

  // Forward wrap-around 350 -> 8 deg = perihelion
  res = detectApsideCrossing(state, {
    bodyId: 'mercury',
    trueAnomalyDeg: 8,
    nowMs: 1200,
    isPlanet: true,
  });
  assert.equal(res.event, 'perihelion');
  state = res.nextState;

  // Crossing again immediately inside cooldown window must be suppressed
  res = detectApsideCrossing(state, {
    bodyId: 'mercury',
    trueAnomalyDeg: 355,
    nowMs: 1500,
    isPlanet: true,
  });
  assert.equal(res.event, null);
  state = res.nextState;

  // Wait past cooldown, cross 180 forward -> aphelion
  state = detectApsideCrossing(state, {
    bodyId: 'mercury',
    trueAnomalyDeg: 172,
    nowMs: 3200,
    isPlanet: true,
  }).nextState;
  res = detectApsideCrossing(state, {
    bodyId: 'mercury',
    trueAnomalyDeg: 186,
    nowMs: 3400,
    isPlanet: true,
  });
  assert.equal(res.event, 'aphelion');
  state = res.nextState;

  // Reverse wrap-around 4 -> 352 after cooldown -> perihelion
  state = detectApsideCrossing(state, {
    bodyId: 'mercury',
    trueAnomalyDeg: 4,
    nowMs: 5200,
    isPlanet: true,
  }).nextState;
  res = detectApsideCrossing(state, {
    bodyId: 'mercury',
    trueAnomalyDeg: 352,
    nowMs: 5400,
    isPlanet: true,
  });
  assert.equal(res.event, 'perihelion');
  state = res.nextState;

  // High-speed rate guard suppresses ultra-fast orbits (e.g., 80 deg in 100ms = 800 deg/s)
  state = detectApsideCrossing(state, {
    bodyId: 'trappist-1b',
    trueAnomalyDeg: 320,
    nowMs: 8000,
    isPlanet: true,
  }).nextState;
  res = detectApsideCrossing(state, {
    bodyId: 'trappist-1b',
    trueAnomalyDeg: 40,
    nowMs: 8100,
    isPlanet: true,
  });
  assert.equal(res.event, null);

  // Manual preset jump (> maxStepJumpDeg) suppresses false trigger
  state = detectApsideCrossing(state, {
    bodyId: 'earth',
    trueAnomalyDeg: 20,
    nowMs: 10000,
    isPlanet: true,
  }).nextState;
  res = detectApsideCrossing(state, {
    bodyId: 'earth',
    trueAnomalyDeg: 200,
    nowMs: 12000,
    isPlanet: true,
  });
  assert.equal(res.event, null);
});

test('computeTimeScaleSonificationFreq rises monotonically across time scale range', () => {
  const slow = computeTimeScaleSonificationFreq(0.1);
  const mid = computeTimeScaleSonificationFreq(10);
  const fast = computeTimeScaleSonificationFreq(200);
  assert.ok(slow < mid && mid < fast);
});

test('AudioEngine acts as a safe no-op in Node without window.AudioContext and starts muted', () => {
  const engine = new AudioEngine(DEFAULT_AUDIO_PREFERENCES, 'G2V');
  assert.equal(engine.isSupported(), false);
  assert.equal(engine.isMuted(), true);

  assert.doesNotThrow(() => {
    engine.setMuted(false);
    engine.setSpectralClass('M8V');
    engine.setPreferences({
      masterVolume: 0.7,
      ambientEnabled: true,
      sfxEnabled: true,
      sonificationEnabled: true,
    });
    engine.playBrassClick();
    engine.playFocusWhoosh(false);
    engine.playFocusWhoosh(true);
    engine.playSystemChime();
    engine.playResolutionChord();
    engine.playTimeScaleTick(12);
    engine.playApsidePing('perihelion');
    engine.dispose();
  });
});
