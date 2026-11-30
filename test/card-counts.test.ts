import { describe, expect, it } from 'vitest';
import { cardCounts } from '../src/renderer/view';

const medal = (currentTier: string | null, confidence = 'confirmed') => ({ kind: 'medal', key: 'm', categoryId: 'c', label: 'M', value: 1, max: 10, tiers: [], currentTier, confidence }) as never;
const single = (done: boolean, confidence = 'confirmed') => ({ kind: 'single', key: 's', categoryId: 'c', confidence, item: { id: 'i', done, confidence } }) as never;

describe('cardCounts (sidebar and card header agree)', () => {
  it('counts medals at Bronze or better for the Achievements card', () => {
    const card = { id: 'achievements', part: 'D', done: 0, total: 0, sections: [{ tiles: [medal('gold'), medal(null), medal('bronze')] }] } as never;
    expect(cardCounts(card, true)).toEqual({ done: 2, total: 3 });
  });
  it('uses the entry counts for other cards', () => {
    const card = { id: 'hall', part: 'D', done: 1, total: 2, sections: [{ tiles: [single(true), single(false)] }] } as never;
    expect(cardCounts(card, true)).toEqual({ done: 1, total: 2 });
  });
});
