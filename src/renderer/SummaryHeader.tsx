// Sidebar summary: completion, checklist count, hearts, and the data source
// badge. Left-aligned column of one line per stat (audit: the centered summary
// block is gone). The bar and the "x of y" line are the same number in two
// forms; the bar stays as the at-a-glance signal.
import type { AppState } from '../shared/types';
import { LiveBadge } from './LiveBadge';

export function SummaryHeader({ state, adv }: { state: AppState; adv: boolean }) {
  const s = state.summary!;
  const pieces = s.heartPiecesHeld ?? 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-[5px]">
        <span className="text-6 font-bold leading-[1.05]">{s.percent.toFixed(1)}%</span>
        <div className="bar big"><div className="fill" style={{ width: `${s.percent}%` }} /></div>
        <span className="text-1 font-medium text-muted">{s.doneA} of {s.totalA} checklist entries</span>
      </div>
      <div className="flex items-baseline gap-1.5 text-2 font-semibold">
        <span aria-hidden="true" style={{ color: 'var(--color-cat-heart_containers)' }}>♥</span>
        <span>{s.hearts ?? '?'}<span className="text-1 font-medium text-muted">/{s.maxHeartsPossible}</span> hearts{pieces ? ` + ${pieces}/4 piece${pieces > 1 ? 's' : ''}` : ''}</span>
      </div>
      {adv && <LiveBadge state={state} />}
    </div>
  );
}
