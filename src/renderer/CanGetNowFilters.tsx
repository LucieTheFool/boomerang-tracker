// Search and filters above the "Can get now" list (phase 4). Search with lucide
// Search icon, Radix Select for areas/categories, ToggleGroup for age filter,
// and chip buttons for night/here (direction update, 2026-11-25). Filters write
// to settings with debounce (search: 400ms). Clear filters when active.
import { Search } from 'lucide-react';
import type { AvailableEntry, AvailableFilters } from '../shared/types';
import { cx } from './ui/cx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';

export function CanGetNowFilters({ entries, shown, filters, onFilters }: {
  entries: AvailableEntry[];
  shown: number;
  filters: AvailableFilters;
  onFilters: (f: AvailableFilters, saveAfterMs?: number) => void;
}) {
  const set = (p: Partial<AvailableFilters>) => onFilters({ ...filters, ...p });
  const hasActive = filters.search || filters.area != null || filters.category != null || filters.age != null || filters.nightOnly || filters.hereOnly;

  // Sorted dropdown values, keeping a saved choice that's no longer in the list.
  const areaChoices = () => {
    const set = new Set(entries.map(a => a.region));
    if (filters.area != null) set.add(filters.area);
    return [...set].sort((a, b) => a.localeCompare(b));
  };
  const categoryChoices = () => {
    const set = new Set(entries.map(a => a.categoryLabel));
    if (filters.category != null) set.add(filters.category);
    return [...set].sort((a, b) => a.localeCompare(b));
  };

  const chipBtn = 'inline-flex h-8 items-center justify-center rounded-md px-3 text-1 text-text border border-line bg-panel transition-colors duration-150 hover:border-line-hover hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';

  return (
    <div className="flex flex-wrap gap-2 p-3 border-b border-line">
      {/* Search input with lucide Search icon */}
      <div className="relative flex-1 min-w-48">
        <Search size={14} strokeWidth={1.8} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
        <input
          type="search"
          placeholder="Search name or area"
          aria-label="Search name or area"
          value={filters.search}
          onChange={e => onFilters({ ...filters, search: e.target.value }, 400)}
          className="w-full h-8 pl-9 pr-3 rounded-md border border-line bg-panel text-1 text-text placeholder:text-muted transition-colors duration-150 hover:border-line-hover focus-visible:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
        />
      </div>

      {/* Area select */}
      <Select value={filters.area ?? ''} onValueChange={v => set({ area: v || null })}>
        <SelectTrigger className="w-40" aria-label="Area">
          <SelectValue placeholder="All areas" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="">All areas</SelectItem>
          {areaChoices().map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
        </SelectContent>
      </Select>

      {/* Category select */}
      <Select value={filters.category ?? ''} onValueChange={v => set({ category: v || null })}>
        <SelectTrigger className="w-44" aria-label="Category">
          <SelectValue placeholder="All categories" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="">All categories</SelectItem>
          {categoryChoices().map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
        </SelectContent>
      </Select>

      {/* Age toggle group: Child / Adult / All */}
      <ToggleGroup type="single" value={filters.age ?? 'all'} onValueChange={v => set({ age: v === 'all' ? null : v as 'child' | 'adult' })} aria-label="Age">
        <ToggleGroupItem value="all" aria-label="All ages">All</ToggleGroupItem>
        <ToggleGroupItem value="child" aria-label="Child only">Child</ToggleGroupItem>
        <ToggleGroupItem value="adult" aria-label="Adult only">Adult</ToggleGroupItem>
      </ToggleGroup>

      {/* Night only chip */}
      <button
        className={cx(chipBtn, filters.nightOnly && 'border-accent bg-accent/10 text-accent')}
        aria-pressed={filters.nightOnly}
        onClick={() => set({ nightOnly: !filters.nightOnly })}
      >
        Night only
      </button>

      {/* Here chip */}
      <button
        className={cx(chipBtn, filters.hereOnly && 'border-accent bg-accent/10 text-accent')}
        aria-pressed={filters.hereOnly}
        title="Only entries in the area you are in"
        onClick={() => set({ hereOnly: !filters.hereOnly })}
      >
        Here
      </button>

      {/* Count and clear filters */}
      {hasActive && (
        <div className="flex items-center gap-2 ml-auto text-1">
          <span className="text-muted">Showing {shown} of {entries.length}</span>
          {shown > 0 && (
            <button
              className="text-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent rounded"
              onClick={() => onFilters({ search: '', area: null, category: null, age: null, nightOnly: false, hereOnly: false })}
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
