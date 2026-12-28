import { useCallback, type RefObject } from 'react';
import type { Locale } from '../i18n';
import type { OrreryEngine } from '../three/OrreryEngine';
import type { CameraPreset, DistanceScaleMode, HabitableZoneMode } from '../types/orrery';
import { serializeUrlState } from '../utils/urlState';

export interface UrlSyncSnapshot {
  systemId: string;
  selectedBodyId: string | null;
  locale: Locale;
  hzMode: HabitableZoneMode;
  scaleMode: DistanceScaleMode;
  cameraPreset: CameraPreset;
  showOrbits: boolean;
  showLabels: boolean;
}

export interface UrlSyncOverrides {
  systemId?: string;
  bodyId?: string | null;
  epochDays?: number;
  hzMode?: HabitableZoneMode;
  scaleMode?: DistanceScaleMode;
  cameraPreset?: CameraPreset;
}

/**
 * Synchronizes discrete application state to URL query params via replaceState
 * and produces shareable deep-link URLs without triggering React re-renders.
 */
export function useUrlStateSync(
  stateRef: RefObject<UrlSyncSnapshot>,
  engineRef: RefObject<OrreryEngine | null>,
) {
  const replaceUrlDiscrete = useCallback(
    (overrides?: UrlSyncOverrides) => {
      try {
        const s = stateRef.current;
        const query = serializeUrlState({
          systemId: overrides?.systemId ?? s.systemId,
          bodyId: overrides?.bodyId !== undefined ? overrides.bodyId : s.selectedBodyId,
          lang: s.locale,
          epochDays: overrides?.epochDays ?? engineRef.current?.getEpochDays() ?? 0,
          hzMode: overrides?.hzMode ?? s.hzMode,
          scaleMode: overrides?.scaleMode ?? s.scaleMode,
          cameraPreset: overrides?.cameraPreset ?? s.cameraPreset,
          showOrbits: s.showOrbits,
          showLabels: s.showLabels,
        });
        window.history.replaceState(null, '', `${window.location.pathname}${query}`);
      } catch {
        // Ignore history restrictions in sandboxed frames
      }
    },
    [engineRef, stateRef],
  );

  const buildShareUrl = useCallback((): string => {
    replaceUrlDiscrete();
    const s = stateRef.current;
    const query = serializeUrlState({
      systemId: s.systemId,
      bodyId: s.selectedBodyId,
      lang: s.locale,
      epochDays: engineRef.current?.getEpochDays() ?? 0,
      hzMode: s.hzMode,
      scaleMode: s.scaleMode,
      cameraPreset: s.cameraPreset,
      showOrbits: s.showOrbits,
      showLabels: s.showLabels,
    });
    return `${window.location.origin}${window.location.pathname}${query}`;
  }, [engineRef, replaceUrlDiscrete, stateRef]);

  return { replaceUrlDiscrete, buildShareUrl };
}
