import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FLOW_GAP, columnCount, placeColumns } from './flow';
import { TooltipProvider } from './ui/tooltip';

export interface FlowItem { key: string; node: ReactNode }

/**
 * Balanced card flow (docs/ui-tailwind-plan.md, phase 3). Replaces Masonry,
 * which filled a column until the visible bottom and then jumped — the
 * columns never balanced. Here: as many columns as fit (min 20rem), and every
 * card goes, in checklist order, into the currently shortest column by
 * measured height. A card the caller marks wide (Gold Skulltulas) spans two
 * columns when there are three or more.
 */
export function CardFlow({ items, isWide }: { items: FlowItem[]; isWide: (key: string) => boolean }) {
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [settled, setSettled] = useState(false);
  const observers = useRef(new Map<string, ResizeObserver>());
  const root = useRef<HTMLDivElement>(null);

  // Column count follows the scroll container's CONTENT width (padding
  // excluded, so the last column never overflows into a horizontal scroll).
  useLayoutEffect(() => {
    const host = document.querySelector<HTMLElement>('.grid-wrap'); // the shell's card scroll area
    if (!host) return;
    const update = () => {
      const cs = getComputedStyle(host);
      setWidth(host.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    };
    const ro = new ResizeObserver(update);
    ro.observe(host);
    update();
    return () => ro.disconnect();
  }, []);

  // Synchronous first measurement: layout effects run after commit, so the
  // cards already have their real heights — no waiting for a ResizeObserver
  // frame, which is throttled while the window is occluded (the layout would
  // otherwise stay on estimates, i.e. overlapping cards, until refocus).
  // The observers below still handle size changes after mount.
  useLayoutEffect(() => {
    if (width <= 0 || !root.current) return;
    const map: Record<string, number> = {};
    for (const el of root.current.querySelectorAll<HTMLElement>('.cardflow-cell')) {
      const key = el.dataset.key;
      if (key) map[key] = Math.round(el.getBoundingClientRect().height);
    }
    setHeights(prev => {
      let changed = false;
      const next = { ...prev };
      for (const [k, v] of Object.entries(map)) {
        if (Math.abs(v - (prev[k] ?? -1)) > 1) { next[k] = v; changed = true; }
      }
      return changed ? next : prev;
    });
  }, [items, width]);

  // Card heights feed placeColumns; a >1 px change re-runs the layout.
  const observeCell = (el: HTMLDivElement | null, key: string) => {
    const prev = observers.current.get(key);
    prev?.disconnect();
    if (!el) {
      observers.current.delete(key);
      return;
    }
    let ro = observers.current.get(key);
    if (!ro) {
      ro = new ResizeObserver(() => {
        const h = Math.round(el.getBoundingClientRect().height);
        setHeights(m => (m[key] === undefined || Math.abs(m[key] - h) > 1 ? { ...m, [key]: h } : m));
      });
      observers.current.set(key, ro);
    }
    ro.observe(el);
  };

  useEffect(() => () => { observers.current.forEach(r => r.disconnect()); observers.current.clear(); }, []);

  // Stop the entrance animation once the measured layout is stable.
  useLayoutEffect(() => {
    if (width === 0) return;
    const t = window.setTimeout(() => setSettled(true), 320);
    return () => window.clearTimeout(t);
  }, [width]);

  const cols = columnCount(width);
  const layout = placeColumns(items.map(it => ({ key: it.key, wide: isWide(it.key) && cols >= 3 })), heights, cols);
  const colW = width > 0 ? (width - (cols - 1) * FLOW_GAP) / cols : 0;
  const byKey = new Map(layout.cards.map(c => [c.key, c]));

  return (
    <TooltipProvider>
      <div ref={root} className={`cardflow${settled ? ' settled' : ''}`} style={{ height: layout.total }}>
        {items.map(it => {
          const c = byKey.get(it.key)!;
          const w = c.span > 1 ? colW * 2 + FLOW_GAP : colW;
          return (
            <div key={it.key} className="cardflow-cell" data-key={it.key} ref={el => observeCell(el, it.key)}
              style={{ top: c.y, left: c.col * (colW + FLOW_GAP), width: w }}>
              {it.node}
            </div>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
