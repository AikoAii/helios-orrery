import {
  computeHabitableZoneComparison,
  computeLightTimeMinutes,
} from '../simulation/orbitalMath';
import type {
  AtmosphereGasEntry,
  StarSystemDefinition,
  VerificationStatus,
} from '../types/orrery';

export const EARTH_RADIUS_KM = 6371;
export const SOLAR_RADIUS_KM = 695_700;
export const AU_KM = 149_597_870.7;
export const SOLAR_RADIUS_IN_EARTH = SOLAR_RADIUS_KM / EARTH_RADIUS_KM;

/**
 * Verified approximate mean radii (Earth radii) for modeled major moons
 * sourced from NASA NSSDCA / JPL Solar System Dynamics mean radius values.
 */
export const MOON_PHYSICAL_DATA: Record<
  string,
  { radiusEarth: number; gravityMS2: number | null; temperatureK: number | null; surfaceTempMeanC?: number }
> = {
  moon: { radiusEarth: 1737.4 / EARTH_RADIUS_KM, gravityMS2: 1.62, temperatureK: 220, surfaceTempMeanC: -53 },
  phobos: { radiusEarth: 11.27 / EARTH_RADIUS_KM, gravityMS2: 0.0057, temperatureK: 233 },
  io: { radiusEarth: 1821.6 / EARTH_RADIUS_KM, gravityMS2: 1.796, temperatureK: 110, surfaceTempMeanC: -163 },
  europa: { radiusEarth: 1560.8 / EARTH_RADIUS_KM, gravityMS2: 1.315, temperatureK: 102, surfaceTempMeanC: -171 },
  ganymede: { radiusEarth: 2634.1 / EARTH_RADIUS_KM, gravityMS2: 1.428, temperatureK: 110, surfaceTempMeanC: -163 },
  callisto: { radiusEarth: 2410.3 / EARTH_RADIUS_KM, gravityMS2: 1.235, temperatureK: 134, surfaceTempMeanC: -139 },
  titan: { radiusEarth: 2574.7 / EARTH_RADIUS_KM, gravityMS2: 1.352, temperatureK: 94, surfaceTempMeanC: -179 },
  triton: { radiusEarth: 1353.4 / EARTH_RADIUS_KM, gravityMS2: 0.779, temperatureK: 38, surfaceTempMeanC: -235 },
};

export interface ComparableBody {
  id: string;
  systemId: string;
  kind: 'star' | 'planet' | 'moon';
  parentPlanetId?: string;
  defaultName: string;
  radiusEarth: number;
  radiusKm: number;
  massEarth: number | null;
  gravityMS2: number | null;
  temperatureK: number | null;
  surfaceTempMeanC: number | null;
  surfaceTempRangeC: [number, number] | null;
  surfacePressureBar: number | null;
  atmosphereComposition: AtmosphereGasEntry[];
  orbitalPeriodDays: number | null;
  rotationPeriodHours: number | null;
  solarDayHours: number | null;
  semiMajorAxisAU: number | null;
  status: VerificationStatus;
  massStatus?: VerificationStatus;
  hasRings: boolean;
  hasHypotheticalRings: boolean;
  color: string;
  secondaryColor: string;
}

export function buildComparableCatalog(systems: StarSystemDefinition[]): ComparableBody[] {
  const items: ComparableBody[] = [];
  for (const sys of systems) {
    items.push({
      id: sys.star.id,
      systemId: sys.id,
      kind: 'star',
      defaultName: sys.star.name,
      radiusEarth: sys.star.radiusSolar * SOLAR_RADIUS_IN_EARTH,
      radiusKm: sys.star.radiusSolar * SOLAR_RADIUS_KM,
      massEarth: sys.star.massSolar * 332_946,
      gravityMS2: null,
      temperatureK: sys.star.temperatureK,
      surfaceTempMeanC: sys.star.temperatureK - 273.15,
      surfaceTempRangeC: null,
      surfacePressureBar: null,
      atmosphereComposition: [],
      orbitalPeriodDays: null,
      rotationPeriodHours: null,
      solarDayHours: null,
      semiMajorAxisAU: 0,
      status: sys.star.status,
      hasRings: false,
      hasHypotheticalRings: false,
      color: sys.star.color,
      secondaryColor: sys.star.coronaColor,
    });

    for (const p of sys.planets) {
      items.push({
        id: p.id,
        systemId: sys.id,
        kind: 'planet',
        defaultName: p.name,
        radiusEarth: p.radiusEarth,
        radiusKm: p.radiusEarth * EARTH_RADIUS_KM,
        massEarth: p.massEarth,
        gravityMS2: p.gravityMS2,
        temperatureK: p.temperatureK,
        surfaceTempMeanC: p.surfaceTempMeanC ?? null,
        surfaceTempRangeC: p.surfaceTempRangeC ?? null,
        surfacePressureBar: p.surfacePressureBar,
        atmosphereComposition: p.atmosphereComposition,
        orbitalPeriodDays: p.orbit.orbitalPeriodDays,
        rotationPeriodHours: p.rotationPeriodHours,
        solarDayHours: p.solarDayHours,
        semiMajorAxisAU: p.orbit.semiMajorAxisAU,
        status: p.status,
        massStatus: p.massStatus,
        hasRings: Boolean(p.rings),
        hasHypotheticalRings: Boolean(p.rings && p.status === 'candidate'),
        color: p.palette.primary,
        secondaryColor: p.palette.secondary,
      });

      for (const m of p.moons) {
        const phys = MOON_PHYSICAL_DATA[m.id];
        const rEarth = phys?.radiusEarth ?? 0.2;
        items.push({
          id: m.id,
          systemId: sys.id,
          kind: 'moon',
          parentPlanetId: p.id,
          defaultName: m.name,
          radiusEarth: rEarth,
          radiusKm: rEarth * EARTH_RADIUS_KM,
          massEarth: null,
          gravityMS2: phys?.gravityMS2 ?? null,
          temperatureK: phys?.temperatureK ?? null,
          surfaceTempMeanC: phys?.surfaceTempMeanC ?? null,
          surfaceTempRangeC: null,
          surfacePressureBar: m.id === 'titan' ? 1.45 : null,
          atmosphereComposition:
            m.id === 'titan'
              ? [
                  { gas: 'N₂', pct: 95 },
                  { gas: 'CH₄', pct: 5 },
                ]
              : [],
          orbitalPeriodDays: m.orbitalPeriodDays,
          rotationPeriodHours: null,
          solarDayHours: null,
          semiMajorAxisAU: null,
          status: 'confirmed',
          hasRings: false,
          hasHypotheticalRings: false,
          color: m.color,
          secondaryColor: m.accentColor,
        });
      }
    }
  }
  return items;
}

export const EXTREME_SCALE_RATIO = 12;

export interface DiameterComparisonResult {
  ratio: number;
  isExtreme: boolean;
  recommendedMode: 'relative' | 'split';
  effectiveMode: 'relative' | 'split';
  radiusPxA: number;
  radiusPxB: number;
  smallerClampedToFloor: boolean;
}

/**
 * Computes SVG circle radii for comparing two celestial bodies.
 * Automatically recommends `'split'` mode when diameter ratio > 12 so the smaller body
 * does not collapse below legible pixel size. When `'relative'` is forced, enforces a
 * minimum 1.5 px radius floor and sets `smallerClampedToFloor = true`.
 */
export function computeDiameterComparison(
  radiusEarthA: number,
  radiusEarthB: number,
  requestedMode: 'auto' | 'relative' | 'split' = 'auto',
  maxDiameterPx = 112,
): DiameterComparisonResult {
  const safeA = Math.max(radiusEarthA, 1e-5);
  const safeB = Math.max(radiusEarthB, 1e-5);
  const larger = Math.max(safeA, safeB);
  const smaller = Math.min(safeA, safeB);
  const ratio = larger / smaller;
  const isExtreme = ratio > EXTREME_SCALE_RATIO;
  const recommendedMode: 'relative' | 'split' = isExtreme ? 'split' : 'relative';
  const effectiveMode: 'relative' | 'split' =
    requestedMode === 'auto' ? recommendedMode : requestedMode;
  const maxRadiusPx = Math.max(12, maxDiameterPx / 2);

  if (effectiveMode === 'split') {
    const splitRadius = maxRadiusPx * 0.72;
    return {
      ratio,
      isExtreme,
      recommendedMode,
      effectiveMode,
      radiusPxA: splitRadius,
      radiusPxB: splitRadius,
      smallerClampedToFloor: false,
    };
  }

  const rawA = (safeA / larger) * maxRadiusPx;
  const rawB = (safeB / larger) * maxRadiusPx;
  const floorPx = 1.5;
  const clamped = Math.min(rawA, rawB) < floorPx;

  return {
    ratio,
    isExtreme,
    recommendedMode,
    effectiveMode,
    radiusPxA: Math.max(floorPx, rawA),
    radiusPxB: Math.max(floorPx, rawB),
    smallerClampedToFloor: clamped,
  };
}

export interface HzMembershipResult {
  inConservative: boolean;
  inOptimistic: boolean;
  conservative: { innerAU: number; outerAU: number };
  optimistic: { innerAU: number; outerAU: number };
}

export function computeHzMembership(
  system: StarSystemDefinition,
  semiMajorAxisAU: number,
): HzMembershipResult {
  const cmp = computeHabitableZoneComparison(
    system.star.luminositySolar,
    system.star.temperatureK,
  );
  return {
    inConservative:
      semiMajorAxisAU >= cmp.conservative.innerAU && semiMajorAxisAU <= cmp.conservative.outerAU,
    inOptimistic:
      semiMajorAxisAU >= cmp.optimistic.innerAU && semiMajorAxisAU <= cmp.optimistic.outerAU,
    conservative: cmp.conservative,
    optimistic: cmp.optimistic,
  };
}

/**
 * Maps an orbital semi-major axis (AU) onto [0, 1] in either linear or logarithmic scale
 * for the True Scale Reality Check horizontal ribbon.
 */
export function mapTrueScalePosition(
  au: number,
  maxAU: number,
  mode: 'linear' | 'log',
  minAU = 0.005,
): number {
  const safeMax = Math.max(maxAU, minAU * 2);
  if (au <= 0) return 0;
  if (mode === 'linear') {
    return Math.max(0, Math.min(1, au / safeMax));
  }
  const clamped = Math.max(minAU, Math.min(safeMax, au));
  const lo = Math.log10(minAU);
  const hi = Math.log10(safeMax);
  return Math.max(0, Math.min(1, (Math.log10(clamped) - lo) / Math.max(hi - lo, 1e-6)));
}

/** Number of solar diameters that fit across 1 AU (~107.5×) */
export function computeSunDiametersInOneAU(): number {
  return AU_KM / (2 * SOLAR_RADIUS_KM);
}

export interface TrappistVsMercurySummary {
  mercuryAU: number;
  trappistOutermostAU: number;
  fractionOfMercury: number;
  fitsInsideMercuryCount: number;
  trappistOutermostLightMinutes: number;
  mercuryLightMinutes: number;
}

export function computeTrappistVsMercurySummary(
  systems: StarSystemDefinition[],
): TrappistVsMercurySummary {
  const solar = systems.find((s) => s.id === 'solar-system');
  const trappist = systems.find((s) => s.id === 'trappist-1');
  const mercuryAU =
    solar?.planets.find((p) => p.id === 'mercury')?.orbit.semiMajorAxisAU ?? 0.387;
  const trappistOutermostAU =
    trappist?.planets.reduce((acc, p) => Math.max(acc, p.orbit.semiMajorAxisAU), 0) ?? 0.06189;
  const fractionOfMercury = trappistOutermostAU / Math.max(mercuryAU, 1e-6);

  return {
    mercuryAU,
    trappistOutermostAU,
    fractionOfMercury,
    fitsInsideMercuryCount: mercuryAU / Math.max(trappistOutermostAU, 1e-6),
    trappistOutermostLightMinutes: computeLightTimeMinutes(trappistOutermostAU),
    mercuryLightMinutes: computeLightTimeMinutes(mercuryAU),
  };
}
