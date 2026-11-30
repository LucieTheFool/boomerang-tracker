// Grid controls: compact toggles for "can get now" filter and "group by" mode.
// Rendered at the top of the main grid area, using Radix ToggleGroup for the
// group-by selector. Both controls respect hide-collected, per-category visibility,
// and the unconfirmed-achievements setting.
import { Sparkles } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';
import { cx } from './ui/cx';

export function GridControls({ showCanGetNow, groupBy, onShowCanGetNow, onGroupBy }: {
  showCanGetNow: boolean;
  groupBy: 'category' | 'location';
  onShowCanGetNow: (show: boolean) => void;
  onGroupBy: (groupBy: 'category' | 'location') => void;
}) {
  const chipBtn = 'inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-1 text-text border border-line bg-panel transition-colors duration-150 hover:border-line-hover hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';

  return (
    <div className="flex items-center gap-2 px-6 py-2 border-b border-line bg-panel">
      {/* Can get now filter */}
      <button
        className={cx(chipBtn, showCanGetNow && 'border-accent bg-accent/10 text-accent')}
        onClick={() => onShowCanGetNow(!showCanGetNow)}
        aria-pressed={showCanGetNow}
        aria-label={showCanGetNow ? 'Show all items' : 'Show only items you can get now'}
      >
        <Sparkles size={14} strokeWidth={1.8} aria-hidden="true" />
        <span>Can get now</span>
      </button>

      {/* Group by toggle */}
      <div className="flex items-center gap-2">
        <span className="text-1 text-muted">Group by:</span>
        <ToggleGroup type="single" value={groupBy} onValueChange={v => onGroupBy(v as 'category' | 'location')} aria-label="Group by">
          <ToggleGroupItem value="category" aria-label="Group by category">Category</ToggleGroupItem>
          <ToggleGroupItem value="location" aria-label="Group by location">Location</ToggleGroupItem>
        </ToggleGroup>
      </div>
    </div>
  );
}
