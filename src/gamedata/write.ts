// Record writes in the live GameData tables. The only code that writes game memory.
// Every write goes to a record resolved through its table's hash map, after checking
// the record still starts with the table's vtable (records can move), writes every
// value copy, and reads back to verify. Used by the opt-in amiibo grant.
import { LAYOUTS, type LiveTables, type RecordTable, type Mem } from './live.js';

export interface WritableMem extends Mem {
  /** Write `data` at a host address; true if it succeeded. */
  write(addr: bigint, data: Buffer): boolean;
}

export type WritableType = 'Bool' | 'Int';
export type Value = boolean | number;

/** Where a type's value lives inside a record: every copy the game keeps. */
export const VALUE_SLOTS: Record<WritableType, { offsets: number[]; size: number }> = {
  Bool: { offsets: [0x16, 0x17], size: 1 },
  Int: { offsets: [0x1c, 0x20], size: 4 },
};

export interface RecordRef { table: RecordTable; index: number; addr: bigint }

export interface ReadResult { ok: boolean; value?: Value; copies?: Value[]; reason?: string }
export interface WriteResult {
  ok: boolean;
  hash: number;
  type: WritableType;
  old?: Value;
  value?: Value;
  /** Why the write was refused or didn't hold. */
  reason?: string;
}

const hexh = (h: number) => '0x' + (h >>> 0).toString(16).toUpperCase().padStart(8, '0');

/** The record for `hash` in the `type` table; a reason string if there isn't one. */
export function findRecord(tables: LiveTables, type: WritableType, hash: number): RecordRef | string {
  const h = hash >>> 0;
  const table = tables.records.find(t => t.type === type);
  if (!table) return `no ${type} table located`;
  const index = table.index.get(h);
  if (index === undefined) {
    const other = tables.records.find(t => t.type !== type && t.index.has(h));
    return other ? `${hexh(h)} is a ${other.type} key, not ${type}` : `${hexh(h)} isn't in the live ${type} table's index`;
  }
  const stride = LAYOUTS.find(l => l.type === type)!.stride;
  return { table, index, addr: table.start + BigInt(index * stride) };
}

function readRecordBytes(mem: Mem, ref: RecordRef, type: WritableType): Buffer | string {
  const stride = LAYOUTS.find(l => l.type === type)!.stride;
  const buf = mem.read(ref.addr, stride);
  if (!buf) return 'record unreadable';
  if (buf.readBigUInt64LE(0) !== ref.table.vtable) return 'record moved (vtable mismatch)';
  return buf;
}

function decode(buf: Buffer, at: number, type: WritableType): Value {
  if (type === 'Bool') return buf[at] !== 0;
  return buf.readInt32LE(at);
}

function encode(type: WritableType, value: Value): Buffer | string {
  if (type === 'Bool') {
    if (typeof value !== 'boolean') return 'Bool needs true or false';
    return Buffer.from([value ? 1 : 0]);
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x8000_0000 || value > 0x7fff_ffff) return 'Int needs a 32-bit whole number';
  const b = Buffer.alloc(4);
  b.writeInt32LE(value);
  return b;
}

/** Why `value` can't go in a `type` record, if it can't. */
export function valueProblem(type: WritableType, value: Value): string | undefined {
  const data = encode(type, value);
  return typeof data === 'string' ? data : undefined;
}

/** Read a record's value (first copy) and every copy. */
export function readRecord(mem: Mem, tables: LiveTables, type: WritableType, hash: number): ReadResult {
  const ref = findRecord(tables, type, hash);
  if (typeof ref === 'string') return { ok: false, reason: ref };
  const buf = readRecordBytes(mem, ref, type);
  if (typeof buf === 'string') return { ok: false, reason: buf };
  const copies = VALUE_SLOTS[type].offsets.map(o => decode(buf, o, type));
  return { ok: true, value: copies[0], copies };
}

/** Write `value` to every copy of the record, then read back. */
export function writeRecord(mem: WritableMem, tables: LiveTables, type: WritableType, hash: number, value: Value): WriteResult {
  const res: WriteResult = { ok: false, hash: hash >>> 0, type, value };
  const data = encode(type, value);
  if (typeof data === 'string') return { ...res, reason: data };
  const ref = findRecord(tables, type, hash);
  if (typeof ref === 'string') return { ...res, reason: ref };
  const before = readRecordBytes(mem, ref, type);
  if (typeof before === 'string') return { ...res, reason: before };
  res.old = decode(before, VALUE_SLOTS[type].offsets[0], type);
  for (const o of VALUE_SLOTS[type].offsets) {
    if (!mem.write(ref.addr + BigInt(o), data)) return { ...res, reason: `write failed at +0x${o.toString(16)}` };
  }
  const after = readRecordBytes(mem, ref, type);
  if (typeof after === 'string') return { ...res, reason: `after writing: ${after}` };
  const copies = VALUE_SLOTS[type].offsets.map(o => decode(after, o, type));
  if (!copies.every(c => c === value)) return { ...res, reason: `read back ${JSON.stringify(copies)}` };
  return { ...res, ok: true };
}
