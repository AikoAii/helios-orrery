import { X, Compass, ArrowLeft, ArrowRight } from 'lucide-react';
import { useI18n } from '../i18n';
import { computeHabitableZoneAU } from '../simulation/orbitalMath';
import type {
  HabitabilityStatus,
  LiveTelemetrySnapshot,
  PlanetDefinition,
  StarSystemDefinition,
} from '../types/orrery';

interface TelemetryCardProps {
  system: StarSystemDefinition;
  selectedBodyId: string;
  telemetry: LiveTelemetrySnapshot;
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
    <div className="py-2">
      <div className="text-[11px] text-slate-400 leading-tight">{label}</div>
      <div className="mt-0.5 flex items-baseline gap-1 font-mono tabular-nums text-[15px] font-medium text-slate-100">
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

export function TelemetryCard({
  system,
  selectedBodyId,
  telemetry,
  onClose,
  onCycleBody,
}: TelemetryCardProps) {
  const { t, formatNumber, formatFixed, formatSignedFixed } = useI18n();
  const isStar = selectedBodyId === system.star.id;
  const planet: PlanetDefinition | undefined = isStar
    ? undefined
    : system.planets.find((p) => p.id === selectedBodyId);

  const systemText = t.catalog.systems[system.id];

  if (isStar) {
    const hz = computeHabitableZoneAU(
      system.star.luminositySolar,
      system.star.temperatureK,
      'conservative',
    );
    const starText = t.catalog.stars[system.star.id];
    const starName = starText?.name ?? system.star.name;
    return (
      <aside
        aria-label={t.telemetry.cardAria}
        data-testid="telemetry-card"
        className="pointer-events-auto w-full sm:w-[308px] max-h-[38vh] sm:max-h-[calc(100vh-220px)] overflow-y-auto orrery-scroll rounded-lg border border-slate-700/80 orrery-panel text-slate-100"
      >
        <div className="flex items-start justify-between gap-2 px-4 pt-3 pb-2 border-b border-slate-800/90">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold tracking-tight text-slate-50 truncate">
              {starName}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t.telemetry.hostStar} · {system.star.spectralClass} ·{' '}
              {systemText?.distanceLabel ?? system.distanceLabel}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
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
            value={formatFixed(hz.innerAU, hz.innerAU < 0.1 ? 4 : 2)}
            unit={t.telemetry.units.au}
            sub={`${t.telemetry.hzModelLabel} · ${t.telemetry.hzMode[hz.mode]}`}
          />
          <MetricCell
            label={t.telemetry.hzOuterEdge}
            value={formatFixed(hz.outerAU, hz.outerAU < 0.1 ? 4 : 2)}
            unit={t.telemetry.units.au}
          />
        </div>

        <div className="px-4 py-3 space-y-2 text-xs leading-relaxed text-slate-300">
          <p>{starText?.summary ?? system.star.summary}</p>
          {hz.wasClamped && (
            <p className="text-[11px] text-amber-300/90 leading-snug">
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
        </div>
      </aside>
    );
  }

  if (!planet) return null;

  const planetText = t.catalog.planets[planet.id];
  const planetName = planetText?.name ?? planet.name;
  const periodDays = planet.orbit.orbitalPeriodDays;
  const period =
    periodDays >= 730
      ? { value: formatFixed(periodDays / 365.25, 2), unit: t.telemetry.units.yr }
      : {
          value: formatFixed(periodDays, periodDays < 20 ? 2 : 1),
          unit: t.telemetry.units.days,
        };
  const hzLabel = t.telemetry.habitability[planet.habitability];
  const hzColor = HABITABILITY_COLOR[planet.habitability];
  const tempC = Math.round(planet.temperatureK - 273.15);

  const lightSub =
    telemetry.lightTimeMinutes < 1
      ? `${formatFixed(telemetry.lightTimeMinutes * 60, 1)} ${t.telemetry.units.lightSec}`
      : `${formatFixed(telemetry.lightTimeMinutes, 1)} ${t.telemetry.units.lightMin}`;

  return (
    <aside
      aria-label={t.telemetry.planetCardAria(planetName)}
      data-testid="telemetry-card"
      className="pointer-events-auto w-full sm:w-[312px] max-h-[38vh] sm:max-h-[calc(100vh-220px)] overflow-y-auto orrery-scroll rounded-lg border border-slate-700/80 orrery-panel text-slate-100"
    >
      <div className="flex items-start justify-between gap-2 px-4 pt-3 pb-2 border-b border-slate-800/90">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-semibold tracking-tight text-slate-50 truncate">
              {planetName}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 leading-snug">
            {planetText?.classification ?? planet.classification} ·{' '}
            <span className={hzColor}>{hzLabel}</span>
            {planet.status !== 'confirmed' && (
              <>
                {' '}
                · <span className="text-amber-300">{t.telemetry.status[planet.status]}</span>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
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

      {/* Live Keplerian readout */}
      <div className="px-4 py-2 grid grid-cols-2 gap-x-4 border-b border-slate-800/80">
        <MetricCell
          label={t.telemetry.radialDistance}
          value={formatFixed(telemetry.distanceAU, telemetry.distanceAU < 0.1 ? 4 : 3)}
          unit={t.telemetry.units.au}
          sub={lightSub}
        />
        <MetricCell
          label={t.telemetry.orbitalSpeed}
          value={formatFixed(telemetry.velocityKmS, 2)}
          unit={t.telemetry.units.kmS}
          sub={`ν = ${formatFixed(telemetry.trueAnomalyDeg, 1)}${t.telemetry.units.deg}`}
        />
      </div>

      {/* Orbital phase bar */}
      <div className="px-4 py-2.5 border-b border-slate-800/80">
        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
          <span>{t.telemetry.orbitalPhase}</span>
          <span className="font-mono tabular-nums text-slate-200">
            {formatFixed(telemetry.phasePct, 1)}%
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#e2b866] transition-[width] duration-150"
            style={{ width: `${Math.max(2, Math.min(100, telemetry.phasePct))}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400 mt-1.5">
          <span>
            q {formatFixed(telemetry.perihelionAU, telemetry.perihelionAU < 0.1 ? 4 : 3)}{' '}
            {t.telemetry.units.au}
          </span>
          <span>
            Q {formatFixed(telemetry.aphelionAU, telemetry.aphelionAU < 0.1 ? 4 : 3)}{' '}
            {t.telemetry.units.au}
          </span>
        </div>
      </div>

      {/* Orbital elements & physical properties */}
      <div className="px-4 py-2 grid grid-cols-2 gap-x-4 border-b border-slate-800/80">
        <MetricCell
          label={t.telemetry.semiMajorAxis}
          value={formatFixed(
            planet.orbit.semiMajorAxisAU,
            planet.orbit.semiMajorAxisAU < 0.1 ? 4 : 3,
          )}
          unit={t.telemetry.units.au}
        />
        <MetricCell
          label={t.telemetry.eccentricity}
          value={formatFixed(planet.orbit.eccentricity, 4)}
        />
        <MetricCell label={t.telemetry.orbitalPeriod} value={period.value} unit={period.unit} />
        <MetricCell
          label={t.telemetry.inclination}
          value={formatFixed(planet.orbit.inclinationDeg, 2)}
          unit={t.telemetry.units.deg}
        />
        <MetricCell
          label={t.telemetry.radiusMass}
          value={formatFixed(planet.radiusEarth, 2)}
          unit={t.telemetry.units.earthRadius}
          sub={`${formatFixed(planet.massEarth, planet.massEarth < 1 ? 3 : 2)} ${t.telemetry.units.earthMass}${planet.massStatus === 'estimated' ? ` (${t.telemetry.massEstimated})` : ''}`}
        />
        <MetricCell
          label={t.telemetry.equilibriumTemp}
          value={formatNumber(planet.temperatureK)}
          unit={t.telemetry.units.kelvin}
          sub={`${formatSignedFixed(tempC, 0)} ${t.telemetry.units.celsius} · ${t.telemetry.tiltLabel} ${formatFixed(planet.axialTiltDeg, 1)}${t.telemetry.units.deg}`}
        />
      </div>

      {/* Summary & moons */}
      <div className="px-4 py-3 space-y-2 text-xs leading-relaxed text-slate-300">
        <p>{planetText?.summary ?? planet.summary}</p>
        <div className="text-[11px] text-slate-400">
          {planetText?.discovery ?? planet.discovery} · {planetText?.notable ?? planet.notable}
        </div>
        {planet.moons.length > 0 && (
          <div className="pt-1 border-t border-slate-800/80 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1 text-slate-300 mr-1.5">
              <Compass className="w-3 h-3" />
              {t.telemetry.modeledMoons}:
            </span>
            {planet.moons.map((m) => t.catalog.moons[m.id]?.name ?? m.name).join(', ')}
          </div>
        )}
      </div>
    </aside>
  );
}
