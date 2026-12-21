import { useSyncExternalStore } from 'react';
import { formatEpochDate } from '../simulation/orbitalMath';
import type { LiveTelemetrySnapshot } from '../types/orrery';

type Listener = () => void;

const INITIAL_SNAPSHOT: LiveTelemetrySnapshot = {
  epochDays: 0,
  epochDateLabel: formatEpochDate(0),
  bodyId: 'sol',
  distanceAU: 0,
  velocityKmS: 0,
  trueAnomalyDeg: 0,
  phasePct: 0,
  perihelionAU: 0,
  aphelionAU: 0,
  lightTimeMinutes: 0,
};

let currentSnapshot: LiveTelemetrySnapshot = INITIAL_SNAPSHOT;
const listeners = new Set<Listener>();

export const telemetryStore = {
  getSnapshot(): LiveTelemetrySnapshot {
    return currentSnapshot;
  },
  getEpochDays(): number {
    return currentSnapshot.epochDays;
  },
  setSnapshot(next: LiveTelemetrySnapshot): void {
    currentSnapshot = next;
    for (const listener of listeners) {
      listener();
    }
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useTelemetrySnapshot(): LiveTelemetrySnapshot {
  return useSyncExternalStore(
    telemetryStore.subscribe,
    telemetryStore.getSnapshot,
    () => INITIAL_SNAPSHOT,
  );
}

export function useEpochDays(): number {
  return useSyncExternalStore(
    telemetryStore.subscribe,
    telemetryStore.getEpochDays,
    () => 0,
  );
}
