import test from 'node:test';
import assert from 'node:assert/strict';
import { STAR_SYSTEMS } from '../data/starSystems';
import type { PlanetDefinition } from '../types/orrery';
import { GUIDED_TOURS, validateToursAgainstCatalog } from '../data/tours';
import {
  CHALLENGES,
  evaluateChallenge,
  getValidSolutionsForChallenge,
  type ChallengeContext,
} from '../data/challenges';
import {
  buildComparableCatalog,
  computeDiameterComparison,
  computeHzMembership,
  computeSunDiametersInOneAU,
  computeTrappistVsMercurySummary,
  EXTREME_SCALE_RATIO,
  mapTrueScalePosition,
} from './eduLogic';
import { computeOrbitalPosition, computeNextApsideEpochDays, formatEpochDate } from '../simulation/orbitalMath';

test('buildComparableCatalog includes all stars, planets, and major moons across 6 systems', () => {
  const catalog = buildComparableCatalog(STAR_SYSTEMS);
  const stars = catalog.filter((c) => c.kind === 'star');
  const planets = catalog.filter((c) => c.kind === 'planet');
  const moons = catalog.filter((c) => c.kind === 'moon');

  assert.equal(stars.length, 6);
  assert.equal(planets.length, 32);
  assert.equal(moons.length, 12);

  const proximaC = catalog.find((c) => c.id === 'proxima-c');
  assert.equal(proximaC?.status, 'candidate');
  assert.equal(proximaC?.hasHypotheticalRings, true);
});

test('computeDiameterComparison handles normal ratios and extreme ratio auto-fallback safely', () => {
  // Earth (1.0) vs TRAPPIST-1e (0.92) -> normal relative mode
  const normal = computeDiameterComparison(1.0, 0.92, 'auto', 112);
  assert.equal(normal.isExtreme, false);
  assert.equal(normal.recommendedMode, 'relative');
  assert.equal(normal.effectiveMode, 'relative');
  assert.equal(normal.smallerClampedToFloor, false);
  assert.ok(normal.radiusPxA > normal.radiusPxB);

  // Jupiter (11.21) vs Mercury (0.383) -> ~29.3x extreme ratio -> auto switches to split
  const extremeAuto = computeDiameterComparison(11.21, 0.383, 'auto', 112);
  assert.ok(extremeAuto.ratio > EXTREME_SCALE_RATIO);
  assert.equal(extremeAuto.isExtreme, true);
  assert.equal(extremeAuto.recommendedMode, 'split');
  assert.equal(extremeAuto.effectiveMode, 'split');
  assert.equal(extremeAuto.radiusPxA, extremeAuto.radiusPxB);

  // Sun (~109.2) vs Earth (1.0) forced into relative mode -> smaller clamped to legible floor
  const forcedRel = computeDiameterComparison(109.2, 1.0, 'relative', 112);
  assert.equal(forcedRel.effectiveMode, 'relative');
  assert.equal(forcedRel.smallerClampedToFloor, true);
  assert.ok(forcedRel.radiusPxB >= 1.5);
});

test('mapTrueScalePosition and TRAPPIST-1 vs Mercury comparison match physical values', () => {
  assert.equal(mapTrueScalePosition(0, 10, 'linear'), 0);
  assert.equal(mapTrueScalePosition(5, 10, 'linear'), 0.5);
  assert.equal(mapTrueScalePosition(10, 10, 'linear'), 1);

  const logInner = mapTrueScalePosition(0.02, 0.42, 'log', 0.008);
  const logMid = mapTrueScalePosition(0.06, 0.42, 'log', 0.008);
  const logOuter = mapTrueScalePosition(0.387, 0.42, 'log', 0.008);
  assert.ok(logInner < logMid && logMid < logOuter);

  const sunRatio = computeSunDiametersInOneAU();
  assert.ok(sunRatio > 106 && sunRatio < 109, `Unexpected Sun diameters in 1 AU: ${sunRatio}`);

  const cmp = computeTrappistVsMercurySummary(STAR_SYSTEMS);
  assert.ok(cmp.trappistOutermostAU < cmp.mercuryAU);
  assert.ok(cmp.fitsInsideMercuryCount > 6 && cmp.fitsInsideMercuryCount < 6.5);
});

test('all guided tour systemId and bodyId targets exist in STAR_SYSTEMS', () => {
  const errors = validateToursAgainstCatalog(GUIDED_TOURS, STAR_SYSTEMS);
  assert.deepEqual(errors, []);
  assert.equal(GUIDED_TOURS.length, 4);
});

test('every challenge has at least one valid solution matching starSystems.ts and Kopparapu HZ', () => {
  const trappist = STAR_SYSTEMS.find((s) => s.id === 'trappist-1');
  const solar = STAR_SYSTEMS.find((s) => s.id === 'solar-system');
  const mercury = solar?.planets.find((p) => p.id === 'mercury');
  if (!trappist || !solar || !mercury) {
    assert.fail('Expected trappist-1, solar-system, and mercury in STAR_SYSTEMS');
  }

  // Verify exact TRAPPIST-1 HZ lists match runtime computeHzMembership
  const conservativeIds = getValidSolutionsForChallenge('trappist-conservative-hz', STAR_SYSTEMS);
  const optimisticOnlyIds = getValidSolutionsForChallenge('trappist-optimistic-only', STAR_SYSTEMS);
  assert.deepEqual(conservativeIds, ['trappist-1e', 'trappist-1f', 'trappist-1g']);
  assert.deepEqual(optimisticOnlyIds, ['trappist-1d']);
  for (const id of conservativeIds) {
    const found: PlanetDefinition | undefined = trappist.planets.find((p) => p.id === id);
    assert.notEqual(found, undefined);
    if (found) {
      assert.equal(computeHzMembership(trappist, found.orbit.semiMajorAxisAU).inConservative, true);
    }
  }
  for (const id of optimisticOnlyIds) {
    const found: PlanetDefinition | undefined = trappist.planets.find((p) => p.id === id);
    assert.notEqual(found, undefined);
    if (found) {
      const hz = computeHzMembership(trappist, found.orbit.semiMajorAxisAU);
      assert.equal(hz.inOptimistic, true);
      assert.equal(hz.inConservative, false);
    }
  }

  // Every challenge must have >= 1 valid solution and evaluate true when solved
  const peri = computeNextApsideEpochDays(mercury.orbit, 0, 'perihelion');
  const periState = computeOrbitalPosition(mercury.orbit, peri.epochDays, solar.star.massSolar);

  const baseCtx: ChallengeContext = {
    systemId: 'solar-system',
    selectedBodyId: null,
    telemetry: {
      epochDays: peri.epochDays,
      epochDateLabel: formatEpochDate(peri.epochDays),
      bodyId: 'mercury',
      distanceAU: periState.distanceAU,
      velocityKmS: periState.velocityKmS,
      trueAnomalyDeg: (periState.trueAnomalyRad * 180) / Math.PI,
      phasePct: periState.phase * 100,
      perihelionAU: mercury.orbit.semiMajorAxisAU * (1 - mercury.orbit.eccentricity),
      aphelionAU: mercury.orbit.semiMajorAxisAU * (1 + mercury.orbit.eccentricity),
      lightTimeMinutes: 0,
    },
    openedTrueScale: false,
    openedCompareCrossSystem: false,
    scaleMode: 'compressed',
    cameraPreset: 'ecliptic',
  };

  assert.deepEqual(
    getValidSolutionsForChallenge('lhs1140-water-world', STAR_SYSTEMS),
    ['lhs-1140b'],
  );
  assert.equal(
    getValidSolutionsForChallenge('hd110067-resonant-transit', STAR_SYSTEMS).length,
    6,
  );

  for (const ch of CHALLENGES) {
    const solutions = getValidSolutionsForChallenge(ch.id, STAR_SYSTEMS);
    assert.ok(solutions.length > 0, `Challenge ${ch.id} has no valid solution`);

    const solvedCtx: ChallengeContext = {
      ...baseCtx,
      systemId:
        ch.id === 'hd110067-resonant-transit'
          ? 'hd-110067'
          : ch.id === 'lhs1140-water-world'
            ? 'lhs-1140'
            : baseCtx.systemId,
      selectedBodyId:
        ch.id === 'mercury-perihelion'
          ? 'mercury'
          : ch.id === 'use-true-scale' ||
              ch.id === 'use-compare-mode' ||
              ch.id === 'use-log-au'
            ? null
            : solutions[0],
      openedTrueScale: ch.id === 'use-true-scale',
      openedCompareCrossSystem: ch.id === 'use-compare-mode',
      scaleMode: ch.id === 'use-log-au' ? 'log-au' : 'compressed',
      cameraPreset: ch.id === 'hd110067-resonant-transit' ? 'side' : 'ecliptic',
    };
    assert.equal(
      evaluateChallenge(ch.id, solvedCtx, STAR_SYSTEMS),
      true,
      `Challenge ${ch.id} should pass with valid solution`,
    );
  }
});
