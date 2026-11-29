// Item icons (direction update 2026-11-25; the set was committed in 9d7de9c):
// own two-tone SVG drawings, one per checklist iconId under assets/items/
// (test/icon-coverage.test.ts keeps the set complete). Tiles use the asset
// for item.iconId and fall back to the drawn line symbol / glyph only when an
// id is missing (stack tiles have no iconId).
const urls = import.meta.glob('./assets/items/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** iconId → asset URL */
export const itemIcons: Record<string, string> = Object.fromEntries(
  Object.entries(urls).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url]),
);
