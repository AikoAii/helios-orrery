import test from 'node:test';
import assert from 'node:assert/strict';
import { STAR_SYSTEMS } from '../data/starSystems';
import { formatEpochDate } from '../simulation/orbitalMath';
import {
  buildEphemerisSnapshot,
  escapeCsvField,
  serializeEphemerisCsv,
  serializeEphemerisJson,
} from './ephemerisExport';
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
    scaleMode: 'log-au' as const,
    cameraPreset: 'polar' as const,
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
  assert.ok(query.includes('scale=log-au'));
  assert.ok(query.includes('cam=polar'));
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
  assert.equal(parsed.scaleMode, 'log-au');
  assert.equal(parsed.cameraPreset, 'polar');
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
    scaleMode: 'compressed',
    cameraPreset: 'ecliptic',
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

test('parseUrlState preserves legacy v1.0.0 URLs without scale/cam and rejects invalid values', () => {
  const legacy = parseUrlState('?sys=solar-system&body=mars&lang=id&epoch=2027-01-15&hz=optimistic', STAR_SYSTEMS);
  assert.equal(legacy.systemId, 'solar-system');
  assert.equal(legacy.bodyId, 'mars');
  assert.equal(legacy.lang, 'id');
  assert.equal(legacy.hzMode, 'optimistic');
  assert.equal(legacy.scaleMode, 'compressed');
  assert.equal(legacy.cameraPreset, 'ecliptic');

  const invalid = parseUrlState('?sys=solar-system&scale=quantum&cam=%3Cscript%3E', STAR_SYSTEMS);
  assert.equal(invalid.scaleMode, 'compressed');
  assert.equal(invalid.cameraPreset, 'ecliptic');

  const sideView = parseUrlState('?sys=solar-system&scale=LOG-AU&cam=SIDE', STAR_SYSTEMS);
  assert.equal(sideView.scaleMode, 'log-au');
  assert.equal(sideView.cameraPreset, 'side');
});

test('parseUrlState accepts host star id for selected system', () => {
  const sys = STAR_SYSTEMS.find((s) => s.id === 'solar-system');
  assert.ok(sys);
  const parsed = parseUrlState(`?sys=solar-system&body=${encodeURIComponent(sys.star.id)}`, STAR_SYSTEMS);
  assert.equal(parsed.systemId, 'solar-system');
  assert.equal(parsed.bodyId, sys.star.id);
});

test('ephemerisExport produces valid JSON and RFC 4180 CSV snapshots', () => {
  const solar = STAR_SYSTEMS.find((s) => s.id === 'solar-system');
  assert.ok(solar);

  const snapshot = buildEphemerisSnapshot(
    solar,
    0,
    'log-au',
    'conservative',
    '2026-12-20T00:00:00.000Z',
  );
  assert.equal(snapshot.systemId, 'solar-system');
  assert.equal(snapshot.scaleMode, 'log-au');
  assert.equal(snapshot.referenceDate, '2026-12-20');
  assert.equal(snapshot.bodies.length, 1 + solar.planets.length);

  const jsonParsed = JSON.parse(serializeEphemerisJson(snapshot));
  assert.equal(jsonParsed.schemaVersion, '1.0');
  assert.equal(jsonParsed.bodies[0].kind, 'star');
  const earth = jsonParsed.bodies.find((b: { bodyId: string }) => b.bodyId === 'earth');
  assert.ok(earth);
  assert.ok(earth.distanceAU > 0.9 && earth.distanceAU < 1.1);
  assert.ok(earth.velocityKmS > 28 && earth.velocityKmS < 32);
  assert.equal(earth.hzStatus, 'inside-hz');

  const csv = serializeEphemerisCsv(snapshot);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 1 + snapshot.bodies.length);
  assert.ok(lines[0].startsWith('system_id,reference_date,scale_mode,hz_mode,body_id'));
  assert.equal(escapeCsvField('Sol, "G2V"'), '"Sol, ""G2V"""');
  assert.equal(escapeCsvField('line1\nline2'), '"line1\nline2"');
  assert.equal(escapeCsvField(1.234), '1.234');
});
