import { ExternalLink, Info } from 'lucide-react';
import { useI18n } from '../../i18n';
import { computeHabitableZoneComparison } from '../../simulation/orbitalMath';
import type {
  LiveTelemetrySnapshot,
  PlanetDefinition,
  StarSystemDefinition,
} from '../../types/orrery';

interface ScienceTabProps {
  system: StarSystemDefinition;
  planet: PlanetDefinition;
  telemetry: LiveTelemetrySnapshot;
}

export function ScienceTab({ system, planet, telemetry }: ScienceTabProps) {
  const { t, formatNumber, formatFixed, formatSignedFixed } = useI18n();
  const planetText = t.catalog.planets[planet.id];
  const hz = computeHabitableZoneComparison(system.star.luminositySolar, system.star.temperatureK);
  const precAU = planet.orbit.semiMajorAxisAU < 0.1 ? 4 : 3;

  const periodDays = planet.orbit.orbitalPeriodDays;
  const periodStr =
    periodDays >= 730
      ? `${formatFixed(periodDays / 365.25, 2)} ${t.telemetry.units.yr}`
      : `${formatFixed(periodDays, periodDays < 20 ? 2 : 1)} ${t.telemetry.units.days}`;

  const tempC = Math.round(planet.temperatureK - 273.15);

  return (
    <div className="divide-y divide-slate-800/80 text-xs">
      {/* Keplerian orbital elements */}
      <div className="px-4 py-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-200">
            {t.telemetry.keplerTitle}
          </span>
          <span className="text-[10px] text-slate-400">{t.telemetry.units.au}</span>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
          <div>
            <div className="text-slate-400">{t.telemetry.semiMajorAxis} (a)</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(planet.orbit.semiMajorAxisAU, precAU)} {t.telemetry.units.au}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.telemetry.eccentricity} (e)</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(planet.orbit.eccentricity, 4)}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.telemetry.inclination} (i)</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(planet.orbit.inclinationDeg, 2)}{t.telemetry.units.deg}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.telemetry.orbitalPeriod}</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">{periodStr}</div>
          </div>
          <div>
            <div className="text-slate-400">{t.telemetry.periapsis}</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(telemetry.perihelionAU, precAU)} {t.telemetry.units.au}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.telemetry.apoapsis}</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(telemetry.aphelionAU, precAU)} {t.telemetry.units.au}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.telemetry.trueAnomaly}</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(telemetry.trueAnomalyDeg, 1)}{t.telemetry.units.deg}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.telemetry.radiusMass}</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(planet.radiusEarth, 2)} {t.telemetry.units.earthRadius} ·{' '}
              {formatFixed(planet.massEarth, planet.massEarth < 1 ? 3 : 2)}{' '}
              {t.telemetry.units.earthMass}
              {planet.massStatus === 'estimated' && (
                <span className="text-amber-300 font-sans"> ({t.telemetry.massEstimated})</span>
              )}
            </div>
          </div>
        </div>
        <p className="text-[10px] text-slate-400">{t.telemetry.auFullName}</p>
      </div>

      {/* Live vis-viva formula substitution */}
      <div className="px-4 py-3 space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-200">
          {t.telemetry.visVivaFormulaTitle}
        </div>
        <div className="rounded border border-slate-800 bg-[#05070c] px-2.5 py-2 font-mono text-[10px] leading-relaxed text-slate-300">
          <div>v = v⊕ · √( M★ · (2/r − 1/a) )</div>
          <div className="text-[#f0ca7d] mt-1">
            v = 29.78 · √( {formatFixed(system.star.massSolar, 4)} · (2/
            {formatFixed(telemetry.distanceAU, precAU)} − 1/
            {formatFixed(planet.orbit.semiMajorAxisAU, precAU)}) )
          </div>
          <div className="text-slate-100 font-semibold mt-0.5">
            = {formatFixed(telemetry.velocityKmS, 2)} {t.telemetry.units.kmS}
          </div>
        </div>
      </div>

      {/* Kopparapu HZ comparison (Conservative + Optimistic) */}
      <div className="px-4 py-3 space-y-2">
        <div className="text-[11px] font-semibold text-slate-200">
          {t.telemetry.hzComparisonTitle}
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded border border-emerald-800/50 bg-emerald-950/25 px-2.5 py-1.5">
            <div className="text-emerald-300 text-[10px] font-medium">
              {t.telemetry.hzMode.conservative}
            </div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(hz.conservative.innerAU, hz.conservative.innerAU < 0.1 ? 4 : 3)}–
              {formatFixed(hz.conservative.outerAU, hz.conservative.outerAU < 0.1 ? 4 : 3)}{' '}
              {t.telemetry.units.au}
            </div>
          </div>
          <div className="rounded border border-slate-700/70 bg-slate-900/40 px-2.5 py-1.5">
            <div className="text-slate-300 text-[10px] font-medium">
              {t.telemetry.hzMode.optimistic}
            </div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(hz.optimistic.innerAU, hz.optimistic.innerAU < 0.1 ? 4 : 3)}–
              {formatFixed(hz.optimistic.outerAU, hz.optimistic.outerAU < 0.1 ? 4 : 3)}{' '}
              {t.telemetry.units.au}
            </div>
          </div>
        </div>
        {hz.wasClamped && (
          <p className="text-[10px] text-amber-300 leading-snug">{t.telemetry.hzClampedNote}</p>
        )}
      </div>

      {/* Rotation, pressure, temperature & discovery */}
      <div className="px-4 py-3 space-y-2 text-[11px]">
        <div className="font-semibold text-slate-200">{t.telemetry.rotationTitle}</div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
          <div>
            <div className="text-slate-400">{t.telemetry.siderealRotation}</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(planet.rotationPeriodHours, 2)} h
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.telemetry.solarDay}</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {planet.solarDayHours !== null
                ? `${formatFixed(planet.solarDayHours, 1)} h`
                : t.telemetry.tidallyLocked}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.telemetry.equilibriumTemp}</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatNumber(planet.temperatureK)} {t.telemetry.units.kelvin} ({formatSignedFixed(tempC, 0)}{' '}
              {t.telemetry.units.celsius})
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.telemetry.surfacePressure}</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {planet.surfacePressureBar === null
                ? t.telemetry.noSolidSurface
                : `${formatFixed(planet.surfacePressureBar, planet.surfacePressureBar < 0.1 ? 3 : 1)} bar`}
            </div>
          </div>
          {planet.surfaceTempRangeC && (
            <div className="col-span-2">
              <div className="text-slate-400">{t.telemetry.surfaceTempRange}</div>
              <div className="font-mono tabular-nums text-slate-100 mt-0.5">
                {formatSignedFixed(planet.surfaceTempRangeC[0], 0)} to{' '}
                {formatSignedFixed(planet.surfaceTempRangeC[1], 0)} {t.telemetry.units.celsius}
              </div>
            </div>
          )}
          <div className="col-span-2 text-slate-400">
            <span>{t.telemetry.detectionLabel}: </span>
            <span className="text-slate-200">
              {t.telemetry.detectionMethods[planet.detectionMethod]}
            </span>{' '}
            · <span>{t.telemetry.discoveryLabel}: </span>
            <span className="text-slate-200">{planetText?.discovery ?? planet.discovery}</span>
          </div>
        </div>
      </div>

      {/* Verified Sources */}
      <div className="px-4 py-3 space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-200">{t.telemetry.sourcesTitle}</div>
        <ul className="space-y-1">
          {planet.sources.map((src) => (
            <li key={src.sourceUrl}>
              <a
                href={src.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:text-sky-200 underline decoration-sky-500/40"
              >
                <span>{src.sourceName}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <span className="text-[10px] text-slate-500 ml-1.5">
                ({t.telemetry.verifiedLabel} {src.verifiedDate})
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Model & visual scale transparency */}
      <div className="px-4 py-3 space-y-1 text-[10px] text-slate-400 leading-snug">
        <div className="flex items-center gap-1.5 text-slate-300 font-semibold text-[11px]">
          <Info className="w-3.5 h-3.5 text-slate-400" />
          <span>{t.telemetry.modelDisclaimerTitle}</span>
        </div>
        <p>{t.telemetry.modelDisclaimerBody}</p>
        <p>{t.telemetry.scaleCompressionNote}</p>
      </div>
    </div>
  );
}
