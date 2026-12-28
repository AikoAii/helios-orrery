export type QualityPreference = 'auto' | 'low' | 'medium' | 'high';
export type QualityTier = 'low' | 'medium' | 'high';

export interface QualityConfig {
  tier: QualityTier;
  textureSize: 256 | 512 | 1024 | 2048;
  starCount: number;
  dustCount: number;
  enableBloom: boolean;
  pixelRatioCap: number;
  sphereSegments: number;
  orbitSegments: number;
  enableWarpTransition: boolean;
  maxAnisotropyCap: number;
}

const SOFTWARE_GL_PATTERN = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Subzero/i;
const INTEGRATED_OR_MOBILE_PATTERN =
  /Intel|UHD|Iris|HD Graphics|Radeon\s*\(TM\)\s*Graphics|Radeon\s+Vega|AMD\s+Radeon\s+Graphics|Apple\s+GPU|Apple\s+M\d|Adreno|Mali|PowerVR|Tegra|Qualcomm/i;
const DISCRETE_DESKTOP_PATTERN =
  /NVIDIA|GeForce|RTX\s*\d|GTX\s*\d|Quadro|Tesla|Radeon\s+RX|Radeon\s+PRO|Radeon\s+VII|Intel\(R\)\s+Arc|Arc\s+[AB]\d/i;

export const QUALITY_CONFIGS: Record<QualityTier, QualityConfig> = {
  low: {
    tier: 'low',
    textureSize: 256,
    starCount: 900,
    dustCount: 0,
    enableBloom: false,
    pixelRatioCap: 1.0,
    sphereSegments: 28,
    orbitSegments: 112,
    enableWarpTransition: false,
    maxAnisotropyCap: 2,
  },
  medium: {
    tier: 'medium',
    textureSize: 512,
    starCount: 2000,
    dustCount: 280,
    enableBloom: false,
    pixelRatioCap: 1.5,
    sphereSegments: 36,
    orbitSegments: 144,
    enableWarpTransition: true,
    maxAnisotropyCap: 4,
  },
  high: {
    tier: 'high',
    textureSize: 2048,
    starCount: 5600,
    dustCount: 950,
    enableBloom: true,
    pixelRatioCap: 2.0,
    sphereSegments: 72,
    orbitSegments: 256,
    enableWarpTransition: true,
    maxAnisotropyCap: 16,
  },
};

export function isSoftwareRendererString(gpuRenderer: string): boolean {
  if (!gpuRenderer || !gpuRenderer.trim()) return false;
  return SOFTWARE_GL_PATTERN.test(gpuRenderer);
}

/**
 * Resolves the effective GPU quality tier from user preference and WebGL renderer string.
 * - Software WebGL (SwiftShader/llvmpipe/etc.) -> `low`
 * - Empty/masked renderer string or integrated/mobile GPU -> `medium` (no bloom)
 * - Clearly identified discrete desktop GPU -> `high` (selective bloom enabled)
 */
export function resolveQualityTier(
  preference: QualityPreference,
  gpuRenderer: string,
): QualityTier {
  if (preference !== 'auto') {
    return preference;
  }
  const normalized = (gpuRenderer ?? '').trim();
  if (!normalized) {
    return 'medium';
  }
  if (SOFTWARE_GL_PATTERN.test(normalized)) {
    return 'low';
  }
  if (INTEGRATED_OR_MOBILE_PATTERN.test(normalized)) {
    // Allow explicit Intel Arc discrete GPUs through if matched below
    if (!/Intel\(R\)\s+Arc|Arc\s+[AB]\d/i.test(normalized)) {
      return 'medium';
    }
  }
  if (DISCRETE_DESKTOP_PATTERN.test(normalized)) {
    return 'high';
  }
  return 'medium';
}

export function getQualityConfig(tier: QualityTier): QualityConfig {
  return QUALITY_CONFIGS[tier];
}

const TWO_PI = Math.PI * 2;

/**
 * Computes trailing angular distance in [0, 2π) behind `planetAnomalyRad` along `direction`.
 * Safe across the 0 ↔ 2π wrap-around seam so orbital wake trails never show gaps.
 */
export function wrapAngularDistanceRad(
  vertexAngleRad: number,
  planetAnomalyRad: number,
  direction: 1 | -1 = 1,
): number {
  const raw = direction * (planetAnomalyRad - vertexAngleRad);
  const wrapped = raw % TWO_PI;
  return wrapped < 0 ? wrapped + TWO_PI : wrapped;
}

/**
 * Returns normalized trail intensity [0..1] for an orbit vertex behind the moving planet.
 */
export function computeOrbitalWakeFade(
  vertexAngleRad: number,
  planetAnomalyRad: number,
  direction: 1 | -1 = 1,
  arcLengthRad = Math.PI * 0.85,
): number {
  const distBehind = wrapAngularDistanceRad(vertexAngleRad, planetAnomalyRad, direction);
  if (distBehind > arcLengthRad) return 0;
  const t = 1 - distBehind / Math.max(arcLengthRad, 1e-5);
  return t * t;
}

/**
 * Computes deterministic axial rotation angle (radians) purely from `epochDays`
 * and sidereal `rotationPeriodHours` (negative = retrograde, e.g., Venus & Uranus).
 * Visual speed is smoothly compressed for long-period worlds so motion remains readable
 * while staying 100% reproducible across pause, reverse, jumps, and epoch reset.
 */
export function computeDeterministicAxialAngleRad(
  epochDays: number,
  rotationPeriodHours: number,
  phaseOffsetRad = 0,
): number {
  const safeHours = Math.max(Math.abs(rotationPeriodHours), 4);
  const direction = rotationPeriodHours >= 0 ? 1 : -1;
  // Compress extreme tidal/slow periods gently while keeping exact retrograde sign
  const effectivePeriodDays = Math.min(safeHours / 24, 14);
  const turns = epochDays / effectivePeriodDays;
  return phaseOffsetRad + direction * turns * TWO_PI;
}
