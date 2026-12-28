import { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import { useI18n } from '../i18n';
import type { StarSystemDefinition } from '../types/orrery';
import {
  buildSearchCatalog,
  filterSearchCatalog,
  type SearchCatalogItem,
  type SearchFilterCategory,
} from '../utils/searchCatalog';

const FILTER_CATEGORIES: SearchFilterCategory[] = [
  'all',
  'rocky',
  'giant',
  'hz',
  'candidate',
  'mission',
];

interface CommandPaletteProps {
  open: boolean;
  systems: StarSystemDefinition[];
  onClose: () => void;
  onSelectResult: (item: SearchCatalogItem) => void;
}

export function CommandPalette({
  open,
  systems,
  onClose,
  onSelectResult,
}: CommandPaletteProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchFilterCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const catalog = useMemo(() => buildSearchCatalog(systems, t), [systems, t]);
  const results = useMemo(
    () => filterSearchCatalog(catalog, query, 20, category),
    [catalog, query, category],
  );

  useDialogFocusTrap({
    open,
    onClose,
    containerRef: dialogRef,
    initialFocusRef: inputRef,
    trapFocus: true,
  });

  useEffect(() => {
    if (open) {
      setQuery('');
      setCategory('all');
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, category]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length === 0 ? 0 : (prev + 1) % results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length === 0 ? 0 : (prev - 1 + results.length) % results.length,
      );
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      onSelectResult(results[activeIndex]);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#05070c]/75 pt-16 sm:pt-24 px-3"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t.search.dialogAria}
        data-testid="command-palette"
        className="w-full max-w-md rounded-lg border border-slate-700/90 orrery-panel shadow-2xl overflow-hidden text-slate-100"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-slate-800/90">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search.placeholder}
            aria-label={t.search.placeholder}
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t.telemetry.closeAria}
            className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          role="group"
          aria-label={t.search.filters.ariaLabel}
          className="flex items-center gap-1.5 px-3 py-2 border-b border-slate-800/80 overflow-x-auto orrery-scroll"
        >
          {FILTER_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                data-testid={`search-filter-${cat}`}
                onClick={() => setCategory(cat)}
                className={`shrink-0 px-2.5 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#e2b866]/70 bg-[#e2b866]/15 text-[#f5d58c]'
                    : 'border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-slate-500 hover:text-slate-100'
                }`}
              >
                {t.search.filters[cat]}
              </button>
            );
          })}
        </div>

        <ul
          role="listbox"
          aria-label={t.search.dialogAria}
          className="max-h-[48vh] overflow-y-auto orrery-scroll divide-y divide-slate-800/50"
        >
          {results.length === 0 ? (
            <li className="px-4 py-6 text-center text-xs text-slate-400">{t.search.noResults}</li>
          ) : (
            results.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <li key={item.id} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onSelectResult(item);
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      active ? 'bg-slate-800/90 text-slate-50' : 'text-slate-200 hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/15"
                        style={{ backgroundColor: item.swatchColor ?? '#e2b866' }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate leading-tight">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {item.subtitle}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.status === 'candidate' && (
                        <span className="text-[10px] font-medium uppercase tracking-wider text-amber-300 border border-amber-500/40 bg-amber-500/10 rounded px-1.5 py-0.5">
                          {t.telemetry.status.candidate}
                        </span>
                      )}
                      <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400 border border-slate-700/80 rounded px-1.5 py-0.5">
                        {t.search.kindLabels[item.kind]}
                      </span>
                      {active && <CornerDownLeft className="w-3.5 h-3.5 text-[#e2b866]" />}
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="px-3.5 py-2 border-t border-slate-800/90 text-[11px] text-slate-400 flex items-center justify-between">
          <span>{t.search.footerHint}</span>
          <span className="font-mono text-[10px] text-slate-500">Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
