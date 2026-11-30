import { describe, it, expect } from 'vitest';
import type { LiveTables, RecordTable } from '../src/gamedata/live';
import { grantAmiiboMask, amiiboMaskKeys } from '../src/gamedata/grant';
import { readRecord, type WritableMem } from '../src/gamedata/write';
import { murmur3 } from '../src/gamedata/murmur3';

const BASE = 0x1010_0000_0000n;
const VT = { Bool: 0x84c40658n, Int: 0x84c40718n };
const STRIDE = { Bool: 0x18, Int: 0x28 };
const h = (s: string) => murmur3(s) >>> 0;

function buildWithAmiiboMasks() {
  const mem = Buffer.alloc(1 << 16);
  const records: RecordTable[] = [];

  const boolNames = [
    'IsGet.Armor_Child_Mask_Amiibo0', 'IsGet.Armor_Child_Mask_Amiibo1',
    'HavePlayedGetEvent.Armor_Child_Mask_Amiibo0', 'HavePlayedGetEvent.Armor_Child_Mask_Amiibo1',
  ];
  const intNames = [
    'PouchData.Armor_Child_Mask_Amiibo0.StockNum', 'PouchData.Armor_Child_Mask_Amiibo1.StockNum',
  ];

  let o = 0x100;
  const table = (type: 'Bool' | 'Int', names: string[], init: (r: number) => void) => {
    const start = o, index = new Map<number, number>();
    names.forEach((n, i) => {
      const r = start + i * STRIDE[type];
      mem.writeBigUInt64LE(VT[type], r);
      init(r);
      index.set(h(n), i);
    });
    records.push({ type, start: BASE + BigInt(start), count: names.length, index, vtable: VT[type] });
    o += names.length * STRIDE[type] + 0x40;
  };

  table('Bool', boolNames, r => { mem[r + 0x16] = mem[r + 0x17] = 0; });
  table('Int', intNames, r => { mem.writeInt32LE(0, r + 0x1c); mem.writeInt32LE(0, r + 0x20); });

  const tables: LiveTables = { records, b64: { start: 0n, count: 0 } };
  const m: WritableMem = {
    read: (addr, len) => { const off = Number(addr - BASE); return off < 0 || off + len > mem.length ? null : Buffer.from(mem.subarray(off, off + len)); },
    write: (addr, data) => { const off = Number(addr - BASE); if (off < 0 || off + data.length > mem.length) return false; data.copy(mem, off); return true; },
  };

  return { mem, m, tables };
}

describe('amiibo mask grant', () => {
  it('generates correct key hashes for mask 0 and 1', () => {
    const k0 = amiiboMaskKeys(0);
    expect(k0.isGet).toBe(h('IsGet.Armor_Child_Mask_Amiibo0'));
    expect(k0.stockNum).toBe(h('PouchData.Armor_Child_Mask_Amiibo0.StockNum'));
    expect(k0.getEvent).toBe(h('HavePlayedGetEvent.Armor_Child_Mask_Amiibo0'));

    const k1 = amiiboMaskKeys(1);
    expect(k1.isGet).toBe(h('IsGet.Armor_Child_Mask_Amiibo1'));
    expect(k1.stockNum).toBe(h('PouchData.Armor_Child_Mask_Amiibo1.StockNum'));
    expect(k1.getEvent).toBe(h('HavePlayedGetEvent.Armor_Child_Mask_Amiibo1'));
  });

  it('refuses invalid mask numbers', () => {
    expect(() => amiiboMaskKeys(2)).toThrow(/must be 0 or 1/);
    expect(() => amiiboMaskKeys(-1)).toThrow(/must be 0 or 1/);
  });

  it('refuses when live tables not located', () => {
    const { m } = buildWithAmiiboMasks();
    const r = grantAmiiboMask(m, undefined, 0);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/not located/);
    expect(r.writes).toHaveLength(0);
  });

  it('grants mask 0 by writing all keys and swapping', () => {
    const { m, tables } = buildWithAmiiboMasks();
    const k0 = amiiboMaskKeys(0);
    const k1 = amiiboMaskKeys(1);

    const r = grantAmiiboMask(m, tables, 0);
    expect(r.ok).toBe(true);
    expect(r.writes).toHaveLength(4);
    expect(r.writes.every(w => w.ok)).toBe(true);
    expect(r.keyNames).toHaveLength(4);

    // Mask 0 granted
    expect(readRecord(m, tables, 'Bool', k0.isGet).value).toBe(true);
    expect(readRecord(m, tables, 'Int', k0.stockNum).value).toBe(1);
    expect(readRecord(m, tables, 'Bool', k0.getEvent).value).toBe(true);

    // Mask 1's stock cleared
    expect(readRecord(m, tables, 'Int', k1.stockNum).value).toBe(0);
  });

  it('grants mask 1 and clears mask 0 stock', () => {
    const { m, tables } = buildWithAmiiboMasks();
    const k0 = amiiboMaskKeys(0), k1 = amiiboMaskKeys(1);

    const r = grantAmiiboMask(m, tables, 1);
    expect(r.ok).toBe(true);
    expect(r.writes).toHaveLength(4);

    // Mask 1 granted
    expect(readRecord(m, tables, 'Bool', k1.isGet).value).toBe(true);
    expect(readRecord(m, tables, 'Int', k1.stockNum).value).toBe(1);
    expect(readRecord(m, tables, 'Bool', k1.getEvent).value).toBe(true);

    // Mask 0's stock cleared
    expect(readRecord(m, tables, 'Int', k0.stockNum).value).toBe(0);
  });

  it('swaps from mask 0 to mask 1', () => {
    const { m, tables } = buildWithAmiiboMasks();
    const k0 = amiiboMaskKeys(0), k1 = amiiboMaskKeys(1);

    // Grant mask 0 first
    grantAmiiboMask(m, tables, 0);
    expect(readRecord(m, tables, 'Int', k0.stockNum).value).toBe(1);
    expect(readRecord(m, tables, 'Int', k1.stockNum).value).toBe(0);

    // Swap to mask 1
    grantAmiiboMask(m, tables, 1);
    expect(readRecord(m, tables, 'Int', k1.stockNum).value).toBe(1);
    expect(readRecord(m, tables, 'Int', k0.stockNum).value).toBe(0);

    // Both have IsGet true (ever obtained)
    expect(readRecord(m, tables, 'Bool', k0.isGet).value).toBe(true);
    expect(readRecord(m, tables, 'Bool', k1.isGet).value).toBe(true);
  });

  it('reports why a grant failed', () => {
    const { m, tables } = buildWithAmiiboMasks();
    const stuck: WritableMem = { read: m.read, write: () => false };

    const r = grantAmiiboMask(stuck, tables, 0);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/write failed/);
  });
});
