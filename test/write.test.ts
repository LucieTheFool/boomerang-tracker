import { describe, it, expect } from 'vitest';
import type { LiveTables, RecordTable } from '../src/gamedata/live';
import { findRecord, readRecord, writeRecord, valueProblem, type WritableMem } from '../src/gamedata/write';
import { murmur3 } from '../src/gamedata/murmur3';

// Synthetic tables laid out like the game's (real strides and value offsets, a vtable at
// the start of every record). Values made up.
const BASE = 0x1010_0000_0000n;
const VT = { Bool: 0x84c40658n, Int: 0x84c40718n };
const STRIDE = { Bool: 0x18, Int: 0x28 };
const h = (s: string) => murmur3(s) >>> 0;

const BOOLS = ['IsGet.Item_Bomb', 'IsGet.Item_Boomerang', 'IsGet.Armor_Child_Mask_Amiibo0'];
const INTS: [string, number][] = [
  ['PlayerStatus.Life', 12], ['PlayerStatus.MaxLife', 24], ['PouchData.Armor_Child_Mask_Amiibo0.StockNum', 0],
];

function build() {
  const mem = Buffer.alloc(1 << 16);
  const records: RecordTable[] = [];
  let o = 0x100;
  const table = (type: 'Bool' | 'Int', names: string[], init: (r: number, i: number) => void) => {
    const start = o, index = new Map<number, number>();
    names.forEach((n, i) => {
      const r = start + i * STRIDE[type];
      mem.writeBigUInt64LE(VT[type], r);
      init(r, i);
      index.set(h(n), i);
    });
    records.push({ type, start: BASE + BigInt(start), count: names.length, index, vtable: VT[type] });
    o += names.length * STRIDE[type] + 0x40;
  };
  table('Bool', BOOLS, (r, i) => { mem[r + 0x16] = mem[r + 0x17] = i === 1 ? 1 : 0; });
  table('Int', INTS.map(x => x[0]), (r, i) => { mem.writeInt32LE(INTS[i][1], r + 0x1c); mem.writeInt32LE(INTS[i][1], r + 0x20); });
  const tables: LiveTables = { records, b64: { start: 0n, count: 0 } };
  const writes: { addr: bigint; len: number }[] = [];
  const m: WritableMem = {
    read: (addr, len) => { const off = Number(addr - BASE); return off < 0 || off + len > mem.length ? null : Buffer.from(mem.subarray(off, off + len)); },
    write: (addr, data) => { const off = Number(addr - BASE); if (off < 0 || off + data.length > mem.length) return false; data.copy(mem, off); writes.push({ addr, len: data.length }); return true; },
  };
  const rec = (type: 'Bool' | 'Int', name: string) => {
    const t = records.find(r => r.type === type)!;
    return Number(t.start - BASE) + t.index.get(h(name))! * STRIDE[type];
  };
  return { mem, m, tables, writes, rec };
}

describe('record writes', () => {
  it('writes both copies of an Int and reads them back', () => {
    const { mem, m, tables, rec } = build();
    const r = writeRecord(m, tables, 'Int', h('PlayerStatus.Life'), 24);
    expect(r).toMatchObject({ ok: true, old: 12, value: 24 });
    const at = rec('Int', 'PlayerStatus.Life');
    expect([mem.readInt32LE(at + 0x1c), mem.readInt32LE(at + 0x20)]).toEqual([24, 24]);
    expect(readRecord(m, tables, 'Int', h('PlayerStatus.Life'))).toMatchObject({ ok: true, value: 24, copies: [24, 24] });
  });

  it('writes both copies of a Bool', () => {
    const { mem, m, tables, rec } = build();
    expect(writeRecord(m, tables, 'Bool', h('IsGet.Item_Bomb'), true)).toMatchObject({ ok: true, old: false });
    const at = rec('Bool', 'IsGet.Item_Bomb');
    expect([mem[at + 0x16], mem[at + 0x17]]).toEqual([1, 1]);
  });

  it('refuses when the record has moved (vtable mismatch) and writes nothing', () => {
    const { mem, m, tables, writes, rec } = build();
    mem.writeBigUInt64LE(0xdeadn, rec('Int', 'PlayerStatus.Life'));
    const r = writeRecord(m, tables, 'Int', h('PlayerStatus.Life'), 24);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/vtable/);
    expect(writes).toHaveLength(0);
  });

  it('refuses unknown keys, wrong types and bad values', () => {
    const { m, tables, writes } = build();
    expect(writeRecord(m, tables, 'Int', h('Nope.Nothing'), 1).reason).toMatch(/isn't in the live Int table/);
    expect(writeRecord(m, tables, 'Int', h('IsGet.Item_Bomb'), 1).reason).toMatch(/is a Bool key/);
    expect(writeRecord(m, tables, 'Int', h('PlayerStatus.Life'), 1.5).ok).toBe(false);
    expect(writeRecord(m, tables, 'Int', h('PlayerStatus.Life'), 2 ** 31).ok).toBe(false);
    expect(writes).toHaveLength(0);
  });

  it('reports a write that does not read back', () => {
    const { m, tables } = build();
    const stuck: WritableMem = { read: m.read, write: () => true }; // claims success, changes nothing
    expect(writeRecord(stuck, tables, 'Int', h('PlayerStatus.Life'), 24)).toMatchObject({ ok: false, reason: expect.stringMatching(/read back/) });
  });

  it('finds records by hash', () => {
    const { tables } = build();
    const r = findRecord(tables, 'Int', h('PlayerStatus.MaxLife'));
    expect(typeof r === 'object' && r.index).toBe(1);
  });

  it('reports value problems', () => {
    expect(valueProblem('Bool', 'not a bool' as any)).toMatch(/true or false/);
    expect(valueProblem('Int', 1.5)).toMatch(/whole number/);
    expect(valueProblem('Int', 2 ** 31)).toMatch(/32-bit/);
    expect(valueProblem('Bool', true)).toBeUndefined();
    expect(valueProblem('Int', 42)).toBeUndefined();
  });
});
