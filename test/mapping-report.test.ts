import { describe, it, expect } from 'vitest';
import { evaluateItem, evaluateCategory, generateReport, type SaveMapping, type ChecklistItem, type ChecklistCategory, type Checklist } from '../src/core/mapping-report.js';
import { GameDataFile } from '../src/gamedata/parser.js';
import { murmur3 } from '../src/gamedata/murmur3.js';

const fakeMapping: SaveMapping = {
  entries: {
    'item.001': {
      label: 'First item',
      detect: { name: 'Flag_A' },
      confidence: 'confirmed',
      evidence: 'Seen in a diff',
    },
    'item.002': {
      label: 'Second item',
      detect: { key: '0x12345678' },
      confidence: 'likely',
      evidence: 'Flag name matches',
    },
    'item.003': {
      label: 'Third item',
      detect: { b64: '0x1234567890ABCDEF' },
      confidence: 'guess',
      evidence: 'Indirect inference',
    },
    'item.005': {
      label: 'Fifth item',
      detect: null,
      confidence: 'guess',
      evidence: '',
    },
  },
  counters: {
    'big_poes': {
      value: { name: 'BigPoeCount' },
      confidence: 'confirmed',
    },
  },
  derived: {
    rupees: { name: 'CurrentRupee' },
  },
};

const fakeChecklist: Checklist = {
  categories: [
    {
      id: 'hearts',
      label: 'Heart Pieces',
      part: 'A',
      kind: 'list',
      items: [
        { id: 'item.001', number: 1, name: 'First' },
        { id: 'item.002', number: 2, name: 'Second' },
        { id: 'item.003', number: 3, name: 'Third' },
        { id: 'item.004', number: 4, name: 'Fourth (unmapped)' },
      ],
    },
    {
      id: 'big_poes',
      label: 'Big Poes',
      part: 'B',
      kind: 'counter',
      max: 10,
      items: [],
    },
  ],
};

function makeSave(entries: Record<string, any>, bool64: string[] = []): GameDataFile {
  const e = new Map();
  for (const [k, v] of Object.entries(entries)) {
    const h = murmur3(k);
    e.set(h, {
      hash: h,
      type: typeof v === 'boolean' ? 'Bool' : typeof v === 'number' ? 'Int' : 'String32',
      value: v,
      recordOffset: 0,
    });
  }
  const b64 = new Set(bool64.map(s => BigInt(s)));
  return {
    version: 0x002d80eb,
    dataStart: 0,
    size: 0,
    entries: e,
    bool64: b64,
    warnings: [],
  };
}

describe('mapping-report', () => {
  describe('evaluateItem', () => {
    it('evaluates a mapped confirmed item (yes)', () => {
      const save = makeSave({ Flag_A: true });
      const item: ChecklistItem = { id: 'item.001', number: 1, name: 'First' };
      const result = evaluateItem(item, fakeMapping, save);
      expect(result).toMatchObject({
        id: 'item.001',
        number: 1,
        name: 'First',
        mapped: true,
        confidence: 'confirmed',
        state: 'yes',
        evidence: 'Seen in a diff',
      });
      expect(result.keys).toContain('Flag_A');
    });

    it('evaluates a mapped item (no)', () => {
      const save = makeSave({ Flag_A: false });
      const item: ChecklistItem = { id: 'item.001', number: 1, name: 'First' };
      const result = evaluateItem(item, fakeMapping, save);
      expect(result.state).toBe('no');
    });

    it('evaluates a mapped item with missing key (unknown)', () => {
      const save = makeSave({});
      const item: ChecklistItem = { id: 'item.001', number: 1, name: 'First' };
      const result = evaluateItem(item, fakeMapping, save);
      expect(result.state).toBe('unknown');
    });

    it('evaluates an unmapped item', () => {
      const save = makeSave({});
      const item: ChecklistItem = { id: 'item.004', number: 4, name: 'Fourth (unmapped)' };
      const result = evaluateItem(item, fakeMapping, save);
      expect(result).toMatchObject({
        mapped: false,
        confidence: 'unmapped',
        state: null,
        evidence: '',
      });
      expect(result.keys).toBeUndefined();
    });

    it('extracts key from hex-keyed rule', () => {
      const save = makeSave({});
      const item: ChecklistItem = { id: 'item.002', number: 2, name: 'Second' };
      const result = evaluateItem(item, fakeMapping, save);
      expect(result.keys).toContain('0x12345678');
      expect(result.confidence).toBe('likely');
    });

    it('extracts b64 from b64 rule', () => {
      const save = makeSave({}, ['0x1234567890ABCDEF']);
      const item: ChecklistItem = { id: 'item.003', number: 3, name: 'Third' };
      const result = evaluateItem(item, fakeMapping, save);
      expect(result.keys).toContain('0x1234567890ABCDEF');
      expect(result.state).toBe('yes');
    });
  });

  describe('evaluateCategory', () => {
    it('evaluates a list category', () => {
      const save = makeSave({ Flag_A: true });
      const result = evaluateCategory(fakeChecklist.categories[0], fakeMapping, save);
      expect(result).toMatchObject({
        id: 'hearts',
        label: 'Heart Pieces',
        part: 'A',
        kind: 'list',
        mapped: 3,
        total: 4,
      });
      expect(result.byConfidence).toMatchObject({
        confirmed: 1,
        likely: 1,
        guess: 1,
        unmapped: 1,
      });
      expect(result.items).toHaveLength(4);
    });

    it('evaluates a counter category', () => {
      const save = makeSave({ BigPoeCount: 7 });
      const result = evaluateCategory(fakeChecklist.categories[1], fakeMapping, save);
      expect(result).toMatchObject({
        id: 'big_poes',
        label: 'Big Poes',
        part: 'B',
        kind: 'counter',
        mapped: 1,
        total: 1,
      });
      expect(result.counter).toMatchObject({
        id: 'big_poes',
        mapped: true,
        confidence: 'confirmed',
        value: 7,
      });
    });

    it('handles unmapped counter', () => {
      const save = makeSave({});
      const cat: ChecklistCategory = {
        id: 'beans',
        label: 'Bean Spots',
        part: 'C',
        kind: 'counter',
        max: 12,
        items: [],
      };
      const result = evaluateCategory(cat, fakeMapping, save);
      expect(result.mapped).toBe(0);
      expect(result.counter?.value).toBeNull();
    });
  });

  describe('generateReport', () => {
    it('generates a full report', () => {
      const save = makeSave({ Flag_A: true, BigPoeCount: 3, CurrentRupee: 150 });
      const result = generateReport(fakeChecklist, fakeMapping, save);
      expect(result.categories).toHaveLength(2);
      expect(result.categories[0].mapped).toBe(3);
      expect(result.categories[1].counter?.value).toBe(3);
      expect(result.derived).toHaveLength(1);
      expect(result.derived[0]).toMatchObject({ key: 'rupees', value: 150 });
    });

    it('handles missing derived value', () => {
      const save = makeSave({});
      const result = generateReport(fakeChecklist, fakeMapping, save);
      expect(result.derived[0].value).toBe('?');
    });
  });
});
