import { describe, it, expect } from 'vitest';
import { dedupeSameAs } from '../src/renderer/dedupe';
import type { TrackedItem } from '../src/shared/types';

const makeItem = (id: string, sameAs?: string): TrackedItem => ({
  id,
  number: 1,
  name: 'Test',
  iconId: 'test',
  state: 'no',
  manual: false,
  done: false,
  sameAs,
});

describe('dedupeSameAs', () => {
  it('keeps all rows when none have sameAs', () => {
    const rows = [makeItem('a.1'), makeItem('b.2'), makeItem('c.3')];
    const result = dedupeSameAs(rows, () => true);
    expect(result).toEqual(rows);
  });

  it('keeps row when sameAs partner is not in the list', () => {
    const rows = [makeItem('a.1', 'b.2'), makeItem('c.3')];
    const result = dedupeSameAs(rows, () => true);
    expect(result).toEqual(rows);
  });

  it('drops row when both it and its sameAs partner are present and partner category is visible', () => {
    const rows = [makeItem('items.dins_fire', 'great_fairies.gf1'), makeItem('great_fairies.gf1')];
    const result = dedupeSameAs(rows, cat => cat === 'great_fairies');
    expect(result).toEqual([makeItem('great_fairies.gf1')]);
  });

  it('keeps row when both are present but partner category is hidden', () => {
    const rows = [makeItem('items.dins_fire', 'great_fairies.gf1'), makeItem('great_fairies.gf1')];
    const result = dedupeSameAs(rows, cat => cat === 'items');
    expect(result).toEqual([makeItem('items.dins_fire', 'great_fairies.gf1')]);
  });

  it('handles multiple sameAs pairs independently', () => {
    const rows = [
      makeItem('items.a', 'great_fairies.a'),
      makeItem('great_fairies.a'),
      makeItem('items.b', 'capacity.b'),
      makeItem('capacity.b'),
      makeItem('items.c'),
    ];
    const result = dedupeSameAs(rows, cat => cat === 'great_fairies' || cat === 'capacity');
    expect(result).toEqual([makeItem('great_fairies.a'), makeItem('capacity.b'), makeItem('items.c')]);
  });

  it('preserves order of kept rows', () => {
    const rows = [
      makeItem('z.1'),
      makeItem('items.a', 'great_fairies.a'),
      makeItem('great_fairies.a'),
      makeItem('y.2'),
    ];
    const result = dedupeSameAs(rows, cat => cat === 'great_fairies');
    expect(result).toEqual([makeItem('z.1'), makeItem('great_fairies.a'), makeItem('y.2')]);
  });
});
