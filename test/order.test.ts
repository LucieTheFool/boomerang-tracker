import { describe, it, expect } from 'vitest';
import { sortRows, distanceLabel, hasKnownDistances } from '../src/renderer/order';
import { cleanListOrder } from '../src/shared/types';
import { cleanUi } from '../src/main/settings';

const row = (id: string, distance?: number) => ({ id, distance });

describe('sortRows', () => {
  it('nearest: by distance, closest first', () => {
    const rows = [row('far', 3), row('here', 0), row('mid', 1), row('near', 2)];
    expect(sortRows(rows, 'nearest').map(r => r.id)).toEqual(['here', 'mid', 'near', 'far']);
  });

  it('nearest: equal distances keep today’s order', () => {
    const rows = [row('a', 1), row('b', 0), row('c', 1)];
    expect(sortRows(rows, 'nearest').map(r => r.id)).toEqual(['b', 'a', 'c']);
  });

  it('nearest: unknown distances sort last, keeping their own order', () => {
    const rows = [row('u1'), row('a', 2), row('u2'), row('b', 1), row('u3')];
    expect(sortRows(rows, 'nearest').map(r => r.id)).toEqual(['b', 'a', 'u1', 'u2', 'u3']);
  });

  it('area: keeps today’s order (the rows already come grouped by area)', () => {
    const rows = [row('a'), row('b', 1), row('c', 0)];
    expect(sortRows(rows, 'area').map(r => r.id)).toEqual(['a', 'b', 'c']);
  });

  it('returns a new array and never mutates the input', () => {
    const rows = [row('a', 3), row('b', 1)];
    const out = sortRows(rows, 'nearest');
    expect(out).not.toBe(rows);
    expect(rows.map(r => r.id)).toEqual(['a', 'b']);
  });

  it('handles empty rows', () => {
    expect(sortRows([], 'nearest')).toEqual([]);
    expect(sortRows([], 'area')).toEqual([]);
  });
});

describe('distanceLabel', () => {
  it('0 is Here, 1 is singular, the rest plural', () => {
    expect(distanceLabel(0)).toBe('Here');
    expect(distanceLabel(1)).toBe('1 area away');
    expect(distanceLabel(4)).toBe('4 areas away');
  });

  it('no label for an unknown distance', () => {
    expect(distanceLabel(undefined)).toBe('');
  });
});

describe('hasKnownDistances', () => {
  it('true when any row has a distance', () => {
    expect(hasKnownDistances([row('a'), row('b', 0)])).toBe(true);
    expect(hasKnownDistances([row('a'), row('b')])).toBe(false);
    expect(hasKnownDistances([])).toBe(false);
  });
});

describe('cleanListOrder', () => {
  it('keeps the two orders and defaults everything else', () => {
    expect(cleanListOrder('nearest')).toBe('nearest');
    expect(cleanListOrder('area')).toBe('area');
    for (const g of ['bogus', '', 'Nearest', 'neareast', 5, null, undefined, ['area']]) expect(cleanListOrder(g)).toBe('nearest');
  });
});

describe('cleanUi list order', () => {
  const base = { hideCollected: false, mainHidden: [], overlayHidden: null, sidebarHidden: [], collapsed: [] };

  it('keeps a valid order', () => {
    expect(cleanUi({ ...base, availableOrder: 'area' }).availableOrder).toBe('area');
    expect(cleanUi({ ...base, availableOrder: 'nearest' }).availableOrder).toBe('nearest');
  });

  it('drops an unrecognized order, and stays absent when never set', () => {
    expect(cleanUi({ ...base, availableOrder: 'bogus' }).availableOrder).toBeUndefined();
    expect(cleanUi({ ...base }).availableOrder).toBeUndefined();
  });
});
