// Individual row in the "Can get now" list (phase 4). Finding 9: left-aligned,
// names wrap under themselves, ADULT/NIGHT chips in a fixed right column; stable
// row height per line count. The category dot, name, and chips are grid columns;
// the name wraps without shifting the chips. Hover/focus states, 150ms transitions.
import type { AvailableEntry } from '../shared/types';
import { entryLabel } from './filter';
import { categoryColor } from './icons';
import { cx } from './ui/cx';

export function CanGetNowRow({ entry, visibleRows, selected, canBeAdult, onSelect }: {
  entry: AvailableEntry;
  visibleRows: AvailableEntry[];
  selected: boolean;
  canBeAdult: boolean;
  onSelect: (id: string) => void;
}) {
  const label = entryLabel(entry, visibleRows);
  return (
    <button
      className={cx(
        'w-full grid grid-cols-[auto_1fr_auto] items-start gap-2 px-3 py-2 text-left transition-colors duration-150',
        'hover:bg-panel-hover',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
        selected && 'bg-accent/10',
      )}
      onClick={() => onSelect(entry.id)}
      title={`${entry.categoryLabel} #${entry.number}`}
    >
      {/* Category dot */}
      <span
        className="mt-0.5 w-2 h-2 rounded-full shrink-0"
        style={{ background: categoryColor(entry.categoryId) }}
        aria-hidden="true"
      />

      {/* Name: wraps under itself, not pushing the chips */}
      <span className="text-1 text-text leading-snug break-words">
        {label}
      </span>

      {/* Age/night chips: fixed column, aligned to first line */}
      <div className="flex gap-1 items-start shrink-0">
        {canBeAdult && entry.ages.length === 1 && (
          <span className={cx(
            'inline-block px-1.5 py-0.5 rounded text-0 uppercase tracking-wide font-medium',
            entry.ages[0] === 'child' ? 'bg-blue-500/20 text-blue-400' : 'bg-orange-500/20 text-orange-400',
          )}>
            {entry.ages[0]}
          </span>
        )}
        {entry.night && (
          <span className="inline-block px-1.5 py-0.5 rounded text-0 uppercase tracking-wide font-medium bg-purple-500/20 text-purple-400">
            night
          </span>
        )}
      </div>
    </button>
  );
}
