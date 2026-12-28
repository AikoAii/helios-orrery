import { memo, type RefObject } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Rewind,
  ChevronDown,
  ChevronUp,
  Orbit,
  Tag,
  CircleDot,
  Globe,
  Rocket,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { EquinoxSolsticeEvent } from '../simulation/orbitalMath';
import type { CameraPreset, DistanceScaleMode, StarSystemDefinition } from '../types/orrery';

interface ControlDockProps {
  systems: StarSystemDefinition[];
  activeSystem: StarSystemDefinition;
  selectedBodyId: string | null;
  isPlaying: boolean;
  timeScale: number;
  isReversed: boolean;
  showOrbits: boolean;
  showLabels: boolean;
  showHabitableZone: boolean;
  showMissions: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectSystem: (systemId: string) => void;
  onFocusBody: (bodyId: string | null) => void;
  onTogglePlay: () => void;
  onToggleReverse: () => void;
  onChangeTimeScale: (value: number) => void;
  onResetEpoch: () => void;
  onToggleOrbits: () => void;
  onToggleLabels: () => void;
  onToggleHabitableZone: () => void;
  onToggleMissions: () => void;
  onJumpJ2000: () => void;
  onJumpLive: () => void;
  onJumpApside: (target: 'perihelion' | 'aphelion') => void;
  onJumpEquinoxSolstice: (event: EquinoxSolsticeEvent) => void;
  scaleMode: DistanceScaleMode;
  cameraPreset: CameraPreset;
  onChangeScaleMode: (mode: DistanceScaleMode) => void;
  onSelectCameraPreset: (preset: CameraPreset) => void;
  dockContainerRef?: RefObject<HTMLDivElement | null>;
}

export const ControlDock = memo(function ControlDock({
  systems,
  activeSystem,
  selectedBodyId,
  isPlaying,
  timeScale,
  isReversed,
  showOrbits,
  showLabels,
  showHabitableZone,
  showMissions,
  collapsed,
  onToggleCollapse,
  onSelectSystem,
  onFocusBody,
  onTogglePlay,
  onToggleReverse,
  onChangeTimeScale,
  onResetEpoch,
  onToggleOrbits,
  onToggleLabels,
  onToggleHabitableZone,
  onToggleMissions,
  onJumpJ2000,
  onJumpLive,
  onJumpApside,
  onJumpEquinoxSolstice,
  scaleMode,
  cameraPreset,
  onChangeScaleMode,
  onSelectCameraPreset,
  dockContainerRef,
}: ControlDockProps) {
  const { t, formatFixed, formatTimeScale } = useI18n();
  // Exponential slider mapping so low speeds and high speeds both feel smooth
  const sliderMin = 0;
  const sliderMax = 100;
  const maxRate = activeSystem.maxTimeScale;
  const minRate = Math.max(0.05, activeSystem.defaultTimeScale / 24);

  const absRate = Math.max(minRate, Math.abs(timeScale));
  const sliderValue = Math.round(
    ((Math.log(absRate) - Math.log(minRate)) / (Math.log(maxRate) - Math.log(minRate))) * 100,
  );

  const handleSliderInput = (val: number) => {
    const t = Math.max(0, Math.min(1, val / 100));
    const rate = Math.exp(Math.log(minRate) + t * (Math.log(maxRate) - Math.log(minRate)));
    onChangeTimeScale(isReversed ? -rate : rate);
  };

  const effectiveDisplay = isPlaying ? timeScale : 0;

  return (
    <div
      ref={dockContainerRef}
      className="pointer-events-none fixed inset-x-0 bottom-3 md:bottom-4 z-20 flex flex-col items-center px-3"
    >
      {/* Attached collapse / expand tab */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? t.dock.showControlsAria : t.dock.hideControlsAria}
        className="pointer-events-auto inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 rounded-t-md border border-b-0 border-slate-700/80 orrery-panel px-3.5 py-2 sm:px-3 sm:py-1 text-[11px] font-medium text-slate-300 hover:text-slate-100 hover:bg-[#0f1626] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>{t.dock.showControls}</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>{t.dock.hideControls}</span>
          </>
        )}
      </button>

      {/* Main bottom dock panel */}
      <div
        className={`pointer-events-auto w-full max-w-[920px] rounded-lg border border-slate-700/80 orrery-panel transition-transform duration-200 ease-out ${
          collapsed ? 'translate-y-[120%] opacity-0 pointer-events-none h-0 overflow-hidden border-0' : 'translate-y-0 opacity-100'
        }`}
      >
        {/* Row 1: System Switcher + Layer Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800/80">
          <div
            role="tablist"
            aria-label={t.dock.starSystemsAria}
            className="flex items-center gap-1 overflow-x-auto max-w-full"
          >
            {systems.map((sys) => {
              const active = sys.id === activeSystem.id;
              return (
                <button
                  key={sys.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectSystem(sys.id)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#e2b866] text-[#0b0e14]'
                      : 'text-slate-300 hover:text-slate-100 hover:bg-slate-800/80'
                  }`}
                >
                  {t.catalog.systems[sys.id]?.shortName ?? sys.shortName}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleOrbits}
              aria-pressed={showOrbits}
              aria-label={t.dock.orbitsAria}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showOrbits
                  ? 'bg-slate-800 text-slate-100 border border-slate-600/80'
                  : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <Orbit className="w-3.5 h-3.5" />
              <span>{t.dock.orbits}</span>
            </button>
            <button
              type="button"
              onClick={onToggleLabels}
              aria-pressed={showLabels}
              aria-label={t.dock.labelsAria}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showLabels
                  ? 'bg-slate-800 text-slate-100 border border-slate-600/80'
                  : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>{t.dock.labels}</span>
            </button>
            <button
              type="button"
              onClick={onToggleHabitableZone}
              aria-pressed={showHabitableZone}
              aria-label={t.dock.habitableZoneAria}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showHabitableZone
                  ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/70'
                  : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <CircleDot className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.dock.habitableZone}</span>
              <span className="sm:hidden">{t.dock.habitableZoneShort}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMissions}
              aria-pressed={showMissions}
              aria-label={t.dock.missionsAria}
              data-testid="toggle-missions-btn"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showMissions
                  ? 'bg-[#e2b866]/15 text-[#f3cf80] border border-[#e2b866]/60'
                  : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <Rocket className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.dock.missions}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Celestial Body Quick-Focus Strip */}
        <nav
          aria-label={t.dock.focusBodyAria}
          className="flex items-center gap-1 px-3 py-2 border-b border-slate-800/80 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => onFocusBody(null)}
            aria-pressed={selectedBodyId === null}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedBodyId === null
                ? 'bg-slate-700/90 text-slate-50 font-medium'
                : 'text-slate-300 hover:text-slate-100 hover:bg-slate-800/70'
            }`}
          >
            <Globe className="w-3 h-3 text-slate-400" />
            <span>{t.dock.overview}</span>
          </button>

          <button
            type="button"
            onClick={() => onFocusBody(activeSystem.star.id)}
            aria-pressed={selectedBodyId === activeSystem.star.id}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedBodyId === activeSystem.star.id
                ? 'bg-slate-700/90 text-amber-200 font-medium'
                : 'text-slate-300 hover:text-slate-100 hover:bg-slate-800/70'
            }`}
          >
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: activeSystem.star.color }}
            />
            <span>{t.catalog.stars[activeSystem.star.id]?.name ?? activeSystem.star.name}</span>
          </button>

          {activeSystem.planets.map((planet) => {
            const active = selectedBodyId === planet.id;
            const shortLabel = t.catalog.planets[planet.id]?.shortName ?? planet.name;
            return (
              <button
                key={planet.id}
                type="button"
                onClick={() => onFocusBody(planet.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-700/90 text-slate-50 font-medium'
                    : 'text-slate-300 hover:text-slate-100 hover:bg-slate-800/70'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: planet.palette.primary }}
                />
                <span>{shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Row 3: Time-Scale Playback Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 border-b border-slate-800/80">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? t.dock.pauseAria : t.dock.playAria}
              className="inline-flex items-center gap-1.5 rounded bg-[#e2b866] px-3 py-1.5 text-xs font-semibold text-[#0b0e14] hover:bg-[#ecc77e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? t.dock.pause : t.dock.play}</span>
            </button>

            <button
              type="button"
              onClick={onToggleReverse}
              aria-pressed={isReversed}
              aria-label={isReversed ? t.dock.reverseAriaForward : t.dock.reverseAriaReverse}
              className={`inline-flex items-center justify-center rounded border px-2 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isReversed
                  ? 'border-[#e2b866]/80 bg-[#e2b866]/15 text-[#f0ca7d]'
                  : 'border-slate-700/80 text-slate-300 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
              title={t.dock.reverseTitle}
            >
              <Rewind className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onResetEpoch}
              aria-label={t.dock.resetEpochAria}
              className="inline-flex items-center justify-center rounded border border-slate-700/80 px-2 py-1.5 text-xs text-slate-300 hover:text-slate-100 hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={t.dock.resetEpochTitle}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-3 flex-1 min-w-[180px] max-w-[420px]">
            <label htmlFor="time-scale-slider" className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
              {t.dock.timeScale}
            </label>
            <input
              id="time-scale-slider"
              type="range"
              min={sliderMin}
              max={sliderMax}
              aria-label={t.dock.timeScaleAria}
              value={Math.max(sliderMin, Math.min(sliderMax, sliderValue))}
              onChange={(e) => handleSliderInput(Number(e.target.value))}
              className="orrery-slider flex-1"
            />
            <span
              data-testid="time-scale-readout"
              className="font-mono tabular-nums text-xs text-slate-100 w-[82px] text-right whitespace-nowrap shrink-0"
            >
              {formatTimeScale(effectiveDisplay)}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1 shrink-0">
            {[0.25, 1, 4, 16].map((mult) => {
              const target = activeSystem.defaultTimeScale * mult * (isReversed ? -1 : 1);
              const isMatch = Math.abs(Math.abs(timeScale) - Math.abs(target)) / Math.max(Math.abs(target), 0.01) < 0.15;
              const multLabel = mult < 1 ? formatFixed(mult, 2) : String(mult);
              return (
                <button
                  key={mult}
                  type="button"
                  aria-label={t.dock.speedPresetAria(multLabel)}
                  onClick={() => onChangeTimeScale(target)}
                  className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isMatch
                      ? 'bg-slate-700/90 text-[#f0ca7d]'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                  }`}
                >
                  {multLabel}×
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 4: Compact Time Presets & Event Jumps */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 overflow-x-auto text-[11px]">
          <span className="text-slate-400 shrink-0 mr-0.5">{t.dock.presets.label}:</span>
          <button
            type="button"
            onClick={onJumpJ2000}
            title={t.dock.presets.j2000Title}
            className="px-2 py-0.5 rounded border border-slate-700/80 text-slate-300 hover:text-slate-100 hover:bg-slate-800/70 font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.dock.presets.j2000}
          </button>
          <button
            type="button"
            onClick={onJumpLive}
            title={t.dock.presets.liveSyncTitle}
            className="px-2 py-0.5 rounded border border-emerald-700/60 bg-emerald-950/30 text-emerald-300 hover:text-emerald-200 hover:bg-emerald-950/60 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.dock.presets.liveSync}
          </button>

          {selectedBodyId && selectedBodyId !== activeSystem.star.id && (() => {
            const focusedPlanet = activeSystem.planets.find((p) => p.id === selectedBodyId);
            const isNearCircular = focusedPlanet ? focusedPlanet.orbit.eccentricity < 1e-4 : false;
            return (
              <>
                <span aria-hidden="true" className="text-slate-700 shrink-0">|</span>
                <button
                  type="button"
                  onClick={() => onJumpApside('perihelion')}
                  title={isNearCircular ? t.dock.presets.nearCircularNote : t.dock.presets.perihelion}
                  className="px-2 py-0.5 rounded border border-[#e2b866]/50 text-[#f0ca7d] hover:bg-[#e2b866]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.dock.presets.perihelion}
                </button>
                <button
                  type="button"
                  onClick={() => onJumpApside('aphelion')}
                  title={isNearCircular ? t.dock.presets.nearCircularNote : t.dock.presets.aphelion}
                  className="px-2 py-0.5 rounded border border-slate-700/80 text-slate-200 hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.dock.presets.aphelion}
                </button>
              </>
            );
          })()}

          {activeSystem.id === 'solar-system' && (
            <>
              <span aria-hidden="true" className="text-slate-700 shrink-0">|</span>
              {(
                [
                  ['vernal-equinox', t.dock.presets.vernal],
                  ['summer-solstice', t.dock.presets.summer],
                  ['autumn-equinox', t.dock.presets.autumn],
                  ['winter-solstice', t.dock.presets.winter],
                ] as const
              ).map(([ev, label]) => (
                <button
                  key={ev}
                  type="button"
                  onClick={() => onJumpEquinoxSolstice(ev)}
                  title={t.dock.presets.equinoxSolsticeTitle}
                  className="px-2 py-0.5 rounded border border-slate-800 text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </>
          )}

          <span aria-hidden="true" className="text-slate-700 shrink-0">|</span>
          <span className="text-slate-400 shrink-0">{t.dock.scale.label}:</span>
          <div role="group" aria-label={t.dock.scale.label} className="inline-flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onChangeScaleMode('compressed')}
              aria-pressed={scaleMode === 'compressed'}
              title={t.dock.scale.compressedTitle}
              data-testid="scale-compressed-btn"
              className={`px-2 py-0.5 rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scaleMode === 'compressed'
                  ? 'border-[#e2b866]/70 bg-[#e2b866]/15 text-[#f0ca7d] font-medium'
                  : 'border-slate-700/80 text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              {t.dock.scale.compressed}
            </button>
            <button
              type="button"
              onClick={() => onChangeScaleMode('log-au')}
              aria-pressed={scaleMode === 'log-au'}
              title={t.dock.scale.logAuTitle}
              data-testid="scale-log-au-btn"
              className={`px-2 py-0.5 rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scaleMode === 'log-au'
                  ? 'border-sky-500/70 bg-sky-950/50 text-sky-300 font-medium'
                  : 'border-slate-700/80 text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              {t.dock.scale.logAu}
            </button>
          </div>

          <span aria-hidden="true" className="text-slate-700 shrink-0">|</span>
          <span className="text-slate-400 shrink-0">{t.dock.camera.label}:</span>
          <div role="group" aria-label={t.dock.camera.label} className="inline-flex items-center gap-0.5 shrink-0">
            {(
              [
                ['ecliptic', t.dock.camera.ecliptic, t.dock.camera.eclipticAria],
                ['polar', t.dock.camera.polar, t.dock.camera.polarAria],
                ['side', t.dock.camera.side, t.dock.camera.sideAria],
              ] as const
            ).map(([preset, label, aria]) => (
              <button
                key={preset}
                type="button"
                onClick={() => onSelectCameraPreset(preset)}
                aria-pressed={cameraPreset === preset}
                aria-label={aria}
                data-testid={`camera-preset-${preset}`}
                className={`px-2 py-0.5 rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraPreset === preset
                    ? 'border-slate-500 bg-slate-700/80 text-slate-100 font-medium'
                    : 'border-slate-800 text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});
