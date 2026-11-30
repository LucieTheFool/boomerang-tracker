import { describe, expect, it } from 'vitest';
import { tileCollected } from '../src/renderer/view';

const medal = (currentTier: string | null) => ({ kind: 'medal', key: 'm', categoryId: 'c', label: 'M', value: 5, max: 10, tiers: [], currentTier }) as never;
const single = (done: boolean) => ({ kind: 'single', key: 's', categoryId: 'c', item: { id: 'i', done } }) as never;

describe('hide collected', () => {
  it('keeps medals that are still in progress', () => {
    expect(tileCollected(medal(null))).toBe(false);
    expect(tileCollected(medal('bronze'))).toBe(false);
    expect(tileCollected(medal('gold'))).toBe(false);
  });
  it('hides a medal only at Master', () => {
    expect(tileCollected(medal('master'))).toBe(true);
  });
  it('hides checklist tiles once done', () => {
    expect(tileCollected(single(true))).toBe(true);
    expect(tileCollected(single(false))).toBe(false);
  });
});
