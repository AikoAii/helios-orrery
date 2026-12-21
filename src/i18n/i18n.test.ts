import test from 'node:test';
import assert from 'node:assert/strict';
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

test('formatTimeScaleLocale and formatEpochDateLocale format per locale', () => {
  assert.equal(formatTimeScaleLocale(0, 'en', en.timeScale), 'Paused');
  assert.equal(formatTimeScaleLocale(0, 'id', id.timeScale), 'Dijeda');
  assert.equal(formatTimeScaleLocale(0.5, 'en', en.timeScale), '12.0 hr/s');
  assert.equal(formatTimeScaleLocale(0.5, 'id', id.timeScale), '12,0 jam/d');
  assert.equal(formatTimeScaleLocale(-730.5, 'id', id.timeScale), '-2,00 thn/d');

  const enDate = formatEpochDateLocale(0, 'en');
  const idDate = formatEpochDateLocale(0, 'id');
  assert.ok(enDate.includes('2026') && enDate.includes('20'), `Unexpected en date: ${enDate}`);
  assert.ok(idDate.includes('2026') && idDate.includes('20'), `Unexpected id date: ${idDate}`);
});
