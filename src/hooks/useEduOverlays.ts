import { useCallback, useState } from 'react';
import type { GuidedTourDefinition } from '../data/tours';

/**
 * Manages mutually exclusive state for the command palette and educational overlays/modals.
 */
export function useEduOverlays(onInteract: () => void) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [scaleOpen, setScaleOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [activeTourId, setActiveTourId] = useState<GuidedTourDefinition['id'] | null>(null);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [challengesOpen, setChallengesOpen] = useState(false);

  const openCompare = useCallback(() => {
    onInteract();
    setScaleOpen(false);
    setCompareOpen(true);
  }, [onInteract]);

  const openTrueScale = useCallback(() => {
    onInteract();
    setCompareOpen(false);
    setScaleOpen(true);
  }, [onInteract]);

  const openTour = useCallback(() => {
    onInteract();
    setChallengesOpen(false);
    setCompareOpen(false);
    setScaleOpen(false);
    setTourOpen(true);
  }, [onInteract]);

  const openChallenges = useCallback(() => {
    onInteract();
    setTourOpen(false);
    setCompareOpen(false);
    setScaleOpen(false);
    setChallengesOpen(true);
  }, [onInteract]);

  const selectTour = useCallback((tourId: GuidedTourDefinition['id']) => {
    setActiveTourId(tourId);
    setTourStepIndex(0);
  }, []);

  const changeTourStep = useCallback((nextIndex: number) => {
    if (nextIndex < 0) {
      setActiveTourId(null);
      setTourStepIndex(0);
      return;
    }
    setTourStepIndex(nextIndex);
  }, []);

  return {
    paletteOpen,
    setPaletteOpen,
    compareOpen,
    setCompareOpen,
    scaleOpen,
    setScaleOpen,
    tourOpen,
    setTourOpen,
    activeTourId,
    tourStepIndex,
    challengesOpen,
    setChallengesOpen,
    openCompare,
    openTrueScale,
    openTour,
    openChallenges,
    selectTour,
    changeTourStep,
  };
}
