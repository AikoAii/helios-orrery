import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Circle, HelpCircle, RotateCcw, Trophy, X } from 'lucide-react';
import {
  CHALLENGES,
  evaluateChallenge,
  type ChallengeId,
} from '../../data/challenges';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import { useI18n } from '../../i18n';
import { useTelemetrySnapshot } from '../../state/telemetryStore';
import type {
  CameraPreset,
  DistanceScaleMode,
  StarSystemDefinition,
} from '../../types/orrery';

interface MiniChallengeProps {
  open: boolean;
  systems: StarSystemDefinition[];
  systemId: string;
  selectedBodyId: string | null;
  openedTrueScale: boolean;
  openedCompareCrossSystem: boolean;
  scaleMode: DistanceScaleMode;
  cameraPreset: CameraPreset;
  completedIds: ChallengeId[];
  onComplete: (ids: ChallengeId[]) => void;
  onReset: () => void;
  onClose: () => void;
  onJumpSystem: (systemId: string) => void;
}

export function MiniChallenge({
  open,
  systems,
  systemId,
  selectedBodyId,
  openedTrueScale,
  openedCompareCrossSystem,
  scaleMode,
  cameraPreset,
  completedIds,
  onComplete,
  onReset,
  onClose,
  onJumpSystem,
}: MiniChallengeProps) {
  const { t } = useI18n();
  const telemetry = useTelemetrySnapshot();
  const [openHintId, setOpenHintId] = useState<ChallengeId | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap({
    open,
    onClose,
    containerRef: dialogRef,
    trapFocus: false,
  });

  // Evaluate live simulation & telemetry conditions locally (zero App/ControlDock re-renders)
  useEffect(() => {
    const ctx = {
      systemId,
      selectedBodyId,
      telemetry,
      openedTrueScale,
      openedCompareCrossSystem,
      scaleMode,
      cameraPreset,
    };
    const newlyCompleted: ChallengeId[] = [];
    for (const ch of CHALLENGES) {
      if (completedIds.includes(ch.id)) continue;
      if (evaluateChallenge(ch.id, ctx, systems)) {
        newlyCompleted.push(ch.id);
      }
    }
    if (newlyCompleted.length > 0) {
      onComplete(newlyCompleted);
    }
  }, [
    systemId,
    selectedBodyId,
    telemetry,
    openedTrueScale,
    openedCompareCrossSystem,
    scaleMode,
    cameraPreset,
    completedIds,
    onComplete,
    systems,
  ]);

  if (!open) return null;

  const pct = Math.round((completedIds.length / CHALLENGES.length) * 100);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-label={t.edu.challenges.title}
      data-testid="mini-challenge-panel"
      className="fixed bottom-28 left-3 right-3 sm:right-auto sm:left-4 md:left-6 md:bottom-24 z-30 w-auto sm:w-80 max-h-[60vh] flex flex-col rounded-lg border border-slate-700/90 orrery-panel shadow-2xl text-slate-100 overflow-hidden"
    >
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-800/90 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="text-xs font-semibold truncate">{t.edu.challenges.title}</span>
          <span className="font-mono text-[10px] text-[#e2b866] ml-1">
            {completedIds.length}/{CHALLENGES.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onReset}
            aria-label={t.edu.challenges.resetAria}
            title={t.edu.challenges.resetAria}
            className="p-1 rounded text-slate-400 hover:text-amber-200 hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.edu.closeAria}
            className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="h-1 w-full bg-slate-800 shrink-0">
        <div
          className="h-full bg-[#e2b866] transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="p-2.5 overflow-y-auto space-y-1.5">
        {completedIds.length === CHALLENGES.length && (
          <div className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
            {t.edu.challenges.allDone}
          </div>
        )}

        {CHALLENGES.map((ch) => {
          const done = completedIds.includes(ch.id);
          const copy = t.edu.challenges.items[ch.id];
          const showHint = openHintId === ch.id;
          return (
            <div
              key={ch.id}
              data-testid={`challenge-item-${ch.id}`}
              data-completed={done ? 'true' : 'false'}
              className={`rounded border px-2.5 py-2 text-[11px] transition-colors ${
                done
                  ? 'border-emerald-500/40 bg-emerald-500/5'
                  : 'border-slate-800/90 bg-[#070b14]'
              }`}
            >
              <div className="flex items-start gap-2">
                {done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className={`font-medium leading-snug ${done ? 'text-emerald-200' : 'text-slate-100'}`}>
                    {copy.title}
                  </div>
                  <p className="text-slate-400 leading-snug mt-0.5">{copy.prompt}</p>

                  {!done && (
                    <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setOpenHintId(showHint ? null : ch.id)}
                        className="inline-flex items-center gap-1 text-[10px] text-[#e2b866] hover:text-[#f5d58c] cursor-pointer"
                      >
                        <HelpCircle className="w-3 h-3" />
                        <span>{showHint ? t.edu.challenges.hideHint : t.edu.challenges.showHint}</span>
                      </button>
                      {ch.quickSystemId && ch.quickSystemId !== systemId && (
                        <button
                          type="button"
                          onClick={() => onJumpSystem(ch.quickSystemId!)}
                          className="text-[10px] text-sky-300 hover:text-sky-200 underline cursor-pointer"
                        >
                          {t.edu.challenges.goToSystem}
                        </button>
                      )}
                    </div>
                  )}

                  {showHint && !done && (
                    <p className="mt-1 rounded border border-slate-800 bg-[#050811] px-2 py-1 text-[10px] text-slate-300 leading-snug">
                      {copy.hint}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
