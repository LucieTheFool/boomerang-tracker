// Stable part-B, part-C, and part-D category ids. These categories are never merged into
// other cards, so a category id equals its card id here. The settings migration
// folds the old showParts gate into the per-surface hidden lists using these, and
// the part preset hides everything outside a part. Must stay in sync with the
// "part" field in data/checklist.json — test/visibility-migration.test.ts asserts it.
export const PART_B_CATEGORIES = ['skulltula_rewards', 'child_trade', 'adult_trade', 'magic_beans_planted'] as const;
export const PART_C_CATEGORIES = ['dungeon_items', 'room_keys', 'amiibo_masks'] as const;
export const PART_D_CATEGORIES = ['threads_of_time', 'hall_of_fallen_foes', 'my_play_data_citizen_of_hyrule', 'my_play_data_monsters_bane', 'my_play_data_wealthy_one', 'my_play_data_distance_trekker', 'my_play_data_lover_of_luxury', 'my_play_data_economizer', 'my_play_data_magic_user', 'my_play_data_treasure_hunter', 'my_play_data_quest_challenger', 'my_play_data_token_collector', 'my_play_data_traveler', 'my_play_data_social_butterfly', 'my_play_data_hero_of_historic_battles', 'my_play_data_game_player', 'my_play_data_angler', 'my_play_data_grass_slasher', 'my_play_data_crusher', 'my_play_data_musician', 'my_play_data_explorer', 'my_play_data_amiibo_enthusiast', 'my_play_data_hall_conqueror'] as const;

// The part gate as shipped: quest progress shown, extras hidden until opted in.
// Used as the default for an old settings file that has no showParts block.
export const DEFAULT_PARTS_ON = { B: true, C: false } as const;
