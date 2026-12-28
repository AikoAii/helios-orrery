import test from 'node:test';
import assert from 'node:assert/strict';
import { STAR_SYSTEMS } from '../data/starSystems';
import { en } from '../i18n/dictionaries/en';
import { id } from '../i18n/dictionaries/id';
import { buildSearchCatalog, filterSearchCatalog } from './searchCatalog';

test('buildSearchCatalog includes all 6 systems, 6 stars, 32 planets, 12 moons, and 19 missions', () => {
  const items = buildSearchCatalog(STAR_SYSTEMS, en);
  assert.equal(items.filter((i) => i.kind === 'system').length, 6);
  assert.equal(items.filter((i) => i.kind === 'star').length, 6);
  assert.equal(items.filter((i) => i.kind === 'planet').length, 32);
  assert.equal(items.filter((i) => i.kind === 'moon').length, 12);
  assert.equal(items.filter((i) => i.kind === 'mission').length, 19);
});

test('filterSearchCatalog ranks exact/prefix matches first and finds moons via parent planet link', () => {
  const enItems = buildSearchCatalog(STAR_SYSTEMS, en);
  const trappistMatches = filterSearchCatalog(enItems, 'trappist-1e');
  assert.equal(trappistMatches[0]?.id, 'planet:trappist-1e');

  const europaMatches = filterSearchCatalog(enItems, 'europa');
  assert.equal(europaMatches[0]?.kind, 'moon');
  assert.equal(europaMatches[0]?.systemId, 'solar-system');
  assert.equal(europaMatches[0]?.targetBodyId, 'jupiter');

  const idItems = buildSearchCatalog(STAR_SYSTEMS, id);
  const merkurius = filterSearchCatalog(idItems, 'merkurius');
  assert.equal(merkurius[0]?.id, 'planet:mercury');
  assert.equal(filterSearchCatalog(idItems, 'zzznonexistent').length, 0);
});

test('filterSearchCatalog returns top non-moon items on empty query and respects limit', () => {
  const items = buildSearchCatalog(STAR_SYSTEMS, en);
  const defaults = filterSearchCatalog(items, '   ', 8);
  assert.equal(defaults.length, 8);
  assert.ok(defaults.every((item) => item.kind !== 'moon'));
});

test('filterSearchCatalog supports category and status filters with and without query', () => {
  const items = buildSearchCatalog(STAR_SYSTEMS, en);

  const candidates = filterSearchCatalog(items, '', 32, 'candidate');
  assert.deepEqual(
    candidates.map((c) => c.id).sort(),
    ['planet:lhs-1140d', 'planet:proxima-c'],
  );

  const missions = filterSearchCatalog(items, '', 32, 'mission');
  assert.equal(missions.length, 19);
  assert.ok(missions.every((m) => m.kind === 'mission'));
  const cheops = filterSearchCatalog(items, 'cheops', 10, 'mission');
  assert.equal(cheops[0]?.id, 'mission:cheops');
  assert.equal(cheops[0]?.systemId, 'hd-110067');

  const giants = filterSearchCatalog(items, '', 32, 'giant');
  assert.equal(giants.length, 11); // 4 Solar giants + Proxima c + 6 HD 110067 sub-Neptunes
  assert.ok(giants.some((g) => g.id === 'planet:hd-110067f'));
  assert.ok(giants.some((g) => g.id === 'planet:proxima-c'));

  const rocky = filterSearchCatalog(items, '', 32, 'rocky');
  assert.equal(rocky.length, 21);
  assert.ok(rocky.some((r) => r.id === 'planet:lhs-1140b'));

  const hz = filterSearchCatalog(items, '', 32, 'hz');
  assert.ok(hz.some((p) => p.id === 'planet:lhs-1140b'));
  assert.ok(hz.some((p) => p.id === 'planet:earth'));
  assert.ok(!hz.some((p) => p.id === 'planet:hd-110067b'));

  const hzFiltered = filterSearchCatalog(items, 'lhs', 10, 'hz');
  assert.deepEqual(hzFiltered.map((p) => p.id), ['planet:lhs-1140b']);
});
