import fs from 'node:fs';
import { describe, it, expect } from 'vitest';
import { cleanUi } from '../src/main/settings';
import { buildCards } from '../src/renderer/view';
import { categoryVisible } from '../src/renderer/visibility';
import { PART_B_CATEGORIES, PART_C_CATEGORIES, PART_D_CATEGORIES } from '../src/shared/checklist-parts';
import type { TrackedCategory, TrackedItem } from '../src/shared/types';

type RawCat = {
  id: string; label: string; part: 'A' | 'B' | 'C' | 'D'; kind: 'list' | 'counter';
  items: { id: string; number: number; name: string; chapter?: string }[];
};
const raw = JSON.parse(
  fs.readFileSync(new URL('../data/checklist.json', import.meta.url), 'utf8'),
) as { categories: RawCat[] };

// Minimal categories — enough for buildCards to emit the same card ids and parts.
const cats: TrackedCategory[] = raw.categories.map(c => ({
  id: c.id, label: c.label, part: c.part, countsToward100: true, kind: c.kind,
  done: 0, total: 0,
  items: c.items.map((i): TrackedItem => ({
    id: i.id, number: i.number, name: i.name, chapter: i.chapter,
    iconId: '', state: 'unmapped', manual: false, done: false,
  })),
}));
const cards = buildCards(cats);
const byPart: Record<'A' | 'B' | 'C' | 'D', string[]> = { A: [], B: [], C: [], D: [] };
for (const c of raw.categories) byPart[c.part].push(c.id);

// The pre-migration visible() the main window used: a card shows when its part is on
// (a gate) and, unless "Full checklist", it is not in the individual hidden list.
// Part D was added after the migration, so it defaults to hidden (like C before opt-in).
const oldVisible = (
  card: { id: string; part: 'A' | 'B' | 'C' | 'D' },
  showParts: { B: boolean; C: boolean },
  checklistAll: boolean,
  hiddenCategories: string[],
) =>
  (card.part === 'A' || (card.part === 'B' && showParts.B) || (card.part === 'C' && showParts.C))
  && (checklistAll || !hiddenCategories.includes(card.id));

describe('visibility migration', () => {
  it('the part constants match the part field in data/checklist.json', () => {
    expect([...PART_B_CATEGORIES].sort()).toEqual(byPart.B.slice().sort());
    expect([...PART_C_CATEGORIES].sort()).toEqual(byPart.C.slice().sort());
    expect([...PART_D_CATEGORIES].sort()).toEqual(byPart.D.slice().sort());
  });

  it('migration keeps every card visible exactly as before, for each part combo and checklist mode', () => {
    const hiddenSamples: string[][] = [
      [],
      ['songs', 'items'],
      ['songs', 'skulltula_rewards', 'dungeon_items'],
    ];
    for (const B of [true, false]) {
      for (const C of [true, false]) {
        for (const checklistAll of [true, false]) {
          for (const hiddenCategories of hiddenSamples) {
            const migrated = cleanUi({ showParts: { B, C }, hiddenCategories, checklistAll, sidebarHidden: [] });
            for (const card of cards) {
              const expected = oldVisible(card, { B, C }, checklistAll, hiddenCategories);
              expect(
                categoryVisible(migrated, card, 'main'),
                `card ${card.id} (part ${card.part}) B=${B} C=${C} full=${checklistAll} hidden=${hiddenCategories.join(',')}`,
              ).toBe(expected);
            }
          }
        }
      }
    }
  });

  it('is idempotent: a new-format file is not re-migrated', () => {
    const first = cleanUi({ showParts: { B: false, C: true }, hiddenCategories: ['songs'], checklistAll: false, sidebarHidden: [] });
    const second = cleanUi(first);
    expect(second.mainHidden).toEqual(first.mainHidden);
    expect(second.overlayHidden).toBeNull();
  });
});
