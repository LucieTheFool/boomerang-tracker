import { describe, it, expect } from 'vitest';
import { columnCount, placeColumns, FLOW_GAP, FLOW_ESTIMATE } from '../src/renderer/flow';

describe('columnCount', () => {
  it('one column below the 20rem minimum, one more per full 20rem + gap', () => {
    expect(columnCount(319)).toBe(1);
    expect(columnCount(320)).toBe(1);
    expect(columnCount(650)).toBe(1); // 320 + 14 would be 668 — not there yet
    expect(columnCount(668)).toBe(2);
    expect(columnCount(1336)).toBe(4);
    expect(columnCount(0)).toBe(1);
  });
});

describe('placeColumns', () => {
  it('puts each card into the currently shortest column, in order', () => {
    const r = placeColumns(
      [{ key: 'a' }, { key: 'b' }, { key: 'c' }, { key: 'd' }],
      { a: 100, b: 200, c: 300, d: 100 },
      2,
    );
    // a→col0 (114), b→col1 (214), c→col0 (428), d→col1 (328)
    expect(r.cards.map(c => `${c.key}@${c.col}:y${c.y}:h${c.h}`)).toEqual([
      'a@0:y0:h100', 'b@1:y0:h200', 'c@0:y114:h300', 'd@1:y214:h100',
    ]);
    expect(r.columnHeights).toEqual([414, 314]);
    expect(r.total).toBe(414);
    // tallest minus shortest = 100 = exactly one (the smallest) card
    expect(Math.max(...r.columnHeights) - Math.min(...r.columnHeights)).toBe(100);
  });

  it('a wide card spans the shortest adjacent pair and starts below the taller of the two', () => {
    const r = placeColumns(
      [{ key: 'a' }, { key: 'w', wide: true }, { key: 'b' }, { key: 'c' }],
      { a: 100, w: 200, b: 100, c: 100 },
      3,
    );
    // a→col0 (114). w: pair (1,2) has the smaller sum → col1, y=max(0,0)=0.
    // b→col0 (228). c→col1 (228, ties go left).
    expect(r.cards).toEqual([
      { key: 'a', col: 0, span: 1, y: 0, h: 100 },
      { key: 'w', col: 1, span: 2, y: 0, h: 200 },
      { key: 'b', col: 0, span: 1, y: 114, h: 100 },
      { key: 'c', col: 1, span: 1, y: 214, h: 100 },
    ]);
    expect(r.columnHeights).toEqual([214, 314, 200]);
  });

  it('starts the wide card below the taller column when the pair is uneven', () => {
    const r = placeColumns(
      [{ key: 'a' }, { key: 'w', wide: true }],
      { a: 100, w: 200 },
      2,
    );
    // a→col0 (114); w is the only pair: y = max(114, 0) = 114.
    expect(r.cards[1]).toEqual({ key: 'w', col: 0, span: 2, y: 114, h: 200 });
    expect(r.columnHeights).toEqual([314, 314]);
  });

  it('keeps everything in one column at cols=1, wide or not', () => {
    const r = placeColumns(
      [{ key: 'a' }, { key: 'w', wide: true }, { key: 'b' }],
      { a: 100, w: 200, b: 100 },
      1,
    );
    expect(r.cards.map(c => `${c.key}@${c.col}:span${c.span}:y${c.y}`)).toEqual([
      'a@0:span1:y0', 'w@0:span1:y114', 'b@0:span1:y328',
    ]);
    expect(r.columnHeights).toEqual([428]);
  });

  it('uses the estimate for unmeasured cards', () => {
    const r = placeColumns([{ key: 'a' }, { key: 'b' }, { key: 'c' }], {}, 2);
    expect(r.cards.map(c => c.col)).toEqual([0, 1, 0]);
    expect(r.cards[0].h).toBe(FLOW_ESTIMATE);
    expect(r.columnHeights).toEqual([FLOW_ESTIMATE * 2 + FLOW_GAP, FLOW_ESTIMATE]);
  });

  it('keeps checklist order inside each column', () => {
    const items = Array.from({ length: 12 }, (_, i) => ({ key: `c${i}` }));
    const heights: Record<string, number> = {};
    for (let i = 0; i < 12; i++) heights[`c${i}`] = 80 + ((i * 37) % 240);
    const r = placeColumns(items, heights, 3);
    const seen: string[] = [];
    for (const c of r.cards) seen.push(c.key);
    // order in the flat list is the placement order = checklist order
    expect(seen).toEqual(items.map(i => i.key));
    // and each column is a subsequence of that order
    const cols: string[][] = [[], [], []];
    for (const c of r.cards) cols[c.col].push(c.key);
    for (const col of cols) {
      let last = -1;
      for (const k of col) {
        const idx = items.findIndex(i => i.key === k);
        expect(idx).toBeGreaterThan(last);
        last = idx;
      }
    }
  });

  it('keeps columns within two card-heights of each other on a realistic load', () => {
    // Seeded pseudo-random card heights (80–400 px), as real cards measure.
    let seed = 42;
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const n = 70;
    const items = Array.from({ length: n }, (_, i) => ({ key: `c${i}` }));
    const heights: Record<string, number> = {};
    let max = 0;
    for (let i = 0; i < n; i++) {
      heights[`c${i}`] = 80 + Math.round(rand() * 320);
      max = Math.max(max, heights[`c${i}`]);
    }
    for (const cols of [1, 2, 3, 4]) {
      const r = placeColumns(items, heights, cols);
      const spread = Math.max(...r.columnHeights) - Math.min(...r.columnHeights);
      // list-scheduling bound: within two tallest-card heights of level
      expect(spread).toBeLessThanOrEqual(2 * max);
      expect(r.cards).toHaveLength(n);
      expect(r.total).toBe(Math.max(...r.columnHeights));
    }
  });

  it('handles an empty list', () => {
    const r = placeColumns([], {}, 3);
    expect(r.cards).toEqual([]);
    expect(r.columnHeights).toEqual([0, 0, 0]);
    expect(r.total).toBe(0);
  });
});
