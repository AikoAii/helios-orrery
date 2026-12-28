import type {
  CameraPreset,
  DistanceScaleMode,
  HabitableZoneMode,
  StarSystemDefinition,
} from '../types/orrery';

export interface TourStep {
  id: string;
  systemId: string;
  bodyId: string | null;
  hzMode?: HabitableZoneMode;
  scaleMode?: DistanceScaleMode;
  cameraPreset?: CameraPreset;
}

export interface GuidedTourDefinition {
  id: 'grand-tour' | 'habitable-hunt' | 'trappist-compact' | 'resonant-missions';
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
  {
    id: 'resonant-missions',
    steps: [
      {
        id: 'rm-hd-overview',
        systemId: 'hd-110067',
        bodyId: 'hd-110067-star',
        scaleMode: 'log-au',
        cameraPreset: 'polar',
      },
      {
        id: 'rm-hd-b',
        systemId: 'hd-110067',
        bodyId: 'hd-110067b',
        cameraPreset: 'side',
      },
      {
        id: 'rm-hd-g',
        systemId: 'hd-110067',
        bodyId: 'hd-110067g',
        scaleMode: 'log-au',
      },
      {
        id: 'rm-lhs-b',
        systemId: 'lhs-1140',
        bodyId: 'lhs-1140b',
        hzMode: 'conservative',
        cameraPreset: 'side',
      },
      {
        id: 'rm-lhs-d',
        systemId: 'lhs-1140',
        bodyId: 'lhs-1140d',
      },
      {
        id: 'rm-sol-mars',
        systemId: 'solar-system',
        bodyId: 'mars',
        scaleMode: 'log-au',
        cameraPreset: 'ecliptic',
      },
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
