import { useCallback, useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CommandPalette } from './components/CommandPalette';
import { ControlDock } from './components/ControlDock';
import { EpochReadout } from './components/EpochReadout';
import { LabelOverlay } from './components/LabelOverlay';
import { SettingsPopover } from './components/SettingsPopover';
import { TelemetryCard } from './components/TelemetryCard';
import { getStarSystemById, STAR_SYSTEMS } from './data/starSystems';
import { useI18n } from './i18n';
import { telemetryStore } from './state/telemetryStore';
import { OrreryEngine, type LabelDescriptor } from './three/OrreryEngine';
import type { Rect } from './utils/labelLayout';
import type { SearchCatalogItem } from './utils/searchCatalog';

const INITIAL_SYSTEM = STAR_SYSTEMS[0];
const REDUCE_MOTION_KEY = 'helios-orrery:reduce-motion';
const HINT_DISMISSED_KEY = 'helios-orrery:hint-dismissed';

function readInitialReduceMotion(): boolean {
  try {
    const stored = window.localStorage.getItem(REDUCE_MOTION_KEY);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

function readInitialHintDismissed(): boolean {
  try {
    return window.localStorage.getItem(HINT_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function toRect(el: HTMLElement | null): Rect | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}

export default function App() {
  const { t } = useI18n();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OrreryEngine | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const topRightRef = useRef<HTMLDivElement | null>(null);
  const telemetryRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);

  const [systemId, setSystemId] = useState(INITIAL_SYSTEM.id);
  const [selectedBodyId, setSelectedBodyId] = useState<string | null>(null);
  const [labels, setLabels] = useState<LabelDescriptor[]>([]);
  const [isPlaying, setIsPlaying] = useState(true);
  const [timeScale, setTimeScale] = useState(INITIAL_SYSTEM.defaultTimeScale);
  const [isReversed, setIsReversed] = useState(false);
  const [showOrbits, setShowOrbits] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showHabitableZone, setShowHabitableZone] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [reduceMotion, setReduceMotion] = useState<boolean>(readInitialReduceMotion);
  const [hintDismissed, setHintDismissed] = useState<boolean>(readInitialHintDismissed);

  const activeSystem = getStarSystemById(systemId);

  // Store refs for keyboard shortcuts so listeners don't tear down WebGL
  const stateRef = useRef({ activeSystem, selectedBodyId, isPlaying, paletteOpen });
  stateRef.current = { activeSystem, selectedBodyId, isPlaying, paletteOpen };

  const dismissHint = useCallback(() => {
    setHintDismissed((prev) => {
      if (prev) return prev;
      try {
        window.localStorage.setItem(HINT_DISMISSED_KEY, 'true');
      } catch {
        // Ignore storage errors in restricted contexts
      }
      return true;
    });
  }, []);

  // Measure UI chrome rects once per layout change (never per animation frame)
  const syncSafeObstacles = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const obstacles: Rect[] = [];
    for (const el of [
      headerRef.current,
      topRightRef.current,
      telemetryRef.current,
      dockRef.current,
    ]) {
      const rect = toRect(el);
      if (rect) obstacles.push(rect);
    }
    engine.setSafeObstacles(obstacles);
  }, []);

  // Mount Three.js engine once; telemetry ticks write to external store (zero App/ControlDock re-renders)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new OrreryEngine(container, INITIAL_SYSTEM, {
      onSelectBody: (bodyId) => {
        setSelectedBodyId(bodyId);
        if (bodyId) dismissHint();
      },
      onTelemetryUpdate: (snapshot) => {
        telemetryStore.setSnapshot(snapshot);
      },
      onContextLost: (lost) => setContextLost(lost),
      onLabelsReady: (nextLabels) => setLabels(nextLabels),
    });

    engine.setReduceMotion(readInitialReduceMotion());
    engineRef.current = engine;
    syncSafeObstacles();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [dismissHint, syncSafeObstacles]);

  // Sync reduceMotion preference to engine & localStorage
  useEffect(() => {
    engineRef.current?.setReduceMotion(reduceMotion);
    try {
      window.localStorage.setItem(REDUCE_MOTION_KEY, String(reduceMotion));
    } catch {
      // Ignore storage errors
    }
  }, [reduceMotion]);

  // Keep label safe-area obstacles synced on resize and chrome changes
  useEffect(() => {
    const raf = requestAnimationFrame(syncSafeObstacles);
    const onResize = () => {
      syncSafeObstacles();
      engineRef.current?.refreshLabelSizes();
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [selectedBodyId, dockCollapsed, systemId, hintDismissed, syncSafeObstacles]);

  // Dismiss first-time onboarding hint after first pointer interaction on the scene
  useEffect(() => {
    if (hintDismissed) return;
    const onFirstInteract = () => dismissHint();
    const mount = mountRef.current;
    mount?.addEventListener('pointerdown', onFirstInteract, { once: true });
    return () => mount?.removeEventListener('pointerdown', onFirstInteract);
  }, [hintDismissed, dismissHint]);

  const handleSelectSystem = useCallback(
    (nextId: string) => {
      dismissHint();
      const nextSystem = getStarSystemById(nextId);
      setSystemId(nextSystem.id);
      setSelectedBodyId(null);
      setIsReversed(false);
      setTimeScale(nextSystem.defaultTimeScale);
      setIsPlaying(true);
      engineRef.current?.setPlaying(true);
      engineRef.current?.loadSystem(nextSystem, true);
    },
    [dismissHint],
  );

  const handleFocusBody = useCallback(
    (bodyId: string | null) => {
      if (bodyId) dismissHint();
      engineRef.current?.focusBody(bodyId);
    },
    [dismissHint],
  );

  const handleCloseTelemetry = useCallback(() => {
    engineRef.current?.focusBody(null);
  }, []);

  const handleSelectSearchResult = useCallback(
    (item: SearchCatalogItem) => {
      dismissHint();
      const engine = engineRef.current;
      if (!engine) return;
      if (item.systemId !== stateRef.current.activeSystem.id) {
        const nextSystem = getStarSystemById(item.systemId);
        setSystemId(nextSystem.id);
        setIsReversed(false);
        setTimeScale(nextSystem.defaultTimeScale);
        setIsPlaying(true);
        engine.setPlaying(true);
        engine.loadSystem(nextSystem, true);
      }
      engine.focusBody(item.targetBodyId);
    },
    [dismissHint],
  );

  const handleToggleCollapse = useCallback(() => {
    setDockCollapsed((prev) => !prev);
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      engineRef.current?.setPlaying(next);
      return next;
    });
  }, []);

  const handleToggleReverse = useCallback(() => {
    setIsReversed((prev) => {
      const next = !prev;
      setTimeScale((curr) => {
        const updated = Math.abs(curr) * (next ? -1 : 1);
        engineRef.current?.setTimeScale(updated);
        return updated;
      });
      return next;
    });
  }, []);

  const handleChangeTimeScale = useCallback((nextRate: number) => {
    setTimeScale(nextRate);
    setIsReversed(nextRate < 0);
    engineRef.current?.setTimeScale(nextRate);
  }, []);

  const handleResetEpoch = useCallback(() => {
    engineRef.current?.resetEpoch();
  }, []);

  const handleToggleOrbits = useCallback(() => {
    setShowOrbits((prev) => {
      const next = !prev;
      engineRef.current?.setShowOrbits(next);
      return next;
    });
  }, []);

  const handleToggleLabels = useCallback(() => {
    setShowLabels((prev) => {
      const next = !prev;
      engineRef.current?.setShowLabels(next);
      return next;
    });
  }, []);

  const handleToggleHabitableZone = useCallback(() => {
    setShowHabitableZone((prev) => {
      const next = !prev;
      engineRef.current?.setShowHabitableZone(next);
      return next;
    });
  }, []);

  const handleToggleReduceMotion = useCallback(() => {
    setReduceMotion((prev) => !prev);
  }, []);

  const handleCycleBody = useCallback((dir: -1 | 1) => {
    const { activeSystem: sys, selectedBodyId: currentId } = stateRef.current;
    const order = [sys.star.id, ...sys.planets.map((p) => p.id)];
    const idx = currentId ? order.indexOf(currentId) : 0;
    const nextIdx = (idx + dir + order.length) % order.length;
    engineRef.current?.focusBody(order[nextIdx]);
  }, []);

  const handleRegisterLabel = useCallback((id: string, el: HTMLButtonElement | null) => {
    engineRef.current?.registerLabelElement(id, el);
  }, []);

  const handleRegisterLeader = useCallback((id: string, el: SVGLineElement | null) => {
    engineRef.current?.registerLeaderLineElement(id, el);
  }, []);

  const handleLabelsLayoutChange = useCallback(() => {
    engineRef.current?.refreshLabelSizes();
  }, []);

  // Keyboard shortcuts: / or Ctrl+K (search), Space (play/pause), H (dock), Esc (overview), Arrows (cycle)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dismissHint();
        setPaletteOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (isInput) return;

      if (e.key === '/') {
        e.preventDefault();
        dismissHint();
        setPaletteOpen(true);
        return;
      }

      if (stateRef.current.paletteOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        handleFocusBody(null);
      } else if (e.key === 'ArrowRight') {
        handleCycleBody(1);
      } else if (e.key === 'ArrowLeft') {
        handleCycleBody(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismissHint, handleCycleBody, handleFocusBody, handleTogglePlay]);

  return (
    <main
      className="relative w-full h-full overflow-hidden bg-[#05070c] select-none"
      data-system={systemId}
      data-focused={selectedBodyId ?? 'overview'}
      data-playing={isPlaying ? 'true' : 'false'}
      data-reduce-motion={reduceMotion ? 'true' : 'false'}
    >
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full z-0" />

      {/* 3D-projected anti-collision labels + SVG leader lines */}
      <LabelOverlay
        labels={labels}
        selectedBodyId={selectedBodyId}
        showLabels={showLabels}
        onFocusBody={handleFocusBody}
        onRegisterLabel={handleRegisterLabel}
        onRegisterLeader={handleRegisterLeader}
        onLabelsLayoutChange={handleLabelsLayoutChange}
      />

      {/* Minimal Top-Left Header: Wordmark + Active System + Isolated Epoch Readout */}
      <header
        ref={headerRef}
        className="pointer-events-none fixed top-4 left-4 md:left-6 z-20 flex flex-col gap-0.5 max-w-[230px] sm:max-w-[360px]"
      >
        <h1 className="font-display text-lg md:text-xl font-semibold tracking-tight text-slate-50 leading-none">
          Helios Orrery
        </h1>
        <p className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap leading-snug">
          <span className="text-slate-300">
            {t.catalog.systems[activeSystem.id]?.name ?? activeSystem.name}
          </span>
          <span aria-hidden="true">·</span>
          <span>{activeSystem.star.spectralClass}</span>
          <span aria-hidden="true">·</span>
          <EpochReadout />
        </p>
      </header>

      {/* Top-Right Compact Action Cluster: Search + SettingsPopover (ID|EN + Reduce Motion) */}
      <div
        ref={topRightRef}
        className="pointer-events-none fixed top-4 right-3 sm:right-4 md:right-6 z-30 flex flex-col items-end gap-1.5"
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              dismissHint();
              setPaletteOpen(true);
            }}
            aria-label={t.search.dialogAria}
            title={`${t.search.buttonLabel} (/ · Ctrl+K)`}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded border border-slate-700/80 orrery-panel px-2.5 py-1 text-xs text-slate-300 hover:text-slate-100 hover:border-slate-500 transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.search.buttonLabel}</span>
            <kbd className="hidden md:inline rounded border border-slate-700/90 bg-[#05070c] px-1 text-[10px] font-mono text-slate-400">
              /
            </kbd>
          </button>

          <SettingsPopover
            reduceMotion={reduceMotion}
            onToggleReduceMotion={handleToggleReduceMotion}
          />
        </div>

        {/* Dismissible first-time onboarding hint (persisted in localStorage) */}
        {!hintDismissed && !selectedBodyId && (
          <div
            role="status"
            data-testid="first-time-hint"
            className="pointer-events-auto hidden sm:inline-flex items-center gap-2 rounded border border-[#e2b866]/40 orrery-panel px-2.5 py-1 text-[11px] text-slate-200"
          >
            <span>{t.onboarding.firstHint}</span>
            <button
              type="button"
              onClick={dismissHint}
              aria-label={t.onboarding.dismissAria}
              className="text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Responsive Orbital Telemetry Card: Desktop right card / Mobile bottom-sheet drawer */}
      {selectedBodyId && (
        <div
          ref={telemetryRef}
          className="pointer-events-none fixed inset-x-0 bottom-0 md:inset-x-auto md:bottom-auto md:top-16 md:right-4 lg:right-6 z-30 md:z-20 flex justify-center md:justify-end"
        >
          <TelemetryCard
            system={activeSystem}
            selectedBodyId={selectedBodyId}
            onClose={handleCloseTelemetry}
            onCycleBody={handleCycleBody}
          />
        </div>
      )}

      {/* Collapsible Bottom Control Dock (memoized & isolated from telemetryStore ticks) */}
      <ControlDock
        dockContainerRef={dockRef}
        systems={STAR_SYSTEMS}
        activeSystem={activeSystem}
        selectedBodyId={selectedBodyId}
        isPlaying={isPlaying}
        timeScale={timeScale}
        isReversed={isReversed}
        showOrbits={showOrbits}
        showLabels={showLabels}
        showHabitableZone={showHabitableZone}
        collapsed={dockCollapsed}
        onToggleCollapse={handleToggleCollapse}
        onSelectSystem={handleSelectSystem}
        onFocusBody={handleFocusBody}
        onTogglePlay={handleTogglePlay}
        onToggleReverse={handleToggleReverse}
        onChangeTimeScale={handleChangeTimeScale}
        onResetEpoch={handleResetEpoch}
        onToggleOrbits={handleToggleOrbits}
        onToggleLabels={handleToggleLabels}
        onToggleHabitableZone={handleToggleHabitableZone}
      />

      {/* Quick-jump Search Command Palette */}
      <CommandPalette
        open={paletteOpen}
        systems={STAR_SYSTEMS}
        onClose={() => setPaletteOpen(false)}
        onSelectResult={handleSelectSearchResult}
      />

      {/* WebGL context-loss fallback */}
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070c]/95 p-6 text-center"
        >
          <div className="max-w-sm rounded-lg border border-slate-700 bg-[#0b101b] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-100">
              {t.contextLost.title}
            </h2>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              {t.contextLost.message}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
