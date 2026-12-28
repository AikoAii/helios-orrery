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
 * Returns true when keyboard focus resides inside an editable form field or contentEditable region.
 */
export function isEditableElement(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as HTMLElement;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  if (el.isContentEditable) {
    return true;
  }
  if (typeof el.closest === 'function') {
    const editableAncestor = el.closest('[contenteditable="true"], [contenteditable=""]');
    if (editableAncestor) return true;
  }
  return false;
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

      if (isEditableElement(e.target) || isEditableElement(document.activeElement)) {
        return;
      }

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
