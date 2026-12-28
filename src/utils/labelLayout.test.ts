import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutLabels, smoothLabelPosition } from './labelLayout';

test('layoutLabels separates overlapping labels and keeps vertical anchor ordering (no crossings)', () => {
  const result = layoutLabels(
    [
      { id: 'c', anchorX: 200, anchorY: 220, width: 64, height: 20, priority: 50 },
      { id: 'a', anchorX: 200, anchorY: 200, width: 64, height: 20, priority: 50 },
      { id: 'b', anchorX: 200, anchorY: 210, width: 64, height: 20, priority: 50 },
    ],
    { viewportWidth: 1280, viewportHeight: 720 },
  );

  const byId = new Map(result.map((r) => [r.id, r]));
  const a = byId.get('a')!;
  const b = byId.get('b')!;
  const c = byId.get('c')!;

  // Vertical ordering must match anchor ordering so leader lines do not cross
  assert.ok(a.y < b.y, `Expected a (${a.y}) above b (${b.y})`);
  assert.ok(b.y < c.y, `Expected b (${b.y}) above c (${c.y})`);

  // Boxes must not overlap vertically
  assert.ok(b.y - a.y >= 20, `Expected non-overlapping gap between a and b (${b.y - a.y})`);
  assert.ok(c.y - b.y >= 20, `Expected non-overlapping gap between b and c (${c.y - b.y})`);
});

test('layoutLabels pushes labels out of UI obstacle rectangles and stays inside viewport', () => {
  const result = layoutLabels(
    [{ id: 'p1', anchorX: 100, anchorY: 40, width: 70, height: 20, priority: 60 }],
    {
      viewportWidth: 390,
      viewportHeight: 844,
      compact: true,
      obstacles: [{ left: 0, top: 0, right: 240, bottom: 72 }],
    },
  );
  const p1 = result[0];
  assert.ok(p1.y - p1.height * 0.5 >= 72, `Expected label pushed below header obstacle, got top=${p1.y - p1.height * 0.5}`);
  assert.ok(p1.x - p1.width * 0.5 >= 0 && p1.x + p1.width * 0.5 <= 390);
});

test('layoutLabels handles 7 crowded TRAPPIST-1 planets cleanly on mobile 390x844', () => {
  const inputs = ['1b', '1c', '1d', '1e', '1f', '1g', '1h'].map((id, i) => ({
    id,
    anchorX: 195 + (i % 2 === 0 ? -4 : 4),
    anchorY: 380 + i * 5,
    width: 66,
    height: 18,
    priority: 50,
  }));

  const placed = layoutLabels(inputs, {
    viewportWidth: 390,
    viewportHeight: 844,
    compact: true,
    obstacles: [
      { left: 0, top: 0, right: 220, bottom: 68 },
      { left: 0, top: 680, right: 390, bottom: 844 },
    ],
  });

  // Every label must stay within viewport horizontally and vertically
  for (const p of placed) {
    assert.ok(p.x - p.width * 0.5 >= 0 && p.x + p.width * 0.5 <= 390);
    assert.ok(p.y - p.height * 0.5 >= 0 && p.y + p.height * 0.5 <= 844);
  }
  // At least the outer displaced labels trigger thin leader lines
  assert.ok(placed.some((p) => p.showLeader), 'Expected displaced crowded labels to enable leader lines');
});

test('smoothLabelPosition applies deadzone hysteresis, smoothing, and snap jump', () => {
  const prev = { x: 100, y: 100 };
  // Sub-pixel jitter inside deadzone returns exact previous reference
  assert.equal(smoothLabelPosition(prev, 100.3, 100.2, 0.3, 0.7), prev);

  // Normal movement damps smoothly toward target
  const mid = smoothLabelPosition(prev, 110, 100, 0.25, 0.7, 96);
  assert.ok(Math.abs(mid.x - 102.5) < 1e-6);

  // Large jump (e.g. camera snap) snaps immediately without lag
  const snapped = smoothLabelPosition(prev, 320, 100, 0.25, 0.7, 96);
  assert.equal(snapped.x, 320);
});

test('layoutLabels separates 8 ecliptic side-view planets cleanly inside 390x844 viewport', () => {
  const inputs = ['me', 've', 'ea', 'ma', 'ju', 'sa', 'ur', 'ne'].map((id, i) => ({
    id,
    anchorX: 110 + i * 22,
    anchorY: 400 + (i % 2 === 0 ? 0 : 1),
    width: 56,
    height: 18,
    priority: i === 2 ? 70 : 50,
  }));

  const placed = layoutLabels(inputs, {
    viewportWidth: 390,
    viewportHeight: 844,
    compact: true,
    obstacles: [
      { left: 0, top: 0, right: 240, bottom: 70 },
      { left: 0, top: 690, right: 390, bottom: 844 },
    ],
  });

  assert.equal(placed.length, 8);
  for (const p of placed) {
    assert.ok(p.x - p.width * 0.5 >= 0 && p.x + p.width * 0.5 <= 390);
    assert.ok(p.y - p.height * 0.5 >= 0 && p.y + p.height * 0.5 <= 844);
  }
  assert.ok(placed.some((p) => p.showLeader));
});

