// The category table in src/renderer/icons.ts is the single source for the tile
// colours and for the --color-cat-<id> tokens in src/renderer/app.css (generated
// by scripts/gen-cat-tokens.ts). This test keeps them in sync: adding a category
// to icons.ts without running the generator fails the build, and a stale token
// for a removed category does too.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '..');

function categoryEntries(): Array<[id: string, color: string]> {
  const src = fs.readFileSync(path.join(root, 'src/renderer/icons.ts'), 'utf8');
  const table = src.slice(src.indexOf('const CATEGORY_STYLE'), src.indexOf('};', src.indexOf('const CATEGORY_STYLE')));
  if (!table) throw new Error('CATEGORY_STYLE table not found in src/renderer/icons.ts');
  return [...table.matchAll(/^\s{2}([a-z0-9_]+):\s*\{\s*color:\s*'(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))'/gm)].map(
    (m) => [m[1], m[2].toLowerCase()] as [string, string],
  );
}

const appCss = () => fs.readFileSync(path.join(root, 'src/renderer/app.css'), 'utf8');

describe('category colour tokens', () => {
  it('icons.ts still has a non-trivial category table', () => {
    expect(categoryEntries().length).toBeGreaterThan(10);
  });

  it('every category id has a --color-cat token with the same colour', () => {
    const missing: Array<[string, string]> = [];
    for (const [id, color] of categoryEntries()) {
      const m = appCss().match(new RegExp(`--color-cat-${id}:\\s*(#[0-9a-f]{3,6})`));
      if (!m || m[1].toLowerCase() !== color) missing.push([id, color]);
    }
    expect(missing).toEqual([]);
  });

  it('app.css has no --color-cat token without a category in icons.ts', () => {
    const ids = new Set(categoryEntries().map(([id]) => id));
    const stale = [...appCss().matchAll(/--color-cat-([a-z0-9_]+):/g)].map((m) => m[1]).filter((id) => !ids.has(id));
    expect(stale).toEqual([]);
  });
});
