import { useEffect, useRef, useState } from 'react';
import { formatCount } from '../gamedata/detect';
import type { AppState, TrackedCategory, OverlayMode, UiPrefs, ListOrder } from '../shared/types';
import { api } from './api';
import { categoryColor } from './icons';
import { buildCards } from './view';
import { categoryVisible, hiddenListFor } from './visibility';
import { reachableSpotsHere } from '../core/spots';
import { sortRows, distanceLabel, hasKnownDistances } from './order';
import { cx } from './ui/cx';
import { dedupeSameAs } from './dedupe';

/** Compact always-on-top view. Locked = click-through; unlocked = drag/resize + controls. */
export function Overlay() {
  const [state, setState] = useState<AppState | null>(null);
  const [prefs, setPrefs] = useState<UiPrefs | null>(null);
  useEffect(() => {
    document.body.classList.add('overlay-body');
    void api.getState().then(setState);
    void api.getPrefs().then(setPrefs);
    return api.onState(setState);
  }, []);
  useEffect(() => {
    return api.onPrefsChanged(setPrefs);
  }, []);
  const s = state?.summary;
  // Numbers that just went up pulse for a few seconds.
  const bumped = useBumps(s ? { hearts: (s.hearts ?? 0) * 4 + (s.heartPiecesHeld ?? 0), tokens: s.tokens ?? 0, pct: s.doneA } : {});
  if (!state) return null;
  const o = state.overlay;
  const live = state.live;

  return (
    <div
      className={cx(
        'h-screen flex flex-col rounded-[10px] border text-white text-2 overflow-hidden font-sans',
        'bg-[var(--ov-bg)] border-white/[0.13]',
        o.locked ? '' : 'border-2 border-dashed border-accent'
      )}
      style={{ zoom: o.textScale }}
    >
      {!o.locked && (
        <div className="flex gap-1.5 items-center px-2 py-1.5 bg-[var(--ov-drag)] text-1 [app-region:drag]">
          <span className="text-[var(--ov-muted)] mr-auto" title="Drag to move">⠿ drag</span>
          <select
            value={o.mode}
            onChange={e => void api.setOverlay({ mode: e.target.value as OverlayMode })}
            className="text-1 px-1.5 py-0.5 [app-region:no-drag]"
          >
            <option value="counters">Counters</option>
            <option value="remaining">Remaining here</option>
            <option value="available">Can get now</option>
          </select>
          <input
            type="range"
            min={0.2}
            max={1}
            step={0.05}
            value={o.opacity}
            title="Opacity"
            onChange={e => void api.setOverlay({ opacity: Number(e.target.value) })}
            className="w-20 [app-region:no-drag]"
          />
          <button
            onClick={() => void api.toggleOverlayLock()}
            title={`Lock (${state.hotkeys.lockOverlay})`}
            className="text-1 px-1.5 py-0.5 [app-region:no-drag]"
          >
            Lock
          </button>
        </div>
      )}
      {state.status !== 'ok' || !s ? (
        <div className="p-3 text-[var(--ov-label)]">{state.message ?? 'Waiting for a save…'}</div>
      ) : (
        <>
          {o.sections.area && (
            <div className="flex items-center gap-2 px-3 pt-1.5 text-1 text-[var(--ov-muted)] [text-shadow:0_1px_2px_var(--ov-shadow)]">
              <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap">{s.area ?? 'Unknown area'}</span>
              {live.enabled && live.status !== 'off' && live.status !== 'unavailable' && (
                <span
                  className={cx('text-0', live.using ? 'text-[var(--ov-live)]' : 'text-[var(--ov-dim)]')}
                  title={live.using ? 'Live from the game' : (live.detail ?? 'Using saves')}
                >
                  {live.using ? '● live' : '○ saves'}
                </span>
              )}
            </div>
          )}
          {o.sections.counters && (
            <>
              <div className="flex gap-4 items-baseline px-3 pt-2 pb-1 text-4 font-bold [text-shadow:0_1px_3px_var(--ov-shadow)]">
                <span className={cx('rounded px-1', bumped.has('hearts') && 'ov-bump')}>
                  <b style={{ color: 'var(--color-cat-heart_containers)' }}>♥</b> {s.hearts ?? '?'}
                  {s.heartPiecesHeld ? <small className="text-2 text-[var(--ov-label)]"> +{s.heartPiecesHeld}/4</small> : null}
                </span>
                <span className={cx('rounded px-1', bumped.has('tokens') && 'ov-bump')}>
                  <b style={{ color: 'var(--color-cat-gold_skulltulas)' }}>✦</b> {s.tokens ?? '?'}
                </span>
                <span className={cx('ml-auto rounded px-1', bumped.has('pct') && 'ov-bump')}>
                  {s.percent.toFixed(1)}%
                </span>
              </div>
              {s.claimable.length > 0 && (
                <div className="px-3 pb-1 text-warn text-2 font-semibold">
                  Claim: {s.claimable.map(c => c.reward).join(', ')}
                </div>
              )}
              {state.identify.length > 0 && (
                <div className="px-3 pb-1 text-warn text-2 font-semibold">
                  ? {state.identify.length} to identify: open the tracker
                </div>
              )}
            </>
          )}
          {o.sections.list && (
            o.mode === 'counters' ? <Counters cats={state.categories} prefs={prefs} maxRows={o.maxRows} /> : o.mode === 'available' ? <Available state={state} hiddenCats={hiddenCategoryIds(prefs, state.categories)} maxRows={o.maxRows} order={prefs?.availableOrder ?? 'nearest'} /> : <Remaining state={state} hiddenCats={hiddenCategoryIds(prefs, state.categories)} maxRows={o.maxRows} order={prefs?.availableOrder ?? 'nearest'} />
          )}
        </>
      )}
      {state.toasts.slice(-2).map(t => (
        <div
          key={t.id}
          className="mx-2.5 my-1 mb-2 px-2.5 py-1.5 bg-[var(--ov-toast-bg)] border border-[var(--ov-toast-border)] rounded-md font-semibold text-3 animate-[ov-toast-in_0.25s_ease-out]"
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

/** Keys whose value went up recently (cleared after `ms`). Ignores the first render. */
function useBumps(values: Record<string, number>, ms = 4000): Set<string> {
  const prev = useRef<Record<string, number> | null>(null);
  const [bumped, setBumped] = useState<Set<string>>(new Set());
  const sig = JSON.stringify(values);
  useEffect(() => {
    const before = prev.current;
    prev.current = values;
    if (!before) return;
    const up = Object.keys(values).filter(k => before[k] !== undefined && values[k] > before[k]);
    if (!up.length) return;
    setBumped(b => new Set([...b, ...up]));
    // Each change clears only its own keys; no cleanup, so a quick second change
    // doesn't leave the first one pulsing.
    setTimeout(() => setBumped(b => new Set([...b].filter(k => !up.includes(k)))), ms);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return bumped;
}

/** Categories hidden on the overlay: a category is hidden when the card built from it is in
 *  the overlay hidden list (which follows the main window while overlayHidden is null). */
function hiddenCategoryIds(prefs: UiPrefs | null, cats: TrackedCategory[]): Set<string> {
  if (!prefs) return new Set();
  const hiddenCards = hiddenListFor(prefs, 'overlay');
  const toCard = new Map<string, string>();
  for (const c of buildCards(cats)) for (const s of c.sources) if (!toCard.has(s)) toCard.set(s, c.id);
  const out = new Set<string>();
  for (const [cat, card] of toCard) if (hiddenCards.includes(card)) out.add(cat);
  return out;
}

function Counters({ cats, prefs, maxRows }: { cats: TrackedCategory[]; prefs: UiPrefs | null; maxRows: number }) {
  // Same merged cards as the main window (Hearts, Items, Equipment, Bosses...), minus the
  // cards hidden on the overlay.
  const cards = buildCards(cats).filter(c => c.part === 'A' && (!prefs || categoryVisible(prefs, c, 'overlay')));
  const shown = cards.slice(0, maxRows);
  const more = cards.length - shown.length;
  const bumped = useBumps(Object.fromEntries(cards.map(c => [c.id, c.done])));
  return (
    <div className="overflow-y-auto px-3 pt-1 pb-2.5 flex-1">
      {shown.map(c => (
        <div
          key={c.id}
          className={cx(
            'flex gap-2 items-center py-0.5 [text-shadow:0_1px_2px_var(--ov-shadow)]',
            c.total && c.done === c.total ? 'opacity-50' : false,
            bumped.has(c.id) ? 'ov-row-bump' : false
          )}
        >
          <span className="w-2 h-2 rounded-full" style={{ background: categoryColor(c.colorCat) }} />
          <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap">{c.label}</span>
          <span className="tabular-nums font-bold">
            {c.kind === 'counter' && c.value === null ? `?/${c.total}` : formatCount(c)}
          </span>
        </div>
      ))}
      {more > 0 && <div className="pt-1 pb-0.5 text-[var(--ov-muted)] text-2">+{more} more</div>}
    </div>
  );
}

function Available({ state, hiddenCats, maxRows, order }: { state: AppState; hiddenCats: Set<string>; maxRows: number; order: ListOrder }) {
  const filtered = state.available.filter(a => !hiddenCats.has(a.categoryId));
  const available = dedupeSameAs(filtered, cat => !hiddenCats.has(cat));
  const areaUnknown = order === 'nearest' && !hasKnownDistances(available);
  const rows = sortRows(available, order === 'nearest' && !areaUnknown ? 'nearest' : 'area');
  const shown = rows.slice(0, maxRows);
  const more = rows.length - shown.length;
  let last = '';
  return (
    <div className="overflow-y-auto px-3 pt-1 pb-2.5 flex-1">
      {rows.length > 0 && areaUnknown && (
        <div className="text-muted text-1 mb-1.5">
          Current area unknown — shown by area.
        </div>
      )}
      {rows.length === 0 && (
        <div className="flex gap-2 items-center py-0.5 text-muted [text-shadow:0_1px_2px_var(--ov-shadow)]">
          Nothing to get right now
        </div>
      )}
      {shown.map(a => {
        const head = a.region !== last ? (last = a.region, (
          <div key={'h' + a.region} className="text-[var(--ov-muted)] text-2 mb-1">
            {a.here ? '▶ Here' : `${a.region}${a.distance !== undefined ? ' · ' + distanceLabel(a.distance) : ''}`}
          </div>
        )) : null;
        return [head, (
          <div key={a.id} className="grid grid-cols-[auto_1fr_auto] items-start gap-2 py-0.5 [text-shadow:0_1px_2px_var(--ov-shadow)]">
            <span className="mt-0.5 w-2 h-2 rounded-full shrink-0" style={{ background: categoryColor(a.categoryId) }} />
            <span className="text-1 leading-snug break-words">
              {a.categoryId === 'gold_skulltulas' ? `GS ${a.number}: ` : ''}
              {a.name.replace(/^[^:]+: /, '')}
            </span>
            <div className="flex gap-1 items-start shrink-0">
              {state.canBeAdult && a.ages.length === 1 && (
                <span className={cx(
                  'inline-block px-1.5 py-0.5 rounded text-0 uppercase tracking-wide font-medium',
                  a.ages[0] === 'child'
                    ? 'bg-[var(--age-child-bg)] text-[var(--age-child-text)]'
                    : 'bg-[var(--age-adult-bg)] text-[var(--age-adult-text)]'
                )}>
                  {a.ages[0][0].toUpperCase()}
                </span>
              )}
              {a.night && (
                <span className="inline-block px-1.5 py-0.5 rounded text-0 uppercase tracking-wide font-medium bg-[var(--age-night-bg)] text-[var(--age-night-text)]">
                  ☾
                </span>
              )}
            </div>
          </div>
        )];
      })}
      {more > 0 && <div className="pt-1 pb-0.5 text-[var(--ov-muted)] text-2">+{more} more</div>}
    </div>
  );
}

/** Why a row can't be got yet, in a couple of words (from its logic status). */
export function laterReason(logic: { ages: string[]; missing: string[] } | undefined): string | undefined {
  if (!logic || logic.ages.length) return undefined;
  const m = logic.missing;
  if (m.some(x => x.startsWith('Master Sword'))) return 'adult';
  const item = m.find(x => !x.startsWith('reach ') && x !== 'adult' && x !== 'child');
  if (item) return `needs ${item.replace(/([a-z])([A-Z])/g, '$1 $2')}`;
  if (m.includes('adult')) return 'adult';
  if (m.includes('child')) return 'child';
  return m.length ? "can't reach yet" : undefined;
}

function Remaining({ state, hiddenCats, maxRows, order }: { state: AppState; hiddenCats: Set<string>; maxRows: number; order: ListOrder }) {
  const regions = new Set(state.areaRegions);
  const itemsHere = state.categories
    .filter(c => !hiddenCats.has(c.id))
    .flatMap(c => c.items.filter(i => {
      if (i.stageOf) return false; // skip turn-ins; they're merged into pickups
      if (!i.chapter || !regions.has(i.chapter)) return false;
      // For pickups: show if not done, or if done but turn-in isn't done
      if (!i.done) return true;
      const turnIn = c.items.find(t => t.stageOf === i.id);
      return turnIn && !turnIn.done && turnIn.chapter && regions.has(turnIn.chapter);
    }));
  const deduped = dedupeSameAs(itemsHere, cat => !hiddenCats.has(cat));
  const rows = state.categories
    .filter(c => !hiddenCats.has(c.id))
    .flatMap(c => deduped.filter(i => i.id.startsWith(c.id + '.')).map(i => ({ c, i, later: laterReason(i.logic) })))
    // Counter spots (bean planting) only as reminders once they're reachable.
    .concat(reachableSpotsHere(state.categories, regions).map(r => ({ ...r, later: undefined })))
    // Every row is in the current area (distance 0), so the list order keeps them as-is.
    .map(r => ({ ...r, distance: 0 }))
    // What you can get now first, then the rest.
    .sort((a, b) => Number(!!a.later) - Number(!!b.later));
  const ordered = sortRows(rows, order);
  const later = rows.filter(r => r.later).length;
  const now = rows.length - later;
  const shown = ordered.slice(0, maxRows);
  const more = ordered.length - shown.length;
  return (
    <div className="overflow-y-auto px-3 pt-1 pb-2.5 flex-1">
      <div className="text-[var(--ov-muted)] text-2 mb-1">
        {!regions.size ? 'No checklist entries for this area' : rows.length ? (later ? `${now} to get · ${later} later` : `${rows.length} left here`) : ''}
      </div>
      {rows.length === 0 && regions.size > 0 && (
        <div className="flex gap-2 items-center py-0.5 text-muted [text-shadow:0_1px_2px_var(--ov-shadow)]">
          Nothing left here 🎉
        </div>
      )}
      {shown.map(({ c, i, later }) => (
        <div
          key={i.id}
          className={cx(
            'grid grid-cols-[auto_1fr_auto] items-start gap-2 py-0.5 [text-shadow:0_1px_2px_var(--ov-shadow)]',
            later && 'opacity-55'
          )}
        >
          <span className="mt-0.5 w-2 h-2 rounded-full shrink-0" style={{ background: categoryColor(c.id) }} />
          <span className="text-1 leading-snug break-words">
            {c.id === 'gold_skulltulas' ? `GS ${i.number}: ` : ''}
            {i.name.replace(/^[^:]+: /, '')}
          </span>
          {later ? (
            <span className="text-0 text-[var(--ov-label)] whitespace-nowrap max-w-[50%] overflow-hidden text-ellipsis shrink-0" title={later}>
              {later}
            </span>
          ) : i.logic?.night ? (
            <span className="inline-block px-1.5 py-0.5 rounded text-0 uppercase tracking-wide font-medium bg-[var(--age-night-bg)] text-[var(--age-night-text)] shrink-0">
              ☾
            </span>
          ) : null}
        </div>
      ))}
      {more > 0 && <div className="pt-1 pb-0.5 text-[var(--ov-muted)] text-2">+{more} more</div>}
    </div>
  );
}
