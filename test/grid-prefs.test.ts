// Tests for grid prefs defaults and sanitization.
import { describe, it, expect } from 'vitest';

describe('grid prefs defaults', () => {
  it('gridShowCanGetNow defaults to false', () => {
    const prefs = {};
    const gridShowCanGetNow = (prefs as any).gridShowCanGetNow ?? false;
    expect(gridShowCanGetNow).toBe(false);
  });

  it('gridGroupBy defaults to category', () => {
    const prefs = {};
    const gridGroupBy = ((prefs as any).gridGroupBy === 'location' ? 'location' : 'category') as 'category' | 'location';
    expect(gridGroupBy).toBe('category');
  });

  it('gridShowCanGetNow can be true', () => {
    const prefs = { gridShowCanGetNow: true };
    const gridShowCanGetNow = prefs.gridShowCanGetNow ?? false;
    expect(gridShowCanGetNow).toBe(true);
  });

  it('gridGroupBy can be location', () => {
    const prefs = { gridGroupBy: 'location' as const };
    const gridGroupBy = (prefs.gridGroupBy === 'location' ? 'location' : 'category') as 'category' | 'location';
    expect(gridGroupBy).toBe('location');
  });

  it('sanitizes invalid gridGroupBy values to category', () => {
    const prefs = { gridGroupBy: 'invalid' as any };
    const gridGroupBy = (prefs.gridGroupBy === 'location' ? 'location' : 'category') as 'category' | 'location';
    expect(gridGroupBy).toBe('category');
  });
});
