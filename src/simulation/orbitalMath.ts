import type {
  HabitableZoneMode,
  OrbitalElements,
  OrbitalStatePoint,
  StarSystemDefinition,
  TransitGeometryResult,
} from '../types/orrery';
export { MISSION_TIMELINES, resolveMissionPhase, type MissionPhaseState } from './missionTimeline';

/** Standard gravitational parameter constants and reference speeds */
const EARTH_ORBITAL_SPEED_KMS = 29.7846918;
const AU_IN_KM = 149_597_870.7;
const SPEED_OF_LIGHT_KMS = 299_792.458;
const LIGHT_YEAR_IN_KM = 9_460_730_472_580.8;
const SECONDS_PER_YEAR = 365.25 * 86_400;
const DEG_TO_RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;

export const EARTH_GRAVITY_MS2 = 9.80665;
/** Voyager 1 cruise speed relative to the Sun (~61,000 km/h, NASA Science) */
export const VOYAGER_1_SPEED_KMS = 17.0;
/** Parker Solar Probe peak perihelion speed (~692,000 km/h, NASA Science — not a cruise speed) */
export const PARKER_PEAK_SPEED_KMS = 192.0;

/**
 * Kopparapu et al. (2013/2014) polynomial coefficients relative to T_sun = 5780 K.
 * Valid domain: 2600 K <= T_eff <= 7200 K.
 * - Conservative HZ: Runaway Greenhouse (inner) to Maximum Greenhouse (outer).
 * - Optimistic HZ: Recent Venus (inner) to Early Mars (outer).
 */
export const KOPPARAPU_SOLAR_TEMP_K = 5780;
export const KOPPARAPU_TEMP_MIN_K = 2600;
export const KOPPARAPU_TEMP_MAX_K = 7200;
export const DEFAULT_HZ_MODE: HabitableZoneMode = 'conservative';

interface HZLimitCoefficients {
  seffSun: number;
  a: number;
  b: number;
  c: number;
  d: number;
}

export const KOPPARAPU_HZ_COEFFICIENTS: Record<
  'recentVenus' | 'runawayGreenhouse' | 'maximumGreenhouse' | 'earlyMars',
  HZLimitCoefficients
> = {
  recentVenus: {
    seffSun: 1.7763,
    a: 1.4336e-4,
    b: 3.3954e-8,
    c: -7.6364e-12,
    d: -1.1950e-15,
  },
  runawayGreenhouse: {
    seffSun: 1.1072,
    a: 1.3322e-4,
    b: 1.5800e-8,
    c: -8.3080e-12,
    d: -1.9313e-15,
  },
  maximumGreenhouse: {
    seffSun: 0.3507,
    a: 5.9578e-5,
    b: 1.6707e-9,
    c: -3.0058e-12,
    d: -5.1925e-16,
  },
  earlyMars: {
    seffSun: 0.3207,
    a: 5.5479e-5,
    b: 1.5258e-9,
    c: -2.8740e-12,
    d: -5.0116e-16,
  },
};

function computeSeff(coeff: HZLimitCoefficients, tStar: number): number {
  const t2 = tStar * tStar;
  const t3 = t2 * tStar;
  const t4 = t2 * t2;
  return coeff.seffSun + coeff.a * tStar + coeff.b * t2 + coeff.c * t3 + coeff.d * t4;
}

export function normalizeAngleRad(angle: number): number {
  const wrapped = angle % TWO_PI;
  return wrapped < 0 ? wrapped + TWO_PI : wrapped;
}

/**
 * Solves Kepler's Equation M = E - e * sin(E) for eccentric anomaly E using Newton-Raphson.
 * Handles eccentricities in [0, 0.98) reliably with convergence threshold 1e-9.
 */
export function solveKepler(meanAnomalyRad: number, eccentricity: number): number {
  const e = Math.max(0, Math.min(0.98, eccentricity));
  const M = normalizeAngleRad(meanAnomalyRad);

  if (e < 1e-7) {
    return M;
  }

  let E = e < 0.8 ? M : Math.PI;
  for (let i = 0; i < 16; i += 1) {
    const f = E - e * Math.sin(E) - M;
    const fPrime = 1 - e * Math.cos(E);
    const delta = f / fPrime;
    E -= delta;
    if (Math.abs(delta) < 1e-9) {
      break;
    }
  }
  return E;
}

/**
 * Computes instantaneous orbital speed (km/s) via the vis-viva equation:
 * v = v_earth * sqrt(M_star_solar * (2 / r_AU - 1 / a_AU))
 */
export function computeVisVivaSpeedKmS(
  distanceAU: number,
  semiMajorAxisAU: number,
  starMassSolar: number,
): number {
  const safeR = Math.max(distanceAU, 1e-5);
  const safeA = Math.max(semiMajorAxisAU, 1e-5);
  const safeM = Math.max(starMassSolar, 1e-4);
  const term = Math.max(0, 2 / safeR - 1 / safeA);
  return EARTH_ORBITAL_SPEED_KMS * Math.sqrt(safeM * term);
}

/**
 * Computes periapsis and aphelion distances in AU.
 */
export function computeApsidesAU(semiMajorAxisAU: number, eccentricity: number): {
  perihelionAU: number;
  aphelionAU: number;
} {
  const e = Math.max(0, Math.min(0.98, eccentricity));
  return {
    perihelionAU: semiMajorAxisAU * (1 - e),
    aphelionAU: semiMajorAxisAU * (1 + e),
  };
}

/**
 * Computes 3D heliocentric position (Three.js right-handed Y-up: X/Z ecliptic plane, +Y north)
 * along with physical distance, speed, and anomaly values.
 */
export function computeOrbitalPosition(
  elements: OrbitalElements,
  epochDays: number,
  starMassSolar: number,
): OrbitalStatePoint {
  const period = Math.max(elements.orbitalPeriodDays, 0.01);
  const e = Math.max(0, Math.min(0.98, elements.eccentricity));
  const meanMotion = TWO_PI / period;
  const meanAnomaly = normalizeAngleRad(
    elements.meanAnomalyAtEpochDeg * DEG_TO_RAD + meanMotion * epochDays,
  );
  const E = solveKepler(meanAnomaly, e);

  // Position in orbital plane (focus at origin)
  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const sqrtOneMinusE2 = Math.sqrt(1 - e * e);

  // Visual coordinates scaled from semi-major axis visualRadius
  const xOrb = elements.visualRadius * (cosE - e);
  const zOrb = -elements.visualRadius * sqrtOneMinusE2 * sinE; // counter-clockwise prograde when viewed from +Y

  // True anomaly
  const trueAnomalyRad = normalizeAngleRad(
    Math.atan2(sqrtOneMinusE2 * sinE, cosE - e),
  );

  // Physical distance from focus in AU
  const distanceAU = elements.semiMajorAxisAU * (1 - e * cosE);
  const velocityKmS = computeVisVivaSpeedKmS(
    distanceAU,
    elements.semiMajorAxisAU,
    starMassSolar,
  );

  // Rotate by argument of periapsis (w), inclination (i), longitude of ascending node (Omega)
  const w = elements.argumentOfPeriapsisDeg * DEG_TO_RAD;
  const inc = elements.inclinationDeg * DEG_TO_RAD;
  const omega = elements.longitudeOfAscendingNodeDeg * DEG_TO_RAD;

  const cosW = Math.cos(w);
  const sinW = Math.sin(w);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);
  const cosO = Math.cos(omega);
  const sinO = Math.sin(omega);

  // 1) Rotate in orbital plane by argument of periapsis around Y
  const x1 = xOrb * cosW + zOrb * sinW;
  const z1 = -xOrb * sinW + zOrb * cosW;

  // 2) Tilt around X axis by inclination
  const y2 = -z1 * sinI;
  const z2 = z1 * cosI;

  // 3) Rotate around Y axis by longitude of ascending node
  const x = x1 * cosO + z2 * sinO;
  const y = y2;
  const z = -x1 * sinO + z2 * cosO;

  return {
    x,
    y,
    z,
    trueAnomalyRad,
    eccentricAnomalyRad: E,
    distanceAU,
    velocityKmS,
    phase: trueAnomalyRad / TWO_PI,
  };
}

/**
 * Generates closed 3D points for drawing the exact Keplerian ellipse orbit line.
 */
export function generateOrbitCurvePoints(
  elements: OrbitalElements,
  segments = 160,
): Array<[number, number, number]> {
  const pts: Array<[number, number, number]> = [];
  const e = Math.max(0, Math.min(0.98, elements.eccentricity));
  const sqrtOneMinusE2 = Math.sqrt(1 - e * e);

  const w = elements.argumentOfPeriapsisDeg * DEG_TO_RAD;
  const inc = elements.inclinationDeg * DEG_TO_RAD;
  const omega = elements.longitudeOfAscendingNodeDeg * DEG_TO_RAD;

  const cosW = Math.cos(w);
  const sinW = Math.sin(w);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);
  const cosO = Math.cos(omega);
  const sinO = Math.sin(omega);

  for (let s = 0; s <= segments; s += 1) {
    const E = (s / segments) * TWO_PI;
    const xOrb = elements.visualRadius * (Math.cos(E) - e);
    const zOrb = -elements.visualRadius * sqrtOneMinusE2 * Math.sin(E);

    const x1 = xOrb * cosW + zOrb * sinW;
    const z1 = -xOrb * sinW + zOrb * cosW;
    const y2 = -z1 * sinI;
    const z2 = z1 * cosI;

    const x = x1 * cosO + z2 * sinO;
    const y = y2;
    const z = -x1 * sinO + z2 * cosO;
    pts.push([x, y, z]);
  }
  return pts;
}

/**
 * Computes both Conservative (Runaway Greenhouse – Maximum Greenhouse) and
 * Optimistic (Recent Venus – Early Mars) habitable zone boundaries in AU
 * using Kopparapu et al. (2013/2014) stellar-temperature polynomials.
 * Stars outside [2600 K, 7200 K] are clamped with `wasClamped: true`.
 */
export function computeHabitableZoneComparison(
  luminositySolar: number,
  effectiveTempK = KOPPARAPU_SOLAR_TEMP_K,
): {
  conservative: { innerAU: number; outerAU: number };
  optimistic: { innerAU: number; outerAU: number };
  optimalAU: number;
  clampedTempK: number;
  wasClamped: boolean;
} {
  const L = Math.max(luminositySolar, 1e-6);
  const clampedTempK = Math.max(
    KOPPARAPU_TEMP_MIN_K,
    Math.min(KOPPARAPU_TEMP_MAX_K, effectiveTempK),
  );
  const wasClamped = clampedTempK !== effectiveTempK;
  const tStar = clampedTempK - KOPPARAPU_SOLAR_TEMP_K;

  const seffRecentVenus = computeSeff(KOPPARAPU_HZ_COEFFICIENTS.recentVenus, tStar);
  const seffRunaway = computeSeff(KOPPARAPU_HZ_COEFFICIENTS.runawayGreenhouse, tStar);
  const seffMaxGH = computeSeff(KOPPARAPU_HZ_COEFFICIENTS.maximumGreenhouse, tStar);
  const seffEarlyMars = computeSeff(KOPPARAPU_HZ_COEFFICIENTS.earlyMars, tStar);

  return {
    conservative: {
      innerAU: Math.sqrt(L / Math.max(seffRunaway, 1e-6)),
      outerAU: Math.sqrt(L / Math.max(seffMaxGH, 1e-6)),
    },
    optimistic: {
      innerAU: Math.sqrt(L / Math.max(seffRecentVenus, 1e-6)),
      outerAU: Math.sqrt(L / Math.max(seffEarlyMars, 1e-6)),
    },
    optimalAU: Math.sqrt(L),
    clampedTempK,
    wasClamped,
  };
}

/**
 * Computes habitable zone boundaries (AU) using Kopparapu et al. (2013/2014).
 * Defaults to `mode = 'conservative'` (Runaway Greenhouse – Maximum Greenhouse)
 * and `effectiveTempK = 5780` (Sun) when omitted for backwards compatibility.
 */
export function computeHabitableZoneAU(
  luminositySolar: number,
  effectiveTempK = KOPPARAPU_SOLAR_TEMP_K,
  mode: HabitableZoneMode = DEFAULT_HZ_MODE,
): {
  innerAU: number;
  outerAU: number;
  optimalAU: number;
  mode: HabitableZoneMode;
  wasClamped: boolean;
} {
  const result = computeHabitableZoneComparison(luminositySolar, effectiveTempK);
  const bounds = result[mode];
  return {
    innerAU: bounds.innerAU,
    outerAU: bounds.outerAU,
    optimalAU: result.optimalAU,
    mode,
    wasClamped: result.wasClamped,
  };
}

/**
 * Computes surface/reference gravity relative to Earth (g / g_earth).
 */
export function computeRelativeGravity(gravityMS2: number): number {
  return Math.max(0, gravityMS2) / EARTH_GRAVITY_MS2;
}

/**
 * Computes equivalent weight in kg for a given Earth weight (kg).
 */
export function computeRelativeWeightKg(earthWeightKg: number, gravityMS2: number): number {
  return Math.max(0, earthWeightKg) * computeRelativeGravity(gravityMS2);
}

/**
 * Computes light travel time from star to planet in minutes.
 */
export function computeLightTimeMinutes(distanceAU: number): number {
  return (distanceAU * AU_IN_KM) / SPEED_OF_LIGHT_KMS / 60;
}

/**
 * Estimates straight-line travel time in Julian years for an interstellar distance (light-years)
 * at a constant spacecraft speed (km/s).
 */
export function computeTravelTimeYears(distanceLightYears: number, speedKmS: number): number {
  if (distanceLightYears <= 0) return 0;
  const safeSpeed = Math.max(speedKmS, 1e-6);
  const distanceKm = distanceLightYears * LIGHT_YEAR_IN_KM;
  return distanceKm / safeSpeed / SECONDS_PER_YEAR;
}

/**
 * Estimates straight-line travel time in Earth days for an interplanetary distance (AU)
 * at a constant spacecraft speed (km/s).
 */
export function computeDistanceTravelTimeDays(distanceAU: number, speedKmS: number): number {
  if (distanceAU <= 0) return 0;
  const safeSpeed = Math.max(speedKmS, 1e-6);
  return (distanceAU * AU_IN_KM) / safeSpeed / 86_400;
}

/**
 * Base epoch corresponding to 2026-12-20T00:00:00Z.
 */
export const BASE_EPOCH_MS = Date.UTC(2026, 11, 20, 0, 0, 0);

/** Astronomical J2000.0 epoch (2000-01-01T12:00:00Z) offset in Earth days from BASE_EPOCH_MS */
export const J2000_EPOCH_DAYS = (Date.UTC(2000, 0, 1, 12, 0, 0) - BASE_EPOCH_MS) / 86_400_000;

/** Safe calendar bounds for user/URL epoch sanitization (1900-01-01 to 2200-01-01 UTC) */
export const MIN_EPOCH_DAYS = (Date.UTC(1900, 0, 1, 0, 0, 0) - BASE_EPOCH_MS) / 86_400_000;
export const MAX_EPOCH_DAYS = (Date.UTC(2200, 0, 1, 0, 0, 0) - BASE_EPOCH_MS) / 86_400_000;

export type EquinoxSolsticeEvent =
  | 'vernal-equinox'
  | 'summer-solstice'
  | 'autumn-equinox'
  | 'winter-solstice';

/**
 * Returns the epoch offset (in Earth days) for the provided timestamp (default: now).
 */
export function computeLiveEpochDays(nowMs = Date.now()): number {
  const days = (nowMs - BASE_EPOCH_MS) / 86_400_000;
  return Math.max(MIN_EPOCH_DAYS, Math.min(MAX_EPOCH_DAYS, days));
}

/**
 * Strictly parses an ISO calendar date string (YYYY-MM-DD) into an epoch offset in Earth days.
 * Rejects impossible calendar dates (e.g., 2026-02-31, 2026-99-99) and dates outside [1900, 2200].
 */
export function parseIsoDateToEpochDays(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const ms = Date.UTC(year, month - 1, day, 0, 0, 0);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  const days = (ms - BASE_EPOCH_MS) / 86_400_000;
  if (!Number.isFinite(days) || days < MIN_EPOCH_DAYS || days > MAX_EPOCH_DAYS) {
    return null;
  }
  return days;
}

/**
 * Computes the next upcoming Perihelion (M = 0) or Aphelion (M = pi) epoch offset
 * moving forward from `currentEpochDays`. Safely handles near-circular orbits (e < 1e-4).
 */
export function computeNextApsideEpochDays(
  elements: OrbitalElements,
  currentEpochDays: number,
  target: 'perihelion' | 'aphelion',
  minAdvanceDays = 1e-4,
): { epochDays: number; deltaDays: number; isNearCircular: boolean } {
  const period = Math.max(elements.orbitalPeriodDays, 0.01);
  const meanMotion = TWO_PI / period;
  const currentMeanAnomaly = normalizeAngleRad(
    elements.meanAnomalyAtEpochDeg * DEG_TO_RAD + meanMotion * currentEpochDays,
  );
  const targetMeanAnomaly = target === 'perihelion' ? 0 : Math.PI;
  let deltaM = normalizeAngleRad(targetMeanAnomaly - currentMeanAnomaly);
  let deltaDays = deltaM / meanMotion;

  if (deltaDays < minAdvanceDays) {
    deltaM += TWO_PI;
    deltaDays = deltaM / meanMotion;
  }

  const nextEpochDays = Math.max(
    MIN_EPOCH_DAYS,
    Math.min(MAX_EPOCH_DAYS, currentEpochDays + deltaDays),
  );

  return {
    epochDays: nextEpochDays,
    deltaDays: nextEpochDays - currentEpochDays,
    isNearCircular: elements.eccentricity < 1e-4,
  };
}

/**
 * Computes an approximate upcoming UTC Equinox or Solstice date (Mar 20, Jun 21, Sep 22, Dec 21)
 * strictly after `currentEpochDays`. Clearly approximate relative to the ideal Keplerian model.
 */
export function computeNextEquinoxSolsticeEpochDays(
  currentEpochDays: number,
  event: EquinoxSolsticeEvent,
): number {
  const monthDay: Record<EquinoxSolsticeEvent, [number, number]> = {
    'vernal-equinox': [2, 20],
    'summer-solstice': [5, 21],
    'autumn-equinox': [8, 22],
    'winter-solstice': [11, 21],
  };
  const [month, day] = monthDay[event];
  const currentMs = BASE_EPOCH_MS + currentEpochDays * 86_400_000;
  const baseYear = new Date(currentMs).getUTCFullYear();

  let candidateMs = Date.UTC(baseYear, month, day, 12, 0, 0);
  if (candidateMs <= currentMs + 60_000) {
    candidateMs = Date.UTC(baseYear + 1, month, day, 12, 0, 0);
  }
  const days = (candidateMs - BASE_EPOCH_MS) / 86_400_000;
  return Math.max(MIN_EPOCH_DAYS, Math.min(MAX_EPOCH_DAYS, days));
}

/**
 * Formats an epoch offset (in Earth days) as an ISO calendar date string (YYYY-MM-DD).
 */
export function formatEpochDate(offsetDays: number): string {
  const ms = BASE_EPOCH_MS + offsetDays * 86_400_000;
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats time scale (Earth days per second) into a crisp human-readable speed label.
 */
export function formatTimeScale(daysPerSecond: number): string {
  const abs = Math.abs(daysPerSecond);
  if (abs === 0) return 'Paused';
  const sign = daysPerSecond < 0 ? '-' : '';
  if (abs < 0.01) {
    return `${sign}${(abs * 86400).toFixed(0)} s/s`;
  }
  if (abs < 1) {
    return `${sign}${(abs * 24).toFixed(1)} hr/s`;
  }
  if (abs < 10) {
    return `${sign}${abs.toFixed(1)} d/s`;
  }
  if (abs < 365.25) {
    return `${sign}${Math.round(abs)} d/s`;
  }
  return `${sign}${(abs / 365.25).toFixed(2)} yr/s`;
}

/**
 * Piecewise linear helper mapping AU values into compressed visual radii using anchor knots.
 */
export function createPiecewiseVisualMapper(
  anchors: Array<{ au: number; visual: number }>,
): (au: number) => number {
  const sorted = [...anchors].sort((a, b) => a.au - b.au);
  return (au: number): number => {
    if (sorted.length === 0) return au;
    if (au <= sorted[0].au) {
      const ratio = sorted[0].au > 0 ? au / sorted[0].au : 0;
      return sorted[0].visual * ratio;
    }
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (au <= b.au) {
        const t = (au - a.au) / Math.max(b.au - a.au, 1e-9);
        return a.visual + (b.visual - a.visual) * t;
      }
    }
    const last = sorted[sorted.length - 1];
    const prev = sorted[Math.max(0, sorted.length - 2)];
    const slope = (last.visual - prev.visual) / Math.max(last.au - prev.au, 1e-9);
    return last.visual + (au - last.au) * slope;
  };
}

const SOLAR_RADIUS_KM = 695_700;
const EARTH_RADIUS_KM = 6_371;

/**
 * Builds a strictly monotonic logarithmic AU -> scene radius mapper calibrated to a star system.
 * Both orbital curves and Kopparapu habitable-zone boundaries pass through this same function
 * when `log-au` mode is active, keeping planets pinned inside their physical HZ region.
 */
export function createLogAuVisualMapper(
  system: Pick<StarSystemDefinition, 'star' | 'eclipticRadius' | 'planets'>,
): (au: number) => number {
  const planetAxes = system.planets
    .map((p) => p.orbit.semiMajorAxisAU)
    .filter((au) => Number.isFinite(au) && au > 0);
  const planetVisuals = system.planets
    .map((p) => p.orbit.visualRadius)
    .filter((v) => Number.isFinite(v) && v > 0);

  const minPlanetAU = planetAxes.length > 0 ? Math.min(...planetAxes) : 0.1;
  const maxPlanetAU = planetAxes.length > 0 ? Math.max(...planetAxes) : 10;
  const minAu = Math.max(minPlanetAU * 0.6, 1e-4);
  const maxAu = Math.max(maxPlanetAU * 1.1, minAu * 2);

  const minVisual = Math.max(
    system.star.visualRadius * 1.85,
    planetVisuals.length > 0 ? Math.min(...planetVisuals) * 0.9 : system.star.visualRadius * 2.0,
  );
  const maxVisual = Math.max(
    minVisual + 6,
    Math.min(
      system.eclipticRadius - 10,
      planetVisuals.length > 0 ? Math.max(...planetVisuals) : system.eclipticRadius - 12,
    ),
  );

  const logMin = Math.log10(minAu);
  const logMax = Math.log10(maxAu);
  const logSpan = Math.max(logMax - logMin, 1e-6);

  return (au: number): number => {
    if (!Number.isFinite(au) || au <= 0) return 0;
    if (au < minAu) {
      return (au / minAu) * minVisual;
    }
    const t = (Math.log10(au) - logMin) / logSpan;
    return minVisual + t * (maxVisual - minVisual);
  };
}

/**
 * Interpolates smoothly between compressed visual radius (blend = 0)
 * and log-AU visual radius (blend = 1).
 */
export function mapVisualRadiusForBlend(
  au: number,
  compressedRadius: number,
  logMapper: (au: number) => number,
  blend: number,
): number {
  const b = Math.max(0, Math.min(1, blend));
  if (b <= 0) return compressedRadius;
  const logRadius = logMapper(au);
  if (b >= 1) return logRadius;
  return compressedRadius + (logRadius - compressedRadius) * b;
}

/**
 * Evaluates contextual transit, occultation, and orbital node geometry from 3D physical
 * orbital position and an observer line-of-sight vector (default: ecliptic +Z).
 */
export function computeTransitGeometry(
  elements: OrbitalElements,
  epochDays: number,
  starMassSolar: number,
  starRadiusSolar: number,
  planetRadiusEarth: number,
  observerDir: { x: number; y: number; z: number } = { x: 0, y: 0, z: 1 },
  nodeThresholdDeg = 12,
): TransitGeometryResult {
  const state = computeOrbitalPosition(elements, epochDays, starMassSolar);
  const visualMag = Math.hypot(state.x, state.y, state.z);
  const ux = visualMag > 1e-9 ? state.x / visualMag : 1;
  const uy = visualMag > 1e-9 ? state.y / visualMag : 0;
  const uz = visualMag > 1e-9 ? state.z / visualMag : 0;

  // Physical heliocentric position in AU
  const rx = ux * state.distanceAU;
  const ry = uy * state.distanceAU;
  const rz = uz * state.distanceAU;

  const obsMag = Math.hypot(observerDir.x, observerDir.y, observerDir.z);
  const ox = obsMag > 1e-9 ? observerDir.x / obsMag : 0;
  const oy = obsMag > 1e-9 ? observerDir.y / obsMag : 0;
  const oz = obsMag > 1e-9 ? observerDir.z / obsMag : 1;

  const projAU = rx * ox + ry * oy + rz * oz;
  const rSq = rx * rx + ry * ry + rz * rz;
  const perpAU = Math.sqrt(Math.max(0, rSq - projAU * projAU));

  const starRadiusAU = (Math.max(starRadiusSolar, 0.01) * SOLAR_RADIUS_KM) / AU_IN_KM;
  const planetRadiusAU = (Math.max(planetRadiusEarth, 0.01) * EARTH_RADIUS_KM) / AU_IN_KM;
  const impactParameter = perpAU / Math.max(starRadiusAU + planetRadiusAU, 1e-9);
  const isFrontSide = projAU > 0;

  // Argument of latitude u = omega + nu determines proximity to ascending (0 deg) / descending (180 deg) node
  const trueAnomalyDeg = state.trueAnomalyRad / DEG_TO_RAD;
  const argLatDeg = (((elements.argumentOfPeriapsisDeg + trueAnomalyDeg) % 360) + 360) % 360;
  const ascDist = Math.min(argLatDeg, 360 - argLatDeg);
  const descDist = Math.abs(argLatDeg - 180);
  const nodeOffsetDeg = Math.min(ascDist, descDist);
  const nearNode: 'ascending' | 'descending' | null =
    nodeOffsetDeg <= nodeThresholdDeg
      ? ascDist <= descDist
        ? 'ascending'
        : 'descending'
      : null;

  let kind: TransitGeometryResult['kind'] = 'none';
  if (impactParameter <= 1.0) {
    kind = isFrontSide ? 'transit' : 'occultation';
  } else if (nearNode === 'ascending') {
    kind = 'ascending-node';
  } else if (nearNode === 'descending') {
    kind = 'descending-node';
  }

  return {
    kind,
    impactParameter,
    isFrontSide,
    nodeOffsetDeg,
    nearNode,
  };
}

export interface TransitLightCurveSample {
  relativeFlux: number;
  depthFraction: number;
  depthPpm: number;
  depthPct: number;
  impactParameter: number;
  isFrontSide: boolean;
  isTransiting: boolean;
}

export interface TransitLightCurveProfile {
  points: Array<{ x: number; flux: number }>;
  depthFraction: number;
  depthPpm: number;
  depthPct: number;
  minImpactParameter: number;
  willTransit: boolean;
  currentX: number;
  currentFlux: number;
  currentIsTransiting: boolean;
  inWindow: boolean;
  windowHalfHours: number;
}

function circleOverlapArea(r1: number, r2: number, d: number): number {
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) {
    const rMin = Math.min(r1, r2);
    return Math.PI * rMin * rMin;
  }
  const r1Sq = r1 * r1;
  const r2Sq = r2 * r2;
  const dSq = d * d;
  const c1 = Math.max(-1, Math.min(1, (dSq + r1Sq - r2Sq) / (2 * d * r1)));
  const c2 = Math.max(-1, Math.min(1, (dSq + r2Sq - r1Sq) / (2 * d * r2)));
  const term = Math.max(0, (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
  return r1Sq * Math.acos(c1) + r2Sq * Math.acos(c2) - 0.5 * Math.sqrt(term);
}

/**
 * Computes instantaneous uniform-disk relative stellar flux F / F0 for an observer
 * along `observerDir` (default: ecliptic +Z). Zero limb-darkening approximation keeps
 * the analytic curve exact to (Rp / R*)² at full transit.
 */
export function computeTransitLightCurveSample(
  elements: OrbitalElements,
  epochDays: number,
  starMassSolar: number,
  starRadiusSolar: number,
  planetRadiusEarth: number,
  observerDir: { x: number; y: number; z: number } = { x: 0, y: 0, z: 1 },
): TransitLightCurveSample {
  const state = computeOrbitalPosition(elements, epochDays, starMassSolar);
  const visualMag = Math.hypot(state.x, state.y, state.z);
  const ux = visualMag > 1e-9 ? state.x / visualMag : 1;
  const uy = visualMag > 1e-9 ? state.y / visualMag : 0;
  const uz = visualMag > 1e-9 ? state.z / visualMag : 0;

  const rx = ux * state.distanceAU;
  const ry = uy * state.distanceAU;
  const rz = uz * state.distanceAU;

  const obsMag = Math.hypot(observerDir.x, observerDir.y, observerDir.z);
  const ox = obsMag > 1e-9 ? observerDir.x / obsMag : 0;
  const oy = obsMag > 1e-9 ? observerDir.y / obsMag : 0;
  const oz = obsMag > 1e-9 ? observerDir.z / obsMag : 1;

  const projAU = rx * ox + ry * oy + rz * oz;
  const rSq = rx * rx + ry * ry + rz * rz;
  const perpAU = Math.sqrt(Math.max(0, rSq - projAU * projAU));

  const starRadiusAU = (Math.max(starRadiusSolar, 0.01) * SOLAR_RADIUS_KM) / AU_IN_KM;
  const planetRadiusAU = (Math.max(planetRadiusEarth, 0.01) * EARTH_RADIUS_KM) / AU_IN_KM;
  const ratio = planetRadiusAU / Math.max(starRadiusAU, 1e-9);
  const depthFraction = Math.min(1, ratio * ratio);
  const impactParameter = perpAU / Math.max(starRadiusAU + planetRadiusAU, 1e-9);
  const isFrontSide = projAU > 0;

  const overlap = isFrontSide ? circleOverlapArea(starRadiusAU, planetRadiusAU, perpAU) : 0;
  const starArea = Math.PI * starRadiusAU * starRadiusAU;
  const relativeFlux = Math.max(0, Math.min(1, 1 - overlap / Math.max(starArea, 1e-18)));

  return {
    relativeFlux,
    depthFraction,
    depthPpm: depthFraction * 1_000_000,
    depthPct: depthFraction * 100,
    impactParameter,
    isFrontSide,
    isTransiting: isFrontSide && impactParameter < 1.0,
  };
}

/**
 * Generates an analytic relative-flux transit light curve centered on the planet's
 * nearest front-side inferior conjunction relative to `observerDir`.
 */
export function computeTransitLightCurveProfile(
  elements: OrbitalElements,
  epochDays: number,
  starMassSolar: number,
  starRadiusSolar: number,
  planetRadiusEarth: number,
  observerDir: { x: number; y: number; z: number } = { x: 0, y: 0, z: 1 },
  samples = 72,
): TransitLightCurveProfile {
  const period = Math.max(elements.orbitalPeriodDays, 0.01);
  const starRadiusAU = (Math.max(starRadiusSolar, 0.01) * SOLAR_RADIUS_KM) / AU_IN_KM;
  const planetRadiusAU = (Math.max(planetRadiusEarth, 0.01) * EARTH_RADIUS_KM) / AU_IN_KM;
  const ratio = planetRadiusAU / Math.max(starRadiusAU, 1e-9);
  const depthFraction = Math.min(1, ratio * ratio);

  // Locate nearest front-side conjunction over one orbital period centered on epochDays
  const coarseSteps = 96;
  let bestDt = 0;
  let bestScore = Infinity;
  let minB = Infinity;

  const obsMag = Math.hypot(observerDir.x, observerDir.y, observerDir.z);
  const ox = obsMag > 1e-9 ? observerDir.x / obsMag : 0;
  const oy = obsMag > 1e-9 ? observerDir.y / obsMag : 0;
  const oz = obsMag > 1e-9 ? observerDir.z / obsMag : 1;

  for (let i = 0; i < coarseSteps; i += 1) {
    const dt = -period * 0.5 + (i / coarseSteps) * period;
    const sample = computeOrbitalPosition(elements, epochDays + dt, starMassSolar);
    const vMag = Math.hypot(sample.x, sample.y, sample.z);
    if (vMag < 1e-9) continue;
    const proj = (sample.x * ox + sample.y * oy + sample.z * oz) / vMag;
    if (proj <= 0) continue;
    const perpAU = Math.sqrt(Math.max(0, 1 - proj * proj)) * sample.distanceAU;
    if (perpAU < bestScore) {
      bestScore = perpAU;
      bestDt = dt;
    }
  }

  // Refine conjunction offset locally
  let step = period / coarseSteps;
  for (let pass = 0; pass < 10; pass += 1) {
    step *= 0.5;
    for (const dir of [-1, 1]) {
      const candidate = bestDt + dir * step;
      const sample = computeOrbitalPosition(elements, epochDays + candidate, starMassSolar);
      const vMag = Math.hypot(sample.x, sample.y, sample.z);
      if (vMag < 1e-9) continue;
      const proj = (sample.x * ox + sample.y * oy + sample.z * oz) / vMag;
      if (proj <= 0) continue;
      const perpAU = Math.sqrt(Math.max(0, 1 - proj * proj)) * sample.distanceAU;
      if (perpAU < bestScore) {
        bestScore = perpAU;
        bestDt = candidate;
      }
    }
  }

  minB = bestScore / Math.max(starRadiusAU + planetRadiusAU, 1e-9);
  const conjEpoch = epochDays + bestDt;
  const willTransit = minB < 1.0;

  // Estimate half-transit duration in days so the U-shaped dip fills ~55% of the plot width
  const conjState = computeOrbitalPosition(elements, conjEpoch, starMassSolar);
  const speedAuPerDay = (conjState.velocityKmS * 86_400) / AU_IN_KM;
  const halfChordAU = willTransit
    ? Math.sqrt(
        Math.max(
          0,
          (starRadiusAU + planetRadiusAU) * (starRadiusAU + planetRadiusAU) - bestScore * bestScore,
        ),
      )
    : starRadiusAU + planetRadiusAU;
  const halfDurationDays = Math.max(
    period * 0.002,
    Math.min(period * 0.2, halfChordAU / Math.max(speedAuPerDay, 1e-9)),
  );
  const halfWindowDays = halfDurationDays * 1.9;

  const points: Array<{ x: number; flux: number }> = [];
  const count = Math.max(16, samples);
  for (let i = 0; i < count; i += 1) {
    const x = -1 + (i / (count - 1)) * 2;
    const sample = computeTransitLightCurveSample(
      elements,
      conjEpoch + x * halfWindowDays,
      starMassSolar,
      starRadiusSolar,
      planetRadiusEarth,
      observerDir,
    );
    points.push({ x, flux: sample.relativeFlux });
  }

  const currentSample = computeTransitLightCurveSample(
    elements,
    epochDays,
    starMassSolar,
    starRadiusSolar,
    planetRadiusEarth,
    observerDir,
  );
  const relDt = -bestDt;
  const rawCurrentX = relDt / Math.max(halfWindowDays, 1e-9);
  const inWindow = Math.abs(rawCurrentX) <= 1.0;

  return {
    points,
    depthFraction,
    depthPpm: depthFraction * 1_000_000,
    depthPct: depthFraction * 100,
    minImpactParameter: minB,
    willTransit,
    currentX: Math.max(-1, Math.min(1, rawCurrentX)),
    currentFlux: currentSample.relativeFlux,
    currentIsTransiting: currentSample.isTransiting,
    inWindow,
    windowHalfHours: halfWindowDays * 24,
  };
}


