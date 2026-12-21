import test from 'node:test';
import assert from 'node:assert/strict';
import { STAR_SYSTEMS } from '../data/starSystems';
import { en } from './dictionaries/en';
import { id } from './dictionaries/id';
import {
  formatEpochDateLocale,
  formatFixed,
  formatNumber,
  formatSignedFixed,
  formatTimeScaleLocale,
  resolveInitialLocale,
} from './format';

function collectLeafEntries(obj: unknown, prefix = ''): Array<{ path: string; type: string; value: unknown }> {
  const entries: Array<{ path: string; type: string; value: unknown }> = [];
  if (obj === null || typeof obj !== 'object') {
    entries.push({ path: prefix, type: typeof obj, value: obj });
    return entries;
  }
  for (const [key, val] of Object.entries(obj)) {
    const nextPath = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      entries.push(...collectLeafEntries(val, nextPath));
    } else {
      entries.push({ path: nextPath, type: typeof val, value: val });
    }
  }
  return entries;
}

test('id and en dictionaries have 100% key parity and matching value types', () => {
  const enEntries = collectLeafEntries(en);
  const idEntries = collectLeafEntries(id);

  const enMap = new Map(enEntries.map((e) => [e.path, e]));
  const idMap = new Map(idEntries.map((e) => [e.path, e]));

  const missingInId = enEntries.filter((e) => !idMap.has(e.path)).map((e) => e.path);
  const missingInEn = idEntries.filter((e) => !enMap.has(e.path)).map((e) => e.path);

  assert.deepEqual(missingInId, [], `Missing keys in id dictionary: ${missingInId.join(', ')}`);
  assert.deepEqual(missingInEn, [], `Missing keys in en dictionary: ${missingInEn.join(', ')}`);

  for (const [path, enEntry] of enMap.entries()) {
    const idEntry = idMap.get(path)!;
    assert.equal(idEntry.type, enEntry.type, `Type mismatch at key ${path}`);
    if (typeof enEntry.value === 'string') {
      assert.ok(enEntry.value.trim().length > 0, `Empty string in en at ${path}`);
    }
    if (typeof idEntry.value === 'string') {
      assert.ok(idEntry.value.trim().length > 0, `Empty string in id at ${path}`);
    }
    if (typeof enEntry.value === 'function' && typeof idEntry.value === 'function') {
      const enOut = (enEntry.value as (x: string) => string)('4');
      const idOut = (idEntry.value as (x: string) => string)('4');
      assert.ok(enOut.trim().length > 0 && enOut.includes('4'), `Invalid en formatter at ${path}`);
      assert.ok(idOut.trim().length > 0 && idOut.includes('4'), `Invalid id formatter at ${path}`);
    }
  }
});

test('resolveInitialLocale prefers stored preference then navigator.language prefix', () => {
  assert.equal(resolveInitialLocale('id', 'en-US'), 'id');
  assert.equal(resolveInitialLocale('en', 'id-ID'), 'en');
  assert.equal(resolveInitialLocale(null, 'id-ID'), 'id');
  assert.equal(resolveInitialLocale(null, 'id'), 'id');
  assert.equal(resolveInitialLocale('invalid', 'ID-id'), 'id');
  assert.equal(resolveInitialLocale(null, 'en-GB'), 'en');
  assert.equal(resolveInitialLocale(null, 'ja-JP'), 'en');
  assert.equal(resolveInitialLocale(undefined, undefined), 'en');
});

test('formatNumber, formatFixed, and formatSignedFixed respect id-ID and en-US separators', () => {
  assert.equal(formatNumber(5778, 'en'), '5,778');
  assert.equal(formatNumber(5778, 'id'), '5.778');

  assert.equal(formatFixed(1.524, 3, 'en'), '1.524');
  assert.equal(formatFixed(1.524, 3, 'id'), '1,524');

  assert.equal(formatSignedFixed(15, 0, 'en'), '+15');
  assert.equal(formatSignedFixed(-63, 0, 'id'), '-63');
  assert.equal(formatSignedFixed(0, 0, 'id'), '0');
});

test('formatTimeScaleLocale and formatEpochDateLocale format per locale with SI second symbols', () => {
  assert.equal(formatTimeScaleLocale(0, 'en', en.timeScale), 'Paused');
  assert.equal(formatTimeScaleLocale(0, 'id', id.timeScale), 'Dijeda');
  assert.equal(formatTimeScaleLocale(0.5, 'en', en.timeScale), '12.0 hr/s');
  assert.equal(formatTimeScaleLocale(0.5, 'id', id.timeScale), '12,0 jam/dtk');
  assert.equal(formatTimeScaleLocale(-730.5, 'id', id.timeScale), '-2,00 thn/dtk');

  assert.equal(id.telemetry.units.au, 'AU');
  assert.equal(id.telemetry.units.kmS, 'km/s');
  assert.equal(id.telemetry.semiMajorAxis, 'Sumbu semi-mayor');
  assert.equal(id.telemetry.eccentricity, 'Eksentrisitas orbit');
  assert.equal(id.telemetry.habitability['inner-edge'], 'Tepi dalam zona layak huni');

  const enDate = formatEpochDateLocale(0, 'en');
  const idDate = formatEpochDateLocale(0, 'id');
  assert.ok(enDate.includes('2026') && enDate.includes('20'), `Unexpected en date: ${enDate}`);
  assert.ok(idDate.includes('2026') && idDate.includes('20'), `Unexpected id date: ${idDate}`);
});

test('en and id dictionaries cover 100% of systems, stars, planets, moons, missions, and enums', () => {
  for (const [localeName, dict] of [
    ['en', en],
    ['id', id],
  ] as const) {
    for (const sys of STAR_SYSTEMS) {
      assert.ok(dict.catalog.systems[sys.id], `${localeName}: missing system ${sys.id}`);
      assert.ok(dict.catalog.stars[sys.star.id], `${localeName}: missing star ${sys.star.id}`);
      for (const planet of sys.planets) {
        const pEntry = dict.catalog.planets[planet.id];
        assert.ok(pEntry, `${localeName}: missing planet ${planet.id}`);
        assert.ok(pEntry.sizeAnalogy.trim().length > 0, `${localeName}: missing sizeAnalogy for ${planet.id}`);
        assert.ok(pEntry.funFact.trim().length > 0, `${localeName}: missing funFact for ${planet.id}`);
        assert.ok(
          dict.telemetry.status[planet.status],
          `${localeName}: missing status ${planet.status}`,
        );
        assert.ok(
          dict.telemetry.detectionMethods[planet.detectionMethod],
          `${localeName}: missing detectionMethod ${planet.detectionMethod}`,
        );
        for (const layer of planet.interiorLayers) {
          assert.ok(
            dict.telemetry.interiorLayers[layer.layerId],
            `${localeName}: missing interiorLayer ${layer.layerId}`,
          );
        }
        for (const moon of planet.moons) {
          assert.ok(dict.catalog.moons[moon.id], `${localeName}: missing moon ${moon.id}`);
        }
        for (const mission of planet.missions) {
          assert.ok(
            dict.catalog.missions[mission.id],
            `${localeName}: missing mission ${mission.id}`,
          );
        }
      }
    }
  }
});

import { GUIDED_TOURS } from '../data/tours';
import { CHALLENGES } from '../data/challenges';

test('en and id dictionaries cover 100% of guided tours, steps, and challenges', () => {
  for (const [localeName, dict] of [
    ['en', en],
    ['id', id],
  ] as const) {
    for (const tour of GUIDED_TOURS) {
      assert.ok(dict.edu.tour.tours[tour.id], `${localeName}: missing tour ${tour.id}`);
      for (const step of tour.steps) {
        assert.ok(dict.edu.tour.steps[step.id], `${localeName}: missing tour step ${step.id}`);
      }
    }
    for (const ch of CHALLENGES) {
      assert.ok(dict.edu.challenges.items[ch.id], `${localeName}: missing challenge ${ch.id}`);
    }
  }
});

