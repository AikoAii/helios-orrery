import type { Locale } from '../i18n/types';
import {
  DEFAULT_HZ_MODE,
  formatEpochDate,
  parseIsoDateToEpochDays,
} from '../simulation/orbitalMath';
import type { HabitableZoneMode, StarSystemDefinition } from '../types/orrery';

export interface ParsedUrlState {
  systemId: string;
  bodyId: string | null;
  lang?: Locale;
  epochDays?: number;
  hzMode: HabitableZoneMode;
  showOrbits: boolean;
  showLabels: boolean;
}

export interface SerializableUrlState {
  systemId: string;
  bodyId: string | null;
  lang: Locale;
  epochDays: number;
  hzMode: HabitableZoneMode;
  showOrbits: boolean;
  showLabels: boolean;
}

function parseBoolParam(raw: string | null, fallback: boolean): boolean {
  if (raw === null) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (normalized === '1' || normalized === 'true') return true;
  if (normalized === '0' || normalized === 'false') return false;
  return fallback;
}

export function parseLocaleParam(raw: string | null): Locale | undefined {
  if (!raw) return undefined;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'id' || normalized === 'en') return normalized;
  return undefined;
}

/**
 * Parses and strictly sanitizes URL query params (`?sys=&body=&lang=&epoch=&hz=&orbits=&labels=`).
 * Unknown IDs, malformed dates, out-of-range epochs, or invalid booleans fall back safely.
 */
export function parseUrlState(
  search: string,
  systems: StarSystemDefinition[],
): ParsedUrlState {
  const defaultSystem = systems[0];
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return {
      systemId: defaultSystem.id,
      bodyId: null,
      hzMode: DEFAULT_HZ_MODE,
      showOrbits: true,
      showLabels: true,
    };
  }

  const rawSys = params.get('sys')?.trim() ?? '';
  const system = systems.find((s) => s.id === rawSys) ?? defaultSystem;

  const rawBody = params.get('body')?.trim() ?? '';
  let bodyId: string | null = null;
  if (rawBody) {
    const validStar = system.star.id === rawBody;
    const validPlanet = system.planets.some((p) => p.id === rawBody);
    if (validStar || validPlanet) {
      bodyId = rawBody;
    }
  }

  const lang = parseLocaleParam(params.get('lang'));

  const rawEpoch = params.get('epoch');
  const parsedEpoch = rawEpoch ? parseIsoDateToEpochDays(rawEpoch) : null;

  const rawHz = params.get('hz')?.trim().toLowerCase();
  const hzMode: HabitableZoneMode =
    rawHz === 'optimistic' || rawHz === 'conservative' ? rawHz : DEFAULT_HZ_MODE;

  const showOrbits = parseBoolParam(params.get('orbits'), true);
  const showLabels = parseBoolParam(params.get('labels'), true);

  return {
    systemId: system.id,
    bodyId,
    ...(lang ? { lang } : {}),
    ...(parsedEpoch !== null ? { epochDays: parsedEpoch } : {}),
    hzMode,
    showOrbits,
    showLabels,
  };
}

/**
 * Serializes current discrete view state into a compact, shareable query string.
 */
export function serializeUrlState(state: SerializableUrlState): string {
  const params = new URLSearchParams();
  params.set('sys', state.systemId);
  if (state.bodyId) {
    params.set('body', state.bodyId);
  }
  params.set('lang', state.lang);
  params.set('epoch', formatEpochDate(state.epochDays));
  if (state.hzMode !== DEFAULT_HZ_MODE) {
    params.set('hz', state.hzMode);
  }
  if (!state.showOrbits) {
    params.set('orbits', '0');
  }
  if (!state.showLabels) {
    params.set('labels', '0');
  }
  return `?${params.toString()}`;
}
