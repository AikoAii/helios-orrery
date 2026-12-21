import type { OrbitalElements, OrbitalStatePoint } from '../types/orrery';

/** Standard gravitational parameter of the Sun in AU^3 * km^2 / s^2 equivalent for vis-viva */
const EARTH_ORBITAL_SPEED_KMS = 29.7846918;
const AU_IN_KM = 149_597_870.7;
const SPEED_OF_LIGHT_KMS = 299_792.458;
const DEG_TO_RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;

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
 * Computes conservative habitable zone boundaries (AU) using stellar luminosity.
 * Based on Kopparapu et al. (2013) scaling around runaway greenhouse & maximum greenhouse.
 */
export function computeHabitableZoneAU(luminositySolar: number): {
  innerAU: number;
  outerAU: number;
  optimalAU: number;
} {
  const L = Math.max(luminositySolar, 1e-6);
  const innerAU = Math.sqrt(L / 1.1);
  const outerAU = Math.sqrt(L / 0.53);
  const optimalAU = Math.sqrt(L);
  return { innerAU, outerAU, optimalAU };
}

/**
 * Computes light travel time from star to planet in minutes.
 */
export function computeLightTimeMinutes(distanceAU: number): number {
  return (distanceAU * AU_IN_KM) / SPEED_OF_LIGHT_KMS / 60;
}

/**
 * Base epoch corresponding to 2026-12-20T00:00:00Z.
 */
export const BASE_EPOCH_MS = Date.UTC(2026, 11, 20, 0, 0, 0);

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
