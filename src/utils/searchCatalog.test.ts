import test from 'node:test';
import assert from 'node:assert/strict';
import { STAR_SYSTEMS } from '../data/starSystems';
import { en } from '../i18n/dictionaries/en';
import { id } from '../i18n/dictionaries/id';
import { buildSearchCatalog, filterSearchCatalog } from './searchCatalog';

test('buildSearchCatalog includes all 4 systems, 4 stars, 23 planets, and 8 moons', () => {
  const items = buildSearchCatalog(STAR_SYSTEMS, en);
  assert.equal(items.filter((i) => i.kind === 'system').length, 4);
  assert.equal(items.filter((i) => i.kind === 'star').length, 4);
  assert.equal(items.filter((i) => i.kind === 'planet').length, 23);
  assert.equal(items.filter((i) => i.kind === 'moon').length, 8);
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
