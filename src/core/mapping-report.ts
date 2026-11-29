// Mapping report: evaluates data/save-mapping.json against a parsed save, row by row.
// Used by scripts/mapping-report.ts (developer CLI) and the dev panel's Mapping tab.

import { GameDataFile } from '../gamedata/parser.js';
import { evaluate, evaluateCounter, Rule, CounterRule, readValue, State } from '../gamedata/detect.js';

export interface MapEntry {
  label: string;
  detect: Rule | null;
  confidence: 'confirmed' | 'likely' | 'guess';
  evidence: string;
}

export interface SaveMapping {
  entries: Record<string, MapEntry>;
  counters: Record<string, CounterRule & { confidence: string }>;
  derived: Record<string, any>;
}

export interface ChecklistItem {
  id: string;
  number: number;
  name: string;
}

export interface ChecklistCategory {
  id: string;
  label: string;
  part: string;
  kind: 'list' | 'counter';
  max?: number;
  items: ChecklistItem[];
}

export interface Checklist {
  categories: ChecklistCategory[];
}

export interface ItemReport {
  id: string;
  number: number;
  name: string;
  mapped: boolean;
  confidence: 'confirmed' | 'likely' | 'guess' | 'unmapped';
  evidence: string;
  state: State | null;
  keys?: string[];
}

export interface CounterReport {
  id: string;
  label: string;
  part: string;
  max?: number;
  mapped: boolean;
  confidence: string;
  value: number | null;
}

export interface CategoryReport {
  id: string;
  label: string;
  part: string;
  kind: 'list' | 'counter';
  counter?: CounterReport;
  items?: ItemReport[];
  mapped: number;
  total: number;
  byConfidence: Record<string, number>;
}

export function evaluateItem(
  item: ChecklistItem,
  mapping: SaveMapping,
  save: GameDataFile
): ItemReport {
  const e = mapping.entries[item.id];
  const mapped = !!(e?.detect);
  const confidence = mapped ? e.confidence : 'unmapped';
  const state = mapped ? evaluate(e.detect!, save) : null;

  // Extract keys from the detect rule (for display)
  const keys: string[] = [];
  if (e?.detect) {
    extractKeys(e.detect, keys);
  }

  return {
    id: item.id,
    number: item.number,
    name: item.name,
    mapped,
    confidence,
    evidence: e?.evidence ?? '',
    state,
    keys: keys.length > 0 ? keys : undefined,
  };
}

function extractKeys(rule: Rule, out: string[]): void {
  if ('name' in rule && rule.name) out.push(rule.name);
  if ('key' in rule && rule.key) out.push(rule.key);
  if ('b64' in rule) out.push(rule.b64);
  if ('any' in rule) rule.any.forEach(r => extractKeys(r, out));
  if ('all' in rule) rule.all.forEach(r => extractKeys(r, out));
  if ('count' in rule) rule.count.forEach(r => extractKeys(r, out));
  if ('sum' in rule) out.push(...rule.sum);
}

export function evaluateCategory(
  category: ChecklistCategory,
  mapping: SaveMapping,
  save: GameDataFile
): CategoryReport {
  if (category.kind === 'counter') {
    const ctr = mapping.counters[category.id];
    const mapped = !!ctr;
    const value = ctr ? evaluateCounter(ctr, save) : null;
    return {
      id: category.id,
      label: category.label,
      part: category.part,
      kind: 'counter',
      counter: {
        id: category.id,
        label: category.label,
        part: category.part,
        max: category.max,
        mapped,
        confidence: ctr?.confidence ?? '',
        value,
      },
      mapped: mapped ? 1 : 0,
      total: 1,
      byConfidence: { [ctr?.confidence ?? 'unmapped']: 1 },
    };
  }

  const items = category.items.map(it => evaluateItem(it, mapping, save));
  const mapped = items.filter(it => it.mapped).length;
  const byConfidence: Record<string, number> = {};
  for (const it of items) {
    const k = it.confidence;
    byConfidence[k] = (byConfidence[k] ?? 0) + 1;
  }

  return {
    id: category.id,
    label: category.label,
    part: category.part,
    kind: 'list',
    items,
    mapped,
    total: items.length,
    byConfidence,
  };
}

export interface FullReport {
  categories: CategoryReport[];
  derived: { key: string; name: string; value: number | string }[];
}

export function generateReport(
  checklist: Checklist,
  mapping: SaveMapping,
  save: GameDataFile
): FullReport {
  const categories = checklist.categories.map(c => evaluateCategory(c, mapping, save));
  const derived = Object.entries(mapping.derived)
    .filter(([, d]) => d && typeof d === 'object' && 'name' in d && d.name)
    .map(([k, d]) => {
      const v = readValue(save, { name: d.name });
      const value = typeof v === 'number' ? v * (d.scale ?? 1) : '?';
      return { key: k, name: d.name, value };
    });
  return { categories, derived };
}
