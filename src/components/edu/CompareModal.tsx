import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { computeRelativeGravity, computeRelativeWeightKg } from '../../simulation/orbitalMath';
import type { StarSystemDefinition } from '../../types/orrery';
import {
  buildComparableCatalog,
  computeDiameterComparison,
  computeHzMembership,
  type ComparableBody,
} from '../../utils/eduLogic';

interface CompareModalProps {
  open: boolean;
  systems: StarSystemDefinition[];
  onClose: () => void;
  onCrossSystemCompare: () => void;
}

export function CompareModal({
  open,
  systems,
  onClose,
  onCrossSystemCompare,
}: CompareModalProps) {
  const { t, formatFixed, formatNumber, formatSignedFixed } = useI18n();
  const catalog = useMemo(() => buildComparableCatalog(systems), [systems]);
  const [bodyAId, setBodyAId] = useState('earth');
  const [bodyBId, setBodyBId] = useState('trappist-1e');
  const [scaleMode, setScaleMode] = useState<'auto' | 'relative' | 'split'>('auto');
  const [earthWeightKg, setEarthWeightKg] = useState(60);

  const bodyA = useMemo(
    () => catalog.find((c) => c.id === bodyAId) ?? catalog[0],
    [catalog, bodyAId],
  );
  const bodyB = useMemo(
    () => catalog.find((c) => c.id === bodyBId) ?? catalog[1],
    [catalog, bodyBId],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  useEffect(() => {
    if (open && bodyA && bodyB && bodyA.systemId !== bodyB.systemId) {
      onCrossSystemCompare();
    }
  }, [open, bodyA, bodyB, onCrossSystemCompare]);

  if (!open || !bodyA || !bodyB) return null;

  const cmp = computeDiameterComparison(bodyA.radiusEarth, bodyB.radiusEarth, scaleMode, 112);

  const getLabel = (b: ComparableBody): string => {
    if (b.kind === 'star') return t.catalog.stars[b.id]?.name ?? b.defaultName;
    if (b.kind === 'planet') return t.catalog.planets[b.id]?.name ?? b.defaultName;
    return t.catalog.moons[b.id]?.name ?? b.defaultName;
  };

  const renderTemp = (b: ComparableBody): string => {
    if (b.temperatureK === null) return '—';
    if (b.surfaceTempRangeC) {
      return `${formatSignedFixed(b.surfaceTempRangeC[0], 0)}–${formatSignedFixed(b.surfaceTempRangeC[1], 0)} °C`;
    }
    if (b.surfaceTempMeanC !== null) {
      return `${formatSignedFixed(b.surfaceTempMeanC, 0)} °C (${formatNumber(Math.round(b.temperatureK))} K)`;
    }
    return `${formatNumber(Math.round(b.temperatureK))} K`;
  };

  const renderAtmo = (b: ComparableBody): string => {
    if (b.atmosphereComposition.length === 0) return t.edu.compare.atmoNone;
    const top = b.atmosphereComposition
      .slice(0, 3)
      .map((g) => `${g.gas} ${formatFixed(g.pct, g.pct < 1 ? 2 : 0)}%`)
      .join(' · ');
    const isTrace = b.atmosphereComposition.every((g) => g.trace);
    return isTrace ? `${top} (${t.telemetry.atmosphereTrace})` : top;
  };

  const renderHzStatus = (b: ComparableBody): string => {
    if (b.kind !== 'planet' || b.semiMajorAxisAU === null) return '—';
    const sys = systems.find((s) => s.id === b.systemId);
    if (!sys) return '—';
    const hz = computeHzMembership(sys, b.semiMajorAxisAU);
    if (hz.inConservative) return t.edu.compare.hzConservative;
    if (hz.inOptimistic) return t.edu.compare.hzOptimisticOnly;
    return t.edu.compare.hzOutside;
  };

  const renderSelect = (
    value: string,
    onChange: (id: string) => void,
    label: string,
    testId: string,
  ) => (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="text-[10px] uppercase tracking-wider text-slate-400">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        data-testid={testId}
        className="w-full rounded border border-slate-700/80 bg-[#05070c] px-2.5 py-1.5 text-xs text-slate-100 focus:border-[#e2b866] focus:outline-none"
      >
        {systems.map((sys) => {
          const sysBodies = catalog.filter((c) => c.systemId === sys.id);
          return (
            <optgroup
              key={sys.id}
              label={t.catalog.systems[sys.id]?.name ?? sys.name}
            >
              {sysBodies.map((item) => (
                <option key={item.id} value={item.id}>
                  {getLabel(item)}
                  {item.kind === 'star'
                    ? ` (${t.search.kindLabels.star})`
                    : item.kind === 'moon'
                      ? ` (${t.search.kindLabels.moon})`
                      : ''}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </label>
  );

  const renderBadges = (b: ComparableBody) => (
    <div className="flex flex-wrap gap-1 mt-1">
      <span
        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
          b.status === 'confirmed'
            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
            : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
        }`}
      >
        {t.telemetry.status[b.status]}
      </span>
      {b.massStatus === 'estimated' && (
        <span className="rounded border border-slate-600/80 bg-slate-800/80 px-1.5 py-0.5 text-[10px] text-slate-300">
          {t.telemetry.massEstimated}
        </span>
      )}
      {b.hasHypotheticalRings && (
        <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-200">
          {t.telemetry.ringHypotheticalBadge}
        </span>
      )}
    </div>
  );

  const rows: Array<{ label: string; valA: string; valB: string }> = [
    {
      label: t.edu.compare.metricDiameter,
      valA: `${formatFixed(bodyA.radiusEarth, 3)} R⊕ (${formatNumber(Math.round(bodyA.radiusKm * 2))} km)`,
      valB: `${formatFixed(bodyB.radiusEarth, 3)} R⊕ (${formatNumber(Math.round(bodyB.radiusKm * 2))} km)`,
    },
    {
      label: t.edu.compare.metricGravity,
      valA:
        bodyA.gravityMS2 !== null
          ? `${formatFixed(bodyA.gravityMS2, 2)} m/s² (${formatFixed(computeRelativeGravity(bodyA.gravityMS2), 2)} g)`
          : '—',
      valB:
        bodyB.gravityMS2 !== null
          ? `${formatFixed(bodyB.gravityMS2, 2)} m/s² (${formatFixed(computeRelativeGravity(bodyB.gravityMS2), 2)} g)`
          : '—',
    },
    {
      label: t.edu.compare.metricWeight(String(earthWeightKg)),
      valA:
        bodyA.gravityMS2 !== null
          ? `${formatFixed(computeRelativeWeightKg(earthWeightKg, bodyA.gravityMS2), 1)} kg`
          : '—',
      valB:
        bodyB.gravityMS2 !== null
          ? `${formatFixed(computeRelativeWeightKg(earthWeightKg, bodyB.gravityMS2), 1)} kg`
          : '—',
    },
    {
      label: t.edu.compare.metricTemp,
      valA: renderTemp(bodyA),
      valB: renderTemp(bodyB),
    },
    {
      label: t.edu.compare.metricPressure,
      valA:
        bodyA.surfacePressureBar !== null
          ? `${formatFixed(bodyA.surfacePressureBar, bodyA.surfacePressureBar < 0.1 ? 3 : 2)} bar`
          : bodyA.kind === 'planet'
            ? t.telemetry.noSolidSurface
            : '—',
      valB:
        bodyB.surfacePressureBar !== null
          ? `${formatFixed(bodyB.surfacePressureBar, bodyB.surfacePressureBar < 0.1 ? 3 : 2)} bar`
          : bodyB.kind === 'planet'
            ? t.telemetry.noSolidSurface
            : '—',
    },
    {
      label: t.edu.compare.metricAtmo,
      valA: renderAtmo(bodyA),
      valB: renderAtmo(bodyB),
    },
    {
      label: t.edu.compare.metricOrbitPeriod,
      valA:
        bodyA.orbitalPeriodDays !== null
          ? `${formatFixed(Math.abs(bodyA.orbitalPeriodDays), Math.abs(bodyA.orbitalPeriodDays) < 20 ? 2 : 1)} ${t.telemetry.units.days}${bodyA.orbitalPeriodDays < 0 ? ' (retro)' : ''}`
          : '—',
      valB:
        bodyB.orbitalPeriodDays !== null
          ? `${formatFixed(Math.abs(bodyB.orbitalPeriodDays), Math.abs(bodyB.orbitalPeriodDays) < 20 ? 2 : 1)} ${t.telemetry.units.days}${bodyB.orbitalPeriodDays < 0 ? ' (retro)' : ''}`
          : '—',
    },
    {
      label: t.edu.compare.metricRotation,
      valA:
        bodyA.rotationPeriodHours !== null
          ? `${formatFixed(Math.abs(bodyA.rotationPeriodHours), 1)} h${bodyA.rotationPeriodHours < 0 ? ' (retro)' : ''}`
          : '—',
      valB:
        bodyB.rotationPeriodHours !== null
          ? `${formatFixed(Math.abs(bodyB.rotationPeriodHours), 1)} h${bodyB.rotationPeriodHours < 0 ? ' (retro)' : ''}`
          : '—',
    },
    {
      label: t.edu.compare.metricDistance,
      valA:
        bodyA.semiMajorAxisAU !== null && bodyA.semiMajorAxisAU > 0
          ? `${formatFixed(bodyA.semiMajorAxisAU, bodyA.semiMajorAxisAU < 0.2 ? 4 : 3)} AU`
          : '—',
      valB:
        bodyB.semiMajorAxisAU !== null && bodyB.semiMajorAxisAU > 0
          ? `${formatFixed(bodyB.semiMajorAxisAU, bodyB.semiMajorAxisAU < 0.2 ? 4 : 3)} AU`
          : '—',
    },
    {
      label: t.edu.compare.metricHz,
      valA: renderHzStatus(bodyA),
      valB: renderHzStatus(bodyB),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050a]/85 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.edu.compare.title}
        data-testid="compare-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-lg border border-slate-700/90 orrery-panel shadow-2xl text-slate-100 overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/90 shrink-0">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-50">
              {t.edu.compare.title}
            </h2>
            <p className="text-[11px] text-slate-400">{t.edu.compare.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.edu.closeAria}
            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          {/* Selectors + Weight input */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
            {renderSelect(bodyAId, setBodyAId, t.edu.compare.worldA, 'compare-select-a')}
            {renderSelect(bodyBId, setBodyBId, t.edu.compare.worldB, 'compare-select-b')}
            <label className="flex flex-col gap-1 sm:w-28">
              <span className="text-[10px] uppercase tracking-wider text-slate-400">
                {t.edu.compare.weightInputLabel}
              </span>
              <input
                type="number"
                min={1}
                max={500}
                value={earthWeightKg}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) setEarthWeightKg(Math.max(1, Math.min(500, n)));
                }}
                className="rounded border border-slate-700/80 bg-[#05070c] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:border-[#e2b866] focus:outline-none"
              />
            </label>
          </div>

          {/* Visual diameter comparison SVG */}
          <div className="rounded-lg border border-slate-800/90 bg-[#050811] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-medium text-slate-300">
                {t.edu.compare.visualScaleTitle} · {formatFixed(cmp.ratio, cmp.ratio > 20 ? 1 : 2)}×
              </span>
              <div
                role="group"
                aria-label={t.edu.compare.visualScaleTitle}
                className="inline-flex rounded border border-slate-700/80 bg-[#03050a] p-0.5 text-[10px]"
              >
                {(['auto', 'relative', 'split'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setScaleMode(m)}
                    aria-pressed={scaleMode === m}
                    className={`px-2 py-0.5 rounded-sm transition-colors cursor-pointer ${
                      scaleMode === m
                        ? 'bg-[#e2b866] text-[#0b0e14] font-semibold'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {t.edu.compare.modes[m]}
                  </button>
                ))}
              </div>
            </div>

            {cmp.isExtreme && (
              <div className="mb-2.5 flex items-start gap-2 rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {cmp.effectiveMode === 'split'
                    ? t.edu.compare.extremeWarningSplit(formatFixed(cmp.ratio, 1))
                    : t.edu.compare.extremeWarningRelative(formatFixed(cmp.ratio, 1))}
                </span>
              </div>
            )}

            <svg
              viewBox="0 0 420 144"
              className="w-full h-36"
              role="img"
              aria-label={t.edu.compare.visualScaleTitle}
            >
              <defs>
                <radialGradient id="cmp-grad-a" cx="35%" cy="32%" r="70%">
                  <stop offset="0%" stopColor={bodyA.color} />
                  <stop offset="100%" stopColor={bodyA.secondaryColor} />
                </radialGradient>
                <radialGradient id="cmp-grad-b" cx="35%" cy="32%" r="70%">
                  <stop offset="0%" stopColor={bodyB.color} />
                  <stop offset="100%" stopColor={bodyB.secondaryColor} />
                </radialGradient>
              </defs>
              {cmp.effectiveMode === 'split' && (
                <line
                  x1="210"
                  y1="14"
                  x2="210"
                  y2="128"
                  stroke="#334155"
                  strokeDasharray="3 4"
                />
              )}
              <circle
                cx="110"
                cy="66"
                r={cmp.radiusPxA}
                fill="url(#cmp-grad-a)"
                stroke="#cbd5e1"
                strokeOpacity="0.25"
              />
              <circle
                cx="310"
                cy="66"
                r={cmp.radiusPxB}
                fill="url(#cmp-grad-b)"
                stroke="#cbd5e1"
                strokeOpacity="0.25"
              />
              <text
                x="110"
                y="134"
                textAnchor="middle"
                className="fill-slate-200 text-[11px] font-medium"
              >
                {getLabel(bodyA)}
              </text>
              <text
                x="310"
                y="134"
                textAnchor="middle"
                className="fill-slate-200 text-[11px] font-medium"
              >
                {getLabel(bodyB)}
              </text>
            </svg>
          </div>

          {/* Side-by-side metrics table */}
          <div className="overflow-x-auto rounded-lg border border-slate-800/90">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#070c16] border-b border-slate-800">
                  <th className="text-left py-2 px-3 text-[10px] uppercase tracking-wider text-slate-400 font-medium w-[28%]">
                    {t.edu.compare.metricHeader}
                  </th>
                  <th className="text-left py-2 px-3 w-[36%]">
                    <div className="font-semibold text-slate-100">{getLabel(bodyA)}</div>
                    {renderBadges(bodyA)}
                  </th>
                  <th className="text-left py-2 px-3 w-[36%]">
                    <div className="font-semibold text-slate-100">{getLabel(bodyB)}</div>
                    {renderBadges(bodyB)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.label}
                    className="border-b border-slate-800/70 last:border-b-0 odd:bg-[#050810]"
                  >
                    <td className="py-2 px-3 text-[11px] text-slate-400 align-top">
                      {row.label}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-slate-100 font-mono align-top">
                      {row.valA}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-slate-100 font-mono align-top">
                      {row.valB}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
