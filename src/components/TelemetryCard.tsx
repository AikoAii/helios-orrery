import { X, Compass, ArrowLeft, ArrowRight } from 'lucide-react';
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

const HABITABILITY_META: Record<
  HabitabilityStatus,
  { label: string; colorClass: string }
> = {
  habitable: { label: 'Habitable zone', colorClass: 'text-emerald-400' },
  'inner-edge': { label: 'Inner HZ boundary', colorClass: 'text-amber-300' },
  'outer-edge': { label: 'Outer HZ boundary', colorClass: 'text-sky-300' },
  'too-hot': { label: 'Interior to HZ', colorClass: 'text-orange-300' },
  'too-cold': { label: 'Exterior to HZ', colorClass: 'text-slate-300' },
};

function formatPeriod(days: number): { value: string; unit: string } {
  if (days >= 730) {
    return { value: (days / 365.25).toFixed(2), unit: 'yr' };
  }
  return { value: days < 20 ? days.toFixed(2) : days.toFixed(1), unit: 'days' };
}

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
  const isStar = selectedBodyId === system.star.id;
  const planet: PlanetDefinition | undefined = isStar
    ? undefined
    : system.planets.find((p) => p.id === selectedBodyId);

  if (isStar) {
    const hz = computeHabitableZoneAU(system.star.luminositySolar);
    return (
      <aside
        aria-label="Orbital telemetry card"
        data-testid="telemetry-card"
        className="pointer-events-auto w-full sm:w-[308px] max-h-[38vh] sm:max-h-[calc(100vh-190px)] overflow-y-auto orrery-scroll rounded-lg border border-slate-700/80 orrery-panel text-slate-100"
      >
        <div className="flex items-start justify-between gap-2 px-4 pt-3 pb-2 border-b border-slate-800/90">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold tracking-tight text-slate-50 truncate">
              {system.star.name}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Host star · {system.star.spectralClass} · {system.distanceLabel}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onCycleBody(-1)}
              aria-label="Focus previous body"
              className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onCycleBody(1)}
              aria-label="Focus next body"
              className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close telemetry card"
              className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="px-4 py-2 grid grid-cols-2 gap-x-4 border-b border-slate-800/80">
          <MetricCell label="Stellar mass" value={system.star.massSolar.toFixed(3)} unit="M☉" />
          <MetricCell label="Radius" value={system.star.radiusSolar.toFixed(3)} unit="R☉" />
          <MetricCell
            label="Luminosity"
            value={
              system.star.luminositySolar < 0.01
                ? system.star.luminositySolar.toFixed(5)
                : system.star.luminositySolar.toFixed(3)
            }
            unit="L☉"
          />
          <MetricCell
            label="Effective temp"
            value={system.star.temperatureK.toLocaleString()}
            unit="K"
          />
          <MetricCell
            label="HZ inner edge"
            value={hz.innerAU < 0.1 ? hz.innerAU.toFixed(4) : hz.innerAU.toFixed(2)}
            unit="AU"
          />
          <MetricCell
            label="HZ outer edge"
            value={hz.outerAU < 0.1 ? hz.outerAU.toFixed(4) : hz.outerAU.toFixed(2)}
            unit="AU"
          />
        </div>

        <div className="px-4 py-3 space-y-2 text-xs leading-relaxed text-slate-300">
          <p>{system.star.summary}</p>
          <p className="text-slate-400">
            Constellation: <span className="text-slate-200">{system.constellation}</span> ·{' '}
            <span className="font-mono tabular-nums text-slate-200">{system.planets.length}</span>{' '}
            modeled planets
          </p>
        </div>
      </aside>
    );
  }

  if (!planet) return null;

  const period = formatPeriod(planet.orbit.orbitalPeriodDays);
  const hzMeta = HABITABILITY_META[planet.habitability];
  const tempC = Math.round(planet.temperatureK - 273.15);

  return (
    <aside
      aria-label={`Orbital telemetry for ${planet.name}`}
      data-testid="telemetry-card"
      className="pointer-events-auto w-full sm:w-[312px] max-h-[38vh] sm:max-h-[calc(100vh-190px)] overflow-y-auto orrery-scroll rounded-lg border border-slate-700/80 orrery-panel text-slate-100"
    >
      <div className="flex items-start justify-between gap-2 px-4 pt-3 pb-2 border-b border-slate-800/90">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-semibold tracking-tight text-slate-50 truncate">
              {planet.name}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 leading-snug">
            {planet.classification} ·{' '}
            <span className={hzMeta.colorClass}>{hzMeta.label}</span>
          </p>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onCycleBody(-1)}
            aria-label="Focus previous body"
            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onCycleBody(1)}
            aria-label="Focus next body"
            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Return to system overview"
            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live Keplerian readout */}
      <div className="px-4 py-2 grid grid-cols-2 gap-x-4 border-b border-slate-800/80">
        <MetricCell
          label="Radial distance"
          value={
            telemetry.distanceAU < 0.1
              ? telemetry.distanceAU.toFixed(4)
              : telemetry.distanceAU.toFixed(3)
          }
          unit="AU"
          sub={`${telemetry.lightTimeMinutes < 1 ? (telemetry.lightTimeMinutes * 60).toFixed(1) + ' lt-s' : telemetry.lightTimeMinutes.toFixed(1) + ' lt-min'}`}
        />
        <MetricCell
          label="Orbital speed"
          value={telemetry.velocityKmS.toFixed(2)}
          unit="km/s"
          sub={`ν = ${telemetry.trueAnomalyDeg.toFixed(1)}°`}
        />
      </div>

      {/* Orbital phase bar */}
      <div className="px-4 py-2.5 border-b border-slate-800/80">
        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
          <span>Orbital phase from periapsis</span>
          <span className="font-mono tabular-nums text-slate-200">
            {telemetry.phasePct.toFixed(1)}%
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
            q{' '}
            {telemetry.perihelionAU < 0.1
              ? telemetry.perihelionAU.toFixed(4)
              : telemetry.perihelionAU.toFixed(3)}{' '}
            AU
          </span>
          <span>
            Q{' '}
            {telemetry.aphelionAU < 0.1
              ? telemetry.aphelionAU.toFixed(4)
              : telemetry.aphelionAU.toFixed(3)}{' '}
            AU
          </span>
        </div>
      </div>

      {/* Orbital elements & physical properties */}
      <div className="px-4 py-2 grid grid-cols-2 gap-x-4 border-b border-slate-800/80">
        <MetricCell
          label="Semi-major axis"
          value={
            planet.orbit.semiMajorAxisAU < 0.1
              ? planet.orbit.semiMajorAxisAU.toFixed(4)
              : planet.orbit.semiMajorAxisAU.toFixed(3)
          }
          unit="AU"
        />
        <MetricCell
          label="Eccentricity"
          value={planet.orbit.eccentricity.toFixed(4)}
        />
        <MetricCell label="Orbital period" value={period.value} unit={period.unit} />
        <MetricCell
          label="Inclination"
          value={planet.orbit.inclinationDeg.toFixed(2)}
          unit="°"
        />
        <MetricCell
          label="Radius / mass"
          value={planet.radiusEarth.toFixed(2)}
          unit="R⊕"
          sub={`${planet.massEarth < 1 ? planet.massEarth.toFixed(3) : planet.massEarth.toFixed(2)} M⊕`}
        />
        <MetricCell
          label="Equilibrium temp"
          value={String(planet.temperatureK)}
          unit="K"
          sub={`${tempC >= 0 ? '+' : ''}${tempC} °C · tilt ${planet.axialTiltDeg.toFixed(1)}°`}
        />
      </div>

      {/* Summary & moons */}
      <div className="px-4 py-3 space-y-2 text-xs leading-relaxed text-slate-300">
        <p>{planet.summary}</p>
        <div className="text-[11px] text-slate-400">
          {planet.discovery} · {planet.notable}
        </div>
        {planet.moons.length > 0 && (
          <div className="pt-1 border-t border-slate-800/80 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1 text-slate-300 mr-1.5">
              <Compass className="w-3 h-3" />
              Modeled moons:
            </span>
            {planet.moons.map((m) => m.name).join(', ')}
          </div>
        )}
      </div>
    </aside>
  );
}
