import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';
import { GUIDED_TOURS, type GuidedTourDefinition, type TourStep } from '../../data/tours';
import { useI18n } from '../../i18n';
import { useTelemetrySnapshot } from '../../state/telemetryStore';

interface GuidedTourProps {
  open: boolean;
  activeTourId: GuidedTourDefinition['id'] | null;
  stepIndex: number;
  onSelectTour: (tourId: GuidedTourDefinition['id']) => void;
  onStepChange: (nextIndex: number) => void;
  onNavigateStep: (step: TourStep) => void;
  onFinish?: () => void;
  onClose: () => void;
}

function TourLiveReadout({ bodyId }: { bodyId: string | null }) {
  const snapshot = useTelemetrySnapshot();
  const { t, formatFixed } = useI18n();
  if (!bodyId || snapshot.bodyId !== bodyId || snapshot.distanceAU <= 0) return null;
  return (
    <div className="mt-2 flex items-center gap-3 rounded border border-slate-800 bg-[#050811] px-2 py-1 font-mono text-[10px] text-slate-300">
      <span>
        {formatFixed(snapshot.distanceAU, snapshot.distanceAU < 0.2 ? 4 : 3)} {t.telemetry.units.au}
      </span>
      <span aria-hidden="true" className="text-slate-600">·</span>
      <span>
        {formatFixed(snapshot.velocityKmS, 2)} {t.telemetry.units.kmS}
      </span>
    </div>
  );
}

export function GuidedTour({
  open,
  activeTourId,
  stepIndex,
  onSelectTour,
  onStepChange,
  onNavigateStep,
  onFinish,
  onClose,
}: GuidedTourProps) {
  const { t } = useI18n();
  const activeTour = activeTourId
    ? GUIDED_TOURS.find((tr) => tr.id === activeTourId) ?? null
    : null;
  const activeStep = activeTour?.steps[stepIndex] ?? null;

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
    if (open && activeStep) {
      onNavigateStep(activeStep);
    }
  }, [open, activeStep, onNavigateStep]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label={t.edu.tour.title}
      data-testid="guided-tour-panel"
      className="fixed bottom-28 left-3 right-3 sm:right-auto sm:left-4 md:left-6 md:bottom-24 z-30 w-auto sm:w-80 rounded-lg border border-slate-700/90 orrery-panel shadow-2xl p-3 text-slate-100"
    >
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800/90">
        <div className="flex items-center gap-1.5 min-w-0">
          <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold truncate">
            {activeTour ? t.edu.tour.tours[activeTour.id].title : t.edu.tour.title}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.edu.closeAria}
          className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {!activeTour || !activeStep ? (
        <div className="space-y-1.5">
          <p className="text-[11px] text-slate-400 mb-2">{t.edu.tour.pickPrompt}</p>
          {GUIDED_TOURS.map((tour) => (
            <button
              key={tour.id}
              type="button"
              onClick={() => onSelectTour(tour.id)}
              data-testid={`start-tour-${tour.id}`}
              className="w-full rounded border border-slate-800 hover:border-emerald-500/50 bg-[#070b14] hover:bg-slate-900/90 px-2.5 py-2 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-100">
                  {t.edu.tour.tours[tour.id].title}
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  {tour.steps.length} {t.edu.tour.stepsUnit}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                {t.edu.tour.tours[tour.id].desc}
              </p>
            </button>
          ))}
        </div>
      ) : (
        <div>
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1.5">
            <span>
              {stepIndex + 1} / {activeTour.steps.length}
            </span>
            <button
              type="button"
              onClick={() => onStepChange(-1)}
              className="text-slate-400 hover:text-slate-200 underline cursor-pointer"
            >
              {t.edu.tour.allTours}
            </button>
          </div>
          <div className="h-1 w-full rounded bg-slate-800 overflow-hidden mb-2.5">
            <div
              className="h-full bg-emerald-400 transition-all"
              style={{ width: `${((stepIndex + 1) / activeTour.steps.length) * 100}%` }}
            />
          </div>

          <h3 className="text-xs font-semibold text-slate-100">
            {t.edu.tour.steps[activeStep.id].title}
          </h3>
          <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
            {t.edu.tour.steps[activeStep.id].body}
          </p>

          <TourLiveReadout bodyId={activeStep.bodyId} />

          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
              disabled={stepIndex === 0}
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900/70 hover:bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 transition-colors cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>{t.edu.tour.prev}</span>
            </button>

            {stepIndex < activeTour.steps.length - 1 ? (
              <button
                type="button"
                onClick={() => onStepChange(stepIndex + 1)}
                data-testid="tour-next-btn"
                className="inline-flex items-center gap-1 rounded bg-[#e2b866] hover:bg-[#ecc77e] px-2.5 py-1 text-[11px] font-semibold text-[#0b0e14] transition-colors cursor-pointer"
              >
                <span>{t.edu.tour.next}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onFinish?.();
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded bg-emerald-400 hover:bg-emerald-300 px-2.5 py-1 text-[11px] font-semibold text-[#06110d] transition-colors cursor-pointer"
              >
                <span>{t.edu.tour.finish}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
