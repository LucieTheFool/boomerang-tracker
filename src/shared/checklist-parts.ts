// Stable part-B and part-C category ids. These categories are never merged into
// other cards, so a category id equals its card id here. The settings migration
// folds the old showParts gate into the per-surface hidden lists using these, and
// the part preset hides everything outside a part. Must stay in sync with the
// "part" field in data/checklist.json — test/visibility-migration.test.ts asserts it.
export const PART_B_CATEGORIES = ['skulltula_rewards', 'child_trade', 'adult_trade', 'magic_beans_planted'] as const;
export const PART_C_CATEGORIES = ['dungeon_items', 'room_keys', 'amiibo_masks', 'my_play_data_playtime'] as const;

// The part gate as shipped: quest progress shown, extras hidden until opted in.
// Used as the default for an old settings file that has no showParts block.
export const DEFAULT_PARTS_ON = { B: true, C: false } as const;
