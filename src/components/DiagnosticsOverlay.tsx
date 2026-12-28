import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import type { GpuDiagnosticsSnapshot } from '../three/OrreryEngine';

interface DiagnosticsOverlayProps {
  enabled: boolean;
  getDiagnostics: () => GpuDiagnosticsSnapshot | null;
}

/**
 * Isolated leaf overlay that polls GPU metrics on a 500 ms timer only while enabled,
 * keeping App.tsx and ControlDock completely free from per-frame or polling re-renders.
 */
export function DiagnosticsOverlay({ enabled, getDiagnostics }: DiagnosticsOverlayProps) {
  const { t } = useI18n();
  const [snapshot, setSnapshot] = useState<GpuDiagnosticsSnapshot | null>(null);

  useEffect(() => {
    if (!enabled) {
      setSnapshot(null);
      return;
    }

    const sample = () => {
      setSnapshot(getDiagnostics());
    };
    sample();
    const id = window.setInterval(sample, 500);
    return () => window.clearInterval(id);
  }, [enabled, getDiagnostics]);

  if (!enabled || !snapshot) return null;

  return (
    <aside
      aria-label={t.settings.diagnostics.title}
      data-testid="gpu-diagnostics-overlay"
      className="pointer-events-none fixed bottom-28 right-3 sm:right-4 md:bottom-24 md:right-6 z-20 w-52 rounded border border-slate-700/85 orrery-panel px-2.5 py-2 text-[11px] text-slate-200 shadow-lg"
    >
      <div className="mb-1 flex items-center justify-between border-b border-slate-800/90 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#e2b866]">
        <span>{t.settings.diagnostics.title}</span>
        <span className="font-mono uppercase text-slate-300">
          {t.settings.qualityOptions[snapshot.tier]}
        </span>
      </div>
      <dl className="space-y-0.5 font-mono text-[10px] tabular-nums">
        <div className="flex items-center justify-between">
          <dt className="text-slate-400">{t.settings.diagnostics.fps}</dt>
          <dd className="text-slate-100">{snapshot.fps > 0 ? snapshot.fps : '—'}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-slate-400">{t.settings.diagnostics.drawCalls}</dt>
          <dd className="text-slate-100">{snapshot.drawCalls}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-slate-400">{t.settings.diagnostics.gpuTier}</dt>
          <dd className="text-slate-100">{t.settings.qualityOptions[snapshot.tier]}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-400 truncate">{t.settings.diagnostics.textureCache}</dt>
          <dd className="text-slate-100 shrink-0">{snapshot.textureCacheSize}</dd>
        </div>
      </dl>
      <p className="mt-1 border-t border-slate-800/70 pt-1 text-[9px] font-mono text-slate-500 truncate">
        bodyId:resolution:variant
      </p>
    </aside>
  );
}
