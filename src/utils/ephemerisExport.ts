import {
  computeHabitableZoneAU,
  computeOrbitalPosition,
  formatEpochDate,
} from '../simulation/orbitalMath';
import type {
  DistanceScaleMode,
  HabitableZoneMode,
  StarSystemDefinition,
} from '../types/orrery';

export interface EphemerisRow {
  bodyId: string;
  bodyName: string;
  kind: 'star' | 'planet';
  distanceAU: number;
  velocityKmS: number;
  trueAnomalyDeg: number;
  semiMajorAxisAU: number;
  eccentricity: number;
  inclinationDeg: number;
  orbitalPeriodDays: number;
  hzStatus: 'host-star' | 'inside-hz' | 'inner-of-hz' | 'outer-of-hz';
}

export interface EphemerisSnapshot {
  schemaVersion: '1.0';
  systemId: string;
  systemName: string;
  starSpectralClass: string;
  referenceDate: string;
  epochDays: number;
  scaleMode: DistanceScaleMode;
  hzMode: HabitableZoneMode;
  hzBoundsAU: {
    innerAU: number;
    outerAU: number;
  };
  generatedAt: string;
  bodies: EphemerisRow[];
}

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Builds a structured ephemeris snapshot for the active star system and epoch.
 */
export function buildEphemerisSnapshot(
  system: StarSystemDefinition,
  epochDays: number,
  scaleMode: DistanceScaleMode,
  hzMode: HabitableZoneMode,
  generatedAtIso = new Date().toISOString(),
): EphemerisSnapshot {
  const safeEpochDays = Number.isFinite(epochDays) ? epochDays : 0;
  const hz = computeHabitableZoneAU(
    system.star.luminositySolar,
    system.star.temperatureK,
    hzMode,
  );

  const starRow: EphemerisRow = {
    bodyId: system.star.id,
    bodyName: system.star.name,
    kind: 'star',
    distanceAU: 0,
    velocityKmS: 0,
    trueAnomalyDeg: 0,
    semiMajorAxisAU: 0,
    eccentricity: 0,
    inclinationDeg: 0,
    orbitalPeriodDays: 0,
    hzStatus: 'host-star',
  };

  const planetRows: EphemerisRow[] = system.planets.map((planet) => {
    const state = computeOrbitalPosition(planet.orbit, safeEpochDays, system.star.massSolar);
    const trueAnomalyDeg = ((state.trueAnomalyRad * 180) / Math.PI + 360) % 360;
    let hzStatus: EphemerisRow['hzStatus'] = 'inside-hz';
    if (state.distanceAU < hz.innerAU) {
      hzStatus = 'inner-of-hz';
    } else if (state.distanceAU > hz.outerAU) {
      hzStatus = 'outer-of-hz';
    }

    return {
      bodyId: planet.id,
      bodyName: planet.name,
      kind: 'planet',
      distanceAU: roundTo(state.distanceAU, 6),
      velocityKmS: roundTo(state.velocityKmS, 4),
      trueAnomalyDeg: roundTo(trueAnomalyDeg, 3),
      semiMajorAxisAU: roundTo(planet.orbit.semiMajorAxisAU, 6),
      eccentricity: roundTo(planet.orbit.eccentricity, 5),
      inclinationDeg: roundTo(planet.orbit.inclinationDeg, 4),
      orbitalPeriodDays: roundTo(planet.orbit.orbitalPeriodDays, 4),
      hzStatus,
    };
  });

  return {
    schemaVersion: '1.0',
    systemId: system.id,
    systemName: system.name,
    starSpectralClass: system.star.spectralClass,
    referenceDate: formatEpochDate(safeEpochDays),
    epochDays: roundTo(safeEpochDays, 4),
    scaleMode,
    hzMode,
    hzBoundsAU: {
      innerAU: roundTo(hz.innerAU, 5),
      outerAU: roundTo(hz.outerAU, 5),
    },
    generatedAt: generatedAtIso,
    bodies: [starRow, ...planetRows],
  };
}

/**
 * Serializes an ephemeris snapshot as formatted JSON.
 */
export function serializeEphemerisJson(snapshot: EphemerisSnapshot): string {
  return JSON.stringify(snapshot, null, 2);
}

/**
 * Escapes a single CSV field according to RFC 4180.
 */
export function escapeCsvField(value: string | number): string {
  const raw = String(value);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

const CSV_COLUMNS = [
  'system_id',
  'reference_date',
  'scale_mode',
  'hz_mode',
  'body_id',
  'body_name',
  'kind',
  'distance_au',
  'velocity_kms',
  'true_anomaly_deg',
  'semi_major_axis_au',
  'eccentricity',
  'inclination_deg',
  'orbital_period_days',
  'hz_status',
  'hz_inner_au',
  'hz_outer_au',
] as const;

/**
 * Serializes an ephemeris snapshot as RFC 4180 CSV.
 */
export function serializeEphemerisCsv(snapshot: EphemerisSnapshot): string {
  const lines: string[] = [CSV_COLUMNS.join(',')];
  for (const row of snapshot.bodies) {
    const values: Array<string | number> = [
      snapshot.systemId,
      snapshot.referenceDate,
      snapshot.scaleMode,
      snapshot.hzMode,
      row.bodyId,
      row.bodyName,
      row.kind,
      row.distanceAU,
      row.velocityKmS,
      row.trueAnomalyDeg,
      row.semiMajorAxisAU,
      row.eccentricity,
      row.inclinationDeg,
      row.orbitalPeriodDays,
      row.hzStatus,
      snapshot.hzBoundsAU.innerAU,
      snapshot.hzBoundsAU.outerAU,
    ];
    lines.push(values.map(escapeCsvField).join(','));
  }
  return lines.join('\r\n');
}

/**
 * Triggers a client-side file download from an in-memory text payload.
 */
export function triggerTextDownload(
  content: string,
  mimeType: string,
  filename: string,
): boolean {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
