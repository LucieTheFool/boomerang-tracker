import { describe, it, expect } from 'vitest';
import { categoryVisible, hiddenListFor, applyPreset, overlayFollows, setFollow, toggleCategory } from '../src/renderer/visibility';
import type { UiPrefs } from '../src/shared/types';

const base: UiPrefs = { mainHidden: [], overlayHidden: null, hideCollected: false, collapsed: [] };

describe('hiddenListFor', () => {
  it('main uses mainHidden', () => {
    expect(hiddenListFor({ ...base, mainHidden: ['a'] }, 'main')).toEqual(['a']);
  });
  it('overlay follows the main window while overlayHidden is null', () => {
    expect(hiddenListFor({ ...base, mainHidden: ['a'], overlayHidden: null }, 'overlay')).toEqual(['a']);
  });
  it('overlay uses its own set once chosen', () => {
    expect(hiddenListFor({ ...base, mainHidden: ['a'], overlayHidden: ['b'] }, 'overlay')).toEqual(['b']);
  });
  it('an empty overlay set shows everything there', () => {
    expect(hiddenListFor({ ...base, mainHidden: ['a'], overlayHidden: [] }, 'overlay')).toEqual([]);
  });
});

describe('categoryVisible', () => {
  it('shows an entry not in the hidden list', () => {
    expect(categoryVisible(base, { id: 'songs' }, 'main')).toBe(true);
  });
  it('hides an entry in the main hidden list', () => {
    expect(categoryVisible({ ...base, mainHidden: ['songs'] }, { id: 'songs' }, 'main')).toBe(false);
  });
  it('the main window also hides sidebarHidden rows', () => {
    expect(categoryVisible({ ...base, sidebarHidden: ['songs'] }, { id: 'songs' }, 'main')).toBe(false);
  });
  it('the overlay ignores sidebarHidden (it has no left bar)', () => {
    expect(categoryVisible({ ...base, sidebarHidden: ['songs'] }, { id: 'songs' }, 'overlay')).toBe(true);
  });
  it('the overlay follows the main window while unset', () => {
    expect(categoryVisible({ ...base, mainHidden: ['songs'] }, { id: 'songs' }, 'overlay')).toBe(false);
  });
  it('the overlay overrides the main window once set', () => {
    const p: UiPrefs = { ...base, mainHidden: ['songs'], overlayHidden: [] };
    expect(categoryVisible(p, { id: 'songs' }, 'overlay')).toBe(true);
    expect(categoryVisible(p, { id: 'songs' }, 'main')).toBe(false);
  });
});

describe('applyPreset', () => {
  const entries = [
    { id: 'songs', part: 'A' as const },
    { id: 'skulltula_rewards', part: 'B' as const },
    { id: 'dungeon_items', part: 'C' as const },
  ];
  it('A hides the B and C parts', () => {
    expect(applyPreset(base, entries, 'A').mainHidden).toEqual(['skulltula_rewards', 'dungeon_items']);
  });
  it('AB hides only the C part', () => {
    expect(applyPreset(base, entries, 'AB').mainHidden).toEqual(['dungeon_items']);
  });
  it('ABC hides nothing', () => {
    expect(applyPreset(base, entries, 'ABC').mainHidden).toEqual([]);
  });
  it('leaves the overlay set untouched', () => {
    expect(applyPreset({ ...base, overlayHidden: ['x'] }, entries, 'A').overlayHidden).toEqual(['x']);
  });
});

describe('overlayFollows', () => {
  it('follows while the overlay list is null', () => {
    expect(overlayFollows(base)).toBe(true);
  });
  it('stops following once a list is set, even an empty one', () => {
    expect(overlayFollows({ ...base, overlayHidden: [] })).toBe(false);
  });
});

describe('setFollow', () => {
  it('on: clears the overlay list', () => {
    expect(setFollow({ ...base, mainHidden: ['a'], overlayHidden: ['b'] }, true).overlayHidden).toBeNull();
  });
  it('off: seeds the overlay list with the list the overlay currently uses', () => {
    expect(setFollow({ ...base, mainHidden: ['a'] }, false).overlayHidden).toEqual(['a']);
    expect(setFollow({ ...base, mainHidden: ['a'], overlayHidden: ['b'] }, false).overlayHidden).toEqual(['b']);
  });
  it('does not touch the main window list', () => {
    expect(setFollow({ ...base, mainHidden: ['a'], overlayHidden: ['b'] }, false).mainHidden).toEqual(['a']);
  });
});

describe('toggleCategory', () => {
  it('main: toggles in mainHidden, leaves the overlay set alone', () => {
    const p: UiPrefs = { ...base, mainHidden: ['a'], overlayHidden: ['x'] };
    expect(toggleCategory(p, 'a', 'main').mainHidden).toEqual([]);
    expect(toggleCategory(p, 'b', 'main').mainHidden).toEqual(['a', 'b']);
    expect(toggleCategory(p, 'a', 'main').overlayHidden).toEqual(['x']);
  });
  it('overlay: while following, seeds the overlay list from main then toggles there', () => {
    const p: UiPrefs = { ...base, mainHidden: ['a'] };
    // a is hidden in main; ticking it on for the overlay seeds [a] and drops it
    expect(toggleCategory(p, 'a', 'overlay').overlayHidden).toEqual([]);
    // b was showing; ticking it off for the overlay keeps a hidden and hides b
    expect(toggleCategory(p, 'b', 'overlay').overlayHidden).toEqual(['a', 'b']);
  });
  it('overlay: once the list is set, toggles only the overlay list', () => {
    const p: UiPrefs = { ...base, mainHidden: ['a'], overlayHidden: ['b'] };
    expect(toggleCategory(p, 'b', 'overlay').overlayHidden).toEqual([]);
    expect(toggleCategory(p, 'b', 'overlay').mainHidden).toEqual(['a']);
  });
});
