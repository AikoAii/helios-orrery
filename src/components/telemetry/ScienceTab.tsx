import { ExternalLink, Info } from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  computeHabitableZoneComparison,
  computeTransitGeometry,
  computeTransitLightCurveProfile,
} from '../../simulation/orbitalMath';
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
  const transit = computeTransitGeometry(
    planet.orbit,
    telemetry.epochDays,
    system.star.massSolar,
    system.star.radiusSolar,
    planet.radiusEarth,
  );
  const lightCurve = computeTransitLightCurveProfile(
    planet.orbit,
    telemetry.epochDays,
    system.star.massSolar,
    system.star.radiusSolar,
    planet.radiusEarth,
  );
  const precAU = planet.orbit.semiMajorAxisAU < 0.1 ? 4 : 3;

  const chartW = 264;
  const chartH = 74;
  const padL = 8;
  const padR = 8;
  const padT = 12;
  const padB = 12;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const fluxSpan = Math.max(lightCurve.depthFraction * 1.32, 0.0002);
  const minFlux = 1 - fluxSpan;
  const mapX = (x: number) => padL + ((x + 1) / 2) * plotW;
  const mapY = (flux: number) => padT + ((1 - flux) / Math.max(1 - minFlux, 1e-9)) * plotH;
  const curvePath = lightCurve.points
    .map((pt) => `${mapX(pt.x).toFixed(1)},${mapY(pt.flux).toFixed(1)}`)
    .join(' ');
  const areaPath = `${mapX(-1).toFixed(1)},${mapY(1).toFixed(1)} ${curvePath} ${mapX(1).toFixed(1)},${mapY(1).toFixed(1)}`;
  const markerX = mapX(lightCurve.currentX);
  const markerY = mapY(lightCurve.currentFlux);
  const depthText =
    lightCurve.depthPpm >= 1000
      ? `${formatFixed(lightCurve.depthPct, 2)}% (${formatNumber(Math.round(lightCurve.depthPpm))} ppm)`
      : `${formatNumber(Math.round(lightCurve.depthPpm))} ppm`;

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

      {/* Contextual transit / occultation / node geometry (analytic, zero shadow maps) */}
      <div className="px-4 py-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-200">
            {t.telemetry.transit.title}
          </span>
          <span
            className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[9px] font-medium whitespace-nowrap shrink-0 ${
              transit.kind === 'transit' || transit.kind === 'occultation'
                ? 'border-amber-600/60 bg-amber-950/50 text-amber-200'
                : transit.kind === 'ascending-node' || transit.kind === 'descending-node'
                  ? 'border-sky-600/60 bg-sky-950/40 text-sky-300'
                  : 'border-slate-700/80 bg-slate-900/50 text-slate-400'
            }`}
          >
            {t.telemetry.transit.kinds[transit.kind]}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
          <div>
            <div className="text-slate-400">{t.telemetry.transit.impactParam}</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(transit.impactParameter, transit.impactParameter < 10 ? 2 : 1)}
            </div>
            <div className="text-[10px] text-slate-400">
              {transit.isFrontSide
                ? t.telemetry.transit.frontSide
                : t.telemetry.transit.backSide}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.telemetry.transit.nodeOffset}</div>
            <div className="font-mono tabular-nums text-slate-100 mt-0.5">
              {formatFixed(transit.nodeOffsetDeg, 1)}{t.telemetry.units.deg}
            </div>
            <div className="text-[10px] text-slate-400">
              {transit.nearNode === 'ascending'
                ? t.telemetry.transit.nodeAscending
                : transit.nearNode === 'descending'
                  ? t.telemetry.transit.nodeDescending
                  : t.telemetry.transit.nodeNone}
            </div>
          </div>
        </div>
        {/* Analytic Transit Light-Curve SVG */}
        <div
          className="rounded border border-slate-800 bg-[#05070c] p-2 space-y-1.5"
          data-testid="transit-light-curve"
        >
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span className="font-medium text-slate-300">
              {t.telemetry.transit.lightCurveTitle}
            </span>
            <span className="font-mono tabular-nums text-slate-400">
              {t.telemetry.transit.fluxLabel}:{' '}
              <span className={lightCurve.currentIsTransiting ? 'text-amber-300' : 'text-slate-200'}>
                {formatFixed(lightCurve.currentFlux, 4)}
              </span>
            </span>
          </div>
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            role="img"
            aria-label={`${t.telemetry.transit.lightCurveTitle}: ${depthText}`}
            className="w-full h-[74px] block overflow-visible"
          >
            {/* Baseline F / F0 = 1.0 */}
            <line
              x1={padL}
              y1={mapY(1)}
              x2={chartW - padR}
              y2={mapY(1)}
              stroke="#334155"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            {/* Bottom guide */}
            <line
              x1={padL}
              y1={chartH - padB}
              x2={chartW - padR}
              y2={chartH - padB}
              stroke="#1e293b"
              strokeWidth="1"
            />
            {/* Shaded dip region */}
            <polygon
              points={areaPath}
              fill={lightCurve.willTransit ? 'rgba(226, 184, 102, 0.14)' : 'rgba(100, 116, 139, 0.08)'}
            />
            {/* Relative flux curve */}
            <polyline
              points={curvePath}
              fill="none"
              stroke={lightCurve.willTransit ? '#e2b866' : '#64748b'}
              strokeWidth="1.6"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {/* Live epoch marker */}
            <circle
              cx={markerX}
              cy={markerY}
              r={lightCurve.currentIsTransiting ? 4.2 : 3.2}
              fill={lightCurve.currentIsTransiting ? '#fbbf24' : '#38bdf8'}
              stroke="#05070c"
              strokeWidth="1.2"
              opacity={lightCurve.inWindow ? 1 : 0.65}
            />
            {/* Minimal scale labels */}
            <text
              x={padL + 2}
              y={padT - 3}
              fill="#64748b"
              fontSize="8.5"
              fontFamily="JetBrains Mono, ui-monospace, monospace"
            >
              1.000
            </text>
            <text
              x={chartW - padR - 2}
              y={chartH - 2}
              textAnchor="end"
              fill="#64748b"
              fontSize="8.5"
              fontFamily="JetBrains Mono, ui-monospace, monospace"
            >
              ±{formatFixed(lightCurve.windowHalfHours, 1)} h
            </text>
          </svg>
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span className="text-slate-400">{t.telemetry.transit.depthLabel}</span>
            <span className="font-mono tabular-nums text-slate-200">{depthText}</span>
          </div>
          {!lightCurve.willTransit && (
            <p className="text-[10px] text-slate-400 leading-snug">
              {t.telemetry.transit.noDipNote}
            </p>
          )}
        </div>
        <p className="text-[10px] text-slate-400 leading-snug">
          {t.telemetry.transit.observerNote}
        </p>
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
