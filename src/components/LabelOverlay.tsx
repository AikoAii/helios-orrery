import { memo, useEffect } from 'react';
import { useI18n } from '../i18n';
import type { LabelDescriptor } from '../three/OrreryEngine';

interface LabelOverlayProps {
  labels: LabelDescriptor[];
  selectedBodyId: string | null;
  showLabels: boolean;
  onFocusBody: (bodyId: string) => void;
  onRegisterLabel: (id: string, el: HTMLButtonElement | null) => void;
  onRegisterLeader: (id: string, el: SVGLineElement | null) => void;
  onLabelsLayoutChange: () => void;
}

export const LabelOverlay = memo(function LabelOverlay({
  labels,
  selectedBodyId,
  showLabels,
  onFocusBody,
  onRegisterLabel,
  onRegisterLeader,
  onLabelsLayoutChange,
}: LabelOverlayProps) {
  const { locale, t } = useI18n();

  // Re-measure cached label button widths whenever language or label list changes
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      onLabelsLayoutChange();
    });
    return () => cancelAnimationFrame(id);
  }, [locale, labels, onLabelsLayoutChange]);

  return (
    <div
      aria-hidden={!showLabels}
      className={`pointer-events-none fixed inset-0 z-10 overflow-hidden transition-opacity duration-150 ${
        showLabels ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Thin SVG leader lines updated directly inside OrreryEngine RAF loop */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
        aria-hidden="true"
      >
        {labels.map((item) => {
          const isFocused = selectedBodyId === item.id;
          return (
            <line
              key={`line-${item.id}`}
              ref={(el) => onRegisterLeader(item.id, el)}
              x1={0}
              y1={0}
              x2={0}
              y2={0}
              stroke={isFocused ? '#e2b866' : item.isMoon ? '#94a3b8' : '#cbd5e1'}
              strokeWidth={isFocused ? 1 : 0.75}
              strokeLinecap="round"
              style={{ opacity: 0 }}
            />
          );
        })}
      </svg>

      {/* Interactive 3D-projected buttons positioned directly via style.transform */}
      {labels.map((item) => {
        const isFocused = selectedBodyId === item.id;
        const localizedLabel = item.isStar
          ? (t.catalog.stars[item.id]?.name ?? item.name)
          : item.isMoon
            ? (t.catalog.moons[item.id]?.name ?? item.name)
            : (t.catalog.planets[item.id]?.name ?? item.name);

        return (
          <button
            key={item.id}
            ref={(el) => onRegisterLabel(item.id, el)}
            type="button"
            onClick={() => onFocusBody(item.parentId ?? item.id)}
            style={{ opacity: 0, pointerEvents: 'none', willChange: 'transform, opacity' }}
            className={`absolute top-0 left-0 px-1.5 py-0.5 leading-tight rounded whitespace-nowrap cursor-pointer transition-colors before:content-[''] before:absolute before:-inset-y-3 before:-inset-x-2 sm:before:inset-0 ${
              isFocused
                ? 'text-[11px] font-semibold tracking-wide text-[#f3cf80] orrery-panel border border-[#e2b866]/70'
                : item.isStar
                  ? 'text-[11px] font-semibold tracking-wide text-amber-200 hover:text-amber-100 bg-[#05070c]/75'
                  : item.isMoon
                    ? 'text-[10px] font-normal tracking-wide text-slate-300/95 hover:text-white bg-[#05070c]/75'
                    : 'text-[11px] font-medium tracking-wide text-slate-100/95 hover:text-white bg-[#05070c]/70'
            }`}
          >
            {localizedLabel}
          </button>
        );
      })}
    </div>
  );
});
