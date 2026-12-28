import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { computeHabitableZoneComparison } from '../simulation/orbitalMath';
import { useTelemetrySnapshot } from '../state/telemetryStore';
import type {
  HabitabilityStatus,
  PlanetDefinition,
  StarSystemDefinition,
} from '../types/orrery';
import { ExploreTab } from './telemetry/ExploreTab';
import { ScienceTab } from './telemetry/ScienceTab';

interface TelemetryCardProps {
  system: StarSystemDefinition;
  selectedBodyId: string;
  highlightedMissionId?: string | null;
  onClose: () => void;
  onCycleBody: (dir: -1 | 1) => void;
}

const HABITABILITY_COLOR: Record<HabitabilityStatus, string> = {
  habitable: 'text-emerald-400',
  'inner-edge': 'text-amber-300',
  'outer-edge': 'text-sky-300',
  'too-hot': 'text-orange-300',
  'too-cold': 'text-slate-300',
};

function MetricCell({
  label,
  value,
  unit,
  sub,
}: {
  label: string;
  value: string;
  unit?: string;
  sub?: string;
}) {
  return (
    <div className="py-1.5">
      <div className="text-[11px] text-slate-400 leading-tight">{label}</div>
      <div className="mt-0.5 flex items-baseline gap-1 font-mono tabular-nums text-[14px] font-medium text-slate-100">
        <span>{value}</span>
        {unit && <span className="text-[11px] text-slate-400 font-normal">{unit}</span>}
      </div>
      {sub && (
        <div className="font-mono tabular-nums text-[10px] text-slate-400 leading-tight mt-0.5">
          {sub}
        </div>
      )}
    </div>
  );
}

/**
 * Isolated TelemetryCard subscribing directly to telemetryStore so ControlDock
 * and App do not re-render on every ~130 ms orbital snapshot tick.
 */
export function TelemetryCard({
  system,
  selectedBodyId,
  highlightedMissionId = null,
  onClose,
  onCycleBody,
}: TelemetryCardProps) {
  const { t, formatNumber, formatFixed } = useI18n();
  const telemetry = useTelemetrySnapshot();
  const [activeTab, setActiveTab] = useState<'explore' | 'science'>('explore');
  const [drawerExpanded, setDrawerExpanded] = useState(false);

  useEffect(() => {
    if (highlightedMissionId) {
      setActiveTab('explore');
    }
  }, [highlightedMissionId]);

  const isStar = selectedBodyId === system.star.id;
  const planet: PlanetDefinition | undefined = isStar
    ? undefined
    : system.planets.find((p) => p.id === selectedBodyId);

  const systemText = t.catalog.systems[system.id];

  // Shared responsive wrapper: desktop right card vs mobile bottom-sheet drawer
  const cardClasses = `pointer-events-auto w-full md:w-[324px] rounded-t-xl md:rounded-lg border border-slate-700/80 orrery-panel text-slate-100 flex flex-col overflow-hidden transition-[max-height] duration-200 ${
    drawerExpanded ? 'max-h-[68vh] md:max-h-[calc(100vh-200px)]' : 'max-h-[34vh] md:max-h-[calc(100vh-200px)]'
  }`;

  if (isStar) {
    const hz = computeHabitableZoneComparison(
      system.star.luminositySolar,
      system.star.temperatureK,
    );
    const starText = t.catalog.stars[system.star.id];
    const starName = starText?.name ?? system.star.name;
    return (
      <aside
        aria-label={t.telemetry.cardAria}
        data-testid="telemetry-card"
        className={cardClasses}
      >
        <div className="flex items-start justify-between gap-2 px-4 pt-3 pb-2 border-b border-slate-800/90 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold tracking-tight text-slate-50 truncate leading-tight">
              {starName}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t.telemetry.hostStar} · {system.star.spectralClass} ·{' '}
              {systemText?.distanceLabel ?? system.distanceLabel}
            </p>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerExpanded((v) => !v)}
              aria-expanded={drawerExpanded}
              aria-label={drawerExpanded ? t.telemetry.collapseDrawer : t.telemetry.expandDrawer}
              className="md:hidden p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              {drawerExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onCycleBody(-1)}
              aria-label={t.telemetry.prevBodyAria}
              className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onCycleBody(1)}
              aria-label={t.telemetry.nextBodyAria}
              className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.telemetry.closeAria}
              className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto orrery-scroll flex-1">
          <div className="px-4 py-2 grid grid-cols-2 gap-x-4 border-b border-slate-800/80">
            <MetricCell
              label={t.telemetry.stellarMass}
              value={formatFixed(system.star.massSolar, 3)}
              unit={t.telemetry.units.solarMass}
            />
            <MetricCell
              label={t.telemetry.radius}
              value={formatFixed(system.star.radiusSolar, 3)}
              unit={t.telemetry.units.solarRadius}
            />
            <MetricCell
              label={t.telemetry.luminosity}
              value={formatFixed(
                system.star.luminositySolar,
                system.star.luminositySolar < 0.01 ? 5 : 3,
              )}
              unit={t.telemetry.units.solarLuminosity}
            />
            <MetricCell
              label={t.telemetry.effectiveTemp}
              value={formatNumber(system.star.temperatureK)}
              unit={t.telemetry.units.kelvin}
            />
            <MetricCell
              label={t.telemetry.hzInnerEdge}
              value={formatFixed(
                hz.conservative.innerAU,
                hz.conservative.innerAU < 0.1 ? 4 : 2,
              )}
              unit={t.telemetry.units.au}
              sub={`${t.telemetry.hzModelLabel} · ${t.telemetry.hzMode.conservative}`}
            />
            <MetricCell
              label={t.telemetry.hzOuterEdge}
              value={formatFixed(
                hz.conservative.outerAU,
                hz.conservative.outerAU < 0.1 ? 4 : 2,
              )}
              unit={t.telemetry.units.au}
              sub={`${t.telemetry.hzMode.optimistic}: ${formatFixed(
                hz.optimistic.innerAU,
                hz.optimistic.innerAU < 0.1 ? 4 : 2,
              )}–${formatFixed(hz.optimistic.outerAU, hz.optimistic.outerAU < 0.1 ? 4 : 2)}`}
            />
          </div>

          <div className="px-4 py-3 space-y-2.5 text-xs leading-relaxed text-slate-300">
            <p>{starText?.summary ?? system.star.summary}</p>
            {hz.wasClamped && (
              <p className="text-[11px] text-amber-300 leading-snug">
                {t.telemetry.hzClampedNote}
              </p>
            )}
            <p className="text-slate-400">
              {t.telemetry.constellation}:{' '}
              <span className="text-slate-200">
                {systemText?.constellation ?? system.constellation}
              </span>{' '}
              ·{' '}
              <span className="font-mono tabular-nums text-slate-200">
                {formatNumber(system.planets.length)}
              </span>{' '}
              {t.telemetry.modeledPlanets}
            </p>
            <div className="pt-2 border-t border-slate-800/80 space-y-1">
              <div className="text-[11px] font-semibold text-slate-200">
                {t.telemetry.sourcesTitle}
              </div>
              {system.star.sources.map((src) => (
                <a
                  key={src.sourceUrl}
                  href={src.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-[11px] text-sky-300 hover:text-sky-200"
                >
                  <span className="truncate">{src.sourceName}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </aside>
    );
  }

  if (!planet) return null;

  const planetText = t.catalog.planets[planet.id];
  const planetName = planetText?.name ?? planet.name;
  const hzLabel = t.telemetry.habitability[planet.habitability];
  const hzColor = HABITABILITY_COLOR[planet.habitability];

  return (
    <aside
      aria-label={t.telemetry.planetCardAria(planetName)}
      data-testid="telemetry-card"
      className={cardClasses}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 px-4 pt-3 pb-2 border-b border-slate-800/90 shrink-0">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold tracking-tight text-slate-50 truncate leading-tight">
            {planetName}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 leading-snug">
            {planetText?.classification ?? planet.classification} ·{' '}
            <span className={hzColor}>{hzLabel}</span>
          </p>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerExpanded((v) => !v)}
            aria-expanded={drawerExpanded}
            aria-label={drawerExpanded ? t.telemetry.collapseDrawer : t.telemetry.expandDrawer}
            className="md:hidden p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            {drawerExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onCycleBody(-1)}
            aria-label={t.telemetry.prevBodyAria}
            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onCycleBody(1)}
            aria-label={t.telemetry.nextBodyAria}
            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.telemetry.overviewAria}
            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Compact live readout strip */}
      <div className="px-4 py-1.5 grid grid-cols-2 gap-x-4 border-b border-slate-800/80 bg-[#070b14] shrink-0">
        <MetricCell
          label={t.telemetry.radialDistance}
          value={formatFixed(telemetry.distanceAU, telemetry.distanceAU < 0.1 ? 4 : 3)}
          unit={t.telemetry.units.au}
        />
        <MetricCell
          label={t.telemetry.orbitalSpeed}
          value={formatFixed(telemetry.velocityKmS, 2)}
          unit={t.telemetry.units.kmS}
        />
      </div>

      {/* Tab bar: Explore | Science */}
      <div
        role="tablist"
        aria-label={planetName}
        className="grid grid-cols-2 border-b border-slate-800/90 shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'explore'}
          onClick={() => setActiveTab('explore')}
          className={`py-2 text-xs font-semibold tracking-wide transition-colors cursor-pointer border-b-2 ${
            activeTab === 'explore'
              ? 'border-[#e2b866] text-[#f3cf80]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          {t.telemetry.tabs.explore}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'science'}
          onClick={() => setActiveTab('science')}
          className={`py-2 text-xs font-semibold tracking-wide transition-colors cursor-pointer border-b-2 ${
            activeTab === 'science'
              ? 'border-[#e2b866] text-[#f3cf80]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          {t.telemetry.tabs.science}
        </button>
      </div>

      {/* Scrollable active tab body */}
      <div className="overflow-y-auto orrery-scroll flex-1">
        {activeTab === 'explore' ? (
          <ExploreTab
            system={system}
            planet={planet}
            telemetry={telemetry}
            highlightedMissionId={highlightedMissionId}
          />
        ) : (
          <ScienceTab system={system} planet={planet} telemetry={telemetry} />
        )}
      </div>
    </aside>
  );
}
