// Per-surface category visibility. The main window and the overlay each have their
// own hidden set (lists of card ids); the overlay follows the main window until the
// player picks an overlay set. A part is no longer a gate — it is a preset that seeds
// the hidden list, and every card stays individually toggleable.
import type { UiPrefs } from '../shared/types';

export type Surface = 'main' | 'overlay';
export type Preset = 'A' | 'AB' | 'ABC' | 'ABCD';

type Prefs = Pick<UiPrefs, 'mainHidden' | 'overlayHidden' | 'sidebarHidden'>;

/** The hidden list a surface uses. The overlay follows the main window while its
 *  own list is null (unset). */
export function hiddenListFor(prefs: Prefs, surface: Surface): string[] {
  return surface === 'main' ? prefs.mainHidden : (prefs.overlayHidden ?? prefs.mainHidden);
}

/** Whether a checklist entry (identified by id) shows on a surface. The main window
 *  additionally respects sidebarHidden (rows removed from the left bar entirely).
 *  For merged cards (with sources), the card is hidden if its id is in the hidden list,
 *  OR if all its source categories are hidden. */
export function categoryVisible(prefs: Prefs, entry: { id: string; sources?: string[] }, surface: Surface): boolean {
  if (surface === 'main' && (prefs.sidebarHidden ?? []).includes(entry.id)) return false;
  const hidden = hiddenListFor(prefs, surface);
  // Hide if the card's id is in the hidden list
  if (hidden.includes(entry.id)) return false;
  // For merged cards, also hide if all source categories are hidden
  if (entry.sources && entry.sources.length > 1) {
    return !entry.sources.every(src => hidden.includes(src));
  }
  return true;
}

/** Part preset: hide every entry whose part is not in the preset. Seeds mainHidden
 *  (leaving the overlay list untouched); it is a convenience, not a gate — each entry
 *  can still be toggled on or off afterwards. */
export function applyPreset(prefs: UiPrefs, entries: { id: string; part: 'A' | 'B' | 'C' | 'D' }[], preset: Preset): UiPrefs {
  const keep = new Set(preset.split(''));
  const mainHidden = entries.filter(e => !keep.has(e.part)).map(e => e.id);
  return { ...prefs, mainHidden, overlayHidden: prefs.overlayHidden };
}

/** The "Overlay follows the main window" switch: on while the overlay list is null. */
export function overlayFollows(prefs: Prefs): boolean {
  return prefs.overlayHidden === null;
}

/** Toggle the follow switch. Turning it off seeds the overlay list with the list the
 *  overlay currently uses, so the ticks don't jump. */
export function setFollow(prefs: UiPrefs, on: boolean): UiPrefs {
  return on ? { ...prefs, overlayHidden: null }
            : { ...prefs, overlayHidden: [...hiddenListFor(prefs, 'overlay')] };
}

/** Toggle one category's tick on one surface. A main-window click only touches
 *  mainHidden; an overlay click seeds the overlay list from the list it currently uses
 *  (follows main while unset), then toggles there. */
export function toggleCategory(prefs: UiPrefs, id: string, surface: Surface): UiPrefs {
  if (surface === 'main') {
    return { ...prefs, mainHidden: prefs.mainHidden.includes(id) ? prefs.mainHidden.filter(x => x !== id) : [...prefs.mainHidden, id] };
  }
  const overlay = prefs.overlayHidden ?? [...prefs.mainHidden];
  return { ...prefs, overlayHidden: overlay.includes(id) ? overlay.filter(x => x !== id) : [...overlay, id] };
}
