import test from 'node:test';
import assert from 'node:assert/strict';
import { STAR_SYSTEMS } from '../data/starSystems';
import { formatEpochDate } from '../simulation/orbitalMath';
import { parseLocaleParam, parseUrlState, serializeUrlState } from './urlState';

test('parseLocaleParam accepts only id and en case-insensitively', () => {
  assert.equal(parseLocaleParam('id'), 'id');
  assert.equal(parseLocaleParam('EN'), 'en');
  assert.equal(parseLocaleParam(' id '), 'id');
  assert.equal(parseLocaleParam('fr'), undefined);
  assert.equal(parseLocaleParam(''), undefined);
  assert.equal(parseLocaleParam(null), undefined);
});

test('serializeUrlState and parseUrlState round-trip valid state cleanly', () => {
  const input = {
    systemId: 'trappist-1',
    bodyId: 'trappist-1e',
    lang: 'id' as const,
    epochDays: 177, // 2027-06-15
    hzMode: 'optimistic' as const,
    showOrbits: false,
    showLabels: false,
  };

  const query = serializeUrlState(input);
  assert.ok(query.startsWith('?'));
  assert.ok(query.includes('sys=trappist-1'));
  assert.ok(query.includes('body=trappist-1e'));
  assert.ok(query.includes('lang=id'));
  assert.ok(query.includes(`epoch=${formatEpochDate(input.epochDays)}`));
  assert.ok(query.includes('hz=optimistic'));
  assert.ok(query.includes('orbits=0'));
  assert.ok(query.includes('labels=0'));

  const parsed = parseUrlState(query, STAR_SYSTEMS);
  assert.equal(parsed.systemId, input.systemId);
  assert.equal(parsed.bodyId, input.bodyId);
  assert.equal(parsed.lang, input.lang);
  assert.equal(
    parsed.epochDays !== undefined ? formatEpochDate(parsed.epochDays) : null,
    formatEpochDate(input.epochDays),
  );
  assert.equal(parsed.hzMode, 'optimistic');
  assert.equal(parsed.showOrbits, false);
  assert.equal(parsed.showLabels, false);
});

test('serializeUrlState omits default flags for compact share links', () => {
  const query = serializeUrlState({
    systemId: 'solar-system',
    bodyId: null,
    lang: 'en',
    epochDays: 0,
    hzMode: 'conservative',
    showOrbits: true,
    showLabels: true,
  });

  assert.equal(query, '?sys=solar-system&lang=en&epoch=2026-12-20');
});

test('parseUrlState safely falls back on invalid, mismatched, out-of-range, and XSS-like params', () => {
  const defaultSystemId = STAR_SYSTEMS[0].id;

  const cases: Array<{ name: string; query: string; check: (r: ReturnType<typeof parseUrlState>) => void }> = [
    {
      name: 'empty query',
      query: '',
      check: (r) => {
        assert.equal(r.systemId, defaultSystemId);
        assert.equal(r.bodyId, null);
        assert.equal(r.lang, undefined);
        assert.equal(r.epochDays, undefined);
        assert.equal(r.hzMode, 'conservative');
        assert.equal(r.showOrbits, true);
        assert.equal(r.showLabels, true);
      },
    },
    {
      name: 'unknown system and body',
      query: '?sys=andromeda-x&body=nonexistent',
      check: (r) => {
        assert.equal(r.systemId, defaultSystemId);
        assert.equal(r.bodyId, null);
      },
    },
    {
      name: 'valid body mismatched with system',
      query: '?sys=trappist-1&body=earth',
      check: (r) => {
        assert.equal(r.systemId, 'trappist-1');
        assert.equal(r.bodyId, null);
      },
    },
    {
      name: 'valid star focus id accepted',
      query: '?sys=kepler-186&body=kepler-186-star',
      check: (r) => {
        assert.equal(r.systemId, 'kepler-186');
        assert.equal(r.bodyId, STAR_SYSTEMS.find((s) => s.id === 'kepler-186')?.star.id === 'kepler-186-star' ? 'kepler-186-star' : null);
      },
    },
    {
      name: 'unsupported locale and hz mode',
      query: '?lang=fr&hz=extreme',
      check: (r) => {
        assert.equal(r.lang, undefined);
        assert.equal(r.hzMode, 'conservative');
      },
    },
    {
      name: 'impossible calendar date 2026-99-99',
      query: '?epoch=2026-99-99',
      check: (r) => assert.equal(r.epochDays, undefined),
    },
    {
      name: 'too early date 0001-01-01',
      query: '?epoch=0001-01-01',
      check: (r) => assert.equal(r.epochDays, undefined),
    },
    {
      name: 'too late date 9999-12-31',
      query: '?epoch=9999-12-31',
      check: (r) => assert.equal(r.epochDays, undefined),
    },
    {
      name: 'non-date epoch string',
      query: '?epoch=not-a-date',
      check: (r) => assert.equal(r.epochDays, undefined),
    },
    {
      name: 'invalid booleans',
      query: '?orbits=maybe&labels=',
      check: (r) => {
        assert.equal(r.showOrbits, true);
        assert.equal(r.showLabels, true);
      },
    },
    {
      name: 'XSS-like query values',
      query: '?sys=%3Cscript%3Ealert(1)%3C%2Fscript%3E&body=javascript%3Avoid(0)&epoch=NaN&lang=%22%3E',
      check: (r) => {
        assert.equal(r.systemId, defaultSystemId);
        assert.equal(r.bodyId, null);
        assert.equal(r.lang, undefined);
        assert.equal(r.epochDays, undefined);
      },
    },
  ];

  for (const tc of cases) {
    const parsed = parseUrlState(tc.query, STAR_SYSTEMS);
    tc.check(parsed);
  }
});

test('parseUrlState accepts host star id for selected system', () => {
  const sys = STAR_SYSTEMS.find((s) => s.id === 'solar-system');
  assert.ok(sys);
  const parsed = parseUrlState(`?sys=solar-system&body=${encodeURIComponent(sys.star.id)}`, STAR_SYSTEMS);
  assert.equal(parsed.systemId, 'solar-system');
  assert.equal(parsed.bodyId, sys.star.id);
});
