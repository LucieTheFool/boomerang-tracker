import { describe, it, expect } from 'vitest';
import type { TrackedCategory, TrackedItem } from '../src/shared/types';
import { buildCards, tileCollected, tileItems } from '../src/renderer/view';

describe('Quest tiles', () => {
  const mockCategory = (id: string, items: Partial<TrackedItem>[]): TrackedCategory => ({
    id,
    label: 'Test Category',
    part: 'B',
    countsToward100: true,
    kind: 'list',
    done: 0,
    total: items.length,
    items: items.map((partial, i) => ({
      id: `${id}.${i}`,
      number: i + 1,
      name: `Item ${i}`,
      iconId: 'test',
      state: 'unknown' as const,
      manual: false,
      done: false,
      ...partial,
    })),
  });

  it('pairs pickup and turn-in via stageOf', () => {
    const cat = mockCategory('test', [
      { id: 'test.pickup', name: 'Pickup', done: false },
      { id: 'test.turnin', name: 'Turn-in', done: false, stageOf: 'test.pickup' },
    ]);
    const cards = buildCards([cat]);
    const tiles = cards[0]?.sections[0]?.tiles ?? [];

    expect(tiles.length).toBe(1);
    expect(tiles[0]?.kind).toBe('quest');
    if (tiles[0]?.kind === 'quest') {
      expect(tiles[0].pickup.id).toBe('test.pickup');
      expect(tiles[0].turnIn.id).toBe('test.turnin');
    }
  });

  it('shows correct state for each combination', () => {
    const testCases = [
      { pickup: false, turnIn: false, expected: 'todo' },
      { pickup: true, turnIn: false, expected: 'partial' },
      { pickup: true, turnIn: true, expected: 'done' },
    ];

    for (const { pickup, turnIn, expected } of testCases) {
      const cat = mockCategory('test', [
        { id: 'test.pickup', name: 'Pickup', done: pickup },
        { id: 'test.turnin', name: 'Turn-in', done: turnIn, stageOf: 'test.pickup' },
      ]);
      const cards = buildCards([cat]);
      const tile = cards[0]?.sections[0]?.tiles[0];

      expect(tile?.kind).toBe('quest');
      if (tile?.kind === 'quest') {
        const items = tileItems(tile);
        const allDone = items.every(i => i.done);
        const someDone = items.some(i => i.done);
        const state = allDone ? 'done' : someDone ? 'partial' : 'todo';
        expect(state).toBe(expected);
      }
    }
  });

  it('hides quest tile only when turn-in is done', () => {
    const cat = mockCategory('test', [
      { id: 'test.pickup', name: 'Pickup', done: true },
      { id: 'test.turnin', name: 'Turn-in', done: false, stageOf: 'test.pickup' },
    ]);
    const cards = buildCards([cat]);
    const tile = cards[0]?.sections[0]?.tiles[0];

    expect(tile?.kind).toBe('quest');
    if (tile?.kind === 'quest') {
      expect(tileCollected(tile)).toBe(false); // pickup done but turn-in not done
    }

    // Now mark turn-in as done
    const cat2 = mockCategory('test', [
      { id: 'test.pickup', name: 'Pickup', done: true },
      { id: 'test.turnin', name: 'Turn-in', done: true, stageOf: 'test.pickup' },
    ]);
    const cards2 = buildCards([cat2]);
    const tile2 = cards2[0]?.sections[0]?.tiles[0];

    if (tile2?.kind === 'quest') {
      expect(tileCollected(tile2)).toBe(true); // both done
    }
  });

  it('counts both pickup and turn-in toward 100%', () => {
    const cat = mockCategory('test', [
      { id: 'test.pickup', name: 'Pickup', done: false },
      { id: 'test.turnin', name: 'Turn-in', done: false, stageOf: 'test.pickup' },
    ]);
    const cards = buildCards([cat]);

    expect(cards[0]?.total).toBe(2); // both count
    expect(cards[0]?.done).toBe(0);

    // Mark pickup done
    const cat2 = mockCategory('test', [
      { id: 'test.pickup', name: 'Pickup', done: true },
      { id: 'test.turnin', name: 'Turn-in', done: false, stageOf: 'test.pickup' },
    ]);
    const cards2 = buildCards([cat2]);

    expect(cards2[0]?.total).toBe(2);
    expect(cards2[0]?.done).toBe(1); // pickup done

    // Mark both done
    const cat3 = mockCategory('test', [
      { id: 'test.pickup', name: 'Pickup', done: true },
      { id: 'test.turnin', name: 'Turn-in', done: true, stageOf: 'test.pickup' },
    ]);
    const cards3 = buildCards([cat3]);

    expect(cards3[0]?.total).toBe(2);
    expect(cards3[0]?.done).toBe(2); // both done
  });

  it('validates stageOf points to a row in the same category', () => {
    const cat = mockCategory('test', [
      { id: 'test.pickup', name: 'Pickup', done: false },
      { id: 'test.turnin', name: 'Turn-in', done: false, stageOf: 'test.pickup' },
      { id: 'test.orphan', name: 'Orphan', done: false, stageOf: 'nonexistent.id' },
    ]);
    const cards = buildCards([cat]);
    const tiles = cards[0]?.sections[0]?.tiles ?? [];

    // Should have 1 quest tile (valid pair); orphan with invalid stageOf is skipped by withQuests
    const questTiles = tiles.filter(t => t.kind === 'quest');

    expect(questTiles.length).toBe(1);
    expect(tiles.length).toBe(1); // only the valid quest tile
  });
});
