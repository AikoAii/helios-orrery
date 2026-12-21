import type { HabitableZoneMode, StarSystemDefinition } from '../types/orrery';

export interface TourStep {
  id: string;
  systemId: string;
  bodyId: string | null;
  hzMode?: HabitableZoneMode;
}

export interface GuidedTourDefinition {
  id: 'grand-tour' | 'habitable-hunt' | 'trappist-compact';
  steps: TourStep[];
}

export const GUIDED_TOURS: GuidedTourDefinition[] = [
  {
    id: 'grand-tour',
    steps: [
      { id: 'gt-sol', systemId: 'solar-system', bodyId: 'sol' },
      { id: 'gt-mercury', systemId: 'solar-system', bodyId: 'mercury' },
      { id: 'gt-earth', systemId: 'solar-system', bodyId: 'earth', hzMode: 'conservative' },
      { id: 'gt-mars', systemId: 'solar-system', bodyId: 'mars' },
      { id: 'gt-jupiter', systemId: 'solar-system', bodyId: 'jupiter' },
      { id: 'gt-saturn', systemId: 'solar-system', bodyId: 'saturn' },
    ],
  },
  {
    id: 'habitable-hunt',
    steps: [
      { id: 'hh-earth', systemId: 'solar-system', bodyId: 'earth', hzMode: 'conservative' },
      { id: 'hh-mars', systemId: 'solar-system', bodyId: 'mars', hzMode: 'conservative' },
      { id: 'hh-t1e', systemId: 'trappist-1', bodyId: 'trappist-1e', hzMode: 'conservative' },
      { id: 'hh-t1f', systemId: 'trappist-1', bodyId: 'trappist-1f', hzMode: 'conservative' },
      { id: 'hh-k186f', systemId: 'kepler-186', bodyId: 'kepler-186f', hzMode: 'conservative' },
      { id: 'hh-proxb', systemId: 'proxima-centauri', bodyId: 'proxima-b', hzMode: 'conservative' },
    ],
  },
  {
    id: 'trappist-compact',
    steps: [
      { id: 'tc-star', systemId: 'trappist-1', bodyId: 'trappist-1-star', hzMode: 'optimistic' },
      { id: 'tc-1b', systemId: 'trappist-1', bodyId: 'trappist-1b', hzMode: 'optimistic' },
      { id: 'tc-1c', systemId: 'trappist-1', bodyId: 'trappist-1c', hzMode: 'optimistic' },
      { id: 'tc-1d', systemId: 'trappist-1', bodyId: 'trappist-1d', hzMode: 'optimistic' },
      { id: 'tc-1e', systemId: 'trappist-1', bodyId: 'trappist-1e', hzMode: 'conservative' },
      { id: 'tc-1h', systemId: 'trappist-1', bodyId: 'trappist-1h', hzMode: 'conservative' },
    ],
  },
];

export function validateToursAgainstCatalog(
  tours: GuidedTourDefinition[],
  systems: StarSystemDefinition[],
): string[] {
  const errors: string[] = [];
  for (const tour of tours) {
    for (const step of tour.steps) {
      const sys = systems.find((s) => s.id === step.systemId);
      if (!sys) {
        errors.push(`Tour ${tour.id} step ${step.id}: unknown systemId ${step.systemId}`);
        continue;
      }
      if (step.bodyId) {
        const isStar = sys.star.id === step.bodyId;
        const isPlanet = sys.planets.some((p) => p.id === step.bodyId);
        if (!isStar && !isPlanet) {
          errors.push(`Tour ${tour.id} step ${step.id}: unknown bodyId ${step.bodyId} in ${step.systemId}`);
        }
      }
    }
  }
  return errors;
}
