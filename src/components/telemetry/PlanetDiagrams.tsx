import { useI18n } from '../../i18n';
import type { AtmosphereGasEntry, InteriorLayer } from '../../types/orrery';

const GAS_COLORS = ['#67b7e8', '#e2b866', '#8ec79e', '#b99ce0', '#e08b6f'];

export function InteriorDiagram({ layers }: { layers: InteriorLayer[] }) {
  const { t, formatFixed } = useI18n();
  // Draw outermost first so inner layers paint cleanly on top
  const sorted = [...layers].sort((a, b) => b.radiusFraction - a.radiusFraction);
  const cx = 46;
  const cy = 46;
  const maxR = 39;

  return (
    <div className="flex items-center gap-3">
      <svg
        width={92}
        height={92}
        viewBox="0 0 92 92"
        role="img"
        aria-label={t.telemetry.interiorTitle}
        className="shrink-0"
      >
        {sorted.map((layer) => {
          const r = Math.max(4, layer.radiusFraction * maxR);
          return (
            <circle
              key={layer.layerId}
              cx={cx}
              cy={cy}
              r={r}
              fill={layer.color}
              stroke="rgba(5,7,12,0.55)"
              strokeWidth={1}
            />
          );
        })}
        {/* Subtle cutaway crosshair highlight */}
        <path
          d={`M ${cx} ${cy} L ${cx + maxR} ${cy} A ${maxR} ${maxR} 0 0 0 ${cx} ${cy - maxR} Z`}
          fill="rgba(255,255,255,0.06)"
          pointerEvents="none"
        />
      </svg>

      <ul className="space-y-1 min-w-0 flex-1 text-[11px] leading-tight">
        {[...layers]
          .sort((a, b) => a.radiusFraction - b.radiusFraction)
          .map((layer) => (
            <li key={layer.layerId} className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-200 truncate">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0 border border-white/15"
                  style={{ backgroundColor: layer.color }}
                />
                <span className="truncate">{t.telemetry.interiorLayers[layer.layerId]}</span>
              </span>
              <span className="font-mono tabular-nums text-[10px] text-slate-400 shrink-0">
                {formatFixed(layer.radiusFraction * 100, 0)}%
              </span>
            </li>
          ))}
      </ul>
    </div>
  );
}

export function AtmosphereBars({ composition }: { composition: AtmosphereGasEntry[] }) {
  const { t, formatFixed } = useI18n();

  if (composition.length === 0) {
    return (
      <p className="text-[11px] text-slate-400 leading-snug">
        {t.telemetry.atmosphereUnknown}
      </p>
    );
  }

  const hasTrace = composition.some((g) => g.trace);

  return (
    <div className="space-y-1.5">
      {hasTrace && (
        <div className="inline-flex items-center rounded border border-amber-500/40 bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-medium text-amber-200">
          {t.telemetry.atmosphereTrace}
        </div>
      )}
      <div className="space-y-1.5">
        {composition.map((entry, idx) => {
          const widthPct = Math.max(2, Math.min(100, entry.pct));
          const color = GAS_COLORS[idx % GAS_COLORS.length];
          return (
            <div key={entry.gas} className="space-y-0.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-200 font-medium">{entry.gas}</span>
                <span className="font-mono tabular-nums text-slate-300">
                  {formatFixed(entry.pct, entry.pct < 1 ? 2 : entry.pct < 10 ? 1 : 1)}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-200"
                  style={{ width: `${widthPct}%`, backgroundColor: color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
