// Turns a parsed save + checklist + mapping into what the UI shows.
// No Electron imports, so it can be tested and run from scripts.
import { GameDataFile } from '../gamedata/parser.js';
import { evaluate, evaluateCounter, readValue, ruleKeys, Rule, CounterRule, keyOf } from '../gamedata/detect.js';
import { diffGameData, Change } from '../gamedata/diff.js';
import { hex32 } from '../gamedata/murmur3.js';
import type { KeyInfo, TrackedCategory, TrackedItem, Summary, ChangeReport, ChangeRow } from '../shared/types.js';
import { applyLearned, findIdentifications, LearnedGroup, Pool } from './pools.js';

export interface ChecklistFile {
  categories: {
    id: string; label: string; part: 'A' | 'B' | 'C' | 'D'; countsToward100: boolean; kind: 'list' | 'counter'; max?: number; note?: string;
    tiers?: Array<{ name: string; threshold: number }>;
    unit?: string;
    displayUnit?: string;
    items: { id: string; number: number; name: string; chapter?: string; region?: string; requirement?: string; details?: Record<string, string>; newInRemake?: boolean; iconId: string; where?: string; countsToward100?: boolean }[];
  }[];
}

/**
 * A local checklist built before a counter got its spots (e.g. the Magic Bean planting
 * spots) would hide them, since it wins over the public one. Borrow the public spots
 * for any counter the local file leaves empty; both files share the same ids.
 */
export function withCounterSpots(local: ChecklistFile, pub: ChecklistFile): ChecklistFile {
  const byId = new Map(pub.categories.map(c => [c.id, c]));
  return {
    ...local,
    categories: local.categories.map(c => {
      const p = byId.get(c.id);
      return c.kind === 'counter' && !c.items.length && p?.kind === 'counter' && p.items.length ? { ...c, items: p.items } : c;
    }),
  };
}

/** data/descriptions.json: where each entry is, keyed by row id. `title` names a spot within its area. */
export interface DescriptionsFile {
  rows: Record<string, { title?: string; where: string }>;
}

/**
 * Adds the "where" text to each row. A row with a title is renamed "<area>: <title>"
 * (e.g. "Lake Hylia: Tunnel on the south-west shore"), so the public checklist's
 * area-only Skulltula and heart piece names become specific.
 */
export function applyDescriptions(checklist: ChecklistFile, file: DescriptionsFile): ChecklistFile {
  return {
    ...checklist,
    categories: checklist.categories.map(c => ({
      ...c,
      items: c.items.map(it => {
        const d = file.rows[it.id];
        if (!d) return it;
        return { ...it, where: d.where, name: d.title ? (it.chapter ? `${it.chapter}: ${d.title}` : d.title) : it.name };
      }),
    })),
  };
}
export interface MappingFile {
  entries: Record<string, { label: string; detect: Rule | null; confidence: 'confirmed' | 'likely' | 'guess'; evidence: string }>;
  counters: Record<string, CounterRule & { confidence: string; evidence: string }>;
  /** Per-dungeon key info that isn't a checklist row: the current room-key count (`held`) and how many there are (`max`). Absent until mapped. */
  keys?: Record<string, { held?: { name: string }; max?: number }>;
  derived: {
    maxHearts: { name: string; scale: number };
    heartPiecesHeld: { name: string };
    goldSkulltulaTokens: { name: string };
    skulltulaRewards: { list: [number, string][] };
  };
}

/** Manual ticks for one slot: item id -> true. */
export type ManualTicks = Record<string, boolean>;

export class Tracker {
  /** key (hash or "b64:...") -> checklist entry labels that read it */
  keyToEntries = new Map<number | string, string[]>();
  /** The mapping in use: the file plus the user's identifications. */
  mapping: MappingFile;
  /** Groups of rows still sharing flags (see pools.ts). */
  pools: Pool[] = [];
  private order: string[];

  constructor(readonly checklist: ChecklistFile, readonly baseMapping: MappingFile, learned: LearnedGroup[] = []) {
    this.order = checklist.categories.flatMap(c => c.items.map(i => i.id));
    this.mapping = baseMapping;
    this.setLearned(learned);
  }

  /** Apply the user's "which one was this?" answers. */
  setLearned(learned: LearnedGroup[]) {
    const { entries, pools } = applyLearned(this.baseMapping.entries, this.order, learned);
    this.mapping = { ...this.baseMapping, entries };
    this.pools = pools;
    this.rebuildKeys();
  }

  /** Checklist info for a row id. */
  describe(itemId: string) {
    for (const c of this.checklist.categories) {
      const it = c.items.find(i => i.id === itemId);
      if (it) return { number: it.number, name: it.name, category: c.label, chapter: it.chapter };
    }
    return { number: 0, name: itemId, category: '?' };
  }

  /**
   * Questions to ask about flags that became set between two states. `here` = checklist
   * regions the player is in right now (only when known live, at the moment of pickup).
   */
  identifications(before: GameDataFile, after: GameDataFile, here?: string[]) {
    const fresh = new Set([...after.bool64].filter(k => !before.bool64.has(k)).map(k => '0x' + k.toString(16).toUpperCase().padStart(16, '0')));
    return findIdentifications(this.pools, fresh, id => this.describe(id), here);
  }

  private rebuildKeys() {
    const { checklist, mapping } = this;
    this.keyToEntries = new Map();
    for (const c of checklist.categories) for (const it of c.items) {
      const rule = mapping.entries[it.id]?.detect;
      if (!rule) continue;
      for (const k of ruleKeys(rule)) {
        const list = this.keyToEntries.get(k) ?? [];
        list.push(`${c.label}: ${it.name}`);
        this.keyToEntries.set(k, list);
      }
    }
    for (const [id, ctr] of Object.entries(mapping.counters)) {
      const label = checklist.categories.find(c => c.id === id)?.label ?? id;
      const rules: Rule[] = 'countOf' in ctr ? ctr.countOf : 'value' in ctr ? [ctr.value as Rule] : [];
      for (const r of rules) for (const k of ruleKeys(r)) this.keyToEntries.set(k, [...(this.keyToEntries.get(k) ?? []), label]);
    }
    for (const d of [mapping.derived.maxHearts, mapping.derived.heartPiecesHeld, mapping.derived.goldSkulltulaTokens]) {
      const k = keyOf({ name: d.name });
      this.keyToEntries.set(k, [...(this.keyToEntries.get(k) ?? []), 'Summary']);
    }
  }

  evaluate(save: GameDataFile, manual: ManualTicks = {}, previous?: GameDataFile, keyNames?: Map<number, string>): { categories: TrackedCategory[]; summary: Summary; keys: KeyInfo } {
    const categories: TrackedCategory[] = [];
    let doneA = 0;
    let totalA = 0;
    const lookup = keyNames ? { keyNames } : {};
    for (const c of this.checklist.categories) {
      if (c.kind === 'counter') {
        const ctr = this.mapping.counters[c.id];
        const value = ctr ? evaluateCounter(ctr, save, lookup) : null;
        const max = c.max ?? 0;
        if (c.countsToward100) { doneA += Math.min(value ?? 0, max); totalA += max; }
        // Calculate current tier for achievement medals
        let currentTier: string | null = null;
        if (c.tiers && value !== null) {
          for (let i = c.tiers.length - 1; i >= 0; i--) {
            if (value >= c.tiers[i].threshold) {
              currentTier = c.tiers[i].name;
              break;
            }
          }
        }
        categories.push({ id: c.id, label: c.label, part: c.part, countsToward100: c.countsToward100, kind: 'counter', note: c.note,
          items: [], done: Math.min(value ?? 0, max), total: max, value, max, counterConfidence: ctr?.confidence,
          unit: ctr?.unit || c.unit, displayUnit: ctr?.displayUnit || c.displayUnit,
          tiers: c.tiers, currentTier,
          // One display row per known location: save-driven state like a list item, so
          // unmapped spots can be ticked by hand. Never counted (the head count is the save count).
          ...(c.items.length ? { spots: c.items.map(it => {
            const m = this.mapping.entries[it.id];
            const state = m?.detect ? evaluate(m.detect, save) : 'unmapped';
            const isManual = !!manual[it.id];
            return { ...it, state, manual: isManual && state !== 'yes', done: state === 'yes' || isManual,
              confidence: m?.detect ? m.confidence : undefined, evidence: m?.evidence };
          }) } : {}) });
        continue;
      }
      const pooled = new Set(this.pools.flatMap(p => p.rows));
      const items: TrackedItem[] = c.items.map(it => {
        const m = this.mapping.entries[it.id];
        const state = m?.detect ? evaluate(m.detect, save) : 'unmapped';
        const wasYes = previous && m?.detect ? evaluate(m.detect, previous) === 'yes' : true;
        const isManual = !!manual[it.id];
        return {
          ...it,
          state,
          manual: isManual && state !== 'yes',
          done: state === 'yes' || isManual,
          confidence: m?.detect ? m.confidence : undefined,
          evidence: m?.evidence,
          // Pooled tiles fill in order, so a new one isn't "this specific spot": the
          // "which one was it?" question covers it instead.
          justCollected: state === 'yes' && !wasYes && !pooled.has(it.id),
        };
      });
      const done = items.filter(i => i.done).length;
      // Count toward 100%: respect per-item override (amiibo masks), else use category setting.
      const counted = items.filter(i => (i.countsToward100 ?? c.countsToward100));
      const doneCounted = counted.filter(i => i.done).length;
      if (c.countsToward100) { doneA += doneCounted; totalA += counted.length; }
      categories.push({ id: c.id, label: c.label, part: c.part, countsToward100: c.countsToward100, kind: 'list', note: c.note, items, done, total: items.length });
    }

    const d = this.mapping.derived;
    const numOrNull = (v: unknown) => (typeof v === 'number' ? v : null);
    const maxLife = numOrNull(readValue(save, { name: d.maxHearts.name }));
    const tokens = numOrNull(readValue(save, { name: d.goldSkulltulaTokens.name }));
    const next = tokens === null ? null : d.skulltulaRewards.list.find(([t]) => t > tokens);
    // Reached-but-unclaimed rewards, from the House of Skulltula reward rows (in order).
    const rewardCat = categories.find(c => c.id === 'skulltula_rewards');
    const claimable = tokens === null || !rewardCat ? [] : d.skulltulaRewards.list
      .map(([t, r], i) => ({ tokens: t, reward: r, item: rewardCat.items[i] }))
      .filter(x => x.tokens <= tokens && x.item && !x.item.done && x.item.state !== 'unmapped')
      .map(({ tokens: t, reward }) => ({ tokens: t, reward }));
    const hearts = maxLife === null ? null : maxLife * d.maxHearts.scale;
    const held = numOrNull(readValue(save, { name: d.heartPiecesHeld.name }));
    const summary: Summary = {
      hearts,
      maxHeartsPossible: 20,
      heartPiecesHeld: held,
      tokens,
      nextReward: next ? { tokens: next[0], reward: next[1] } : null,
      claimable,
      percent: totalA ? Math.floor((doneA / totalA) * 1000) / 10 : 0,
      doneA, totalA,
    };

    // Hints where the save knows a total but not (yet) which locations.
    const hp = categories.find(c => c.id === 'heart_pieces');
    const hc = categories.find(c => c.id === 'heart_containers');
    if (hp && hc && hearts !== null && held !== null) {
      const total = Math.max(0, (hearts - 3 - hc.done) * 4 + held);
      if (total !== hp.done) hp.hint = `Your save has ${total} piece${total === 1 ? '' : 's'} in total; ${hp.done} matched to a location so far.`;
    }
    const gs = categories.find(c => c.id === 'gold_skulltulas');
    if (gs && tokens !== null && tokens !== gs.done) gs.hint = `Your save has ${tokens} token${tokens === 1 ? '' : 's'}; ${gs.done} matched to a location so far.`;
    return { categories, summary, keys: this.keyInfo(save) };
  }

  /** Room-key counts for the dungeons the mapping knows them for (see MappingFile.keys). */
  keyInfo(save: GameDataFile): KeyInfo {
    const out: KeyInfo = {};
    for (const [dungeon, k] of Object.entries(this.mapping.keys ?? {})) {
      const v = k.held ? readValue(save, k.held) : undefined;
      out[dungeon] = { held: typeof v === 'number' ? v : null, max: k.max };
    }
    return out;
  }

  /** Split a diff into keys the mapping uses and everything else. */
  describeChanges(a: GameDataFile, b: GameDataFile, slot: string, names?: Map<number, string>, enumNames?: Map<number, string>): ChangeReport {
    const NOISE_TYPES = new Set(['Float', 'FloatArray', 'Vector3', 'Binary', 'Int64', 'UInt64', 'UInt', 'UInt64Array', 'UIntArray']);
    const NOISE_NAME = /Position|Rotation|Camera|PlayTime|Time$|Timer|Elapsed|Random/;
    const known: ChangeRow[] = [];
    const unknown: ChangeRow[] = [];
    let hiddenNoise = 0;
    for (const c of diffGameData(a, b)) {
      const key = typeof c.key === 'number' ? c.key : c.key;
      const entries = this.keyToEntries.get(key);
      const name = typeof c.key === 'number' ? names?.get(c.key) : undefined;
      const en = (s: string) => (c.type === 'Enum' && enumNames?.get(Number(s) >>> 0)) || s;
      const row: ChangeRow = { key: typeof c.key === 'number' ? hex32(c.key) : c.key, name, type: c.type, old: en(show(c, 'old')), new: en(show(c, 'new')), entries };
      if (entries) known.push(row);
      else if (NOISE_TYPES.has(c.type) || (name && NOISE_NAME.test(name))) hiddenNoise++;
      else unknown.push(row);
    }
    return { atMs: Date.now(), slot, known, unknown, hiddenNoise };
  }
}

function show(c: Change, which: 'old' | 'new'): string {
  const v = c[which];
  if (v === undefined) return '?';
  if (Array.isArray(v)) {
    const idx = c.indices ?? [];
    return `[${idx.slice(0, 6).map(i => `${i}=${fmt(v[i])}`).join(' ')}${idx.length > 6 ? ' …' : ''}]`;
  }
  return fmt(v);
}
const fmt = (v: unknown) => (typeof v === 'bigint' ? v.toString() : typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(3) : typeof v === 'object' ? JSON.stringify(v) : String(v));
