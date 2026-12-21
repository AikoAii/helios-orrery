import { useEffect, useRef, useState } from 'react';
import { Settings, X } from 'lucide-react';
import { useI18n } from '../i18n';
import type { QualityPreference, QualityTier } from '../three/qualityPresets';

interface SettingsPopoverProps {
  reduceMotion: boolean;
  onToggleReduceMotion: () => void;
  qualityPreference: QualityPreference;
  resolvedQualityTier: QualityTier;
  onChangeQualityPreference: (pref: QualityPreference) => void;
}

const QUALITY_OPTIONS: QualityPreference[] = ['auto', 'low', 'medium', 'high'];

export function SettingsPopover({
  reduceMotion,
  onToggleReduceMotion,
  qualityPreference,
  resolvedQualityTier,
  onChangeQualityPreference,
}: SettingsPopoverProps) {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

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
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeTierLabel = t.settings.qualityOptions[resolvedQualityTier];

  return (
    <div ref={containerRef} className="relative pointer-events-auto">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t.settings.buttonLabel}
        title={t.settings.buttonLabel}
        className={`inline-flex items-center justify-center rounded border px-2 py-1 text-xs transition-colors cursor-pointer orrery-panel ${
          open
            ? 'border-[#e2b866]/70 text-[#f3cf80]'
            : 'border-slate-700/80 text-slate-300 hover:text-slate-100 hover:border-slate-500'
        }`}
      >
        <Settings className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.settings.title}
          className="absolute right-0 mt-2 w-72 rounded-lg border border-slate-700/80 orrery-panel shadow-xl p-3 text-slate-100 z-40"
        >
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-800/90">
            <span className="text-xs font-semibold tracking-wide text-slate-100">
              {t.settings.title}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t.settings.closeAria}
              className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Language ID | EN */}
          <div className="flex items-center justify-between gap-3 py-1.5">
            <span className="text-xs text-slate-300">{t.language.switchLabel}</span>
            <div
              role="group"
              aria-label={t.language.switchLabel}
              className="inline-flex items-center rounded border border-slate-700/80 bg-[#05070c] p-0.5"
            >
              <button
                type="button"
                onClick={() => setLocale('id')}
                aria-pressed={locale === 'id'}
                aria-label={t.language.switchToId}
                className={`px-2 py-0.5 rounded-sm text-[11px] font-semibold tracking-wide transition-colors cursor-pointer ${
                  locale === 'id'
                    ? 'bg-[#e2b866] text-[#0b0e14]'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLocale('en')}
                aria-pressed={locale === 'en'}
                aria-label={t.language.switchToEn}
                className={`px-2 py-0.5 rounded-sm text-[11px] font-semibold tracking-wide transition-colors cursor-pointer ${
                  locale === 'en'
                    ? 'bg-[#e2b866] text-[#0b0e14]'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          {/* GPU Quality Preset selector */}
          <div className="pt-2.5 mt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-medium text-slate-200">
                {t.settings.qualityLabel}
              </span>
              {qualityPreference === 'auto' && (
                <span className="text-[11px] font-mono text-[#e2b866]">
                  {t.settings.qualityOptions.auto} ({activeTierLabel})
                </span>
              )}
            </div>
            <div
              role="group"
              aria-label={t.settings.qualityLabel}
              className="grid grid-cols-4 gap-0.5 rounded border border-slate-700/80 bg-[#05070c] p-0.5"
            >
              {QUALITY_OPTIONS.map((opt) => {
                const active = qualityPreference === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onChangeQualityPreference(opt)}
                    aria-pressed={active}
                    className={`px-1 py-1 rounded-sm text-[10px] font-semibold tracking-wide transition-colors cursor-pointer truncate ${
                      active
                        ? 'bg-[#e2b866] text-[#0b0e14]'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {t.settings.qualityOptions[opt]}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-slate-400 leading-snug mt-1.5">
              {t.settings.qualityNote}
            </p>
          </div>

          {/* Reduce Motion toggle */}
          <div className="flex items-start justify-between gap-3 pt-2.5 mt-2 border-t border-slate-800/80">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-200">{t.settings.reduceMotion}</div>
              <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                {t.settings.reduceMotionDesc}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reduceMotion}
              aria-label={t.settings.reduceMotion}
              onClick={onToggleReduceMotion}
              className={`mt-0.5 relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                reduceMotion
                  ? 'bg-[#e2b866] border-[#e2b866]'
                  : 'bg-slate-800 border-slate-600'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-[#0b0e14] transition-transform ${
                  reduceMotion ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
