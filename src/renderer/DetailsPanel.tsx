// Details panel (phase 4): shows details for a selected item or stack. The panel
// uses Tailwind classes, keeping the existing behavior and structure. The header
// has a category dot, label, and close button (lucide X). Buttons use the token
// system; focus states, 150ms transitions (antislop-human).
import { X } from 'lucide-react';
import type { TrackedCategory, TrackedItem } from '../shared/types';
import type { TileModel } from './view';
import { api } from './api';
import { categoryColor } from './icons';
import { cx } from './ui/cx';

/** A "still needed" entry as a phrase: "adult" -> "to be an adult", "reach X as child" -> "a way to X as a child". */
function needText(m: string): string {
  if (m === 'adult') return 'to be an adult';
  if (m === 'child') return 'to be a child';
  const r = m.match(/^reach (.+) as (child|adult)$/);
  if (r) return `a way to ${r[1]} as ${r[2] === 'adult' ? 'an adult' : 'a child'}`;
  return m;
}

/** Format full value with unit (e.g., "23.5 h", "1,234 rupees"). */
function formatFullValue(value: number, unit?: string, displayUnit?: string): string {
  if (unit === 'seconds' && displayUnit === 'hours') {
    const hours = value / 3600;
    return `${hours.toFixed(1)} h`;
  }
  if (unit === 'meters' && displayUnit === 'kilometers') {
    const km = value / 1000;
    return `${km.toFixed(1)} km`;
  }
  return value.toLocaleString();
}

const COMPLETE_MEDALS = new Set(['my_play_data_treasure_hunter', 'my_play_data_quest_challenger', 'my_play_data_token_collector', 'my_play_data_traveler', 'my_play_data_explorer', 'my_play_data_hall_conqueror']);

export function QuestDetailsPanel({ quest, onShow, onClose }: {
  quest: Extract<TileModel, { kind: 'quest' }>;
  onShow: (id: string) => void;
  onClose: () => void;
}) {
  const { pickup, turnIn } = quest;
  const done = pickup.done && turnIn.done ? 2 : pickup.done ? 1 : 0;
  const stateText = done === 2 ? 'Turned in' : done === 1 ? 'Picked up' : 'Not started';
  return (
    <div className="flex flex-col h-full border-l border-line bg-panel">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-line shrink-0">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ background: categoryColor(quest.categoryId) }}
          aria-hidden="true"
        />
        <span className="flex-1 text-1 font-medium">
          {pickup.name}: {stateText}
        </span>
        <button
          className="flex items-center justify-center w-6 h-6 rounded transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          onClick={onClose}
          aria-label={`Close ${pickup.name}`}
          title="Close"
        >
          <X size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto scroll-thin p-4">
        <h3 className="text-3 font-semibold mb-4">{pickup.name}</h3>
        <div className="flex flex-col gap-3">
          {/* Pickup step */}
          <div className={cx('flex items-start gap-2 pb-3 border-b border-line', pickup.done && 'opacity-60')}>
            <span className="text-2 mt-0.5" aria-hidden="true">{pickup.done ? '✓' : '·'}</span>
            <div className="flex-1 min-w-0">
              <button
                className="text-1 text-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent rounded"
                onClick={() => onShow(pickup.id)}
              >
                {pickup.name}
              </button>
              <div className="text-1 text-muted mt-0.5">
                Pickup{pickup.chapter && ` · ${pickup.chapter}`}
                {pickup.manual && <span className="ml-1">(ticked by hand)</span>}
              </div>
              {!pickup.done && pickup.logic?.ages.length && (
                <span className="inline-block px-1.5 py-0.5 mt-1 rounded text-0 uppercase tracking-wide font-medium bg-green-500/20 text-green-400">
                  can get now
                </span>
              )}
              {pickup.where && <div className="text-1 text-muted mt-1">{pickup.where}</div>}
            </div>
            {pickup.state !== 'yes' && (
              <button
                className="px-2 py-1 rounded text-1 text-accent border border-accent transition-colors duration-150 hover:bg-accent/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                onClick={() => void api.toggleManual(pickup.id)}
              >
                {pickup.manual ? 'Untick' : 'Tick'}
              </button>
            )}
          </div>
          {/* Turn-in step */}
          <div className={cx('flex items-start gap-2', turnIn.done && 'opacity-60')}>
            <span className="text-2 mt-0.5" aria-hidden="true">{turnIn.done ? '✓' : '·'}</span>
            <div className="flex-1 min-w-0">
              <button
                className="text-1 text-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent rounded"
                onClick={() => onShow(turnIn.id)}
              >
                {turnIn.name}
              </button>
              <div className="text-1 text-muted mt-0.5">
                Turn-in{turnIn.chapter && ` · ${turnIn.chapter}`}
                {turnIn.manual && <span className="ml-1">(ticked by hand)</span>}
              </div>
              {!turnIn.done && pickup.done && turnIn.logic?.ages.length && (
                <span className="inline-block px-1.5 py-0.5 mt-1 rounded text-0 uppercase tracking-wide font-medium bg-green-500/20 text-green-400">
                  can get now
                </span>
              )}
              {turnIn.where && <div className="text-1 text-muted mt-1">{turnIn.where}</div>}
            </div>
            {turnIn.state !== 'yes' && (
              <button
                className="px-2 py-1 rounded text-1 text-accent border border-accent transition-colors duration-150 hover:bg-accent/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                onClick={() => void api.toggleManual(turnIn.id)}
              >
                {turnIn.manual ? 'Untick' : 'Tick'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StackDetailsPanel({ stack, onShow, onClose }: {
  stack: Extract<TileModel, { kind: 'stack' }>;
  onShow: (id: string) => void;
  onClose: () => void;
}) {
  const n = stack.members.filter(m => m.item.done).length;
  return (
    <div className="flex flex-col h-full border-l border-line bg-panel">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-line shrink-0">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ background: categoryColor(stack.categoryId) }}
          aria-hidden="true"
        />
        <span className="flex-1 text-1 font-medium">
          {stack.label}: {n} of {stack.members.length}
        </span>
        <button
          className="flex items-center justify-center w-6 h-6 rounded transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          onClick={onClose}
          aria-label={`Close ${stack.label}`}
          title="Close"
        >
          <X size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto scroll-thin p-4">
        <h3 className="text-3 font-semibold mb-4">{stack.label}</h3>
        <div className="flex flex-col gap-3">
          {stack.members.map(({ categoryLabel, item }) => (
            <div key={item.id} className={cx('flex items-start gap-2 pb-3 border-b border-line last:border-b-0', item.done && 'opacity-60')}>
              <span className="text-2 mt-0.5" aria-hidden="true">{item.done ? '✓' : '·'}</span>
              <div className="flex-1 min-w-0">
                <button
                  className="text-1 text-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent rounded"
                  onClick={() => onShow(item.id)}
                >
                  {item.name}
                </button>
                <div className="text-1 text-muted mt-0.5">
                  {categoryLabel} #{item.number}{item.chapter && ` · ${item.chapter}`}
                  {item.manual && <span className="ml-1">(ticked by hand)</span>}
                </div>
                {!item.done && item.logic?.ages.length && (
                  <span className="inline-block px-1.5 py-0.5 mt-1 rounded text-0 uppercase tracking-wide font-medium bg-green-500/20 text-green-400">
                    can get now
                  </span>
                )}
              </div>
              {item.state !== 'yes' && (
                <button
                  className="px-2 py-1 rounded text-1 text-accent border border-accent transition-colors duration-150 hover:bg-accent/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                  onClick={() => void api.toggleManual(item.id)}
                >
                  {item.manual ? 'Untick' : 'Tick'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DetailsPanel({ cat, item, dev, onClose }: {
  cat: TrackedCategory;
  item: TrackedItem;
  dev: boolean;
  onClose: () => void;
}) {
  const stateText = item.state === 'yes' ? 'Collected'
    : item.manual ? 'Ticked by hand'
    : 'Not collected yet';
  // "Lake Hylia: Tunnel on the south-west shore" -> heading "Tunnel on the south-west shore", area below it.
  const title = item.chapter && item.name.startsWith(`${item.chapter}: `) ? item.name.slice(item.chapter.length + 2) : item.name;
  const identified = ['Identified by you', 'You identified', 'Recognised automatically'].some(p => item.evidence?.startsWith(p));
  // Checklist columns from a local checklist, shown with the developer tools.
  const shown = new Set([item.chapter, item.requirement].filter(Boolean));
  const extra = dev ? Object.entries(item.details ?? {}).filter(([, v]) => !shown.has(v) && !item.name.includes(v)) : [];

  return (
    <div className="flex flex-col h-full border-l border-line bg-panel">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-line shrink-0">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ background: categoryColor(cat.id) }}
          aria-hidden="true"
        />
        <span className="flex-1 text-1 font-medium">
          {cat.label} #{item.number}
        </span>
        <button
          className="flex items-center justify-center w-6 h-6 rounded transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          onClick={onClose}
          aria-label="Close details"
          title="Close"
        >
          <X size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto scroll-thin p-4">
        <h3 className="text-3 font-semibold mb-2">
          {title}
          {item.newInRemake && (
            <span className="ml-2 inline-block px-1.5 py-0.5 rounded text-0 uppercase tracking-wide font-medium bg-accent/20 text-accent">
              new in remake
            </span>
          )}
        </h3>
        {item.chapter && <p className="text-1 text-muted mb-2">{item.chapter}</p>}
        {item.where && <p className="text-1 mb-3">{item.where}</p>}
        <p className={cx('text-1 font-medium mb-3', item.done ? 'text-green-400' : 'text-muted')}>
          {stateText}
        </p>

        {/* Logic */}
        {item.logic && !item.done && (
          <div className="text-1 p-3 mb-3 rounded-md bg-panel-2 border border-line">
            {item.logic.ages.length ? (
              <>
                <span className="font-semibold text-green-400">You can get this now</span> as {item.logic.ages.join(' or ')}
                {item.logic.night && ', at night'}.
              </>
            ) : (
              <>
                <span className="font-semibold">Not yet.</span> Still needed: {item.logic.missing.map(needText).join('; ')}.
              </>
            )}
            {item.logic.note && (
              <>
                <br />
                {item.logic.note}
              </>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-2">
          {item.state !== 'yes' && (
            <button
              className="px-4 py-2 rounded-md text-1 text-bg bg-accent transition-colors duration-150 hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              onClick={() => void api.toggleManual(item.id)}
            >
              {item.manual ? 'Remove hand tick' : 'Tick by hand'}
            </button>
          )}
          {identified && (
            <button
              className="px-4 py-2 rounded-md text-1 text-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
              onClick={() => void api.forgetIdentification(item.id)}
            >
              Wrong spot? Undo this match
            </button>
          )}
        </div>

        {/* Developer info */}
        {dev && (
          <div className="mt-4 pt-4 border-t border-line text-1 text-muted space-y-1">
            {item.requirement && <p><span className="font-semibold">Requirement:</span> {item.requirement}</p>}
            {extra.map(([k, v]) => <p key={k}><span className="font-semibold">{k}:</span> {v}</p>)}
            {item.logic?.needs && <p><span className="font-semibold">Logic:</span> <code className="font-mono text-0">{item.logic.needs}</code></p>}
            {item.confidence ? (
              <p><span className="font-semibold">Detection:</span> {item.confidence}{item.evidence && `: ${item.evidence}`}</p>
            ) : item.evidence && <p>{item.evidence}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

export function MedalDetailsPanel({ medal, onClose }: {
  medal: Extract<TileModel, { kind: 'medal' }>;
  onClose: () => void;
}) {
  const isUnmapped = medal.value === null || medal.confidence === 'unknown';
  const value = medal.value ?? 0;
  const isComplete = COMPLETE_MEDALS.has(medal.key);
  const currentTier = medal.currentTier ?? 'none';
  const nextTier = medal.tiers.find(t => value < t.threshold);
  const toGo = nextTier ? nextTier.threshold - value : 0;
  const maxTier = medal.tiers[medal.tiers.length - 1];
  const isMaxed = value >= maxTier.threshold;

  return (
    <div className="flex flex-col h-full border-l border-line bg-panel">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-line shrink-0">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ background: categoryColor('achievements') }}
          aria-hidden="true"
        />
        <span className="flex-1 text-1 font-medium">
          {medal.label}
        </span>
        <button
          className="flex items-center justify-center w-6 h-6 rounded transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          onClick={onClose}
          aria-label={`Close ${medal.label}`}
          title="Close"
        >
          <X size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto scroll-thin p-4">
        <h3 className="text-3 font-semibold mb-4">{medal.label}</h3>

        {isUnmapped ? (
          <div className="text-1 p-3 mb-3 rounded-md bg-panel-2 border border-line">
            <p className="text-muted">Not tracked yet. The save key for this medal hasn't been mapped.</p>
          </div>
        ) : (
          <>
            <div className="text-1 mb-4">
              <p className="text-2 font-medium mb-1">Current value</p>
              <p className="text-3 font-semibold">{formatFullValue(value, medal.unit, medal.displayUnit)}</p>
            </div>

            {currentTier !== 'none' && (
              <div className="text-1 mb-4">
                <p className="text-2 font-medium mb-1">Current tier</p>
                <p className="text-3 font-semibold capitalize" style={{ color: currentTier === 'master' ? 'var(--color-gold)' : currentTier === 'gold' ? 'var(--color-gold)' : currentTier === 'silver' ? 'var(--color-silver)' : 'var(--color-bronze)' }}>
                  {currentTier}
                </p>
              </div>
            )}

            {!isMaxed && nextTier && (
              <div className="text-1 p-3 mb-3 rounded-md bg-panel-2 border border-line">
                <p className="font-semibold capitalize">{nextTier.name} at {isComplete ? 'Complete' : formatFullValue(nextTier.threshold, medal.unit, medal.displayUnit)}</p>
                <p className="text-muted mt-1">{formatFullValue(toGo, medal.unit, medal.displayUnit)} to go</p>
              </div>
            )}

            {isMaxed && (
              <div className="text-1 p-3 mb-3 rounded-md bg-panel-2 border border-line">
                <p className="font-semibold text-green-400">Master tier complete!</p>
              </div>
            )}

            <div className="text-1 mt-4">
              <p className="text-2 font-medium mb-2">All tiers</p>
              <div className="space-y-1">
                {medal.tiers.map(tier => {
                  const achieved = value >= tier.threshold;
                  return (
                    <div key={tier.name} className={cx('flex items-center justify-between py-1', achieved ? 'opacity-100' : 'opacity-50')}>
                      <span className="capitalize">
                        {achieved ? '✓' : '·'} {tier.name}
                      </span>
                      <span className="text-muted">
                        {isComplete && tier.threshold === medal.max ? 'Complete' : formatFullValue(tier.threshold, medal.unit, medal.displayUnit)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
