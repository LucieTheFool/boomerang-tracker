import { describe, it, expect } from 'vitest';
import { DEFAULTS, cleanOverlay } from '../src/main/settings';
import {
  OVERLAY_SECTIONS_ALL,
  OVERLAY_MAX_ROWS_MIN,
  OVERLAY_MAX_ROWS_MAX,
  OVERLAY_DEFAULT_MAX_ROWS,
  OVERLAY_TEXT_SCALE_MIN,
  OVERLAY_TEXT_SCALE_MAX,
  OVERLAY_DEFAULT_TEXT_SCALE,
  cleanOverlaySections,
  clampOverlayMaxRows,
  clampOverlayTextScale,
  overlayView,
} from '../src/shared/types';

describe('cleanOverlaySections', () => {
  it('keeps each flag', () =>
    expect(cleanOverlaySections({ area: false, counters: true, list: false })).toEqual({ area: false, counters: true, list: false }));
  it('fills in a missing flag as on', () =>
    expect(cleanOverlaySections({ area: false })).toEqual({ area: false, counters: true, list: true }));
  it('turns a damaged flag on', () =>
    expect(cleanOverlaySections({ counters: 'no' })).toEqual({ ...OVERLAY_SECTIONS_ALL }));
  it('turns a non-object fully on', () =>
    expect(cleanOverlaySections('x')).toEqual(OVERLAY_SECTIONS_ALL));
});

describe('clampOverlayMaxRows', () => {
  it('keeps a value in range', () => expect(clampOverlayMaxRows(5)).toBe(5));
  it.each([
    ['below the minimum', 0, OVERLAY_MAX_ROWS_MIN],
    ['above the maximum', 99, OVERLAY_MAX_ROWS_MAX],
  ])('maps %s to %s', (_n, bad, good) => expect(clampOverlayMaxRows(bad)).toBe(good));
  it('rounds a fractional row count', () => expect(clampOverlayMaxRows(7.6)).toBe(8));
  it.each([
    ['a string', '5'],
    ['NaN', NaN],
    ['null', null],
    ['an array', [5]],
  ])('maps %s to the default', (_n, bad) => expect(clampOverlayMaxRows(bad)).toBe(OVERLAY_DEFAULT_MAX_ROWS));
});

describe('clampOverlayTextScale', () => {
  it('keeps a value in range', () => expect(clampOverlayTextScale(1.2)).toBe(1.2));
  it.each([
    ['below the minimum', 0.1, OVERLAY_TEXT_SCALE_MIN],
    ['above the maximum', 2, OVERLAY_TEXT_SCALE_MAX],
  ])('maps %s to %s', (_n, bad, good) => expect(clampOverlayTextScale(bad)).toBe(good));
  it.each([
    ['a string', '1'],
    ['NaN', NaN],
    ['null', null],
  ])('maps %s to the default', (_n, bad) => expect(clampOverlayTextScale(bad)).toBe(OVERLAY_DEFAULT_TEXT_SCALE));
});

describe('overlayView (built-in defaults over stored values)', () => {
  it('maps absent values to the built-in defaults', () =>
    expect(overlayView(undefined)).toEqual({
      sections: { ...OVERLAY_SECTIONS_ALL },
      maxRows: OVERLAY_DEFAULT_MAX_ROWS,
      textScale: OVERLAY_DEFAULT_TEXT_SCALE,
    }));
  it('keeps good stored values', () => {
    const v = overlayView({ sections: { area: false, counters: true, list: true }, maxRows: 5, textScale: 1.4 });
    expect(v).toEqual({ sections: { area: false, counters: true, list: true }, maxRows: 5, textScale: 1.4 });
  });
  it('repairs damaged stored values', () => {
    const v = overlayView({ sections: 1 as unknown as never, maxRows: 'x' as unknown as never, textScale: NaN });
    expect(v).toEqual({
      sections: { ...OVERLAY_SECTIONS_ALL },
      maxRows: OVERLAY_DEFAULT_MAX_ROWS,
      textScale: OVERLAY_DEFAULT_TEXT_SCALE,
    });
  });
});

describe('cleanOverlay (overlay display options)', () => {
  it('keeps good display options', () => {
    const o = {
      opacity: 0.85, locked: true, mode: 'counters',
      sections: { area: false, counters: true, list: true }, maxRows: 5, textScale: 1.4,
    };
    expect(cleanOverlay(o)).toEqual(o);
  });
  it('repairs damaged display options to the defaults', () => {
    const o = cleanOverlay({ opacity: 0.85, locked: true, mode: 'counters', sections: 'no', maxRows: 99, textScale: 0.1 });
    expect(o.sections).toEqual(OVERLAY_SECTIONS_ALL);
    expect(o.maxRows).toBe(OVERLAY_MAX_ROWS_MAX);
    expect(o.textScale).toBe(OVERLAY_TEXT_SCALE_MIN);
  });
  it('keeps old settings untouched (nothing stored yet)', () => {
    expect(cleanOverlay({ opacity: 0.85, locked: true, mode: 'counters' })).toEqual(DEFAULTS.overlay);
    const o = cleanOverlay({});
    expect('sections' in o).toBe(false);
    expect('maxRows' in o).toBe(false);
    expect('textScale' in o).toBe(false);
  });
});
