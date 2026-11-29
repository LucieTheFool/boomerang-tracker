// Build a summary from the change log: what you collected, where, and progress delta.
import fs from 'node:fs';
import type { LogEntry } from '../main/changelog.js';

export interface RecapEntry {
  id: string;
  when: Date;
  area?: string;
  manual: boolean;
}

export interface DaySummary {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface CategoryGroup {
  category: string; // e.g. "songs", "hearts"
  items: RecapEntry[];
}

export interface AreaGroup {
  area: string;
  items: RecapEntry[];
}

export interface RecapSummary {
  /** New rows collected in this period */
  collected: RecapEntry[];
  /** Grouped by category ID (from checklist row IDs like "songs.001") */
  byCategory: CategoryGroup[];
  /** Grouped by area (when known) */
  byArea: AreaGroup[];
  /** Per-day counts */
  perDay: DaySummary[];
  /** Progress at start of range (Part A percent, when available) */
  progressStart?: number;
  /** Progress at end of range (Part A percent, when available) */
  progressEnd?: number;
  /** Total collected in range */
  total: number;
}

/** Read log entries from JSONL files in a date range. Handles month boundaries. */
export function readLogRange(
  logDir: string,
  start: Date,
  end: Date
): Array<LogEntry & { at: string }> {
  const files = new Set<string>();
  // Generate all YYYY-MM file names in the range
  let y = start.getFullYear();
  let m = start.getMonth();
  const endY = end.getFullYear();
  const endM = end.getMonth();

  while (y < endY || (y === endY && m <= endM)) {
    const f = `changes-${y}-${String(m + 1).padStart(2, '0')}.jsonl`;
    files.add(f);
    m++;
    if (m > 11) { m = 0; y++; }
  }

  const entries: Array<LogEntry & { at: string }> = [];
  for (const f of files) {
    const p = `${logDir}/${f}`;
    if (!fs.existsSync(p)) continue;
    const text = fs.readFileSync(p, 'utf8');
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      try {
        const e = JSON.parse(line) as LogEntry & { at: string };
        const t = new Date(e.at);
        if (t >= start && t <= end) entries.push(e);
      } catch {
        // Skip broken lines
      }
    }
  }
  return entries.sort((a, b) => a.at.localeCompare(b.at));
}

/** Build a recap from log entries for a specific slot (or all when slot is null). */
export function buildRecap(
  entries: Array<LogEntry & { at: string }>,
  slot: string | null
): RecapSummary {
  // Track which items are collected (manual ticks count, un-ticks remove)
  const collected = new Map<string, RecapEntry>();

  for (const e of entries) {
    if (e.kind === 'change') {
      // Filter by slot if specified
      if (slot !== null && e.slot !== slot) continue;
      // Known rows that became true
      for (const row of e.known) {
        if (row.old === 'false' && row.new === 'true' && row.entries) {
          for (const id of row.entries) {
            if (!collected.has(id)) {
              collected.set(id, { id, when: new Date(e.at), area: e.area, manual: false });
            }
          }
        }
      }
    } else if (e.kind === 'manual') {
      // Filter by slot if specified
      if (slot !== null && e.slot !== slot) continue;
      if (e.ticked) {
        collected.set(e.item, { id: e.item, when: new Date(e.at), manual: true });
      } else {
        collected.delete(e.item);
      }
    }
  }

  const items = Array.from(collected.values()).sort((a, b) => a.when.getTime() - b.when.getTime());

  // Group by category (parse ID like "songs.001" → "songs")
  const byCategory = new Map<string, RecapEntry[]>();
  for (const item of items) {
    const cat = item.id.split('.')[0] ?? 'unknown';
    const list = byCategory.get(cat) ?? [];
    list.push(item);
    byCategory.set(cat, list);
  }

  // Group by area
  const byArea = new Map<string, RecapEntry[]>();
  for (const item of items) {
    if (!item.area) continue;
    const list = byArea.get(item.area) ?? [];
    list.push(item);
    byArea.set(item.area, list);
  }

  // Per-day counts
  const perDay = new Map<string, number>();
  for (const item of items) {
    const date = item.when.toISOString().split('T')[0]!;
    perDay.set(date, (perDay.get(date) ?? 0) + 1);
  }

  return {
    collected: items,
    byCategory: Array.from(byCategory.entries()).map(([category, items]) => ({ category, items })),
    byArea: Array.from(byArea.entries()).map(([area, items]) => ({ area, items })),
    perDay: Array.from(perDay.entries()).map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date)),
    total: items.length,
  };
}

/** Build a recap for the last N days (default 7) for a slot. */
export function buildWeeklyRecap(
  logDir: string,
  slot: string | null,
  days = 7
): RecapSummary {
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - days);
  const entries = readLogRange(logDir, start, end);
  return buildRecap(entries, slot);
}
