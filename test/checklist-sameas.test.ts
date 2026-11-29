import { describe, it, expect } from 'vitest';
import checklist from '../data/checklist.json';
import saveMapping from '../data/save-mapping.json';

type ChecklistItem = { id: string; sameAs?: string };
type SaveMappingEntry = { label: string; detect?: { name?: string; orNames?: string[] }; confidence: string; evidence: string };

describe('checklist sameAs integrity', () => {
  it('every sameAs points to an existing row in a different category', () => {
    const allIds = new Set<string>();
    const rowsWithSameAs: Array<{ id: string; sameAs: string }> = [];

    for (const cat of checklist.categories) {
      for (const item of cat.items as ChecklistItem[]) {
        allIds.add(item.id);
        if (item.sameAs) {
          rowsWithSameAs.push({ id: item.id, sameAs: item.sameAs });
        }
      }
    }

    for (const row of rowsWithSameAs) {
      // Partner must exist
      expect(allIds.has(row.sameAs), `${row.id}: sameAs points to nonexistent ${row.sameAs}`).toBe(true);

      // Partner must be in a different category
      const myCat = row.id.split('.')[0];
      const partnerCat = row.sameAs.split('.')[0];
      expect(myCat).not.toBe(partnerCat);
    }
  });

  it('both rows in each sameAs pair share at least one detect key', () => {
    const detectKeys = new Map<string, Set<string>>();

    // Build a map of row id -> set of detect key names
    for (const [id, entry] of Object.entries(saveMapping.entries as Record<string, SaveMappingEntry>)) {
      if (entry.detect?.name) {
        if (!detectKeys.has(id)) {
          detectKeys.set(id, new Set());
        }
        detectKeys.get(id)!.add(entry.detect.name);
      }
      if (entry.detect?.orNames) {
        if (!detectKeys.has(id)) {
          detectKeys.set(id, new Set());
        }
        for (const name of entry.detect.orNames) {
          detectKeys.get(id)!.add(name);
        }
      }
    }

    const rowsWithSameAs: Array<{ id: string; sameAs: string }> = [];
    for (const cat of checklist.categories) {
      for (const item of cat.items as ChecklistItem[]) {
        if (item.sameAs) {
          rowsWithSameAs.push({ id: item.id, sameAs: item.sameAs });
        }
      }
    }

    for (const row of rowsWithSameAs) {
      const myKeys = detectKeys.get(row.id);
      const partnerKeys = detectKeys.get(row.sameAs);

      // Allow unmapped rows (detect keys may not exist yet for new rows)
      if (!myKeys || !partnerKeys) continue;

      // Find shared keys
      const shared = [...myKeys].filter(k => partnerKeys.has(k));
      expect(shared.length, `${row.id} and ${row.sameAs} share no detect keys`).toBeGreaterThan(0);
    }
  });
});
