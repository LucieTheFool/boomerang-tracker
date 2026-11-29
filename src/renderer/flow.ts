// Balanced card flow placement (docs/ui-tailwind-plan.md, phase 3).
// Pure: heights in, columns out. CardFlow.tsx measures the DOM and feeds the
// results here; the placement itself is unit-tested in test/flow.test.ts.

export const FLOW_GAP = 14;
export const FLOW_MIN_COLUMN = 320; // 20rem
export const FLOW_ESTIMATE = 120; // card height before first measurement

/** As many columns as fit the width, one per ~20rem, at least one. */
export function columnCount(width: number, minColumn = FLOW_MIN_COLUMN, gap = FLOW_GAP): number {
  return Math.max(1, Math.floor((width + gap) / (minColumn + gap)));
}

export interface FlowItemInput {
  key: string;
  /** Spans the adjacent column pair (Gold Skulltulas when 3+ columns). */
  wide?: boolean;
}

export interface FlowCard {
  key: string;
  col: number;
  span: number;
  y: number;
  h: number;
}

export interface FlowLayout {
  cards: FlowCard[];
  cols: number;
  /** Content height of each column (no trailing gap); 0 for an empty column. */
  columnHeights: number[];
  /** Tallest column, i.e. the layout's total height. */
  total: number;
}

/**
 * Every item goes — in the given order, i.e. checklist order — into the
 * column that is currently shortest, by measured height (the estimate until
 * measured). A wide item takes the adjacent column pair with the smallest
 * combined height and starts below whichever of the two is taller. Ties go
 * to the left, so the result is deterministic.
 */
export function placeColumns(
  items: FlowItemInput[],
  heights: Record<string, number>,
  cols: number,
  gap = FLOW_GAP,
  estimate = FLOW_ESTIMATE,
): FlowLayout {
  const cH: number[] = new Array(cols).fill(0);
  const cards: FlowCard[] = [];
  for (const it of items) {
    const h = heights[it.key] ?? estimate;
    if (it.wide && cols >= 2) {
      let col = 0;
      let best = Infinity;
      for (let i = 0; i + 1 < cols; i++) {
        const s = cH[i] + cH[i + 1];
        if (s < best) { best = s; col = i; }
      }
      const y = Math.max(cH[col], cH[col + 1]);
      cH[col] = y + h + gap;
      cH[col + 1] = y + h + gap;
      cards.push({ key: it.key, col, span: 2, y, h });
    } else {
      let col = 0;
      for (let i = 1; i < cols; i++) if (cH[i] < cH[col]) col = i;
      const y = cH[col];
      cH[col] = y + h + gap;
      cards.push({ key: it.key, col, span: 1, y, h });
    }
  }
  const columnHeights = cH.map(v => (v === 0 ? 0 : v - gap));
  return { cards, cols, columnHeights, total: Math.max(0, ...columnHeights) };
}
