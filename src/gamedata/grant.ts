// Amiibo mask grant: the tracker's one write feature. Writes to live memory (not the save
// file) so the mask can be equipped straight away without reloading. The game saves the
// change itself on its next save.
//
// Per mask N (0 or 1), writes:
//   IsGet.Armor_Child_Mask_AmiiboN = true
//   PouchData.Armor_Child_Mask_AmiiboN.StockNum = 1
//   HavePlayedGetEvent.Armor_Child_Mask_AmiiboN = true
//   PouchData.Armor_Child_Mask_Amiibo<other>.StockNum = 0
//   (optionally) IsGet.Armor_Child_Mask_Amiibo<other> = false
// (from how owned masks look in the saves: Mask of Truth has all three set).
// Swaps like a real scan: the other mask is no longer held.
import { murmur3 } from './murmur3.js';
import { writeRecord, type WritableMem, type WriteResult } from './write.js';
import type { LiveTables } from './live.js';

/** Hash of a key name (Murmur3 x86_32, seed 0). */
const h = (s: string) => murmur3(s) >>> 0;

/**
 * Whether to also clear IsGet of the other mask when granting.
 * Default false: only StockNum is cleared, IsGet stays true (tracker uses it as 'ever obtained').
 * Set to true if in-game testing shows the menu needs IsGet cleared too.
 */
export const CLEAR_OTHER_ISGET = false;

/** Keys to write per amiibo mask (N = 0 or 1). */
export interface AmiiboMaskKeys {
  isGet: number;
  stockNum: number;
  getEvent: number;
}

/** The keys for amiibo mask N (0 or 1). */
export function amiiboMaskKeys(n: number): AmiiboMaskKeys {
  if (n !== 0 && n !== 1) throw new Error(`amiibo mask number must be 0 or 1, not ${n}`);
  return {
    isGet: h(`IsGet.Armor_Child_Mask_Amiibo${n}`),
    stockNum: h(`PouchData.Armor_Child_Mask_Amiibo${n}.StockNum`),
    getEvent: h(`HavePlayedGetEvent.Armor_Child_Mask_Amiibo${n}`),
  };
}

export interface GrantResult {
  ok: boolean;
  writes: WriteResult[];
  /** Why the grant was refused (live not located, etc.). */
  reason?: string;
  /** Names of all keys written (for logging). */
  keyNames?: string[];
}

/**
 * Grant amiibo mask N (0 or 1) by writing its keys to live memory, then reading back to verify.
 * Swaps masks: granting N sets the other mask's StockNum to 0 (and optionally IsGet too).
 * Refuses unless live tables are located (wrong layout means writing to the wrong place).
 */
export function grantAmiiboMask(mem: WritableMem, tables: LiveTables | undefined, n: number): GrantResult {
  if (!tables) return { ok: false, writes: [], reason: 'Live tracking not located' };
  const keys = amiiboMaskKeys(n);
  const other = n === 0 ? 1 : 0;
  const otherKeys = amiiboMaskKeys(other);

  const writes: WriteResult[] = [
    writeRecord(mem, tables, 'Bool', keys.isGet, true),
    writeRecord(mem, tables, 'Int', keys.stockNum, 1),
    writeRecord(mem, tables, 'Bool', keys.getEvent, true),
    writeRecord(mem, tables, 'Int', otherKeys.stockNum, 0),
  ];
  const keyNames = [
    `IsGet.Armor_Child_Mask_Amiibo${n}`,
    `PouchData.Armor_Child_Mask_Amiibo${n}.StockNum`,
    `HavePlayedGetEvent.Armor_Child_Mask_Amiibo${n}`,
    `PouchData.Armor_Child_Mask_Amiibo${other}.StockNum`,
  ];

  if (CLEAR_OTHER_ISGET) {
    writes.push(writeRecord(mem, tables, 'Bool', otherKeys.isGet, false));
    keyNames.push(`IsGet.Armor_Child_Mask_Amiibo${other}`);
  }

  const failed = writes.find(w => !w.ok);
  if (failed) return { ok: false, writes, reason: failed.reason };
  return { ok: true, writes, keyNames };
}
