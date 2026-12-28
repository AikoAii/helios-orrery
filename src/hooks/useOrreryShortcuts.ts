import { useEffect, type RefObject } from 'react';

export interface OrreryShortcutState {
  paletteOpen: boolean;
  compareOpen: boolean;
  scaleOpen: boolean;
  tourOpen: boolean;
  challengesOpen: boolean;
}

export interface OrreryShortcutHandlers {
  dismissHint: () => void;
  togglePalette: () => void;
  openPalette: () => void;
  togglePlay: () => void;
  toggleDock: () => void;
  closeTour: () => void;
  closeChallenges: () => void;
  focusOverview: () => void;
  cycleBody: (dir: -1 | 1) => void;
}

/**
 * Registers global keyboard shortcuts once using a mutable state ref:
 * Ctrl+K/Cmd+K or / (search), Space (play/pause), H (dock), Esc (close/overview), Arrows (cycle).
 */
export function useOrreryShortcuts(
  stateRef: RefObject<OrreryShortcutState>,
  handlers: OrreryShortcutHandlers,
) {
  const {
    dismissHint,
    togglePalette,
    openPalette,
    togglePlay,
    toggleDock,
    closeTour,
    closeChallenges,
    focusOverview,
    cycleBody,
  } = handlers;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dismissHint();
        togglePalette();
        return;
      }

      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (isInput) return;

      if (e.key === '/') {
        if (stateRef.current.compareOpen || stateRef.current.scaleOpen) return;
        e.preventDefault();
        dismissHint();
        openPalette();
        return;
      }

      if (
        stateRef.current.paletteOpen ||
        stateRef.current.compareOpen ||
        stateRef.current.scaleOpen
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'h' || e.key === 'H') {
        toggleDock();
      } else if (e.key === 'Escape') {
        if (stateRef.current.tourOpen) {
          closeTour();
        } else if (stateRef.current.challengesOpen) {
          closeChallenges();
        } else {
          focusOverview();
        }
      } else if (e.key === 'ArrowRight') {
        cycleBody(1);
      } else if (e.key === 'ArrowLeft') {
        cycleBody(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    closeChallenges,
    closeTour,
    cycleBody,
    dismissHint,
    focusOverview,
    openPalette,
    stateRef,
    toggleDock,
    togglePalette,
    togglePlay,
  ]);
}
