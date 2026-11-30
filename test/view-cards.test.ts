import { describe, expect, it } from 'vitest';
import { buildCards, tileMatchesConfidenceFilter, visibleCounts } from '../src/renderer/view';
import type { TrackedCategory, TrackedItem } from '../src/shared/types';

const item = (cat: string, n: number): TrackedItem => ({
  id: `${cat}.${n}`, number: n, name: `${cat} ${n}`, iconId: '', state: 'no', manual: false, done: false,
});
const cat = (id: string, n: number): TrackedCategory => ({
  id, label: id, part: 'A', kind: 'list', countsToward100: true,
  items: Array.from({ length: n }, (_, i) => item(id, i + 1)),
  done: 0, total: n,
});
const cats = () => [
  cat('heart_containers', 4), cat('heart_pieces', 36),
  cat('equipment', 8), cat('key_items', 2), cat('masks', 14), cat('stones_medallions', 8),
  cat('bosses', 9), cat('mini_bosses', 9), cat('songs', 13),
];
const byId = () => new Map(buildCards(cats()).map(c => [c.id, c]));

describe('card splits (view.ts buildCards)', () => {
  it('hearts and pieces of heart are separate cards', () => {
    const m = byId();
    expect(m.has('hearts')).toBe(true);
    expect(m.has('heart_pieces')).toBe(true);
    expect(m.get('hearts')!.sections).toHaveLength(1);
    expect(m.get('hearts')!.sections[0].style).toBe('major');
    expect(m.get('heart_pieces')!.sections).toHaveLength(1);
    expect(m.get('heart_pieces')!.sections[0].style).toBe('numbered');
  });

  it('masks and stones & medallions are separate cards; key item stays with equipment', () => {
    const m = byId();
    expect(m.has('masks')).toBe(true);
    expect(m.has('stones_medallions')).toBe(true);
    expect(m.get('equipment')!.sections).toHaveLength(2); // equipment + key item only
  });

  it('mini-bosses are their own card', () => {
    const m = byId();
    expect(m.has('mini_bosses')).toBe(true);
    expect(m.get('bosses')!.sections).toHaveLength(1);
  });

  it('every checklist item is still displayed exactly once', () => {
    const cards = buildCards(cats());
    let items = 0;
    for (const c of cards) for (const s of c.sections) items += s.tiles.length;
    expect(items).toBe(4 + 36 + 8 + 2 + 14 + 8 + 9 + 9 + 13);
  });
});

describe('merged achievements card', () => {
  const medalCat = (id: string, value: number | null, max: number, unit: string, tiers: Array<{ name: string; threshold: number }>, confidence: 'confirmed' | 'likely' | 'unknown'): TrackedCategory => ({
    id: `my_play_data_${id}`,
    label: id,
    part: 'D',
    kind: 'counter',
    countsToward100: false,
    items: [],
    done: 0,
    total: max,
    value,
    max,
    unit,
    tiers,
    counterConfidence: confidence,
    currentTier: value !== null && tiers.length > 0 ? tiers.filter(t => value >= t.threshold).pop()?.name ?? null : null,
  });

  it('merges all my_play_data_* categories into one achievements card', () => {
    const medals = [
      medalCat('citizen_of_hyrule', 72000, 216000, 'seconds', [{ name: 'bronze', threshold: 36000 }, { name: 'silver', threshold: 72000 }], 'confirmed'),
      medalCat('monsters_bane', 500, 1000, 'enemies', [{ name: 'bronze', threshold: 100 }, { name: 'gold', threshold: 500 }], 'confirmed'),
      medalCat('wealthy_one', null, 3000, 'rupees', [{ name: 'bronze', threshold: 500 }], 'unknown'),
    ];
    const cards = buildCards([...cats(), ...medals]);
    const achievements = cards.find(c => c.id === 'achievements');
    expect(achievements).toBeDefined();
    expect(achievements!.part).toBe('D');
    expect(achievements!.sections).toHaveLength(1);
    expect(achievements!.sections[0].tiles).toHaveLength(3);
    expect(achievements!.sections[0].tiles.every(t => t.kind === 'medal')).toBe(true);
  });

  it('computes tier from value and thresholds', () => {
    const medals = [
      medalCat('test_bronze', 100, 1000, 'points', [{ name: 'bronze', threshold: 100 }, { name: 'silver', threshold: 500 }], 'confirmed'),
      medalCat('test_silver', 500, 1000, 'points', [{ name: 'bronze', threshold: 100 }, { name: 'silver', threshold: 500 }], 'confirmed'),
      medalCat('test_none', 50, 1000, 'points', [{ name: 'bronze', threshold: 100 }], 'confirmed'),
      medalCat('test_null', null, 1000, 'points', [{ name: 'bronze', threshold: 100 }], 'unknown'),
    ];
    const cards = buildCards([...cats(), ...medals]);
    const achievements = cards.find(c => c.id === 'achievements')!;
    const tiles = achievements.sections[0].tiles.filter(t => t.kind === 'medal');
    expect(tiles[0].currentTier).toBe('bronze');
    expect(tiles[1].currentTier).toBe('silver');
    expect(tiles[2].currentTier).toBe(null);
    expect(tiles[3].currentTier).toBe(null);
  });

  it('handles Complete threshold as max value', () => {
    const medals = [
      medalCat('test_complete', 100, 100, 'tokens', [{ name: 'bronze', threshold: 20 }, { name: 'master', threshold: 100 }], 'confirmed'),
      medalCat('test_incomplete', 99, 100, 'tokens', [{ name: 'bronze', threshold: 20 }, { name: 'master', threshold: 100 }], 'confirmed'),
    ];
    const cards = buildCards([...cats(), ...medals]);
    const achievements = cards.find(c => c.id === 'achievements')!;
    const tiles = achievements.sections[0].tiles.filter(t => t.kind === 'medal');
    expect(tiles[0].currentTier).toBe('master');
    expect(tiles[1].currentTier).toBe('bronze');
  });

  it('merged card is visible when at least one source category exists', () => {
    const medals = [medalCat('test', 100, 1000, 'points', [], 'confirmed')];
    const cards = buildCards([...cats(), ...medals]);
    expect(cards.some(c => c.id === 'achievements')).toBe(true);
  });

  it('header counts medals at Bronze or better (not none/null)', () => {
    const medals = [
      medalCat('test_bronze', 100, 1000, 'points', [{ name: 'bronze', threshold: 100 }, { name: 'silver', threshold: 500 }], 'confirmed'),
      medalCat('test_silver', 500, 1000, 'points', [{ name: 'bronze', threshold: 100 }, { name: 'silver', threshold: 500 }], 'confirmed'),
      medalCat('test_none', 50, 1000, 'points', [{ name: 'bronze', threshold: 100 }], 'confirmed'),
      medalCat('test_null', null, 1000, 'points', [{ name: 'bronze', threshold: 100 }], 'unknown'),
    ];
    const cards = buildCards([...cats(), ...medals]);
    const achievements = cards.find(c => c.id === 'achievements')!;
    expect(achievements.done).toBe(2); // bronze + silver
    expect(achievements.total).toBe(4); // all medals
  });

  it('propagates confidence to tiles for unconfirmed marker', () => {
    const medals = [
      medalCat('confirmed_medal', 100, 1000, 'points', [{ name: 'bronze', threshold: 100 }], 'confirmed'),
      medalCat('likely_medal', 200, 1000, 'points', [{ name: 'bronze', threshold: 100 }], 'likely'),
      medalCat('unknown_medal', null, 1000, 'points', [{ name: 'bronze', threshold: 100 }], 'unknown'),
    ];
    const cards = buildCards([...cats(), ...medals]);
    const achievements = cards.find(c => c.id === 'achievements')!;
    const tiles = achievements.sections[0].tiles.filter(t => t.kind === 'medal');
    expect(tiles[0].confidence).toBe('confirmed');
    expect(tiles[1].confidence).toBe('likely');
    expect(tiles[2].confidence).toBe('unknown');
  });
});

describe('confidence filtering', () => {
  it('tileMatchesConfidenceFilter: medal tiles filter by confidence when showUnconfirmed is false', () => {
    const confirmedMedal = { kind: 'medal' as const, key: 'test1', categoryId: 'achievements', label: 'Test 1', value: 100, max: 1000, unit: 'points', displayUnit: undefined, tiers: [], currentTier: null, confidence: 'confirmed' };
    const likelyMedal = { ...confirmedMedal, key: 'test2', confidence: 'likely' };
    const unknownMedal = { ...confirmedMedal, key: 'test3', confidence: 'unknown' };

    expect(tileMatchesConfidenceFilter(confirmedMedal, false)).toBe(true);
    expect(tileMatchesConfidenceFilter(likelyMedal, false)).toBe(false);
    expect(tileMatchesConfidenceFilter(unknownMedal, false)).toBe(false);

    expect(tileMatchesConfidenceFilter(confirmedMedal, true)).toBe(true);
    expect(tileMatchesConfidenceFilter(likelyMedal, true)).toBe(true);
    expect(tileMatchesConfidenceFilter(unknownMedal, true)).toBe(true);
  });

  it('tileMatchesConfidenceFilter: single tiles filter by item confidence', () => {
    const confirmedItem: TrackedItem = { id: 'test1', number: 1, name: 'Test 1', iconId: '', state: 'no', manual: false, done: false, confidence: 'confirmed' };
    const likelyItem: TrackedItem = { ...confirmedItem, id: 'test2', confidence: 'likely' };

    const confirmedTile = { kind: 'single' as const, key: 'test1', categoryId: 'hall_of_fallen_foes', item: confirmedItem };
    const likelyTile = { kind: 'single' as const, key: 'test2', categoryId: 'hall_of_fallen_foes', item: likelyItem };

    expect(tileMatchesConfidenceFilter(confirmedTile, false)).toBe(true);
    expect(tileMatchesConfidenceFilter(likelyTile, false)).toBe(false);
    expect(tileMatchesConfidenceFilter(confirmedTile, true)).toBe(true);
    expect(tileMatchesConfidenceFilter(likelyTile, true)).toBe(true);
  });

  it('visibleCounts: returns full counts for non-Part-D cards', () => {
    const card = { id: 'hearts', label: 'Hearts', colorCat: 'heart_containers', part: 'A' as const, kind: 'list' as const, sections: [], done: 3, total: 4, sources: ['heart_containers'] };
    expect(visibleCounts(card, false)).toEqual({ done: 3, total: 4 });
    expect(visibleCounts(card, true)).toEqual({ done: 3, total: 4 });
  });

  it('visibleCounts: returns full counts for Part D when showUnconfirmed is true', () => {
    const confirmedMedal = { kind: 'medal' as const, key: 'test1', categoryId: 'achievements', label: 'Test 1', value: 100, max: 1000, unit: 'points', displayUnit: undefined, tiers: [], currentTier: null, confidence: 'confirmed' };
    const unknownMedal = { ...confirmedMedal, key: 'test2', confidence: 'unknown' };
    const card = {
      id: 'achievements', label: 'Achievements', colorCat: 'achievements', part: 'D' as const, kind: 'list' as const,
      sections: [{ tiles: [confirmedMedal, unknownMedal] }], done: 0, total: 0, sources: [],
    };
    expect(visibleCounts(card, true)).toEqual({ done: 0, total: 0 });
  });

  it('visibleCounts: filters Part D counts when showUnconfirmed is false', () => {
    const confirmedItem: TrackedItem = { id: 'test1', number: 1, name: 'Test 1', iconId: '', state: 'yes', manual: false, done: true, confidence: 'confirmed' };
    const likelyItem: TrackedItem = { ...confirmedItem, id: 'test2', number: 2, state: 'no', done: false, confidence: 'likely' };
    const card = {
      id: 'hall_of_fallen_foes', label: 'Hall', colorCat: 'hall_of_fallen_foes', part: 'D' as const, kind: 'list' as const,
      sections: [{ tiles: [
        { kind: 'single' as const, key: 'test1', categoryId: 'hall_of_fallen_foes', item: confirmedItem },
        { kind: 'single' as const, key: 'test2', categoryId: 'hall_of_fallen_foes', item: likelyItem },
      ]}],
      done: 1, total: 2, sources: ['hall_of_fallen_foes'],
    };
    expect(visibleCounts(card, false)).toEqual({ done: 1, total: 1 });
    expect(visibleCounts(card, true)).toEqual({ done: 1, total: 2 });
  });
});
