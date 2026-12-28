import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDeterministicAxialAngleRad,
  computeOrbitalWakeFade,
  isSoftwareRendererString,
  QUALITY_CONFIGS,
  resolveQualityTier,
  wrapAngularDistanceRad,
} from './qualityPresets';

test('resolveQualityTier maps software WebGL renderers to low with zero bloom and zero dust', () => {
  for (const gpu of [
    'Google Inc. (Google) ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)))',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'Microsoft Basic Render Driver',
    'Software Rasterizer',
  ]) {
    assert.equal(isSoftwareRendererString(gpu), true, `expected software GL for: ${gpu}`);
    const tier = resolveQualityTier('auto', gpu);
    assert.equal(tier, 'low');
    assert.equal(QUALITY_CONFIGS[tier].enableBloom, false);
    assert.equal(QUALITY_CONFIGS[tier].dustCount, 0);
    assert.equal(QUALITY_CONFIGS[tier].textureSize, 256);
  }
});

test('resolveQualityTier falls back unknown, empty, and integrated/mobile GPUs to medium without bloom', () => {
  for (const gpu of [
    '',
    '   ',
    'WebGL Renderer',
    'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)',
    'AMD Radeon(TM) Graphics',
    'Apple M2',
    'Adreno (TM) 740',
  ]) {
    const tier = resolveQualityTier('auto', gpu);
    assert.equal(tier, 'medium', `expected medium for: "${gpu}"`);
    assert.equal(QUALITY_CONFIGS[tier].enableBloom, false);
    assert.equal(QUALITY_CONFIGS[tier].textureSize, 512);
  }
});

test('resolveQualityTier promotes recognized discrete desktop GPUs to high with bloom', () => {
  for (const gpu of [
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11)',
    'AMD Radeon RX 7800 XT',
    'Intel(R) Arc(TM) A770 Graphics',
  ]) {
    const tier = resolveQualityTier('auto', gpu);
    assert.equal(tier, 'high', `expected high for: ${gpu}`);
    assert.equal(QUALITY_CONFIGS[tier].enableBloom, true);
    assert.equal(QUALITY_CONFIGS[tier].textureSize, 2048);
    assert.equal(QUALITY_CONFIGS[tier].starCount, 5600);
    assert.equal(QUALITY_CONFIGS[tier].maxAnisotropyCap, 16);
  }
});

test('resolveQualityTier respects explicit manual user override', () => {
  assert.equal(resolveQualityTier('high', 'SwiftShader'), 'high');
  assert.equal(resolveQualityTier('low', 'NVIDIA GeForce RTX 4090'), 'low');
  assert.equal(resolveQualityTier('medium', 'NVIDIA GeForce RTX 4090'), 'medium');
});

test('computeDeterministicAxialAngleRad is deterministic across pause, reverse, jumps, and retrograde', () => {
  const earthDay0 = computeDeterministicAxialAngleRad(0, 23.934);
  const earthDay1 = computeDeterministicAxialAngleRad(1, 23.934);
  const earthDayNeg1 = computeDeterministicAxialAngleRad(-1, 23.934);
  const earthReset = computeDeterministicAxialAngleRad(0, 23.934);

  assert.equal(earthDay0, 0);
  assert.equal(earthReset, earthDay0);
  assert.ok(earthDay1 > 0, 'prograde rotation should advance positively');
  assert.ok(
    Math.abs(earthDay1 + earthDayNeg1) < 1e-12,
    'reversing epochDays must negate axial rotation angle identically',
  );

  // Repeating identical epochDays (pause state) yields identical value
  assert.equal(
    computeDeterministicAxialAngleRad(42.5, 23.934),
    computeDeterministicAxialAngleRad(42.5, 23.934),
  );

  // Venus retrograde rotates opposite Earth
  const venusDay5 = computeDeterministicAxialAngleRad(5, -5832.5);
  assert.ok(venusDay5 < 0, 'retrograde Venus must rotate negatively');
  assert.ok(computeDeterministicAxialAngleRad(5, 23.934) > 0);
});

test('orbital wake fade stays continuous across the 0 <-> 2pi wrap-around seam', () => {
  const twoPi = Math.PI * 2;
  // Planet just passed 0 radians (0.05 rad); vertex at 2pi - 0.05 rad is only 0.10 rad behind
  const planetAngle = 0.05;
  const justBehindAcrossSeam = twoPi - 0.05;
  const dist = wrapAngularDistanceRad(justBehindAcrossSeam, planetAngle, 1);
  assert.ok(Math.abs(dist - 0.1) < 1e-9, `expected ~0.1 rad behind, got ${dist}`);

  const wakeBehindSeam = computeOrbitalWakeFade(justBehindAcrossSeam, planetAngle, 1);
  const wakeJustAhead = computeOrbitalWakeFade(0.15, planetAngle, 1);
  assert.ok(wakeBehindSeam > 0.85, `wake just behind seam should be bright, got ${wakeBehindSeam}`);
  assert.equal(wakeJustAhead, 0, 'vertex ahead of planet should have zero trailing wake');

  // Reverse direction flips trailing wake to the opposite side of the seam
  const reverseWake = computeOrbitalWakeFade(0.15, planetAngle, -1);
  assert.ok(reverseWake > 0.85, `reverse wake should glow on +angle side, got ${reverseWake}`);
});
