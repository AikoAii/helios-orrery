import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { TelemetryCard } from './components/TelemetryCard';
import { getStarSystemById, STAR_SYSTEMS } from './data/starSystems';
import { formatEpochDate } from './simulation/orbitalMath';
import { OrreryEngine } from './three/OrreryEngine';
import type { LiveTelemetrySnapshot } from './types/orrery';

interface LabelItem {
  id: string;
  name: string;
  isStar?: boolean;
}

const INITIAL_SYSTEM = STAR_SYSTEMS[0];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OrreryEngine | null>(null);

  const [systemId, setSystemId] = useState(INITIAL_SYSTEM.id);
  const [selectedBodyId, setSelectedBodyId] = useState<string | null>(null);
  const [labels, setLabels] = useState<LabelItem[]>([]);
  const [isPlaying, setIsPlaying] = useState(true);
  const [timeScale, setTimeScale] = useState(INITIAL_SYSTEM.defaultTimeScale);
  const [isReversed, setIsReversed] = useState(false);
  const [showOrbits, setShowOrbits] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showHabitableZone, setShowHabitableZone] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [telemetry, setTelemetry] = useState<LiveTelemetrySnapshot>({
    epochDays: 0,
    epochDateLabel: formatEpochDate(0),
    bodyId: INITIAL_SYSTEM.star.id,
    distanceAU: 0,
    velocityKmS: 0,
    trueAnomalyDeg: 0,
    phasePct: 0,
    perihelionAU: 0,
    aphelionAU: 0,
    lightTimeMinutes: 0,
  });

  const activeSystem = getStarSystemById(systemId);

  // Store refs for keyboard shortcuts so listeners don't tear down WebGL
  const stateRef = useRef({ activeSystem, selectedBodyId, isPlaying });
  stateRef.current = { activeSystem, selectedBodyId, isPlaying };

  // Mount Three.js engine once (never tear down on UI state changes)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new OrreryEngine(container, INITIAL_SYSTEM, {
      onSelectBody: (bodyId) => setSelectedBodyId(bodyId),
      onTelemetryUpdate: (snapshot) => setTelemetry(snapshot),
      onContextLost: (lost) => setContextLost(lost),
      onLabelsReady: (nextLabels) => setLabels(nextLabels),
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectSystem = useCallback((nextId: string) => {
    const nextSystem = getStarSystemById(nextId);
    setSystemId(nextSystem.id);
    setSelectedBodyId(null);
    setIsReversed(false);
    setTimeScale(nextSystem.defaultTimeScale);
    setIsPlaying(true);
    engineRef.current?.setPlaying(true);
    engineRef.current?.loadSystem(nextSystem, true);
  }, []);

  const handleFocusBody = useCallback((bodyId: string | null) => {
    engineRef.current?.focusBody(bodyId);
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

  const handleCycleBody = useCallback((dir: -1 | 1) => {
    const { activeSystem: sys, selectedBodyId: currentId } = stateRef.current;
    const order = [sys.star.id, ...sys.planets.map((p) => p.id)];
    const idx = currentId ? order.indexOf(currentId) : 0;
    const nextIdx = (idx + dir + order.length) % order.length;
    engineRef.current?.focusBody(order[nextIdx]);
  }, []);

  // Keyboard shortcuts: Space (play/pause), H (hide/show dock), Esc (overview), Arrows (cycle bodies)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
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
  }, [handleCycleBody, handleFocusBody, handleTogglePlay]);

  return (
    <main
      className="relative w-full h-full overflow-hidden bg-[#05070c] select-none"
      data-system={systemId}
      data-focused={selectedBodyId ?? 'overview'}
      data-playing={isPlaying ? 'true' : 'false'}
    >
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full z-0" />

      {/* 3D-projected interactive planet labels (transform updated directly inside engine loop) */}
      <div
        aria-hidden={!showLabels}
        className={`pointer-events-none fixed inset-0 z-10 overflow-hidden transition-opacity duration-150 ${
          showLabels ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {labels.map((item) => {
          const isFocused = selectedBodyId === item.id;
          return (
            <button
              key={item.id}
              ref={(el) => engineRef.current?.registerLabelElement(item.id, el)}
              type="button"
              onClick={() => handleFocusBody(item.id)}
              style={{ opacity: 0, willChange: 'transform, opacity' }}
              className={`pointer-events-auto absolute top-0 left-0 px-1.5 py-0.5 text-[11px] font-medium tracking-wide rounded transition-colors whitespace-nowrap cursor-pointer ${
                isFocused
                  ? 'text-[#f3cf80] orrery-panel border border-[#e2b866]/60'
                  : item.isStar
                    ? 'text-amber-200/95 hover:text-amber-100'
                    : 'text-slate-200/90 hover:text-white'
              }`}
            >
              {item.name}
            </button>
          );
        })}
      </div>

      {/* Minimal Top-Left Header: Wordmark + Active System + Simulated Epoch */}
      <header className="pointer-events-none fixed top-4 left-4 md:left-6 z-20 flex flex-col gap-0.5 max-w-[340px]">
        <h1 className="font-display text-lg md:text-xl font-semibold tracking-tight text-slate-50 leading-none">
          Helios Orrery
        </h1>
        <p className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap leading-snug">
          <span className="text-slate-300">{activeSystem.name}</span>
          <span aria-hidden="true">·</span>
          <span>{activeSystem.star.spectralClass}</span>
          <span aria-hidden="true">·</span>
          <span data-testid="epoch-date" className="font-mono tabular-nums text-slate-200">
            {telemetry.epochDateLabel}
          </span>
        </p>
      </header>

      {/* Top-Right Orbital Telemetry Card (sits below header on mobile to prevent overlap) */}
      {selectedBodyId && (
        <div className="pointer-events-none fixed top-16 left-3 right-3 sm:left-auto sm:top-4 sm:right-4 md:right-6 z-20 flex justify-end">
          <TelemetryCard
            system={activeSystem}
            selectedBodyId={selectedBodyId}
            telemetry={telemetry}
            onClose={() => handleFocusBody(null)}
            onCycleBody={handleCycleBody}
          />
        </div>
      )}

      {/* Quiet hint at top-right when in Overview (zero clutter, zero pills) */}
      {!selectedBodyId && (
        <div className="pointer-events-none fixed top-4 right-4 md:right-6 z-20 hidden sm:block text-right">
          <p className="text-[11px] text-slate-400">
            Drag to orbit · Scroll to zoom · Click any world for telemetry
          </p>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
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
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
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

      {/* WebGL context-loss fallback */}
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070c]/95 p-6 text-center"
        >
          <div className="max-w-sm rounded-lg border border-slate-700 bg-[#0b101b] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Graphics context paused
            </h2>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              The 3D renderer temporarily lost its WebGL context. Reload the page to restore the interactive orrery.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
