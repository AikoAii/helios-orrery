import test from 'node:test';
import assert from 'node:assert/strict';
import {
  solveKepler,
  computeVisVivaSpeedKmS,
  computeApsidesAU,
  computeOrbitalPosition,
  generateOrbitCurvePoints,
  computeHabitableZoneAU,
  computeLightTimeMinutes,
  formatEpochDate,
  formatTimeScale,
  createPiecewiseVisualMapper,
} from './orbitalMath';

test('solveKepler satisfies M = E - e * sin(E) across eccentricities', () => {
  const eccentricities = [0, 0.0167, 0.2056, 0.5, 0.85];
  const anomalies = [0, 0.4, 1.2, Math.PI, 4.9, 6.1];

  for (const e of eccentricities) {
    for (const M of anomalies) {
      const E = solveKepler(M, e);
      const reconstructed = E - e * Math.sin(E);
      const diff = Math.abs(Math.sin(reconstructed - M));
      assert.ok(diff < 1e-7, `Failed for e=${e}, M=${M}, diff=${diff}`);
    }
  }
});

test('computeVisVivaSpeedKmS matches Earth mean orbital velocity at 1 AU', () => {
  const speed = computeVisVivaSpeedKmS(1.0, 1.0, 1.0);
  assert.ok(Math.abs(speed - 29.7847) < 0.01);
});

test('perihelion speed exceeds aphelion speed for eccentric orbit', () => {
  const { perihelionAU, aphelionAU } = computeApsidesAU(0.387, 0.2056);
  const vPeri = computeVisVivaSpeedKmS(perihelionAU, 0.387, 1.0);
  const vAphe = computeVisVivaSpeedKmS(aphelionAU, 0.387, 1.0);
  assert.ok(perihelionAU < aphelionAU);
  assert.ok(vPeri > vAphe);
  assert.ok(vPeri > 55 && vPeri < 62, `Mercury perihelion speed unexpected: ${vPeri}`);
});

test('computeOrbitalPosition places planet at periapsis when M=0', () => {
  const elements = {
    semiMajorAxisAU: 2.0,
    visualRadius: 20,
    eccentricity: 0.25,
    inclinationDeg: 0,
    longitudeOfAscendingNodeDeg: 0,
    argumentOfPeriapsisDeg: 0,
    meanAnomalyAtEpochDeg: 0,
    orbitalPeriodDays: 100,
  };
  const state = computeOrbitalPosition(elements, 0, 1.0);
  assert.ok(Math.abs(state.distanceAU - 1.5) < 1e-6);
  assert.ok(Math.abs(state.x - 15) < 1e-6);
  assert.ok(Math.abs(state.y) < 1e-6);
  assert.ok(Math.abs(state.z) < 1e-6);

  // Half orbit later should be at aphelion
  const aphe = computeOrbitalPosition(elements, 50, 1.0);
  assert.ok(Math.abs(aphe.distanceAU - 2.5) < 1e-6);
  assert.ok(Math.abs(aphe.x + 25) < 1e-6);
});

test('generateOrbitCurvePoints creates closed loop matching inclination', () => {
  const elements = {
    semiMajorAxisAU: 1.0,
    visualRadius: 10,
    eccentricity: 0.1,
    inclinationDeg: 15,
    longitudeOfAscendingNodeDeg: 0,
    argumentOfPeriapsisDeg: 0,
    meanAnomalyAtEpochDeg: 0,
    orbitalPeriodDays: 365.25,
  };
  const pts = generateOrbitCurvePoints(elements, 64);
  assert.equal(pts.length, 65);
  const first = pts[0];
  const last = pts[pts.length - 1];
  assert.ok(Math.abs(first[0] - last[0]) < 1e-6);
  assert.ok(Math.abs(first[1] - last[1]) < 1e-6);
  assert.ok(Math.abs(first[2] - last[2]) < 1e-6);

  const maxY = Math.max(...pts.map((p) => Math.abs(p[1])));
  assert.ok(maxY > 2.0, 'Inclined orbit should rise out of the ecliptic plane');
});

test('computeHabitableZoneAU places Earth inside the Sun habitable zone', () => {
  const hz = computeHabitableZoneAU(1.0);
  assert.ok(hz.innerAU < 1.0 && hz.outerAU > 1.0);
  assert.ok(Math.abs(hz.optimalAU - 1.0) < 1e-6);
});

test('computeLightTimeMinutes matches ~8.32 minutes for 1 AU', () => {
  const minutes = computeLightTimeMinutes(1.0);
  assert.ok(Math.abs(minutes - 8.3167) < 0.02);
});

test('formatEpochDate and formatTimeScale return readable labels', () => {
  assert.equal(formatEpochDate(0), '2026-12-20');
  assert.equal(formatEpochDate(11), '2026-12-31');
  assert.equal(formatTimeScale(0), 'Paused');
  assert.equal(formatTimeScale(0.5), '12.0 hr/s');
  assert.equal(formatTimeScale(30), '30 d/s');
  assert.equal(formatTimeScale(-10), '-10 d/s');
  assert.equal(formatTimeScale(730.5), '2.00 yr/s');
});

test('createPiecewiseVisualMapper interpolates smoothly between knots', () => {
  const map = createPiecewiseVisualMapper([
    { au: 0, visual: 0 },
    { au: 1, visual: 20 },
    { au: 5, visual: 40 },
  ]);
  assert.equal(map(0.5), 10);
  assert.equal(map(1), 20);
  assert.equal(map(3), 30);
});
