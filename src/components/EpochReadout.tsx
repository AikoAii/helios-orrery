import { useI18n } from '../i18n';
import { useEpochDays } from '../state/telemetryStore';

/**
 * Isolated epoch readout subscribing directly to the external telemetry store
 * so the main App shell and ControlDock never re-render on 130 ms ticks.
 */
export function EpochReadout() {
  const { t, formatEpochDate } = useI18n();
  const epochDays = useEpochDays();

  return (
    <span
      data-testid="epoch-date"
      aria-label={t.header.epochLabel}
      className="font-mono tabular-nums text-slate-200"
    >
      {formatEpochDate(epochDays)}
    </span>
  );
}
