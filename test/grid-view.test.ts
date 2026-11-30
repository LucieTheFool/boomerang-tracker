// Tests for grid filtering and grouping logic.
import { describe, it, expect } from 'vitest';
import type { Card, TileModel } from '../src/renderer/view.js';
import type { AvailableEntry } from '../src/shared/types.js';
import { filterCanGetNowCards, groupByLocation, getCurrentArea } from '../src/renderer/grid-view.js';

// Test helpers
const tile = (kind: 'single' | 'stack' | 'quest' | 'medal', id: string, categoryId: string, region?: string, done = false): TileModel => {
  if (kind === 'single') {
    return {
      kind: 'single',
      key: id,
      categoryId,
      item: { id, number: 1, name: id, iconId: '', state: 'yes', manual: false, done, region },
    } as TileModel;
  } else if (kind === 'quest') {
    return {
      kind: 'quest',
      key: id,
      categoryId,
      pickup: { id: `${id}.pickup`, number: 1, name: `${id} pickup`, iconId: '', state: 'yes', manual: false, done, region },
      turnIn: { id: `${id}.turnin`, number: 2, name: `${id} turnin`, iconId: '', state: 'no', manual: false, done: false, region },
    } as TileModel;
  } else if (kind === 'stack') {
    return {
      kind: 'stack',
      key: id,
      categoryId,
      label: id,
      iconName: id,
      members: [
        { categoryLabel: 'Items', item: { id: `${id}.1`, number: 1, name: `${id} 1`, iconId: '', state: 'yes', manual: false, done, region } },
        { categoryLabel: 'Items', item: { id: `${id}.2`, number: 2, name: `${id} 2`, iconId: '', state: 'no', manual: false, done: false, region } },
      ],
    } as TileModel;
  } else {
    return {
      kind: 'medal',
      key: id,
      categoryId,
      label: id,
      value: 10,
      max: 100,
      tiers: [],
      currentTier: null,
    };
  }
};

const card = (id: string, colorCat: string, part: 'A' | 'B' | 'C' | 'D', tiles: TileModel[]): Card => ({
  id,
  label: id,
  colorCat,
  part,
  kind: 'list',
  sections: [{ tiles }],
  done: tiles.filter(t => t.kind === 'single' && t.item.done).length,
  total: tiles.length,
  sources: [id],
});

const availEntry = (id: string, categoryId: string, region: string, here = false): AvailableEntry => ({
  id,
  categoryId,
  categoryLabel: categoryId,
  number: 1,
  name: id,
  region,
  ages: ['child', 'adult'],
  here,
});

describe('getCurrentArea', () => {
  it('returns the region of the first "here" entry', () => {
    const available = [
      availEntry('a', 'hearts', 'Kokiri Forest', true),
      availEntry('b', 'hearts', 'Lake Hylia', false),
    ];
    expect(getCurrentArea(available)).toBe('Kokiri Forest');
  });

  it('returns undefined when no entry is "here"', () => {
    const available = [availEntry('a', 'hearts', 'Lake Hylia', false)];
    expect(getCurrentArea(available)).toBeUndefined();
  });

  it('returns undefined for an empty list', () => {
    expect(getCurrentArea([])).toBeUndefined();
  });
});

describe('filterCanGetNowCards', () => {
  it('filters to show only available tiles', () => {
    const cards: Card[] = [
      card('hearts', 'hearts', 'A', [
        tile('single', 'heart_pieces.1', 'hearts', 'Kokiri Forest'),
        tile('single', 'heart_pieces.2', 'hearts', 'Lake Hylia'),
      ]),
    ];
    const available = [availEntry('heart_pieces.1', 'hearts', 'Kokiri Forest')];
    const categoryVisible = () => true;

    const result = filterCanGetNowCards(cards, available, categoryVisible);

    expect(result).toHaveLength(1);
    expect(result[0].sections[0].tiles).toHaveLength(1);
    expect(result[0].sections[0].tiles[0].key).toBe('heart_pieces.1');
  });

  it('shows quest tiles if the pickup is available', () => {
    const cards: Card[] = [
      card('masks', 'masks', 'A', [
        tile('quest', 'masks.1', 'masks', 'Market'),
      ]),
    ];
    const available = [availEntry('masks.1.pickup', 'masks', 'Market')];
    const categoryVisible = () => true;

    const result = filterCanGetNowCards(cards, available, categoryVisible);

    expect(result).toHaveLength(1);
    expect(result[0].sections[0].tiles).toHaveLength(1);
    expect(result[0].sections[0].tiles[0].kind).toBe('quest');
  });

  it('shows stack tiles if any member is available', () => {
    const cards: Card[] = [
      card('items', 'items', 'A', [
        tile('stack', 'bombs', 'items', 'Kokiri Forest'),
      ]),
    ];
    const available = [availEntry('bombs.1', 'items', 'Kokiri Forest')];
    const categoryVisible = () => true;

    const result = filterCanGetNowCards(cards, available, categoryVisible);

    expect(result).toHaveLength(1);
    expect(result[0].sections[0].tiles).toHaveLength(1);
    expect(result[0].sections[0].tiles[0].kind).toBe('stack');
  });

  it('filters out medal tiles', () => {
    const cards: Card[] = [
      card('achievements', 'achievements', 'D', [
        tile('medal', 'steps', 'achievements'),
      ]),
    ];
    const available = [availEntry('steps', 'achievements', 'Anywhere')];
    const categoryVisible = () => true;

    const result = filterCanGetNowCards(cards, available, categoryVisible);

    expect(result).toHaveLength(0);
  });

  it('removes cards with no available tiles', () => {
    const cards: Card[] = [
      card('hearts', 'hearts', 'A', [
        tile('single', 'heart_pieces.1', 'hearts', 'Kokiri Forest'),
      ]),
      card('songs', 'songs', 'A', [
        tile('single', 'songs.1', 'songs', 'Lake Hylia'),
      ]),
    ];
    const available = [availEntry('heart_pieces.1', 'hearts', 'Kokiri Forest')];
    const categoryVisible = () => true;

    const result = filterCanGetNowCards(cards, available, categoryVisible);

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('hearts');
  });

  it('applies sameAs deduplication', () => {
    const cards: Card[] = [
      card('hearts', 'hearts', 'A', [
        tile('single', 'heart_pieces.1', 'hearts', 'Kokiri Forest'),
      ]),
      card('songs', 'songs', 'A', [
        tile('single', 'songs.1', 'songs', 'Lake Hylia'),
      ]),
    ];
    const available: AvailableEntry[] = [
      { ...availEntry('heart_pieces.1', 'hearts', 'Kokiri Forest'), sameAs: 'songs.1' },
      availEntry('songs.1', 'songs', 'Lake Hylia'),
    ];
    const categoryVisible = (cat: string) => cat !== 'hearts'; // hearts hidden

    const result = filterCanGetNowCards(cards, available, categoryVisible);

    // hearts.1 should be shown because songs is visible (the sameAs partner)
    // But the filter respects category visibility - hearts is hidden, so its tiles won't show
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('songs');
  });

  it('returns an empty array when nothing is available', () => {
    const cards: Card[] = [
      card('hearts', 'hearts', 'A', [tile('single', 'heart_pieces.1', 'hearts', 'Kokiri Forest')]),
    ];
    const available: AvailableEntry[] = [];
    const categoryVisible = () => true;

    const result = filterCanGetNowCards(cards, available, categoryVisible);

    expect(result).toEqual([]);
  });
});

describe('groupByLocation', () => {
  it('groups tiles by area', () => {
    const cards: Card[] = [
      card('hearts', 'hearts', 'A', [
        tile('single', 'heart_pieces.1', 'hearts', 'Kokiri Forest'),
        tile('single', 'heart_pieces.2', 'hearts', 'Lake Hylia'),
      ]),
      card('songs', 'songs', 'A', [
        tile('single', 'songs.1', 'songs', 'Kokiri Forest'),
      ]),
    ];

    const result = groupByLocation(cards, 'area');

    expect(result).toHaveLength(2);
    expect(result.find(c => c.label === 'Kokiri Forest')?.sections[0].tiles).toHaveLength(2);
    expect(result.find(c => c.label === 'Lake Hylia')?.sections[0].tiles).toHaveLength(1);
  });

  it('puts tiles without an area in "Anywhere"', () => {
    const cards: Card[] = [
      card('items', 'items', 'A', [
        tile('single', 'items.1', 'items'),
      ]),
    ];

    const result = groupByLocation(cards, 'area');

    expect(result).toHaveLength(1);
    expect(result[0].label).toBe('Anywhere');
    expect(result[0].sections[0].tiles).toHaveLength(1);
  });

  it('excludes Part D (achievements) in location mode', () => {
    const cards: Card[] = [
      card('hearts', 'hearts', 'A', [tile('single', 'heart_pieces.1', 'hearts', 'Kokiri Forest')]),
      card('achievements', 'achievements', 'D', [tile('medal', 'steps', 'achievements')]),
    ];

    const result = groupByLocation(cards, 'area');

    expect(result).toHaveLength(1);
    expect(result[0].label).toBe('Kokiri Forest');
  });

  it('sorts current area first when order is "nearest"', () => {
    const cards: Card[] = [
      card('hearts', 'hearts', 'A', [
        tile('single', 'heart_pieces.1', 'hearts', 'Lake Hylia'),
        tile('single', 'heart_pieces.2', 'hearts', 'Kokiri Forest'),
      ]),
    ];

    const result = groupByLocation(cards, 'nearest', 'Kokiri Forest');

    expect(result[0].label).toBe('Kokiri Forest');
    expect(result[1].label).toBe('Lake Hylia');
  });

  it('puts "Anywhere" last', () => {
    const cards: Card[] = [
      card('items', 'items', 'A', [
        tile('single', 'items.1', 'items'),
        tile('single', 'items.2', 'items', 'Kokiri Forest'),
      ]),
    ];

    const result = groupByLocation(cards, 'area');

    expect(result).toHaveLength(2);
    expect(result[result.length - 1].label).toBe('Anywhere');
  });

  it('computes done/total counts correctly', () => {
    const cards: Card[] = [
      card('hearts', 'hearts', 'A', [
        tile('single', 'heart_pieces.1', 'hearts', 'Kokiri Forest', true),
        tile('single', 'heart_pieces.2', 'hearts', 'Kokiri Forest', false),
      ]),
    ];

    const result = groupByLocation(cards, 'area');

    expect(result).toHaveLength(1);
    expect(result[0].done).toBe(1);
    expect(result[0].total).toBe(2);
  });
});

describe('location from the logic region', () => {
  it('groups by the logic region the app actually fills in, falling back to the chapter', () => {
    const withLogic = { kind: 'single', key: 'a', categoryId: 'items', item: { id: 'a', number: 1, name: 'A', iconId: '', state: 'no', manual: false, done: false, logic: { ages: [], region: 'Kokiri Forest', needs: '', missing: [] } } } as unknown as TileModel;
    const withChapter = { kind: 'single', key: 'b', categoryId: 'items', item: { id: 'b', number: 2, name: 'B', iconId: '', state: 'no', manual: false, done: false, chapter: 'Lost Woods' } } as unknown as TileModel;
    const cards = [{ id: 'items', label: 'Items', colorCat: 'items', part: 'A', sections: [{ tiles: [withLogic, withChapter] }] }] as never;
    const labels = groupByLocation(cards, 'area').map(c => c.label);
    expect(labels).toContain('Kokiri Forest');
    expect(labels).toContain('Lost Woods');
    expect(labels).not.toContain('Anywhere');
  });
});

