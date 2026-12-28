import { useEffect, useRef, useState } from 'react';
import {
  Compass,
  GraduationCap,
  Ruler,
  Scale,
  Trophy,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import type { HabitableZoneMode } from '../../types/orrery';

interface LearnMenuProps {
  hzMode: HabitableZoneMode;
  onChangeHzMode: (mode: HabitableZoneMode) => void;
  completedChallenges: number;
  totalChallenges: number;
  onOpenCompare: () => void;
  onOpenTrueScale: () => void;
  onOpenTour: () => void;
  onOpenChallenges: () => void;
}

export function LearnMenu({
  hzMode,
  onChangeHzMode,
  completedChallenges,
  totalChallenges,
  onOpenCompare,
  onOpenTrueScale,
  onOpenTour,
  onOpenChallenges,
}: LearnMenuProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  const launch = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={containerRef} className="relative pointer-events-auto">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t.edu.menuButton}
        title={t.edu.menuButton}
        data-testid="learn-menu-trigger"
        className={`inline-flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 rounded border px-2.5 py-1 text-xs transition-colors cursor-pointer orrery-panel ${
          open
            ? 'border-[#e2b866]/70 text-[#f3cf80]'
            : 'border-slate-700/80 text-slate-300 hover:text-slate-100 hover:border-slate-500'
        }`}
      >
        <GraduationCap className="w-3.5 h-3.5 text-[#e2b866]" />
        <span className="hidden sm:inline">{t.edu.menuButton}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.edu.menuTitle}
          data-testid="learn-menu"
          className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-lg border border-slate-700/80 orrery-panel shadow-xl p-3 text-slate-100 z-40"
        >
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800/90">
            <span className="text-xs font-semibold tracking-wide text-slate-100">
              {t.edu.menuTitle}
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label={t.edu.closeAria}
              className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => launch(onOpenCompare)}
              data-testid="open-compare-btn"
              className="w-full flex items-start gap-2.5 rounded border border-slate-800/90 hover:border-[#e2b866]/50 bg-[#070b14] hover:bg-slate-900/90 px-2.5 py-2 text-left transition-colors cursor-pointer"
            >
              <Scale className="w-4 h-4 text-[#e2b866] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-100">{t.edu.compare.navTitle}</div>
                <p className="text-[11px] text-slate-400 leading-snug">{t.edu.compare.navDesc}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => launch(onOpenTrueScale)}
              data-testid="open-scale-btn"
              className="w-full flex items-start gap-2.5 rounded border border-slate-800/90 hover:border-[#e2b866]/50 bg-[#070b14] hover:bg-slate-900/90 px-2.5 py-2 text-left transition-colors cursor-pointer"
            >
              <Ruler className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-100">{t.edu.scale.navTitle}</div>
                <p className="text-[11px] text-slate-400 leading-snug">{t.edu.scale.navDesc}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => launch(onOpenTour)}
              data-testid="open-tour-btn"
              className="w-full flex items-start gap-2.5 rounded border border-slate-800/90 hover:border-[#e2b866]/50 bg-[#070b14] hover:bg-slate-900/90 px-2.5 py-2 text-left transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-100">{t.edu.tour.navTitle}</div>
                <p className="text-[11px] text-slate-400 leading-snug">{t.edu.tour.navDesc}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => launch(onOpenChallenges)}
              data-testid="open-challenges-btn"
              className="w-full flex items-start gap-2.5 rounded border border-slate-800/90 hover:border-[#e2b866]/50 bg-[#070b14] hover:bg-slate-900/90 px-2.5 py-2 text-left transition-colors cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-100">
                    {t.edu.challenges.navTitle}
                  </span>
                  <span className="font-mono text-[10px] text-[#e2b866]">
                    {completedChallenges}/{totalChallenges}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  {t.edu.challenges.navDesc}
                </p>
              </div>
            </button>
          </div>

          {/* Habitable Zone Mode toggle wired to OrreryEngine + URL state */}
          <div className="mt-2.5 pt-2.5 border-t border-slate-800/80">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">
              {t.edu.hzToggleLabel}
            </div>
            <div
              role="group"
              aria-label={t.edu.hzToggleLabel}
              className="grid grid-cols-2 rounded border border-slate-700/80 bg-[#05070c] p-0.5 gap-0.5"
            >
              {(['conservative', 'optimistic'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeHzMode(mode)}
                  aria-pressed={hzMode === mode}
                  data-testid={`hz-mode-${mode}`}
                  className={`px-2 py-1 rounded-sm text-[11px] font-medium transition-colors cursor-pointer ${
                    hzMode === mode
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-500/50'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {t.telemetry.hzMode[mode]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
