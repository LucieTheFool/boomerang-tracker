// Display grouping: how checklist categories are merged into cards on screen.
// Purely visual. Every checklist row still exists and counts toward 100%.
import type { TrackedCategory, TrackedItem } from '../shared/types';
import { categorySymbol } from './symbols';

/** One tile: a single checklist row, or a stack of rows shown as one tile with a level. */
export type TileModel =
  | { kind: 'single'; key: string; categoryId: string; item: TrackedItem }
  | { kind: 'stack'; key: string; categoryId: string; label: string; iconName: string; members: { categoryLabel: string; item: TrackedItem }[] }
  | { kind: 'quest'; key: string; categoryId: string; pickup: TrackedItem; turnIn: TrackedItem }
  | { kind: 'medal'; key: string; categoryId: string; label: string; value: number | null; max: number; unit?: string; displayUnit?: string; tiers: Array<{ name: string; threshold: number }>; currentTier: string | null; confidence?: string };

export interface Section { title?: string; style?: 'major' | 'numbered'; tiles: TileModel[] }

export interface Card {
  id: string;
  label: string;
  colorCat: string; // category id used for colour
  part: 'A' | 'B' | 'C' | 'D';
  kind: 'list' | 'counter';
  sections: Section[];
  done: number;
  total: number;
  hint?: string;
  value?: number | null;
  max?: number;
  counterConfidence?: string;
  unit?: string;
  displayUnit?: string;
  wide?: boolean;
  symbol?: string; // category symbol in the head (counter cards, which have no item tiles of their own)
  tiers?: Array<{ name: string; threshold: number }>; // achievement medal tiers (bronze/silver/gold/master)
  currentTier?: string | null; // achieved tier based on value
  sources: string[]; // checklist categories this card is built from (1:1 for unmerged cards)
}

const single = (c: TrackedCategory, item: TrackedItem): TileModel => ({ kind: 'single', key: item.id, categoryId: c.id, item });

export function buildCards(cats: TrackedCategory[]): Card[] {
  const byId = new Map(cats.map(c => [c.id, c]));
  const get = (id: string) => byId.get(id);
  const used = new Set<string>();
  const cards: Card[] = [];
  const row = (cat: string, n: number) => get(cat)?.items.find(i => i.number === n);
  const member = (cat: string, n: number) => { const it = row(cat, n); return it ? [{ categoryLabel: get(cat)!.label, item: it }] : []; };
  const stack = (key: string, label: string, iconName: string, colorCat: string, members: { categoryLabel: string; item: TrackedItem }[]): TileModel | null =>
    members.length ? { kind: 'stack', key, categoryId: colorCat, label, iconName, members } : null;
  const count = (sections: Section[]) => {
    let done = 0, total = 0;
    for (const s of sections) for (const t of s.tiles) {
      if (t.kind === 'medal') {
        // Medal tiles: count medals at Bronze or better
        total++;
        if (t.currentTier && t.currentTier !== 'none') done++;
      } else if (t.kind === 'quest') {
        // Quest tiles: both pickup and turn-in count toward 100% (unless countsToward100 === false)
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
    return { done, total };
  };
  const push = (id: string, label: string, colorCat: string, part: Card['part'], sections: Section[], extra: Partial<Card> = {}, sources: string[] = []) => {
    sources.forEach(s => used.add(s));
    const live = sections.filter(s => s.tiles.length);
    if (!live.length) return;
    cards.push({ id, label, colorCat, part, kind: 'list', sections: live, ...count(live), sources, ...extra });
  };
  const all = (id: string, style?: Section['style'], title?: string): Section => {
    const c = get(id);
    return { title, style, tiles: c ? c.items.map(i => single(c, i)) : [] };
  };
  const withQuests = (id: string, style?: Section['style'], title?: string): Section => {
    const c = get(id);
    if (!c) return { title, style, tiles: [] };
    const tiles: TileModel[] = [];
    const turnInIds = new Set(c.items.filter(i => i.stageOf).map(i => i.id));
    for (const item of c.items) {
      if (turnInIds.has(item.id)) continue; // skip turn-ins; they're paired below
      const turnIn = c.items.find(t => t.stageOf === item.id);
      if (turnIn) {
        tiles.push({ kind: 'quest', key: item.id, categoryId: c.id, pickup: item, turnIn });
      } else {
        tiles.push(single(c, item));
      }
    }
    return { title, style, tiles };
  };

  // Hearts: containers and pieces as separate cards — they pack better and read cleaner.
  push('hearts', 'Hearts', 'heart_containers', 'A', [all('heart_containers', 'major')],
    { hint: get('heart_containers')?.hint }, ['heart_containers']);
  push('heart_pieces', 'Pieces of Heart', 'heart_pieces', 'A', [all('heart_pieces', 'numbered')],
    { hint: get('heart_pieces')?.hint }, ['heart_pieces']);

  push('gold_skulltulas', 'Gold Skulltulas', 'gold_skulltulas', 'A', [all('gold_skulltulas', 'numbered')],
    { hint: get('gold_skulltulas')?.hint }, ['gold_skulltulas']);

  push('songs', 'Songs', 'songs', 'A', [all('songs')], {}, ['songs']);

  // Equipment (with its key item) plus separate cards for masks and stones & medallions.
  push('equipment', 'Equipment', 'equipment', 'A', [all('equipment'), all('key_items', undefined, 'Key item')],
    {}, ['equipment', 'key_items']);
  push('masks', 'Masks', 'masks', 'A', [withQuests('masks')], {}, ['masks']);
  push('stones_medallions', 'Stones & Medallions', 'stones_medallions', 'A', [all('stones_medallions')], {}, ['stones_medallions']);

  // Items, with capacity upgrades folded into their item, plus Wallet and Bottles stacks.
  const items = get('items');
  if (items) {
    const UPGRADES: Record<number, { label: string; caps: number[] }> = {
      1: { label: 'Fairy Slingshot', caps: [7, 8] },
      2: { label: 'Fairy Bow', caps: [9, 10] },
      13: { label: 'Bomb Bag', caps: [4, 5, 6] },
      15: { label: 'Deku Sticks', caps: [11, 12] },
      16: { label: 'Deku Nuts', caps: [13, 14] },
    };
    const tiles: TileModel[] = [];
    for (const it of items.items) {
      const up = UPGRADES[it.number];
      if (!up) { tiles.push(single(items, it)); continue; }
      const t = stack(`stack:${it.id}`, up.label, it.name, 'items', [{ categoryLabel: 'Items', item: it }, ...up.caps.flatMap(n => member('capacity', n))]);
      if (t) tiles.push(t);
    }
    const wallet = stack('stack:wallet', 'Wallet', 'Wallet', 'capacity', [1, 2, 3].flatMap(n => member('capacity', n)));
    const bottles = stack('stack:bottles', 'Bottles', 'Bottle', 'bottles', [1, 2, 3, 4, 5].flatMap(n => member('bottles', n)));
    if (wallet) tiles.push(wallet);
    if (bottles) tiles.push(bottles);
    push('items', 'Items', 'items', 'A', [{ tiles }], {}, ['items', 'capacity', 'bottles']);
  }

  push('great_fairies', 'Great Fairies', 'great_fairies', 'A', [all('great_fairies')], {}, ['great_fairies']);
  push('dungeons', 'Dungeons Cleared', 'dungeons', 'A', [all('dungeons')], {}, ['dungeons']);
  push('bosses', 'Bosses', 'bosses', 'A', [all('bosses')], {}, ['bosses']);
  push('mini_bosses', 'Mini-bosses', 'mini_bosses', 'A', [all('mini_bosses')], {}, ['mini_bosses']);

  // Achievements: merge all 21 my_play_data_* medal categories into one card with tiles.
  const medalCats = cats.filter(c => c.id.startsWith('my_play_data_') && c.id !== 'my_play_data_quiz_enthusiast');
  if (medalCats.length) {
    const medalTiles: TileModel[] = medalCats.map(c => ({
      kind: 'medal' as const,
      key: c.id,
      categoryId: 'achievements',
      label: c.label,
      value: c.value ?? null,
      max: c.max ?? 0,
      unit: c.unit,
      displayUnit: c.displayUnit,
      tiers: c.tiers ?? [],
      currentTier: c.currentTier ?? null,
      confidence: c.counterConfidence,
    }));
    medalCats.forEach(c => used.add(c.id));
    push('achievements', 'Achievements', 'achievements', 'D', [{ tiles: medalTiles }], {}, medalCats.map(c => c.id));
  }

  // Everything not merged above keeps its own card, in checklist order.
  for (const c of cats) {
    if (used.has(c.id)) continue;
    if (c.kind === 'counter') {
      // Counter cards: the save count in the head, plus one tile per known location (spots).
      const sections: Section[] = c.spots?.length ? [{ title: 'Locations', tiles: c.spots.map(i => single(c, i)) }] : [];
      cards.push({ id: c.id, label: c.label, colorCat: c.id, part: c.part, kind: 'counter', symbol: categorySymbol(c.id), sections, done: c.done, total: c.total, value: c.value, max: c.max, counterConfidence: c.counterConfidence, unit: c.unit, displayUnit: c.displayUnit, tiers: c.tiers, currentTier: c.currentTier, sources: [c.id] });
    } else {
      // Use withQuests for categories with quest chains (pickup + turn-in pairs).
      const hasQuests = c.items.some(i => i.stageOf);
      push(c.id, c.label, c.id, c.part, [hasQuests ? withQuests(c.id) : all(c.id)], { hint: c.hint }, [c.id]);
    }
  }
  // Keep Part A cards in the order above, then B, C, and D.
  const order = { A: 0, B: 1, C: 2, D: 3 };
  return cards.sort((a, b) => order[a.part] - order[b.part]);
}

/** Every item in a card (for hide-collected and selection lookups). */
export const tileItems = (t: TileModel) => (
  t.kind === 'single' ? [t.item]
  : t.kind === 'stack' ? t.members.map(m => m.item)
  : t.kind === 'quest' ? [t.pickup, t.turnIn]
  : []
);

/** A tile counts as collected for "hide collected": every item done, or a medal at its top tier (Master). Quest tiles are collected when the turn-in is done. */
export const tileCollected = (t: TileModel): boolean =>
  t.kind === 'medal' ? t.currentTier === 'master'
  : t.kind === 'quest' ? t.turnIn.done
  : tileItems(t).every(x => x.done);

/** Check if a tile should be shown for Part D achievements based on confidence and showUnconfirmedAchievements setting. */
export function tileMatchesConfidenceFilter(tile: TileModel, showUnconfirmed: boolean): boolean {
  if (tile.kind === 'medal') {
    return showUnconfirmed || tile.confidence === 'confirmed';
  }
  if (tile.kind === 'single' || tile.kind === 'stack' || tile.kind === 'quest') {
    const items = tileItems(tile);
    return showUnconfirmed || items.every(it => it.confidence === 'confirmed');
  }
  return true;
}

/** Compute visible done/total counts for a card after applying confidence filtering (Part D only). */
/** The counts a card shows (sidebar and card header use the same numbers): medals reached
 *  (Bronze or better) for the Achievements card, otherwise the entries left after the
 *  unconfirmed-achievements filter. */
export function cardCounts(card: Card, showUnconfirmed: boolean): { done: number; total: number } {
  if (card.id === 'achievements') {
    const medals = card.sections.flatMap(s => s.tiles).filter(t => t.kind === 'medal' && tileMatchesConfidenceFilter(t, showUnconfirmed));
    return { done: medals.filter(t => t.kind === 'medal' && t.currentTier).length, total: medals.length };
  }
  return visibleCounts(card, showUnconfirmed);
}

export function visibleCounts(card: Card, showUnconfirmed: boolean): { done: number; total: number } {
  if (card.part !== 'D' || showUnconfirmed) {
    return { done: card.done, total: card.total };
  }
  let done = 0, total = 0;
  for (const s of card.sections) {
    for (const t of s.tiles) {
      if (!tileMatchesConfidenceFilter(t, showUnconfirmed)) continue;
      const items = tileItems(t);
      total += items.length;
      done += items.filter(i => i.done).length;
    }
  }
  return { done, total };
}

/* Fit layout: the width a card gets on screen, in px. The tile geometry below
   must stay in sync with the .tile widths in styles.css (normal 62, major 74,
   numbered/small 38, gap 6). */
const TILE_GAP = 6;
const TILE_W = { normal: 62, major: 74, small: 38 } as const;
const CARD_PAD_X = 14; // .card horizontal padding, per side
const FIT_MIN_W = 160; // always wide enough for the header + counter
export const FIT_MAX_COLS = 10;

/**
 * Fit layout: a card is as wide as its widest section needs at about
 * sqrt(tiles) columns (capped at 10), so tiles fill the card instead of
 * floating with dead space.
 */
export function fitCardWidth(card: Pick<Card, 'sections'>): number {
  const maxN = card.sections.reduce((m, s) => Math.max(m, s.tiles.length), 0);
  const cols = Math.min(FIT_MAX_COLS, Math.max(1, Math.ceil(Math.sqrt(maxN))));
  let w = 0;
  for (const s of card.sections) {
    if (!s.tiles.length) continue;
    const unit = s.style === 'major' ? TILE_W.major : s.style === 'numbered' ? TILE_W.small : TILE_W.normal;
    const perRow = Math.min(s.tiles.length, cols);
    w = Math.max(w, perRow * unit + (perRow - 1) * TILE_GAP);
  }
  return Math.max(FIT_MIN_W, w + CARD_PAD_X * 2);
}
