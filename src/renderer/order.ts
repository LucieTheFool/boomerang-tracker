// Ordering of the "Can get now" rail and the overlay list. Pure: no I/O, no React.
import { cleanListOrder, type ListOrder } from '../shared/types';

export { cleanListOrder, type ListOrder };

/**
 * The rows in the chosen order.
 * 'nearest': by distance (hops from the current area; 0 = here), then today's order;
 *            an unknown distance (undefined) sorts last, keeping its relative order.
 * 'area': today's order — the rows already come grouped by area, current area first.
 */
export function sortRows<T extends { distance?: number }>(rows: readonly T[], order: ListOrder): T[] {
  if (order !== 'nearest') return [...rows];
  return rows
    .map((row, i) => ({ row, i, d: row.distance ?? Number.POSITIVE_INFINITY }))
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .map(x => x.row);
}

/** The group header's distance label: 'Here', '1 area away' or 'N areas away'; none when unknown. */
export function distanceLabel(distance: number | undefined): string {
  if (distance === undefined) return '';
  if (distance === 0) return 'Here';
  return distance === 1 ? '1 area away' : `${distance} areas away`;
}

/** Whether the rows carry any known distance at all (true while the current area is known and resolvable). */
export function hasKnownDistances(rows: readonly { distance?: number }[]): boolean {
  return rows.some(r => r.distance !== undefined);
}
