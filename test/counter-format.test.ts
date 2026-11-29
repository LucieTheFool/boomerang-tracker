import { describe, it, expect } from 'vitest';
import { formatCounterValue, formatCount } from '../src/gamedata/detect.js';

describe('formatCounterValue', () => {
  it('formats 0 seconds as 0.0 h', () => {
    expect(formatCounterValue(0, 'seconds', 'hours')).toBe('0.0 h');
  });

  it('formats 83336 seconds as 23.1 h', () => {
    expect(formatCounterValue(83336, 'seconds', 'hours')).toBe('23.1 h');
  });

  it('formats 216000 seconds as 60.0 h', () => {
    expect(formatCounterValue(216000, 'seconds', 'hours')).toBe('60.0 h');
  });

  it('returns raw value when no unit conversion is specified', () => {
    expect(formatCounterValue(12345)).toBe('12345');
  });
});

describe('formatCount', () => {
  it('shows playtime in hours on both sides', () => {
    expect(formatCount({ done: 83336, total: 216000, unit: 'seconds', displayUnit: 'hours' })).toBe('23.1 h / 60.0 h');
  });
  it('keeps plain counts as done/total', () => {
    expect(formatCount({ done: 9, total: 10 })).toBe('9/10');
  });
});
