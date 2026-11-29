// "Can get now" rail (phase 4): collapsible list of obtainable entries, grouped
// by area with the current area first. Filters, search, and row rendering use the
// new Tailwind components (CanGetNowFilters, CanGetNowRow). Keeps the "you are here"
// tag and the child-only note. The rail only renders when it has content (Shell.tsx).
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { AppState, AvailableFilters, ListOrder } from '../shared/types';
import { NO_FILTERS, filterCanGetNow } from './filter';
import { CanGetNowFilters } from './CanGetNowFilters';
import { CanGetNowRow } from './CanGetNowRow';
import { sortRows, distanceLabel, hasKnownDistances } from './order';
import { dedupeSameAs } from './dedupe';

export function CanGetNow({ state, open, selected, onSelect, onToggle, filters, onFilters, order }: {
  state: AppState;
  open: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
  onToggle: (open: boolean) => void;
  filters: AvailableFilters;
  onFilters: (f: AvailableFilters, saveAfterMs?: number) => void;
  order?: ListOrder;
}) {
  const availableCategories = new Set(state.available.map(a => a.categoryId));
  const deduped = dedupeSameAs(state.available, cat => availableCategories.has(cat));
  const total = deduped.length;
  const areaUnknown = order === 'nearest' && !hasKnownDistances(deduped);
  const rows = sortRows(filterCanGetNow(deduped, filters), order === 'nearest' && !areaUnknown ? 'nearest' : 'area');
  const groups = new Map<string, typeof rows>();
  for (const a of rows) groups.set(a.region, [...(groups.get(a.region) ?? []), a]);
  const areaCount = new Set(deduped.map(a => a.region)).size;

  return (
    <section className="flex flex-col h-full border-l border-line bg-panel" aria-label="Can get now">
      {/* Header: collapsible */}
      <button
        className="flex items-center gap-2 px-3 py-2 text-left border-b border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
        onClick={() => onToggle(!open)}
      >
        {open ? <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" /> : <ChevronRight size={16} strokeWidth={1.8} aria-hidden="true" />}
        <span className="font-semibold text-2 whitespace-nowrap">Can get now</span>
        <span className="text-1 text-muted">
          {total} {total === 1 ? 'entry' : 'entries'} in {areaCount} {areaCount === 1 ? 'area' : 'areas'}
          {!state.canBeAdult && ' · child only until you can travel through time'}
        </span>
      </button>

      {/* Filters (shown when open and total > 0) */}
      {open && total > 0 && (
        <CanGetNowFilters entries={state.available} shown={rows.length} filters={filters} onFilters={onFilters} />
      )}

      {/* Groups (shown when open) */}
      {open && (
        <div className="flex-1 overflow-y-auto scroll-thin">
          {total > 0 && areaUnknown && (
            <div className="px-3 py-2 text-0 text-muted border-b border-line">
              Current area unknown — shown by area.
            </div>
          )}
          {total === 0 && (
            <div className="p-3 text-1 text-muted">
              Nothing left to get with what you have right now.
            </div>
          )}
          {total > 0 && rows.length === 0 && (
            <div className="flex flex-col gap-2 p-3">
              <span className="text-1 text-muted">No entries match these filters.</span>
              <button
                className="self-start px-3 py-1.5 rounded-md text-1 text-accent border border-accent transition-colors duration-150 hover:bg-accent/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                onClick={() => onFilters(NO_FILTERS)}
              >
                Clear filters
              </button>
            </div>
          )}
          {[...groups].map(([region, list]) => (
            <div key={region} className="border-b border-line last:border-b-0">
              {/* Region header with "you are here" tag or distance label */}
              <div className="flex items-center gap-2 px-3 py-2 bg-panel-2 border-b border-line">
                {list[0].here && (
                  <span className="inline-block px-1.5 py-0.5 rounded text-0 uppercase tracking-wide font-medium bg-accent/20 text-accent whitespace-nowrap">
                    you are here
                  </span>
                )}
                {!list[0].here && list[0].distance !== undefined && (
                  <span className="inline-block px-1.5 py-0.5 rounded text-0 text-muted border border-line whitespace-nowrap">
                    {distanceLabel(list[0].distance)}
                  </span>
                )}
                <span className="font-medium text-1">{region}</span>
                <span className="text-1 text-muted">({list.length})</span>
              </div>
              {/* Rows */}
              <div className="w-full">
                {list.map(a => (
                  <CanGetNowRow
                    key={a.id}
                    entry={a}
                    visibleRows={rows}
                    selected={selected === a.id}
                    canBeAdult={state.canBeAdult}
                    onSelect={onSelect}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
