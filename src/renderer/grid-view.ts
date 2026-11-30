// Grid filtering and grouping: filter tiles by "can get now" availability, and
// group cards by location (area). Both transformations preserve category colors,
// respect hide-collected and per-category visibility, and work together (location
// + can-get-now = what you can get, by place).
import type { AvailableEntry, TrackedCategory, ListOrder } from '../shared/types';
import type { Card, TileModel } from './view';
import { tileItems, buildCards } from './view';
import { dedupeSameAs } from './dedupe';
import { sortRows } from './order';

/**
 * Filter cards to show only tiles that are available right now (same logic as
 * the Can get now rail, including quest pairs and sameAs deduplication).
 */
export function filterCanGetNowCards(
  cards: Card[],
  available: AvailableEntry[],
  categoryVisible: (categoryId: string) => boolean
): Card[] {
  // Dedupe available entries using the same logic as CanGetNow
  const availableCategories = new Set(available.map(a => a.categoryId));
  const deduped = dedupeSameAs(available, cat => categoryVisible(cat) && availableCategories.has(cat));
  const availableIds = new Set(deduped.map(a => a.id));

  // For quest tiles: if the pickup is available, show the tile (even if turn-in isn't available yet)
  const pickupIds = new Set(deduped.filter(a => a.id.includes('.')).map(a => a.id));

  return cards
    .map(card => {
      const sections = card.sections.map(section => {
        const tiles = section.tiles.filter(tile => {
          if (tile.kind === 'quest') {
            // Show quest tile if the pickup is available
            return availableIds.has(tile.pickup.id);
          } else if (tile.kind === 'single') {
            return availableIds.has(tile.item.id);
          } else if (tile.kind === 'stack') {
            // Show stack if any member is available
            return tile.members.some(m => availableIds.has(m.item.id));
          } else {
            // Medal tiles: not shown in can-get-now filter
            return false;
          }
        });
        return { ...section, tiles };
      }).filter(s => s.tiles.length > 0);

      if (!sections.length) return null;

      // Recompute done/total counts for the filtered tiles
      let done = 0, total = 0;
      for (const s of sections) {
        for (const t of s.tiles) {
          if (t.kind === 'quest') {
            if (t.pickup.countsToward100 !== false) {
              total++;
              if (t.pickup.done) done++;
            }
            if (t.turnIn.countsToward100 !== false) {
              total++;
              if (t.turnIn.done) done++;
            }
          } else {
            const items = t.kind === 'single' ? [t.item] : t.kind === 'stack' ? t.members.map(m => m.item) : [];
            const counting = items.filter(i => i.countsToward100 !== false);
            total += counting.length;
            done += counting.filter(i => i.done).length;
          }
        }
      }

      return { ...card, sections, done, total };
    })
    .filter((c): c is Card => c !== null);
}

/**
 * Group cards by location (area). Tiles keep their category color and icon.
 * Cards are ordered by the given list order. Achievements are excluded.
 * Tiles without an area go in an "Anywhere" card at the end.
 */
export function groupByLocation(
  cards: Card[],
  order: ListOrder,
  currentArea?: string
): Card[] {
  // Exclude achievements (Part D) in location mode
  const cardsWithoutAchievements = cards.filter(c => c.part !== 'D');

  // Extract all tiles with their category info and area
  type TileWithMeta = {
    tile: TileModel;
    categoryId: string;
    categoryLabel: string;
    area?: string;
    distance?: number;
    here: boolean;
  };

  const tilesWithMeta: TileWithMeta[] = [];
  for (const card of cardsWithoutAchievements) {
    for (const section of card.sections) {
      for (const tile of section.tiles) {
        const items = tileItems(tile);
        // The tile's area: the logic region (same names as Can get now), else the row's chapter
        const area = items[0]?.logic?.region ?? items[0]?.region ?? items[0]?.chapter;
        const here = currentArea !== undefined && area === currentArea;
        tilesWithMeta.push({
          tile,
          categoryId: card.colorCat,
          categoryLabel: card.label,
          area,
          here,
        });
      }
    }
  }

  // Group by area
  const byArea = new Map<string, TileWithMeta[]>();
  for (const t of tilesWithMeta) {
    const key = t.area ?? 'Anywhere';
    byArea.set(key, [...(byArea.get(key) ?? []), t]);
  }

  // Sort areas: current area first (if order is 'nearest'), then by area name
  const sortedAreas = [...byArea.keys()].sort((a, b) => {
    if (order === 'nearest' && currentArea) {
      const aIsCurrent = a === currentArea;
      const bIsCurrent = b === currentArea;
      if (aIsCurrent && !bIsCurrent) return -1;
      if (!aIsCurrent && bIsCurrent) return 1;
    }
    // "Anywhere" always last
    if (a === 'Anywhere') return 1;
    if (b === 'Anywhere') return -1;
    return a.localeCompare(b);
  });

  // Create a card for each area
  const locationCards: Card[] = [];
  for (const area of sortedAreas) {
    const tiles = byArea.get(area)!;
    const sections = [{ tiles: tiles.map(t => t.tile) }];

    // Compute done/total counts
    let done = 0, total = 0;
    for (const tile of tiles.map(t => t.tile)) {
      if (tile.kind === 'quest') {
        if (tile.pickup.countsToward100 !== false) {
          total++;
          if (tile.pickup.done) done++;
        }
        if (tile.turnIn.countsToward100 !== false) {
          total++;
          if (tile.turnIn.done) done++;
        }
      } else {
        const items = tile.kind === 'single' ? [tile.item] : tile.kind === 'stack' ? tile.members.map(m => m.item) : [];
        const counting = items.filter(i => i.countsToward100 !== false);
        total += counting.length;
        done += counting.filter(i => i.done).length;
      }
    }

    // Use the first tile's category as the card's color (tiles keep their own colors)
    const firstCategoryId = tiles[0]?.categoryId ?? 'heart_pieces';

    locationCards.push({
      id: `location:${area}`,
      label: area,
      colorCat: firstCategoryId,
      part: 'A', // All location cards are treated as Part A
      kind: 'list',
      sections,
      done,
      total,
      sources: [], // Not sourced from a single category
    });
  }

  return locationCards;
}

/**
 * Returns the current area from state if known.
 */
export function getCurrentArea(available: AvailableEntry[]): string | undefined {
  const here = available.find(a => a.here);
  return here?.region;
}
