import test from 'node:test';
import assert from 'node:assert/strict';
import {
  solveKepler,
  computeVisVivaSpeedKmS,
  computeApsidesAU,
  computeOrbitalPosition,
  generateOrbitCurvePoints,
  computeHabitableZoneAU,
  computeHabitableZoneComparison,
  computeLightTimeMinutes,
  computeRelativeGravity,
  computeRelativeWeightKg,
  computeTravelTimeYears,
  computeDistanceTravelTimeDays,
  EARTH_GRAVITY_MS2,
  VOYAGER_1_SPEED_KMS,
  PARKER_PEAK_SPEED_KMS,
  formatEpochDate,
  formatTimeScale,
  createPiecewiseVisualMapper,
  J2000_EPOCH_DAYS,
  MIN_EPOCH_DAYS,
  MAX_EPOCH_DAYS,
  computeLiveEpochDays,
  parseIsoDateToEpochDays,
  computeNextApsideEpochDays,
  computeNextEquinoxSolsticeEpochDays,
  createLogAuVisualMapper,
  mapVisualRadiusForBlend,
  computeTransitGeometry,
  computeTransitLightCurveSample,
  computeTransitLightCurveProfile,
  MISSION_TIMELINES,
  resolveMissionPhase,
} from './orbitalMath';
import { STAR_SYSTEMS } from '../data/starSystems';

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

test('Kopparapu HZ comparison nests conservative inside optimistic across all 4 star systems', () => {
  for (const sys of STAR_SYSTEMS) {
    const cmp = computeHabitableZoneComparison(sys.star.luminositySolar, sys.star.temperatureK);
    assert.ok(
      cmp.optimistic.innerAU < cmp.conservative.innerAU,
      `${sys.id}: optimistic inner should sit closer than conservative inner`,
    );
    assert.ok(
      cmp.conservative.innerAU < cmp.conservative.outerAU,
      `${sys.id}: conservative inner should be less than outer`,
    );
    assert.ok(
      cmp.conservative.outerAU < cmp.optimistic.outerAU,
      `${sys.id}: conservative outer should sit inside optimistic outer`,
    );

    const defaultHz = computeHabitableZoneAU(sys.star.luminositySolar, sys.star.temperatureK);
    assert.equal(defaultHz.mode, 'conservative');
    assert.equal(defaultHz.innerAU, cmp.conservative.innerAU);
    assert.equal(defaultHz.outerAU, cmp.conservative.outerAU);

    if (sys.id === 'trappist-1') {
      assert.equal(cmp.wasClamped, true);
      assert.equal(cmp.clampedTempK, 2600);
    } else {
      assert.equal(cmp.wasClamped, false);
    }
  }
});

test('relative gravity, weight, and travel-time helpers produce physical estimates', () => {
  assert.ok(Math.abs(computeRelativeGravity(EARTH_GRAVITY_MS2) - 1.0) < 1e-6);
  assert.ok(Math.abs(computeRelativeWeightKg(70, 3.7) - 26.41) < 0.05);

  const voyagerProximaYr = computeTravelTimeYears(4.2465, VOYAGER_1_SPEED_KMS);
  const parkerProximaYr = computeTravelTimeYears(4.2465, PARKER_PEAK_SPEED_KMS);
  assert.ok(
    voyagerProximaYr > 74_000 && voyagerProximaYr < 76_000,
    `Unexpected Voyager 1 Proxima time: ${voyagerProximaYr}`,
  );
  assert.ok(
    parkerProximaYr > 6_500 && parkerProximaYr < 6_800,
    `Unexpected Parker peak Proxima time: ${parkerProximaYr}`,
  );
  assert.equal(computeTravelTimeYears(0, VOYAGER_1_SPEED_KMS), 0);

  const auDays = computeDistanceTravelTimeDays(1.0, VOYAGER_1_SPEED_KMS);
  assert.ok(auDays > 100 && auDays < 103, `Unexpected 1 AU travel time: ${auDays}`);
});

test('STAR_SYSTEMS separates true vs visual moon periods and tracks verification statuses', () => {
  const expectedPeriods: Record<string, number> = {
    moon: 27.322,
    phobos: 0.319,
    deimos: 1.263,
    io: 1.769,
    europa: 3.551,
    ganymede: 7.155,
    callisto: 16.689,
    enceladus: 1.37,
    rhea: 4.518,
    titan: 15.945,
    titania: 8.706,
    triton: -5.877,
  };

  let seenMoons = 0;
  for (const sys of STAR_SYSTEMS) {
    for (const planet of sys.planets) {
      for (const moon of planet.moons) {
        seenMoons += 1;
        assert.ok(Number.isFinite(moon.orbitalPeriodDays) && moon.orbitalPeriodDays !== 0);
        assert.ok(Number.isFinite(moon.visualOrbitPeriodDays) && moon.visualOrbitPeriodDays !== 0);
        assert.equal(
          Math.sign(moon.orbitalPeriodDays),
          Math.sign(moon.visualOrbitPeriodDays),
          `${moon.id}: visual direction must match true prograde/retrograde direction`,
        );
        if (moon.id in expectedPeriods) {
          assert.equal(moon.orbitalPeriodDays, expectedPeriods[moon.id]);
        }
      }
    }
  }
  assert.equal(seenMoons, Object.keys(expectedPeriods).length);

  const kepler186f = STAR_SYSTEMS.flatMap((s) => s.planets).find((p) => p.id === 'kepler-186f');
  const proximaD = STAR_SYSTEMS.flatMap((s) => s.planets).find((p) => p.id === 'proxima-d');
  const proximaC = STAR_SYSTEMS.flatMap((s) => s.planets).find((p) => p.id === 'proxima-c');
  assert.equal(kepler186f?.massStatus, 'estimated');
  assert.equal(proximaD?.status, 'confirmed');
  assert.equal(proximaC?.status, 'candidate');
});

test('J2000_EPOCH_DAYS and computeLiveEpochDays produce valid clamped epoch offsets', () => {
  assert.equal(formatEpochDate(J2000_EPOCH_DAYS), '2000-01-01');
  assert.equal(computeLiveEpochDays(Date.UTC(2026, 11, 20, 0, 0, 0)), 0);
  assert.equal(computeLiveEpochDays(Date.UTC(1800, 0, 1, 0, 0, 0)), MIN_EPOCH_DAYS);
  assert.equal(computeLiveEpochDays(Date.UTC(2300, 0, 1, 0, 0, 0)), MAX_EPOCH_DAYS);
  assert.ok(Number.isFinite(computeLiveEpochDays()));
});

test('parseIsoDateToEpochDays validates calendar dates and range bounds strictly', () => {
  assert.equal(parseIsoDateToEpochDays('2026-12-20'), 0);
  assert.equal(formatEpochDate(parseIsoDateToEpochDays('2000-01-01') ?? NaN), '2000-01-01');
  assert.equal(parseIsoDateToEpochDays('2026-02-31'), null);
  assert.equal(parseIsoDateToEpochDays('2026-99-99'), null);
  assert.equal(parseIsoDateToEpochDays('1899-12-31'), null);
  assert.equal(parseIsoDateToEpochDays('2200-01-02'), null);
  assert.equal(parseIsoDateToEpochDays('NaN'), null);
  assert.equal(parseIsoDateToEpochDays(''), null);
  assert.equal(parseIsoDateToEpochDays('2026-12-20T00:00:00Z'), null);
});

test('computeNextApsideEpochDays advances forward to perihelion/aphelion and handles circular orbits', () => {
  const sol = STAR_SYSTEMS.find((s) => s.id === 'solar-system');
  const mercury = sol?.planets.find((p) => p.id === 'mercury');
  assert.ok(sol && mercury);

  const periJump = computeNextApsideEpochDays(mercury.orbit, 0, 'perihelion');
  const apheJump = computeNextApsideEpochDays(mercury.orbit, 0, 'aphelion');

  assert.ok(periJump.epochDays > 0);
  assert.ok(apheJump.epochDays > 0);
  assert.equal(periJump.isNearCircular, false);
  assert.equal(apheJump.isNearCircular, false);

  const periState = computeOrbitalPosition(mercury.orbit, periJump.epochDays, sol.star.massSolar);
  const apheState = computeOrbitalPosition(mercury.orbit, apheJump.epochDays, sol.star.massSolar);

  // True anomaly near 0 (or 2*pi) at perihelion, near pi at aphelion
  const periAngleError = Math.min(
    periState.trueAnomalyRad,
    Math.abs(Math.PI * 2 - periState.trueAnomalyRad),
  );
  const apheAngleError = Math.abs(apheState.trueAnomalyRad - Math.PI);
  assert.ok(periAngleError < 1e-4, `Perihelion anomaly error too large: ${periAngleError}`);
  assert.ok(apheAngleError < 1e-4, `Aphelion anomaly error too large: ${apheAngleError}`);
  assert.ok(periState.velocityKmS > apheState.velocityKmS);
  assert.ok(periState.distanceAU < apheState.distanceAU);

  // Jumping from exact perihelion must still advance strictly forward by ~1 orbital period
  const nextPeri = computeNextApsideEpochDays(mercury.orbit, periJump.epochDays, 'perihelion');
  assert.ok(Math.abs(nextPeri.deltaDays - mercury.orbit.orbitalPeriodDays) < 1e-3);

  // Near-circular orbit (e = 0) stays finite and flags isNearCircular
  const circular = { ...mercury.orbit, eccentricity: 0 };
  const circJump = computeNextApsideEpochDays(circular, 0, 'perihelion');
  assert.equal(circJump.isNearCircular, true);
  assert.ok(Number.isFinite(circJump.epochDays) && circJump.epochDays > 0);
});

test('computeNextEquinoxSolsticeEpochDays jumps strictly forward to approximate UTC dates', () => {
  const mar = computeNextEquinoxSolsticeEpochDays(0, 'vernal-equinox');
  const jun = computeNextEquinoxSolsticeEpochDays(0, 'summer-solstice');
  const sep = computeNextEquinoxSolsticeEpochDays(0, 'autumn-equinox');
  const dec = computeNextEquinoxSolsticeEpochDays(0, 'winter-solstice');

  assert.equal(formatEpochDate(mar), '2027-03-20');
  assert.equal(formatEpochDate(jun), '2027-06-21');
  assert.equal(formatEpochDate(sep), '2027-09-22');
  assert.equal(formatEpochDate(dec), '2026-12-21');

  // When already at or past 2026-12-21T12:00Z, winter solstice advances to 2027-12-21
  const nextDec = computeNextEquinoxSolsticeEpochDays(dec, 'winter-solstice');
  assert.equal(formatEpochDate(nextDec), '2027-12-21');
});

test('createLogAuVisualMapper is strictly monotonic and keeps HZ consistent across all 4 systems', () => {
  for (const sys of STAR_SYSTEMS) {
    const logMap = createLogAuVisualMapper(sys);
    assert.equal(logMap(0), 0);

    // Strictly monotonic across all planets ordered by semi-major axis
    const sorted = [...sys.planets].sort(
      (a, b) => a.orbit.semiMajorAxisAU - b.orbit.semiMajorAxisAU,
    );
    let prevR = sys.star.visualRadius;
    for (const p of sorted) {
      const r = logMap(p.orbit.semiMajorAxisAU);
      assert.ok(Number.isFinite(r) && r > prevR, `${sys.id}/${p.id}: expected r (${r}) > ${prevR}`);
      assert.ok(r <= sys.eclipticRadius, `${sys.id}/${p.id}: expected r (${r}) inside eclipticRadius`);
      prevR = r;
    }

    // Kopparapu conservative & optimistic HZ bounds map monotonically with same mapper
    const hz = computeHabitableZoneComparison(sys.star.luminositySolar, sys.star.temperatureK);
    const optIn = logMap(hz.optimistic.innerAU);
    const conIn = logMap(hz.conservative.innerAU);
    const conOut = logMap(hz.conservative.outerAU);
    const optOut = logMap(hz.optimistic.outerAU);
    assert.ok(optIn < conIn && conIn < conOut && conOut < optOut);

    // Blend endpoints match compressed (0) and log-au (1) exactly
    const sample = sorted[0];
    assert.equal(
      mapVisualRadiusForBlend(sample.orbit.semiMajorAxisAU, sample.orbit.visualRadius, logMap, 0),
      sample.orbit.visualRadius,
    );
    assert.equal(
      mapVisualRadiusForBlend(sample.orbit.semiMajorAxisAU, sample.orbit.visualRadius, logMap, 1),
      logMap(sample.orbit.semiMajorAxisAU),
    );
    const mid = mapVisualRadiusForBlend(
      sample.orbit.semiMajorAxisAU,
      sample.orbit.visualRadius,
      logMap,
      0.5,
    );
    assert.ok(
      Math.abs(mid - (sample.orbit.visualRadius + logMap(sample.orbit.semiMajorAxisAU)) * 0.5) <
        1e-6,
    );
  }
});

test('computeTransitGeometry detects transit, occultation, node crossing, and off-alignment accurately', () => {
  const coplanar = {
    semiMajorAxisAU: 0.05,
    visualRadius: 10,
    eccentricity: 0,
    inclinationDeg: 0,
    longitudeOfAscendingNodeDeg: 0,
    argumentOfPeriapsisDeg: 0,
    meanAnomalyAtEpochDeg: 0,
    orbitalPeriodDays: 10,
  };

  // Along +X at M=0; observer along +X sees a transit (front side, b = 0)
  const transit = computeTransitGeometry(coplanar, 0, 1, 1, 1, { x: 1, y: 0, z: 0 });
  assert.equal(transit.kind, 'transit');
  assert.equal(transit.isFrontSide, true);
  assert.ok(transit.impactParameter < 1e-6);

  // Observer along -X sees an occultation (back side, b = 0)
  const occultation = computeTransitGeometry(coplanar, 0, 1, 1, 1, { x: -1, y: 0, z: 0 });
  assert.equal(occultation.kind, 'occultation');
  assert.equal(occultation.isFrontSide, false);
  assert.ok(occultation.impactParameter < 1e-6);

  // Half-period later, planet is at ascending/descending node crossing for perpendicular observer
  const nodeCheck = computeTransitGeometry(coplanar, 5, 1, 1, 1, { x: 0, y: 1, z: 0 }, 12);
  assert.equal(nodeCheck.kind, 'descending-node');
  assert.equal(nodeCheck.nearNode, 'descending');
  assert.ok(nodeCheck.nodeOffsetDeg < 1e-4);

  // High inclination & away from nodes returns none
  const inclinedOffNode = {
    ...coplanar,
    inclinationDeg: 45,
    meanAnomalyAtEpochDeg: 90,
  };
  const miss = computeTransitGeometry(inclinedOffNode, 0, 1, 1, 1, { x: 0, y: 1, z: 0 }, 12);
  assert.equal(miss.kind, 'none');
  assert.equal(miss.nearNode, null);
  assert.ok(miss.impactParameter > 1);
});

test('mission timeline solver covers all 19 unique catalog missions with accurate phase transitions', () => {
  const uniqueIds = new Set(
    STAR_SYSTEMS.flatMap((s) => s.planets.flatMap((p) => p.missions.map((m) => m.id))),
  );
  assert.equal(uniqueIds.size, 19);
  for (const id of uniqueIds) {
    assert.ok(id in MISSION_TIMELINES, `Missing timeline entry for mission ${id}`);
  }

  // MESSENGER: 2004-08-03 launch -> 2011-03-18 orbit -> 2015-04-30 end
  const baseMs = Date.UTC(2026, 11, 20, 0, 0, 0);
  const toDays = (y: number, m: number, d: number) => (Date.UTC(y, m - 1, d, 12, 0, 0) - baseMs) / 86_400_000;

  assert.equal(resolveMissionPhase('messenger', toDays(2000, 1, 1)).phase, 'pre-launch');
  assert.equal(resolveMissionPhase('messenger', toDays(2004, 8, 10)).phase, 'launch');
  assert.equal(resolveMissionPhase('messenger', toDays(2006, 1, 1)).phase, 'cruise');
  assert.equal(resolveMissionPhase('messenger', toDays(2009, 1, 1)).phase, 'flyby');
  assert.equal(resolveMissionPhase('messenger', toDays(2011, 6, 1)).phase, 'orbit');
  assert.equal(resolveMissionPhase('messenger', toDays(2016, 1, 1)).phase, 'completed');
  assert.equal(resolveMissionPhase('messenger', toDays(2016, 1, 1)).markerVisible, false);

  // Perseverance active surface/extended mission at default epoch 2026-12-20
  const percNow = resolveMissionPhase('perseverance', 0);
  assert.equal(percNow.isActive, true);
  assert.equal(percNow.markerVisible, true);
  assert.equal(percNow.phase, 'extended');

  // Unknown mission safely returns inactive pre-launch
  const unknown = resolveMissionPhase('nonexistent-mission', 0);
  assert.equal(unknown.isActive, false);
  assert.equal(unknown.markerVisible, false);
});

test('transit light-curve solver matches (Rp/R*)^2 depth and stays flat during occultation or miss', () => {
  const coplanar = {
    semiMajorAxisAU: 0.05,
    visualRadius: 10,
    eccentricity: 0,
    inclinationDeg: 0,
    longitudeOfAscendingNodeDeg: 0,
    argumentOfPeriapsisDeg: 0,
    meanAnomalyAtEpochDeg: 0,
    orbitalPeriodDays: 10,
  };

  // Exact central transit (Rp = 1 R_earth, R* = 0.1 R_sun -> ~0.84% dip)
  const expectedRatio = 6_371 / (0.1 * 695_700);
  const expectedDepth = expectedRatio * expectedRatio;

  const front = computeTransitLightCurveSample(coplanar, 0, 0.1, 0.1, 1, { x: 1, y: 0, z: 0 });
  assert.equal(front.isTransiting, true);
  assert.ok(Math.abs(front.depthFraction - expectedDepth) < 1e-9);
  assert.ok(Math.abs(front.relativeFlux - (1 - expectedDepth)) < 1e-9);

  // Far side occultation must stay at baseline flux = 1.0
  const back = computeTransitLightCurveSample(coplanar, 0, 0.1, 0.1, 1, { x: -1, y: 0, z: 0 });
  assert.equal(back.isTransiting, false);
  assert.equal(back.relativeFlux, 1);

  // Profile produces a U-shaped dip centered near x = 0 with edges at baseline flux
  const profile = computeTransitLightCurveProfile(coplanar, 0.2, 0.1, 0.1, 1, { x: 1, y: 0, z: 0 }, 65);
  assert.equal(profile.willTransit, true);
  assert.equal(profile.points.length, 65);
  assert.ok(profile.points[0].flux > 0.9999);
  assert.ok(profile.points[64].flux > 0.9999);
  const minFlux = Math.min(...profile.points.map((p) => p.flux));
  assert.ok(Math.abs(minFlux - (1 - expectedDepth)) < 1e-5);

  // Steeply inclined orbit misses the stellar disk completely (flat baseline)
  const inclined = { ...coplanar, inclinationDeg: 35 };
  const flatProfile = computeTransitLightCurveProfile(inclined, 0, 1, 1, 1, { x: 0, y: 0, z: 1 }, 48);
  assert.equal(flatProfile.willTransit, false);
  assert.ok(flatProfile.points.every((p) => p.flux === 1));
});



