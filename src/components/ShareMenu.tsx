import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Download, FileJson, FileSpreadsheet, Link2, Share2, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface ShareMenuProps {
  onCopyLink: () => Promise<boolean>;
  onCapturePng: (includeWatermark: boolean) => Promise<boolean>;
  onExportJson: () => boolean;
  onExportCsv: () => boolean;
}

type FeedbackState = {
  kind:
    | 'link-ok'
    | 'link-err'
    | 'png-ok'
    | 'png-err'
    | 'json-ok'
    | 'csv-ok'
    | 'export-err';
} | null;

export function ShareMenu({
  onCopyLink,
  onCapturePng,
  onExportJson,
  onExportCsv,
}: ShareMenuProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [includeWatermark, setIncludeWatermark] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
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
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2600);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const handleCopyLink = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await onCopyLink();
    setFeedback({ kind: ok ? 'link-ok' : 'link-err' });
    setBusy(false);
  };

  const handleCapture = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await onCapturePng(includeWatermark);
    setFeedback({ kind: ok ? 'png-ok' : 'png-err' });
    setBusy(false);
  };

  const handleExportJson = () => {
    if (busy) return;
    const ok = onExportJson();
    setFeedback({ kind: ok ? 'json-ok' : 'export-err' });
  };

  const handleExportCsv = () => {
    if (busy) return;
    const ok = onExportCsv();
    setFeedback({ kind: ok ? 'csv-ok' : 'export-err' });
  };

  const feedbackText = feedback
    ? feedback.kind === 'link-ok'
      ? t.share.linkCopied
      : feedback.kind === 'link-err'
        ? t.share.linkError
        : feedback.kind === 'png-ok'
          ? t.share.captureSuccess
          : feedback.kind === 'png-err'
            ? t.share.captureError
            : feedback.kind === 'json-ok'
              ? t.share.exportJsonSuccess
              : feedback.kind === 'csv-ok'
                ? t.share.exportCsvSuccess
                : t.share.exportError
    : null;

  return (
    <div ref={containerRef} className="relative pointer-events-auto">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t.share.buttonLabel}
        title={t.share.buttonLabel}
        className={`inline-flex items-center justify-center min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 rounded border px-2 py-1 text-xs transition-colors cursor-pointer orrery-panel ${
          open
            ? 'border-[#e2b866]/70 text-[#f3cf80]'
            : 'border-slate-700/80 text-slate-300 hover:text-slate-100 hover:border-slate-500'
        }`}
      >
        <Share2 className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.share.title}
          data-testid="share-menu"
          className="absolute right-0 mt-2 w-64 rounded-lg border border-slate-700/80 orrery-panel shadow-xl p-3 text-slate-100 z-40"
        >
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-800/90">
            <span className="text-xs font-semibold tracking-wide text-slate-100">
              {t.share.title}
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label={t.share.closeAria}
              className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleCopyLink}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded border border-slate-700 bg-slate-900/70 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              {feedback?.kind === 'link-ok' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-[#e2b866]" />
              )}
              <span>{t.share.copyLink}</span>
            </button>

            <div className="pt-2 border-t border-slate-800/80 space-y-2">
              <label className="flex items-center justify-between gap-2 text-[11px] text-slate-300 cursor-pointer">
                <span>{t.share.includeWatermark}</span>
                <input
                  type="checkbox"
                  checked={includeWatermark}
                  onChange={(e) => setIncludeWatermark(e.target.checked)}
                  className="accent-[#e2b866] cursor-pointer"
                />
              </label>

              <button
                type="button"
                onClick={handleCapture}
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded bg-[#e2b866] hover:bg-[#ecc77e] px-3 py-1.5 text-xs font-semibold text-[#0b0e14] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{t.share.capturePng}</span>
              </button>
            </div>

            <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Download className="w-3 h-3 text-slate-400" />
                <span>{t.share.exportTitle}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleExportJson}
                  disabled={busy}
                  data-testid="export-json-btn"
                  className="inline-flex items-center justify-center gap-1.5 rounded border border-slate-700 bg-slate-900/70 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FileJson className="w-3.5 h-3.5 text-sky-400" />
                  <span>{t.share.exportJson}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={busy}
                  data-testid="export-csv-btn"
                  className="inline-flex items-center justify-center gap-1.5 rounded border border-slate-700 bg-slate-900/70 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t.share.exportCsv}</span>
                </button>
              </div>
            </div>

            {feedbackText && (
              <p
                role="status"
                className={`text-[11px] text-center pt-1 ${
                  feedback?.kind.endsWith('ok') ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {feedbackText}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
