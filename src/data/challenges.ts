import type { LiveTelemetrySnapshot, StarSystemDefinition } from '../types/orrery';
import { computeHzMembership } from '../utils/eduLogic';

export type ChallengeId =
  | 'mercury-perihelion'
  | 'trappist-conservative-hz'
  | 'trappist-optimistic-only'
  | 'proxima-confirmed-espresso'
  | 'proxima-candidate-rings'
  | 'jupiter-icy-moon'
  | 'use-true-scale'
  | 'use-compare-mode';

export interface ChallengeDefinition {
  id: ChallengeId;
  category: 'orbital' | 'habitability' | 'evidence' | 'scale';
  /** Optional quick action target to help users navigate after inspecting hints */
  quickSystemId?: string;
}

export const CHALLENGES: ChallengeDefinition[] = [
  { id: 'mercury-perihelion', category: 'orbital', quickSystemId: 'solar-system' },
  { id: 'trappist-conservative-hz', category: 'habitability', quickSystemId: 'trappist-1' },
  { id: 'trappist-optimistic-only', category: 'habitability', quickSystemId: 'trappist-1' },
  { id: 'proxima-confirmed-espresso', category: 'evidence', quickSystemId: 'proxima-centauri' },
  { id: 'proxima-candidate-rings', category: 'evidence', quickSystemId: 'proxima-centauri' },
  { id: 'jupiter-icy-moon', category: 'orbital', quickSystemId: 'solar-system' },
  { id: 'use-true-scale', category: 'scale' },
  { id: 'use-compare-mode', category: 'scale' },
];

export interface ChallengeContext {
  systemId: string;
  selectedBodyId: string | null;
  telemetry: LiveTelemetrySnapshot;
  openedTrueScale: boolean;
  openedCompareCrossSystem: boolean;
}

/**
 * Computes valid planet IDs dynamically from `starSystems.ts` and `computeHabitableZoneComparison()`
 * so challenge validation always matches the live Kopparapu HZ graphics.
 */
export function getValidSolutionsForChallenge(
  id: ChallengeId,
  systems: StarSystemDefinition[],
): string[] {
  const trappist = systems.find((s) => s.id === 'trappist-1');
  const proxima = systems.find((s) => s.id === 'proxima-centauri');
  const solar = systems.find((s) => s.id === 'solar-system');

  switch (id) {
    case 'mercury-perihelion':
      return solar?.planets.some((p) => p.id === 'mercury') ? ['mercury'] : [];
    case 'trappist-conservative-hz':
      if (!trappist) return [];
      return trappist.planets
        .filter((p) => computeHzMembership(trappist, p.orbit.semiMajorAxisAU).inConservative)
        .map((p) => p.id);
    case 'trappist-optimistic-only':
      if (!trappist) return [];
      return trappist.planets
        .filter((p) => {
          const m = computeHzMembership(trappist, p.orbit.semiMajorAxisAU);
          return m.inOptimistic && !m.inConservative;
        })
        .map((p) => p.id);
    case 'proxima-confirmed-espresso':
      if (!proxima) return [];
      return proxima.planets
        .filter((p) => p.status === 'confirmed' && p.detectionMethod === 'radial-velocity' && p.massEarth < 0.5)
        .map((p) => p.id);
    case 'proxima-candidate-rings':
      if (!proxima) return [];
      return proxima.planets
        .filter((p) => p.status === 'candidate' && Boolean(p.rings))
        .map((p) => p.id);
    case 'jupiter-icy-moon':
      if (!solar) return [];
      return solar.planets
        .filter((p) => p.moons.some((m) => m.id === 'europa'))
        .map((p) => p.id);
    case 'use-true-scale':
      return ['true-scale-trappist'];
    case 'use-compare-mode':
      return ['compare-cross-system'];
  }
}

export function evaluateChallenge(
  id: ChallengeId,
  ctx: ChallengeContext,
  systems: StarSystemDefinition[],
): boolean {
  const valid = getValidSolutionsForChallenge(id, systems);
  switch (id) {
    case 'mercury-perihelion': {
      if (ctx.selectedBodyId !== 'mercury' || ctx.telemetry.bodyId !== 'mercury') return false;
      const angle = ctx.telemetry.trueAnomalyDeg;
      const nearPeri = angle <= 15 || angle >= 345;
      return nearPeri && ctx.telemetry.velocityKmS >= 56;
    }
    case 'trappist-conservative-hz':
    case 'trappist-optimistic-only':
    case 'proxima-confirmed-espresso':
    case 'proxima-candidate-rings':
    case 'jupiter-icy-moon':
      return ctx.selectedBodyId !== null && valid.includes(ctx.selectedBodyId);
    case 'use-true-scale':
      return ctx.openedTrueScale;
    case 'use-compare-mode':
      return ctx.openedCompareCrossSystem;
  }
}
