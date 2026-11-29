import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { readLogRange, buildRecap, buildWeeklyRecap } from '../src/core/recap';
import type { LogEntry } from '../src/main/changelog';

describe('recap', () => {
  it('reads entries from a date range, handling month boundaries', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-recap-'));

    // Write entries across two months
    const nov = path.join(dir, 'changes-2026-11.jsonl');
    const dec = path.join(dir, 'changes-2026-12.jsonl');
    fs.writeFileSync(nov, JSON.stringify({ at: '2026-11-25T10:00:00Z', kind: 'manual', item: 'songs.001', ticked: true }) + '\n');
    fs.writeFileSync(dec, JSON.stringify({ at: '2026-12-02T10:00:00Z', kind: 'manual', item: 'songs.002', ticked: true }) + '\n');

    const entries = readLogRange(dir, new Date('2026-11-20'), new Date('2026-12-05'));
    expect(entries).toHaveLength(2);
    expect(entries[0]!.at).toBe('2026-11-25T10:00:00Z');
    expect(entries[1]!.at).toBe('2026-12-02T10:00:00Z');

    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('skips broken lines gracefully', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-recap-'));
    const f = path.join(dir, 'changes-2026-11.jsonl');
    fs.writeFileSync(f, 'not json\n' + JSON.stringify({ at: '2026-11-25T10:00:00Z', kind: 'manual', item: 'x', ticked: true }) + '\n');

    const entries = readLogRange(dir, new Date('2026-11-20'), new Date('2026-12-01'));
    expect(entries).toHaveLength(1);

    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('builds recap from manual ticks', () => {
    const entries: Array<LogEntry & { at: string }> = [
      { at: '2026-11-25T10:00:00Z', kind: 'manual', item: 'songs.001', ticked: true },
      { at: '2026-11-26T10:00:00Z', kind: 'manual', item: 'hearts.005', ticked: true },
    ];

    const recap = buildRecap(entries, null);
    expect(recap.total).toBe(2);
    expect(recap.collected).toHaveLength(2);
    expect(recap.collected[0]!.id).toBe('songs.001');
    expect(recap.collected[0]!.manual).toBe(true);
  });

  it('tracks manual un-ticks (removes items)', () => {
    const entries: Array<LogEntry & { at: string }> = [
      { at: '2026-11-25T10:00:00Z', kind: 'manual', item: 'songs.001', ticked: true },
      { at: '2026-11-26T10:00:00Z', kind: 'manual', item: 'songs.001', ticked: false },
    ];

    const recap = buildRecap(entries, null);
    expect(recap.total).toBe(0);
  });

  it('extracts collected items from change events (known rows that became true)', () => {
    const entries: Array<LogEntry & { at: string }> = [
      {
        at: '2026-11-25T10:00:00Z',
        kind: 'change',
        source: 'save',
        area: 'Field',
        known: [
          { key: '0x1', type: 'Bool', old: 'false', new: 'true', entries: ['songs.001', 'songs.002'] },
          { key: '0x2', type: 'Bool', old: 'true', new: 'true' }, // unchanged, skip
          { key: '0x3', type: 'Bool', old: 'false', new: 'true' }, // no entries, skip
        ],
        unknown: [],
        unknownTotal: 0,
      },
    ];

    const recap = buildRecap(entries, null);
    expect(recap.total).toBe(2);
    expect(recap.collected.map(e => e.id).sort()).toEqual(['songs.001', 'songs.002']);
    expect(recap.collected[0]!.area).toBe('Field');
    expect(recap.collected[0]!.manual).toBe(false);
  });

  it('filters by slot when specified', () => {
    const entries: Array<LogEntry & { at: string }> = [
      { at: '2026-11-25T10:00:00Z', kind: 'manual', item: 'songs.001', ticked: true, slot: 'slot_00' },
      { at: '2026-11-26T10:00:00Z', kind: 'manual', item: 'songs.002', ticked: true, slot: 'slot_01' },
      { at: '2026-11-27T10:00:00Z', kind: 'manual', item: 'songs.003', ticked: true },
    ];

    const recap = buildRecap(entries, 'slot_00');
    expect(recap.total).toBe(1);
    expect(recap.collected[0]!.id).toBe('songs.001');
  });

  it('groups by category (from ID prefix)', () => {
    const entries: Array<LogEntry & { at: string }> = [
      { at: '2026-11-25T10:00:00Z', kind: 'manual', item: 'songs.001', ticked: true },
      { at: '2026-11-26T10:00:00Z', kind: 'manual', item: 'songs.002', ticked: true },
      { at: '2026-11-27T10:00:00Z', kind: 'manual', item: 'hearts.001', ticked: true },
    ];

    const recap = buildRecap(entries, null);
    expect(recap.byCategory).toHaveLength(2);
    const songs = recap.byCategory.find(c => c.category === 'songs');
    expect(songs?.items).toHaveLength(2);
    const hearts = recap.byCategory.find(c => c.category === 'hearts');
    expect(hearts?.items).toHaveLength(1);
  });

  it('groups by area when known', () => {
    const entries: Array<LogEntry & { at: string }> = [
      {
        at: '2026-11-25T10:00:00Z',
        kind: 'change',
        source: 'save',
        area: 'Field',
        known: [{ key: '0x1', type: 'Bool', old: 'false', new: 'true', entries: ['x.001'] }],
        unknown: [],
        unknownTotal: 0,
      },
      {
        at: '2026-11-26T10:00:00Z',
        kind: 'change',
        source: 'save',
        area: 'Forest',
        known: [{ key: '0x2', type: 'Bool', old: 'false', new: 'true', entries: ['x.002'] }],
        unknown: [],
        unknownTotal: 0,
      },
    ];

    const recap = buildRecap(entries, null);
    expect(recap.byArea).toHaveLength(2);
    expect(recap.byArea.find(a => a.area === 'Field')?.items).toHaveLength(1);
  });

  it('counts per day', () => {
    const entries: Array<LogEntry & { at: string }> = [
      { at: '2026-11-25T10:00:00Z', kind: 'manual', item: 'x.001', ticked: true },
      { at: '2026-11-25T14:00:00Z', kind: 'manual', item: 'x.002', ticked: true },
      { at: '2026-11-26T10:00:00Z', kind: 'manual', item: 'x.003', ticked: true },
    ];

    const recap = buildRecap(entries, null);
    expect(recap.perDay).toHaveLength(2);
    expect(recap.perDay[0]).toEqual({ date: '2026-11-25', count: 2 });
    expect(recap.perDay[1]).toEqual({ date: '2026-11-26', count: 1 });
  });

  it('buildWeeklyRecap reads the last N days', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-recap-'));
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const f = path.join(dir, `changes-${y}-${m}.jsonl`);

    // Entry from 3 days ago
    const d = new Date(now);
    d.setDate(d.getDate() - 3);
    fs.writeFileSync(f, JSON.stringify({ at: d.toISOString(), kind: 'manual', item: 'x.001', ticked: true }) + '\n');

    const recap = buildWeeklyRecap(dir, null, 7);
    expect(recap.total).toBe(1);

    fs.rmSync(dir, { recursive: true, force: true });
  });
});
