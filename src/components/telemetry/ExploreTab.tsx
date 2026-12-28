import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Compass, Rocket, Scale, Sparkles } from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  computeDistanceTravelTimeDays,
  computeRelativeGravity,
  computeRelativeWeightKg,
  computeTravelTimeYears,
  PARKER_PEAK_SPEED_KMS,
  resolveMissionPhase,
  VOYAGER_1_SPEED_KMS,
} from '../../simulation/orbitalMath';
import type {
  LiveTelemetrySnapshot,
  PlanetDefinition,
  StarSystemDefinition,
} from '../../types/orrery';
import { AtmosphereBars, InteriorDiagram } from './PlanetDiagrams';

interface ExploreTabProps {
  system: StarSystemDefinition;
  planet: PlanetDefinition;
  telemetry: LiveTelemetrySnapshot;
  highlightedMissionId?: string | null;
}

export function ExploreTab({
  system,
  planet,
  telemetry,
  highlightedMissionId = null,
}: ExploreTabProps) {
  const { t, formatNumber, formatFixed } = useI18n();
  const [earthWeightKg, setEarthWeightKg] = useState(65);
  const highlightedRef = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    if (highlightedMissionId && highlightedRef.current) {
      highlightedRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [highlightedMissionId, planet.id]);

  const planetText = t.catalog.planets[planet.id];
  const relG = computeRelativeGravity(planet.gravityMS2);
  const worldWeightKg = computeRelativeWeightKg(earthWeightKg, planet.gravityMS2);

  const isSolar = system.id === 'solar-system';
  const distanceFromEarthAU = isSolar ? Math.abs(planet.orbit.semiMajorAxisAU - 1.0) : 0;

  const voyagerDisplay = isSolar
    ? planet.id === 'earth'
      ? `0 ${t.telemetry.units.days}`
      : `${formatNumber(Math.round(computeDistanceTravelTimeDays(distanceFromEarthAU, VOYAGER_1_SPEED_KMS)))} ${t.telemetry.units.days}`
    : `${formatNumber(Math.round(computeTravelTimeYears(system.star.distanceLightYears, VOYAGER_1_SPEED_KMS)))} ${t.telemetry.units.yr}`;

  const parkerDisplay = isSolar
    ? planet.id === 'earth'
      ? `0 ${t.telemetry.units.days}`
      : `${formatNumber(Math.round(computeDistanceTravelTimeDays(distanceFromEarthAU, PARKER_PEAK_SPEED_KMS)))} ${t.telemetry.units.days}`
    : `${formatNumber(Math.round(computeTravelTimeYears(system.star.distanceLightYears, PARKER_PEAK_SPEED_KMS)))} ${t.telemetry.units.yr}`;

  const lightSub =
    telemetry.lightTimeMinutes < 1
      ? `${formatFixed(telemetry.lightTimeMinutes * 60, 1)} ${t.telemetry.units.lightSec}`
      : `${formatFixed(telemetry.lightTimeMinutes, 1)} ${t.telemetry.units.lightMin}`;

  const isRingHypothetical = planet.id === 'proxima-c' || planet.status === 'candidate';

  return (
    <div className="divide-y divide-slate-800/80 text-xs">
      {/* Verification status & summary */}
      <div className="px-4 py-3 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium border ${
              planet.status === 'confirmed'
                ? 'border-emerald-700/60 bg-emerald-950/60 text-emerald-300'
                : 'border-amber-600/60 bg-amber-950/60 text-amber-200'
            }`}
          >
            {t.telemetry.status[planet.status]}
          </span>
          {planet.massStatus === 'estimated' && (
            <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium border border-slate-600/70 bg-slate-800/70 text-slate-300">
              {t.telemetry.radiusMass}: {t.telemetry.massEstimated}
            </span>
          )}
        </div>
        <p className="leading-relaxed text-slate-200">
          {planetText?.summary ?? planet.summary}
        </p>
        {planetText?.uncertaintyNote && (
          <div className="flex items-start gap-2 rounded border border-amber-600/40 bg-amber-950/30 px-2.5 py-2 text-[11px] text-amber-100/90 leading-snug">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-amber-200">{t.telemetry.uncertaintyTitle}: </span>
              {planetText.uncertaintyNote}
            </div>
          </div>
        )}
      </div>

      {/* Earth comparison & interactive weight calculator */}
      <div className="px-4 py-3 space-y-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
          <Scale className="w-3.5 h-3.5 text-[#e2b866]" />
          <span>{t.telemetry.earthComparison}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded border border-slate-800/90 bg-slate-900/50 px-2.5 py-1.5">
            <div className="text-slate-400">{t.telemetry.surfaceGravity}</div>
            <div className="font-mono tabular-nums text-slate-100 text-xs mt-0.5">
              {formatFixed(planet.gravityMS2, 1)} m/s²
            </div>
            <div className="font-mono tabular-nums text-[10px] text-slate-400">
              {formatFixed(relG, 2)}× {t.telemetry.relativeToEarth}
            </div>
          </div>
          <div className="rounded border border-slate-800/90 bg-slate-900/50 px-2.5 py-1.5">
            <div className="text-slate-400">{t.telemetry.weightOnWorld}</div>
            <div className="font-mono tabular-nums text-[#f3cf80] text-sm font-semibold mt-0.5">
              {formatFixed(worldWeightKg, 1)} kg
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {t.telemetry.weightCalculator}
            </div>
          </div>
        </div>
        <label className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
          <span className="shrink-0">{t.telemetry.yourEarthWeight}</span>
          <input
            type="number"
            min={1}
            max={500}
            step={1}
            aria-label={t.telemetry.yourEarthWeight}
            value={earthWeightKg}
            onChange={(e) => {
              const next = Number(e.target.value);
              setEarthWeightKg(Number.isFinite(next) ? Math.max(0, Math.min(500, next)) : 0);
            }}
            className="w-20 rounded border border-slate-700 bg-[#05070c] px-2 py-1 text-right font-mono tabular-nums text-xs text-slate-100 outline-none focus:border-[#e2b866]"
          />
        </label>
      </div>

      {/* Size analogy & fun fact */}
      <div className="px-4 py-3 space-y-2">
        {planetText?.sizeAnalogy && (
          <div>
            <div className="text-[11px] font-semibold text-slate-300">
              {t.telemetry.sizeAnalogyTitle}
            </div>
            <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
              {planetText.sizeAnalogy}
            </p>
          </div>
        )}
        {planetText?.funFact && (
          <div className="rounded border border-slate-800 bg-slate-900/50 px-2.5 py-2 flex items-start gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#e2b866] shrink-0 mt-0.5" />
            <div className="text-[11px] leading-snug text-slate-200">
              <span className="font-semibold text-[#f0ca7d]">{t.telemetry.funFactTitle} </span>
              {planetText.funFact}
            </div>
          </div>
        )}
      </div>

      {/* Interior structure cutaway SVG */}
      {planet.interiorLayers.length > 0 && (
        <div className="px-4 py-3 space-y-2">
          <div className="text-[11px] font-semibold text-slate-200">
            {t.telemetry.interiorTitle}
          </div>
          <InteriorDiagram layers={planet.interiorLayers} />
        </div>
      )}

      {/* Atmosphere composition bars */}
      <div className="px-4 py-3 space-y-2">
        <div className="text-[11px] font-semibold text-slate-200">
          {t.telemetry.atmosphereTitle}
        </div>
        <AtmosphereBars composition={planet.atmosphereComposition} />
      </div>

      {/* Ring composition (explicit hypothetical badge for Proxima c) */}
      {planetText?.ringComposition && (
        <div className="px-4 py-3 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-200">
              {t.telemetry.ringTitle}
            </span>
            {isRingHypothetical && (
              <span className="inline-flex items-center rounded border border-amber-500/50 bg-amber-950/50 px-1.5 py-0.5 text-[10px] font-medium text-amber-200">
                {t.telemetry.ringHypotheticalBadge}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-300 leading-snug">
            {planetText.ringComposition}
          </p>
        </div>
      )}

      {/* Travel time estimates */}
      <div className="px-4 py-3 space-y-2">
        <div className="text-[11px] font-semibold text-slate-200">
          {t.telemetry.travelTime}
        </div>
        <div className="space-y-1 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">
              {t.telemetry.lightTravel} ({t.telemetry.fromHostStar})
            </span>
            <span className="font-mono tabular-nums text-slate-100">{lightSub}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">{t.telemetry.voyagerTime}</span>
            <span className="font-mono tabular-nums text-slate-100">{voyagerDisplay}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">{t.telemetry.parkerTime}</span>
            <span className="font-mono tabular-nums text-slate-100">{parkerDisplay}</span>
          </div>
        </div>
        <p className="text-[10px] text-slate-400 leading-snug">
          {t.telemetry.parkerDisclaimer}{' '}
          <span className="text-slate-500">
            ({isSolar ? t.telemetry.fromEarth : system.distanceLabel})
          </span>
        </p>
      </div>

      {/* Missions & modeled moons */}
      {(planet.missions.length > 0 || planet.moons.length > 0) && (
        <div className="px-4 py-3 space-y-2.5">
          {planet.missions.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                <Rocket className="w-3.5 h-3.5 text-[#e2b866]" />
                <span>{t.telemetry.missionsTitle}</span>
              </div>
              <ul className="space-y-1.5">
                {planet.missions.map((mission) => {
                  const phaseState = resolveMissionPhase(mission.id, telemetry.epochDays);
                  const phaseLabel = t.telemetry.missionStatus.phases[phaseState.phase];
                  const statusTone = phaseState.isActive
                    ? 'border-emerald-700/60 bg-emerald-950/50 text-emerald-300'
                    : phaseState.phase === 'completed'
                      ? 'border-slate-700/80 bg-slate-800/70 text-slate-300'
                      : 'border-amber-700/60 bg-amber-950/40 text-amber-300';
                  const isHighlighted = highlightedMissionId === mission.id;
                  return (
                    <li
                      key={mission.id}
                      ref={isHighlighted ? highlightedRef : null}
                      data-highlighted={isHighlighted ? 'true' : undefined}
                      className={`rounded border px-2.5 py-1.5 text-[11px] transition-colors ${
                        isHighlighted
                          ? 'border-[#e2b866]/80 bg-[#e2b866]/10'
                          : 'border-slate-800/80 bg-slate-900/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-100">{mission.name}</span>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {mission.year}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400 truncate">
                          {mission.agency}
                        </span>
                        <span
                          className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[9px] font-medium whitespace-nowrap shrink-0 ${statusTone}`}
                        >
                          {phaseLabel}
                        </span>
                      </div>
                      {phaseState.isActive && phaseState.progress > 0 && phaseState.progress < 1 && (
                        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-emerald-400/80 transition-[width] duration-200"
                            style={{ width: `${Math.round(phaseState.progress * 100)}%` }}
                          />
                        </div>
                      )}
                      {t.catalog.missions[mission.id] && (
                        <p className="text-[11px] text-slate-300 leading-snug mt-1">
                          {t.catalog.missions[mission.id]}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {planet.moons.length > 0 && (
            <div className="text-[11px] text-slate-400 leading-snug">
              <span className="inline-flex items-center gap-1 text-slate-300 mr-1.5">
                <Compass className="w-3 h-3" />
                {t.telemetry.modeledMoons}:
              </span>
              {planet.moons.map((m) => t.catalog.moons[m.id]?.name ?? m.name).join(', ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
