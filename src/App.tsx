import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { TelemetryCard } from './components/TelemetryCard';
import { getStarSystemById, STAR_SYSTEMS } from './data/starSystems';
import { useI18n } from './i18n';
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
  const { locale, setLocale, t, formatEpochDate: formatLocaleDate } = useI18n();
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
          const localizedLabel = item.isStar
            ? (t.catalog.stars[item.id]?.name ?? item.name)
            : (t.catalog.planets[item.id]?.name ?? item.name);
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
              {localizedLabel}
            </button>
          );
        })}
      </div>

      {/* Minimal Top-Left Header: Wordmark + Active System + Simulated Epoch */}
      <header className="pointer-events-none fixed top-4 left-4 md:left-6 z-20 flex flex-col gap-0.5 max-w-[260px] sm:max-w-[360px]">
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
          <span
            data-testid="epoch-date"
            aria-label={t.header.epochLabel}
            className="font-mono tabular-nums text-slate-200"
          >
            {formatLocaleDate(telemetry.epochDays)}
          </span>
        </p>
      </header>

      {/* Top-Right Compact Language Toggle + Quiet Overview Hint */}
      <div className="pointer-events-none fixed top-4 right-3 sm:right-4 md:right-6 z-30 flex flex-col items-end gap-1.5">
        <div
          role="group"
          aria-label={t.language.switchLabel}
          className="pointer-events-auto inline-flex items-center rounded border border-slate-700/80 orrery-panel p-0.5"
        >
          <button
            type="button"
            onClick={() => setLocale('id')}
            aria-pressed={locale === 'id'}
            aria-label={t.language.switchToId}
            className={`px-2 py-0.5 rounded-sm text-[11px] font-semibold tracking-wide transition-colors cursor-pointer ${
              locale === 'id'
                ? 'bg-[#e2b866] text-[#0b0e14]'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            ID
          </button>
          <button
            type="button"
            onClick={() => setLocale('en')}
            aria-pressed={locale === 'en'}
            aria-label={t.language.switchToEn}
            className={`px-2 py-0.5 rounded-sm text-[11px] font-semibold tracking-wide transition-colors cursor-pointer ${
              locale === 'en'
                ? 'bg-[#e2b866] text-[#0b0e14]'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            EN
          </button>
        </div>

        {!selectedBodyId && (
          <p className="hidden sm:block text-right text-[11px] text-slate-400">
            {t.header.overviewHint}
          </p>
        )}
      </div>

      {/* Top-Right Orbital Telemetry Card (positioned cleanly below language toggle & header) */}
      {selectedBodyId && (
        <div className="pointer-events-none fixed top-16 left-3 right-3 sm:left-auto sm:top-13 sm:right-4 md:right-6 z-20 flex justify-end">
          <TelemetryCard
            system={activeSystem}
            selectedBodyId={selectedBodyId}
            telemetry={telemetry}
            onClose={() => handleFocusBody(null)}
            onCycleBody={handleCycleBody}
          />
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
