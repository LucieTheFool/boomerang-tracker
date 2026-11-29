import { describe, it, expect } from 'vitest';

describe('prefs broadcasting logic', () => {
  it('filters sender from broadcast targets', () => {
    // Simulates the logic in main.ts prefs:set handler
    type MockWindow = { id: number; webContents: { id: number } };
    const windows: MockWindow[] = [
      { id: 1, webContents: { id: 101 } },
      { id: 2, webContents: { id: 102 } },
      { id: 3, webContents: { id: 103 } },
    ];
    const sender = windows[1].webContents; // window 2 is the sender

    // Filter out the sender
    const targets = windows.filter(w => w.webContents !== sender);

    expect(targets).toHaveLength(2);
    expect(targets.map(w => w.id)).toEqual([1, 3]);
    expect(targets.every(w => w.webContents !== sender)).toBe(true);
  });

  it('broadcasts to all windows when no sender match', () => {
    type MockWindow = { id: number; webContents: { id: number } };
    const windows: MockWindow[] = [
      { id: 1, webContents: { id: 101 } },
      { id: 2, webContents: { id: 102 } },
    ];
    const sender = { id: 999 }; // sender not in the list

    const targets = windows.filter(w => w.webContents !== sender);

    expect(targets).toHaveLength(2);
    expect(targets.map(w => w.id)).toEqual([1, 2]);
  });

  it('handles single window (sender only)', () => {
    type MockWindow = { id: number; webContents: { id: number } };
    const windows: MockWindow[] = [
      { id: 1, webContents: { id: 101 } },
    ];
    const sender = windows[0].webContents;

    const targets = windows.filter(w => w.webContents !== sender);

    expect(targets).toHaveLength(0);
  });

  it('handles empty window list', () => {
    type MockWindow = { id: number; webContents: { id: number } };
    const windows: MockWindow[] = [];
    const sender = { id: 101 };

    const targets = windows.filter(w => w.webContents !== sender);

    expect(targets).toHaveLength(0);
  });
});
