import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { computeLightTimeMinutes } from '../../simulation/orbitalMath';
import type { StarSystemDefinition } from '../../types/orrery';
import {
  computeSunDiametersInOneAU,
  computeTrappistVsMercurySummary,
  mapTrueScalePosition,
} from '../../utils/eduLogic';

interface TrueScaleOverlayProps {
  open: boolean;
  systems: StarSystemDefinition[];
  onClose: () => void;
  onInspectTrappistComparison: () => void;
}

type ViewPreset = 'trappist-vs-mercury' | 'solar-inner' | 'solar-full';

export function TrueScaleOverlay({
  open,
  systems,
  onClose,
  onInspectTrappistComparison,
}: TrueScaleOverlayProps) {
  const { t, formatFixed, formatNumber } = useI18n();
  const [scaleMode, setScaleMode] = useState<'linear' | 'log'>('linear');
  const [preset, setPreset] = useState<ViewPreset>('trappist-vs-mercury');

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
    if (open && preset === 'trappist-vs-mercury') {
      onInspectTrappistComparison();
    }
  }, [open, preset, onInspectTrappistComparison]);

  const solar = useMemo(
    () => systems.find((s) => s.id === 'solar-system') ?? systems[0],
    [systems],
  );
  const trappist = useMemo(
    () => systems.find((s) => s.id === 'trappist-1'),
    [systems],
  );
  const comparison = useMemo(() => computeTrappistVsMercurySummary(systems), [systems]);
  const sunDiameters = useMemo(() => computeSunDiametersInOneAU(), []);

  if (!open) return null;

  const maxAU =
    preset === 'trappist-vs-mercury' ? 0.42 : preset === 'solar-inner' ? 1.7 : 32;
  const minAU = preset === 'trappist-vs-mercury' ? 0.008 : 0.25;

  const solarBodies =
    preset === 'solar-full'
      ? solar.planets
      : preset === 'solar-inner'
        ? solar.planets.filter((p) => p.orbit.semiMajorAxisAU <= 1.6)
        : solar.planets.filter((p) => p.id === 'mercury');

  const padX = 48;
  const spanX = 684;
  const toX = (au: number) => padX + mapTrueScalePosition(au, maxAU, scaleMode, minAU) * spanX;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050a]/85 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.edu.scale.title}
        data-testid="true-scale-overlay"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-lg border border-slate-700/90 orrery-panel shadow-2xl text-slate-100 overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/90 shrink-0">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-50">
              {t.edu.scale.title}
            </h2>
            <p className="text-[11px] text-slate-400">{t.edu.scale.subtitle}</p>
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
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap rounded border border-slate-700/80 bg-[#05070c] p-0.5 gap-0.5">
              {(['trappist-vs-mercury', 'solar-inner', 'solar-full'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPreset(p)}
                  aria-pressed={preset === p}
                  data-testid={`scale-preset-${p}`}
                  className={`px-2.5 py-1 rounded-sm text-[11px] transition-colors cursor-pointer ${
                    preset === p
                      ? 'bg-[#e2b866] text-[#0b0e14] font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {t.edu.scale.presets[p]}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded border border-slate-700/80 bg-[#05070c] p-0.5 gap-0.5">
              {(['linear', 'log'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setScaleMode(m)}
                  aria-pressed={scaleMode === m}
                  data-testid={`scale-mode-${m}`}
                  className={`px-2.5 py-1 rounded-sm text-[11px] transition-colors cursor-pointer ${
                    scaleMode === m
                      ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50 font-medium'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {t.edu.scale.modes[m]}
                </button>
              ))}
            </div>
          </div>

          {/* Horizontal SVG True Scale ribbon */}
          <div className="rounded-lg border border-slate-800/90 bg-[#050811] p-3">
            <svg
              viewBox="0 0 780 190"
              className="w-full h-44 sm:h-48"
              role="img"
              aria-label={t.edu.scale.title}
            >
              {/* Solar system ribbon */}
              <text x={padX} y="30" className="fill-amber-200 text-[11px] font-semibold">
                {t.catalog.systems['solar-system']?.name ?? 'Solar System'}
              </text>
              <line
                x1={padX}
                y1="58"
                x2={padX + spanX}
                y2="58"
                stroke="#334155"
                strokeWidth="2"
              />
              <circle cx={padX} cy="58" r="6" fill="#ffcf6b" />
              {solarBodies.map((p, idx) => {
                const x = toX(p.orbit.semiMajorAxisAU);
                const labelY = idx % 2 === 0 ? 44 : 80;
                return (
                  <g key={p.id}>
                    <line
                      x1={x}
                      y1="58"
                      x2={x}
                      y2={labelY + (idx % 2 === 0 ? 4 : -9)}
                      stroke={p.orbitColor}
                      strokeOpacity="0.6"
                      strokeWidth="1"
                    />
                    <circle cx={x} cy="58" r="4" fill={p.palette.primary} stroke="#e2e8f0" strokeWidth="0.6" />
                    <text
                      x={x}
                      y={labelY}
                      textAnchor={x > padX + spanX - 35 ? 'end' : 'middle'}
                      className="fill-slate-200 text-[10px]"
                    >
                      {t.catalog.planets[p.id]?.shortName ?? p.name} ({formatFixed(p.orbit.semiMajorAxisAU, p.orbit.semiMajorAxisAU < 1 ? 3 : 2)} AU)
                    </text>
                  </g>
                );
              })}

              {/* TRAPPIST-1 comparison ribbon */}
              {preset === 'trappist-vs-mercury' && trappist && (
                <>
                  <text x={padX} y="118" className="fill-rose-300 text-[11px] font-semibold">
                    {t.catalog.systems['trappist-1']?.name ?? 'TRAPPIST-1'} (b → h)
                  </text>
                  <line
                    x1={padX}
                    y1="146"
                    x2={padX + spanX}
                    y2="146"
                    stroke="#334155"
                    strokeWidth="2"
                  />
                  {/* Bracket highlighting total extent */}
                  <rect
                    x={padX}
                    y="138"
                    width={Math.max(4, toX(comparison.trappistOutermostAU) - padX)}
                    height="16"
                    rx="3"
                    fill="#fb7185"
                    fillOpacity="0.18"
                    stroke="#fb7185"
                    strokeOpacity="0.45"
                  />
                  <circle cx={padX} cy="146" r="4" fill="#ff6f47" />
                  {trappist.planets.map((p) => {
                    const x = toX(p.orbit.semiMajorAxisAU);
                    return (
                      <circle
                        key={p.id}
                        cx={x}
                        cy="146"
                        r="2.8"
                        fill={p.palette.primary}
                        stroke="#f8fafc"
                        strokeWidth="0.5"
                      />
                    );
                  })}
                  <text
                    x={toX(comparison.trappistOutermostAU)}
                    y="174"
                    textAnchor={scaleMode === 'log' ? 'end' : 'start'}
                    className="fill-rose-200 text-[10px]"
                  >
                    1h: {formatFixed(comparison.trappistOutermostAU, 4)} AU (
                    {formatFixed(comparison.fractionOfMercury * 100, 1)}% {t.catalog.planets.mercury?.name ?? 'Mercury'})
                  </text>
                  <line
                    x1={toX(comparison.mercuryAU)}
                    y1="62"
                    x2={toX(comparison.mercuryAU)}
                    y2="154"
                    stroke="#a6a09a"
                    strokeDasharray="3 3"
                    strokeOpacity="0.5"
                  />
                </>
              )}

              {/* Axis legend */}
              <text
                x={padX + spanX}
                y="186"
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {t.edu.scale.axisLabel}: 0 → {formatNumber(maxAU)} AU ({t.edu.scale.modes[scaleMode]})
              </text>
            </svg>
          </div>

          {/* Reality-check stats cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded border border-slate-800 bg-[#070b14] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                {t.edu.scale.statSunAuTitle}
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#f3cf80]">
                {formatFixed(sunDiameters, 1)}×
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                {t.edu.scale.statSunAuDesc}
              </p>
            </div>

            <div className="rounded border border-slate-800 bg-[#070b14] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                {t.edu.scale.statTrappistTitle}
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-rose-300">
                {formatFixed(comparison.fitsInsideMercuryCount, 2)}×
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                {t.edu.scale.statTrappistDesc}
              </p>
            </div>

            <div className="rounded border border-slate-800 bg-[#070b14] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                {t.edu.scale.statLightTitle}
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-sky-300">
                {formatFixed(computeLightTimeMinutes(comparison.trappistOutermostAU) * 60, 0)} s
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                {t.edu.scale.statLightDesc(
                  formatFixed(comparison.mercuryLightMinutes, 2),
                )}
              </p>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            {t.edu.scale.whyCompressed}
          </p>
        </div>
      </div>
    </div>
  );
}
