import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeHabitableZoneComparison,
  KOPPARAPU_TEMP_MIN_K,
} from '../simulation/orbitalMath';
import {
  getStarSystemById,
  STAR_SYSTEMS,
  VERIFIED_DATE,
  VERIFIED_SOURCES,
} from './starSystems';

test('catalog has unique IDs across all systems, stars, planets, and moons', () => {
  const systemIds = new Set<string>();
  const bodyIds = new Set<string>();

  assert.equal(STAR_SYSTEMS.length, 6);

  for (const sys of STAR_SYSTEMS) {
    assert.ok(sys.id.trim().length > 0, 'system id must be non-empty');
    assert.equal(systemIds.has(sys.id), false, `duplicate system id: ${sys.id}`);
    systemIds.add(sys.id);

    assert.equal(bodyIds.has(sys.star.id), false, `duplicate star id: ${sys.star.id}`);
    bodyIds.add(sys.star.id);

    for (const planet of sys.planets) {
      assert.equal(bodyIds.has(planet.id), false, `duplicate planet id: ${planet.id}`);
      bodyIds.add(planet.id);

      for (const moon of planet.moons) {
        assert.equal(bodyIds.has(moon.id), false, `duplicate moon id: ${moon.id}`);
        bodyIds.add(moon.id);
      }
    }
  }
});

test('every moon and mission belongs to a valid planet with complete metadata', () => {
  const planetIds = new Set(STAR_SYSTEMS.flatMap((s) => s.planets.map((p) => p.id)));
  const uniqueMissionIds = new Set<string>();
  const missionMetaById = new Map<string, string>();
  let totalMoons = 0;

  for (const sys of STAR_SYSTEMS) {
    for (const planet of sys.planets) {
      assert.ok(planetIds.has(planet.id), `planet missing from index: ${planet.id}`);

      for (const moon of planet.moons) {
        totalMoons += 1;
        assert.ok(moon.name.trim().length > 0, `moon missing name: ${moon.id}`);
        assert.ok(moon.visualDistance > 0, `moon visualDistance must be > 0: ${moon.id}`);
        assert.ok(moon.radius > 0, `moon radius must be > 0: ${moon.id}`);
        assert.notEqual(
          moon.orbitalPeriodDays,
          0,
          `moon physical period must be non-zero: ${moon.id}`,
        );
        assert.notEqual(
          moon.visualOrbitPeriodDays,
          0,
          `moon visual period must be non-zero: ${moon.id}`,
        );
      }

      for (const mission of planet.missions) {
        assert.ok(mission.id.trim().length > 0, `mission missing id on ${planet.id}`);
        assert.ok(mission.name.trim().length > 0, `mission missing name: ${mission.id}`);
        assert.ok(mission.agency.trim().length > 0, `mission missing agency: ${mission.id}`);
        assert.ok(mission.year.trim().length > 0, `mission missing year: ${mission.id}`);

        const signature = `${mission.name}|${mission.agency}|${mission.year}`;
        const prev = missionMetaById.get(mission.id);
        if (prev !== undefined) {
          assert.equal(
            prev,
            signature,
            `inconsistent metadata for shared mission id "${mission.id}"`,
          );
        } else {
          missionMetaById.set(mission.id, signature);
        }
        uniqueMissionIds.add(mission.id);
      }
    }
  }

  assert.equal(planetIds.size, 32);
  assert.equal(totalMoons, 12);
  assert.equal(uniqueMissionIds.size, 19);
});

test('all stars and planets obey physical orbital invariants', () => {
  for (const sys of STAR_SYSTEMS) {
    assert.ok(sys.star.massSolar > 0, `${sys.id}: star mass must be > 0`);
    assert.ok(sys.star.luminositySolar > 0, `${sys.id}: star luminosity must be > 0`);
    assert.ok(sys.star.temperatureK > 0, `${sys.id}: star temperature must be > 0`);
    assert.ok(sys.star.radiusSolar > 0, `${sys.id}: star radius must be > 0`);
    assert.ok(sys.defaultTimeScale > 0, `${sys.id}: defaultTimeScale must be > 0`);

    for (const planet of sys.planets) {
      assert.ok(
        planet.orbit.semiMajorAxisAU > 0,
        `${planet.id}: semiMajorAxisAU must be > 0`,
      );
      assert.ok(
        planet.orbit.eccentricity >= 0 && planet.orbit.eccentricity < 1,
        `${planet.id}: eccentricity must be in [0, 1)`,
      );
      assert.ok(
        planet.orbit.orbitalPeriodDays > 0,
        `${planet.id}: orbitalPeriodDays must be > 0`,
      );
      assert.ok(planet.radiusEarth > 0, `${planet.id}: radiusEarth must be > 0`);
      assert.ok(planet.massEarth > 0, `${planet.id}: massEarth must be > 0`);
      assert.ok(planet.gravityMS2 > 0, `${planet.id}: gravityMS2 must be > 0`);
    }
  }
});

test('Proxima c and LHS 1140 d remain marked as candidates and Kopparapu clamps only TRAPPIST-1', () => {
  const proxima = getStarSystemById('proxima-centauri');
  const proximaC = proxima.planets.find((p) => p.id === 'proxima-c');
  assert.ok(proximaC, 'proxima-c must exist in proxima-centauri catalog');
  assert.equal(proximaC.status, 'candidate');

  const lhs1140 = getStarSystemById('lhs-1140');
  const lhs1140D = lhs1140.planets.find((p) => p.id === 'lhs-1140d');
  assert.ok(lhs1140D, 'lhs-1140d must exist in lhs-1140 catalog');
  assert.equal(lhs1140D.status, 'candidate');

  for (const sys of STAR_SYSTEMS) {
    const hz = computeHabitableZoneComparison(sys.star.luminositySolar, sys.star.temperatureK);
    if (sys.id === 'trappist-1') {
      assert.equal(hz.wasClamped, true, 'TRAPPIST-1 should clamp to Kopparapu min temp');
      assert.equal(hz.clampedTempK, KOPPARAPU_TEMP_MIN_K);
    } else {
      assert.equal(hz.wasClamped, false, `${sys.id} should stay within Kopparapu domain`);
    }
    assert.ok(hz.optimistic.innerAU < hz.conservative.innerAU);
    assert.ok(hz.conservative.innerAU < hz.conservative.outerAU);
    assert.ok(hz.conservative.outerAU < hz.optimistic.outerAU);
  }
});

test('all 17 verified scientific references are complete and linked cleanly', () => {
  assert.equal(VERIFIED_SOURCES.length, 17);
  const canonicalUrls = new Set<string>();

  for (const src of VERIFIED_SOURCES) {
    assert.ok(src.sourceName.trim().length > 0, 'sourceName must be non-empty');
    assert.match(src.sourceUrl, /^https:\/\//, `sourceUrl must use https://: ${src.sourceUrl}`);
    assert.equal(src.verifiedDate, VERIFIED_DATE);
    assert.equal(canonicalUrls.has(src.sourceUrl), false, `duplicate sourceUrl: ${src.sourceUrl}`);
    canonicalUrls.add(src.sourceUrl);
  }

  for (const sys of STAR_SYSTEMS) {
    assert.ok(sys.star.sources.length > 0, `${sys.star.id} must cite at least one source`);
    for (const src of sys.star.sources) {
      assert.ok(canonicalUrls.has(src.sourceUrl), `unknown star source: ${src.sourceUrl}`);
    }
    for (const planet of sys.planets) {
      assert.ok(planet.sources.length > 0, `${planet.id} must cite at least one source`);
      for (const src of planet.sources) {
        assert.ok(canonicalUrls.has(src.sourceUrl), `unknown planet source: ${src.sourceUrl}`);
      }
    }
  }
});
