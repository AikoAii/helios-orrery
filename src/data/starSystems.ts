import type { StarSystemDefinition } from '../types/orrery';
import { HD_110067_SYSTEM } from './systems/hd110067';
import { KEPLER_186_SYSTEM } from './systems/kepler186';
import { LHS_1140_SYSTEM } from './systems/lhs1140';
import { PROXIMA_CENTAURI_SYSTEM } from './systems/proximaCentauri';
import { SOLAR_SYSTEM } from './systems/solarSystem';
import { TRAPPIST_1_SYSTEM } from './systems/trappist1';

export { VERIFIED_DATE, VERIFIED_SOURCES } from './systems/references';
export {
  HD_110067_SYSTEM,
  KEPLER_186_SYSTEM,
  LHS_1140_SYSTEM,
  PROXIMA_CENTAURI_SYSTEM,
  SOLAR_SYSTEM,
  TRAPPIST_1_SYSTEM,
};

export const STAR_SYSTEMS: StarSystemDefinition[] = [
  SOLAR_SYSTEM,
  TRAPPIST_1_SYSTEM,
  KEPLER_186_SYSTEM,
  PROXIMA_CENTAURI_SYSTEM,
  LHS_1140_SYSTEM,
  HD_110067_SYSTEM,
];

export function getStarSystemById(id: string): StarSystemDefinition {
  return STAR_SYSTEMS.find((s) => s.id === id) ?? STAR_SYSTEMS[0];
}
