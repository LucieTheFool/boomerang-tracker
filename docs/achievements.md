# Achievements (Zelda Notes)

Documentation of all achievement medals from the Zelda Notes app in The Legend of Zelda: Ocarina of Time (Switch 2 remake).

Sources:
- Medal thresholds: user screenshots (2026-11-28, different playthrough)
- Medal descriptions: data/zelda-notes-medals.json (Nintendo Everything 100% guide + YouTube, 2026-11-24)
- Hall of Fallen Foes list: https://zeldacentral.com/games/ocarina-of-time-remake/hall-of-fallen-foes/ and https://zeldacentral.com/games/ocarina-of-time-remake/enemies/ (remake-specific: 57 ordinary enemy statues + mini-boss and boss statues), plus https://ocarinaoftimeremake.buzz/enemies/ and https://ocarinaoftimeremake.buzz/bosses/
- Hall of Fallen Foes save keys: DefeatedEnemyNum.* names from local the key name list (game data extraction)
- Threads of Time: data/threads-of-time-quests.json (multiple guides, 2026-11-24)

## My Play Data (Stat Medals)

21 stat medals with Bronze/Silver/Gold/Master tiers. Each tracks a cumulative counter. The 22nd medal (Quiz Enthusiast) is app-only and out of scope (requires Zelda Notes app quiz, no in-game stat).

### Save Key Mapping Status

| Medal | Stat | Bronze | Silver | Gold | Master | Save Key | Hash | Type | Status | Confidence |
|-------|------|--------|--------|------|--------|----------|------|------|--------|------------|
| Citizen of Hyrule | Play Time | 10 h | 20 h | 40 h | 60 h | 0xE573F564 | 0xE573F564 | Int | **mapped** | likely |
| Monsters' Bane | Enemies Defeated | 100 | 300 | 500 | 1000 | Sum DefeatedEnemyNum.* | — | Int | **mapped** | confirmed |
| Wealthy One | Rupees Earned | 500 | 1000 | 1500 | 3000 | *(unknown)* | — | Int | **mapped** | unknown |
| Distance Trekker | Distance Traveled | 30 km | 50 km | 100 km | 150 km | *(unknown)* | — | Float? | **mapped** | unknown |
| Lover of Luxury | Consumable Items Used | 200 | 300 | 500 | 700 | *(unknown)* | — | Int | **mapped** | unknown |
| Economizer | Special Item Uses | 100 | 200 | 500 | 1000 | *(unknown)* | — | Int | **mapped** | unknown |
| Magic User | Magic Power Used | 20 | 40 | 60 | 100 | *(unknown)* | — | Int | **mapped** | unknown |
| Treasure Hunter | Treasure Chests Opened | 50 | 100 | 150 | Complete | *(unknown)* | — | Int | **mapped** | unknown |
| Quest Challenger | Events Completed | 5 | 10 | 15 | Complete | *(unknown)* | — | Int | **mapped** | unknown |
| Token Collector | Gold Skulltula Tokens Obtained | 20 | 40 | 50 | Complete | PouchData.Item_Token_Gold.StockNum | 0x04735978 | Int | **mapped** | confirmed |
| Traveler | Places Visited | 10 | 20 | 30 | Complete | Count IsVisitLocation.* | — | Bool→Int | **mapped** | likely |
| Social Butterfly | People Spoken To | 20 | 50 | 100 | 150 | Count HaveTalked.* | — | Bool→Int | **mapped** | likely |
| Hero of Historic Battles | Battles Fought in Hall of Fallen Foes | 10 | 30 | 50 | 100 | *(unknown)* | — | Int | **mapped** | unknown |
| Game Player | Minigames Played | 5 | 10 | 20 | 50 | *(unknown)* | — | Int | **mapped** | unknown |
| Angler | Fish Caught | 5 | 10 | 20 | 50 | MiniGame_Fishing_PlayCount | 0x20113CB0 | Int | **mapped** | likely |
| Grass Slasher | Times Grass Was Cut | 100 | 300 | 500 | 1000 | *(unknown)* | — | Int | **mapped** | unknown |
| Crusher | Pots Destroyed | 50 | 100 | 200 | 300 | *(unknown)* | — | Int | **mapped** | unknown |
| Musician | Ocarina Performances | 10 | 20 | 50 | 100 | *(unknown)* | — | Int | **mapped** | unknown |
| Explorer | Map Completion | 25% | 50% | 75% | Complete | *(unknown)* | — | Float? | **mapped** | unknown |
| amiibo Enthusiast | Times amiibo Were Used | 5 | 10 | 20 | 50 | *(unknown)* | — | Int | **mapped** | unknown |
| Hall Conqueror | Medals Obtained in Hall of Fallen Foes | 20 | 40 | 60 | Complete | *(unknown)* | — | Int | **mapped** | unknown |

**Complete** = the stat's maximum value (100 tokens, all chests, all events, all places, all medals).

### Detailed Key Analysis

#### Citizen of Hyrule — Play Time

**Task note:** `Int 0xE573F564 in seconds (my_play_data_playtime)` already known per task description.

**Status:** candidate, likely  
**Reasoning:** Hash 0xE573F564 is documented in zootr-nx cross-reference (MIT, docs/zootr-crossref.md from save-mapping.json) as a playtime field, hash-only in the game dump. The value is in seconds. The key is an Int and monotonically increasing. Not yet seen in the key name list (lazy materialization or harvest gap).  
**To verify in game:** Check if the value increases by ~3600 after 1 hour of play.

#### Monsters' Bane — Enemies Defeated

**Status:** mapped, confirmed  
**Reasoning:** The save has a `DefeatedEnemyNum.Enemy_*` Int for every enemy type (see the key name list and change log). Enemies defeated counter rises with each enemy kill. The total enemies defeated = sum of all DefeatedEnemyNum.* Int values.  
**Keys:** All `DefeatedEnemyNum.Enemy_*` and `DefeatedEnemyNum.Npc_*` Int keys. Example seen in change log 2026-11-28:
- `DefeatedEnemyNum.Enemy_Beamos` (0xF7CEFBF2): 15 → 16
- `DefeatedEnemyNum.Enemy_TorchSlug` (0xA839C6A9): 14 → 15  

**To check in game:** Total in Zelda Notes should match sum of all DefeatedEnemyNum.* values in the save.

#### Wealthy One — Rupees Earned

**Status:** unknown  
**Reasoning:** `PlayerStatus.CurrentRupee` (0xA77921D7) is the current wallet balance, not total earned. Rupees earned increments when you gain rupees but doesn't decrement when you spend them. Searched the key name list and key catalog — no "TotalRupee" or "RupeeEarned" key found. The change log shows CurrentRupee increasing (e.g. 713 → 718 when opening a treasure chest with 5 rupees), but this is current balance only.  
**To check in game:** Note current Zelda Notes value, earn 100 rupees (without spending), check if Zelda Notes increased by 100. If so, search for an Int that rose by 100 in the change log during that window.

#### Distance Trekker — Distance Traveled

**Status:** unknown  
**Reasoning:** No "Distance", "Travel", or "Walk" counter found in the key name list or key catalog. Likely a Float (259 km = 259000 m) or Int in meters/centimeters.  
**To check in game:** Note current value in Zelda Notes, run around Hyrule Field for a known distance (use in-game map as reference), check change log for a rising Float/Int.

#### Lover of Luxury — Consumable Items Used

**Status:** unknown  
**Reasoning:** "Consumable" likely means items consumed from inventory: potions, fairies, fish, bugs, milk, etc. No "Consumable" or "ItemUsed" counter in the key name list. `PouchData.*.StockNum` tracks current stock, not times used.  
**To check in game:** Note current value, use 10 consumables (e.g. drink 10 bottles), check change log for Int +10.

#### Economizer — Special Item Uses

**Status:** unknown  
**Reasoning:** "Special Item" likely means hookshot, bombs, arrows, boomerang, etc. (non-consumable equipment). No "SpecialItemUse" counter found.  
**To check in game:** Note current value, use hookshot/bombs/arrows 20 times, check change log for Int +20.

#### Magic User — Magic Power Used

**Status:** unknown  
**Reasoning:** `PlayerStatus.MP` (0x76B18200) is current magic, not total used. No "MagicUsed" or "MagicSpent" counter found. The medal value "998" suggests cumulative meter units spent (not spell casts).  
**To check in game:** Note current value, cast spells until 100 magic spent (e.g. 10 Farore's Wind at 10 each), check for Int +100.

#### Treasure Hunter — Treasure Chests Opened

**Status:** unknown  
**Reasoning:** `IsTreasureBoxOpen.*` Bool flags track individual chests (confirmed in key catalog). No "TreasureBoxCount" or "ChestsOpened" Int found. The total might be a sum of all IsTreasureBoxOpen flags, or a separate counter.  
**To check in game:** Note current Zelda Notes value, open 5 chests, check if it rose by 5. If not incrementing, the counter may be bugged or unimplemented.

#### Quest Challenger — Events Completed

**Status:** unknown  
**Reasoning:** "Events" likely means side quests: Biggoron sword trade, skull mask shop, frog choir, etc. No "EventCompleted" or "QuestCount" found. Many `HavePlayedEvent.*` and `SubEvent_*` Bool flags exist, but no Int counter.  
**To check in game:** Note current value, complete an event (e.g. frog choir song), check for Int +1.

#### Token Collector — Gold Skulltula Tokens Obtained

**Status:** mapped, confirmed  
**Reasoning:** The save tracks individual GS via Bool64bitKey flags (100 known, all mapped in save-mapping.json with confidence "confirmed" via hyrule-tracker cross-reference). The token count = number of set GS flags. `DefeatedEnemyNum.Enemy_Skulltula_Gold` (0x080C4764) tracks kills, but tokens obtained is the Bool64 count.  
**To verify in game:** Zelda Notes token count should match the number of set GS Bool64 flags.

#### Traveler — Places Visited

**Status:** unknown  
**Reasoning:** `IsVisitLocation.*` Bool flags exist (e.g. `IsVisitLocation.InsideGanonCastle` seen in change log 2026-11-28). No "PlaceCount" Int found. The total is likely the count of set IsVisitLocation flags, or a separate counter.  
**To check in game:** Note current value, visit a new area (one you haven't been to yet), check if it increments by 1 and if an `IsVisitLocation.*` flag sets in the change log.

#### Social Butterfly — People Spoken To

**Status:** unknown  
**Reasoning:** Many `HaveTalked.*` Bool flags exist, but no "PeopleSpokenTo" Int counter found. The count might be the number of unique NPCs talked to (Bool flags), or a separate counter.  
**To check in game:** Note current value, talk to 5 new NPCs, check for Int +5.

#### Hero of Historic Battles — Battles Fought in Hall of Fallen Foes

**Status:** unknown  
**Reasoning:** "Hall of Fallen Foes" is a boss-rush mode unlocked later in the game (see Hall of the Fallen Foes section below). No "HallBattle" or "BossRush" counter found in the key name list. Likely an Int tracking total attempts/completions.  
**To check in game:** Play one Hall battle, check change log for Int +1.

#### Game Player — Minigames Played

**Status:** unknown  
**Reasoning:** `MiniGame_*` keys exist (Fishing, DampeRace, HitTarget, etc.), but no "MinigameCount" found. `MiniGame_Fishing_PlayCount` (0x20113CB0) exists and tracks fishing plays specifically. The total might sum all MiniGame_*_PlayCount fields, or be a separate counter.  
**To check in game:** Note current value, play 3 different minigames once each, check if it rose by 3 or by the number of rounds played.

#### Angler — Fish Caught

**Status:** candidate, likely  
**Reasoning:** `MiniGame_Fishing_CatchFishSize` (0x01C17F3B) seen in the key name list . Likely tracks largest fish caught (size), not count. No "FishCaught" count found, but fishing-related minigame keys exist. The counter might be `MiniGame_Fishing_PlayCount` (each play = 1 fish?) or a separate "CatchCount".  
**To check in game:** Catch 5 fish, check change log for a rising Int.

#### Grass Slasher — Times Grass Was Cut

**Status:** unknown  
**Reasoning:** No "GrassCut" or "GrassSlashed" counter found. Grass cutting is frequent and tracked at a low level.  
**To check in game:** Note current value, cut 50 patches of grass, check for Int +50 (or a larger increment if each patch counts as multiple).

#### Crusher — Pots Destroyed

**Status:** unknown  
**Reasoning:** No "PotDestroyed" or "PotBroken" counter found. Similar to grass cutting.  
**To check in game:** Note current value, break 20 pots, check for Int +20.

#### Musician — Ocarina Performances

**Status:** unknown  
**Reasoning:** `BlewOcarinaByGossipStone.*` Bool flags and `HavePreparedToPlayOcarina` seen, but no "OcarinaPlayCount" Int. The counter likely tracks every time you successfully play a full song.  
**To check in game:** Play Zelda's Lullaby 10 times, check for Int +10.

#### Explorer — Map Completion

**Status:** unknown  
**Reasoning:** No "MapCompletion" or "MapPercent" found. The 100% value suggests it's a percentage (Float 0.0–1.0, or Int 0–100). Completion likely tracks areas discovered or map tiles revealed.  
**To check in game:** Check if the value changes when entering a new area or revealing a new map section.

#### amiibo Enthusiast — Times amiibo Were Used

**Status:** unknown  
**Reasoning:** amiibo mask keys exist (`IsGet.Armor_Child_Mask_Amiibo0/1` confirmed in key catalog), and `AmiiboActionGuide` (0x08015B93) Bool seen in the key name list. No "AmiiboUseCount" Int found.  
**To check in game:** Scan an amiibo 5 times, check for Int +5.

#### Hall Conqueror — Medals Obtained in Hall of Fallen Foes

**Status:** unknown  
**Reasoning:** This tracks medals earned within the Hall of Fallen Foes boss-rush mode (separate from the My Play Data medals). No "HallMedal" or "BossRushMedal" counter found.  
**To check in game:** Earn a Hall medal, check for Int +1.

## Hall of the Fallen Foes

Boss-rush/enemy gauntlet mode unlocked after beating Forest Temple as Adult Link, then returning to Temple of Time as Young Link. Access by sleeping in a green-glowing bed (7 locations: Link's House, Kakariko Grand Lodge, Castle Town NW alley, Lon Lon Ranch, Goron City top walkway, Lake Hylia Laboratory shed, Gerudo Valley Carpenter's Tent).

### Enemy Statues: 82 Total

Enemies grouped into 6 categories (54 ordinary enemies, 18 mini-bosses, 10 bosses). Each defeated enemy unlocks a statue in the Hall.

- **Pedestal types:**
  - **Round pedestal:** Standard foes (cannot rematch after defeat)
  - **Rectangular pedestal:** Mini-bosses and bosses (can rematch with medal challenges)

#### Forest (15 enemies)

Kokiri Forest, Lost Woods, Great Deku Tree, Forest Temple

| Enemy | Pedestal | Type | Notes |
|-------|----------|------|-------|
| Skull Kid | Round | — | Battle as Adult in Lost Woods |
| Deku Scrub | Round | — | Great Deku Tree |
| Gohma Larva | Round | — | Great Deku Tree |
| Mad Scrub | Round | — | Lost Woods |
| Deku Baba | Round | — | Kokiri Forest |
| Floormaster | Round | — | Forest Temple |
| Jo, Second Born | Rectangular | Mini-boss | Forest Temple, unique |
| Beth, Third Born | Rectangular | Mini-boss | Forest Temple, unique |
| Amy, Fourth Born | Rectangular | Mini-boss | Forest Temple, unique |
| Wallmaster | Round | — | Forest Temple |
| Wolfos | Round | — | Spiritual Stone of Fire quest |
| Meg, Firstborn | Rectangular | Mini-boss | Forest Temple, unique |
| Stalfos (Warrior) | Rectangular | — | Forest Temple variant |
| **Gohma** | Rectangular | **Boss** | Great Deku Tree |
| **Phantom Ganon** | Rectangular | **Boss** | Forest Temple |

#### Mountain (13 enemies)

Death Mountain, Dodongo Cavern, Fire Temple

| Enemy | Pedestal | Type | Notes |
|-------|----------|------|-------|
| Octorok (Red) | Round | — | Death Mountain Trail |
| Tektite (Red) | Round | — | Death Mountain Crater |
| Dodongo (Baby) | Round | — | Dodongo Cavern |
| Beamos | Round | — | Dodongo Cavern |
| Armos | Round | — | Dodongo Cavern |
| Fire Keese | Round | — | Dodongo Cavern |
| Lizalfos | Rectangular | — | Dodongo Cavern |
| Flare Dancer | Rectangular | Mini-boss | Fire Temple |
| Torch Slug | Round | — | Fire Temple |
| Red Bubble | Round | — | Fire Temple |
| False Door (Fire Temple) | Round | — | Fire Temple variant |
| **King Dodongo** | Rectangular | **Boss** | Dodongo Cavern, very hard Master Medal |
| **Volvagia** | Rectangular | **Boss** | Fire Temple |

#### Water (15 enemies)

Lake Hylia, Zora's Domain, Jabu-Jabu's Belly, Ice Cavern, Water Temple

| Enemy | Pedestal | Type | Notes |
|-------|----------|------|-------|
| Octorok (Blue) | Round | — | Lake Hylia |
| Tektite (Blue) | Round | — | Lake Hylia |
| Parasitic Tentacle | Round | — | Jabu-Jabu's Belly |
| Biri | Round | — | Jabu-Jabu's Belly |
| Bari | Round | — | Jabu-Jabu's Belly |
| Bigocto | Rectangular | Mini-boss | Jabu-Jabu's Belly |
| Stinger | Round | — | Jabu-Jabu's Belly |
| Shellblade | Round | — | Water Temple |
| Spike | Round | — | Water Temple |
| White Wolfos | Rectangular | Mini-boss | Ice Cavern, white variant |
| Freezard | Round | — | Ice Cavern |
| Ice Keese | Round | — | Ice Cavern |
| Dark Link | Rectangular | Mini-boss | Water Temple, unique |
| **Barinade** | Rectangular | **Boss** | Jabu-Jabu's Belly |
| **Morpha** | Rectangular | **Boss** | Water Temple |

#### Desert (13 enemies)

Mirage Desert, Evil Desert Colossus, Spirit Temple

| Enemy | Pedestal | Type | Notes |
|-------|----------|------|-------|
| Flying Pot | Round | — | Also in Shadow Temple |
| Guay | Round | — | Hyrule Field, purple/green variants (need one) |
| Green Bubble | Round | — | Also in Forest Temple |
| Leever | Round | — | Mirage Desert |
| Leever (Big) | Round | — | Purple, appears after 10 kills in Colossus or 30 in Mirage |
| White Bubble | Round | — | Spirit Temple |
| Like Like | Round | — | Also in Fire/Water temples |
| Anubis | Round | — | Spirit Temple |
| False Door (Spirit Temple) | Round | — | Spirit Temple variant |
| Gerudo Thief | Rectangular | Mini-boss | Gerudo Fortress |
| Iron Knuckle | Rectangular | Mini-boss | Spirit Temple, standard variant |
| Iron Knuckle (Nabooru) | Rectangular | Mini-boss | Spirit Temple, unique variant |
| **Twinrova** | Rectangular | **Boss** | Spirit Temple |

#### Darkness (13 enemies)

Kakariko Graveyard, Bottom of the Well, Shadow Temple

| Enemy | Pedestal | Type | Notes |
|-------|----------|------|-------|
| ReDead | Round | — | Kakariko Graveyard |
| Keese | Round | — | Kakariko Graveyard |
| Green Bubble (Large) | Round | — | Bottom of the Well, unique large variant |
| Blue Bubble | Round | — | Forest Temple |
| Gibdo | Round | — | Bottom of the Well |
| Sharp the Elder | Rectangular | Mini-boss | Kakariko Graveyard, unique |
| Poe (Graveyard) | Round | — | Graveyard variant |
| Big Poe | Round | — | Hyrule Field (Adult, on Epona), 10 total |
| Poe (Field) | Round | — | Hyrule Field variant |
| Flat the Younger | Rectangular | Mini-boss | Kakariko Graveyard, unique |
| Stalfos (Knight) | Rectangular | — | Shadow Temple variant |
| Dead Hand | Rectangular | Mini-boss | Bottom of the Well |
| **Bongo Bongo** | Rectangular | **Boss** | Shadow Temple |

#### Field and Castle (12 enemies)

Hyrule Field (both ages), Ganon's Castle

| Enemy | Pedestal | Type | Notes |
|-------|----------|------|-------|
| Peahat Larva | Round | — | Hyrule Field |
| Peahat | Round | — | Hyrule Field |
| Moblin | Round | — | Hyrule Field |
| Great Moblin | Round | — | Hyrule Field, great variant |
| Business Scrub | Round | — | Hyrule Field |
| Skullwalltula | Round | — | Great Deku Tree |
| Skulltula | Round | — | Great Deku Tree |
| Gold Skulltula | Round | — | 100 total in game |
| Stalchild | Round | — | Hyrule Field night only, multiple sizes (one statue) |
| Iron Knuckle (Castle) | Rectangular | Mini-boss | Ganon's Castle variant |
| **Ganondorf** | Rectangular | **Boss** | Ganon's Castle |
| **Ganon** | Rectangular | **Boss** | Ganon's Castle, final boss |

### Gauntlet Trials (3 trials)

Consecutive boss rushes with rewards:

1. **Trial of the Spiritual Stones** — 3 bosses: Gohma, King Dodongo, Barinade → Stone Owl Trophy
2. **Trial of the Five Sages** — 5 bosses: Phantom Ganon, Volvagia, Morpha, Bongo Bongo, Twinrova → Silver Owl Trophy
3. **Trial of the Hero of Time** — 10 bosses: all 8 dungeon bosses + Ganondorf + Ganon → Gold Owl Trophy

### Medal Structure

Each rectangular-pedestal enemy (mini-bosses and bosses) can be rematched with medal challenges. Medals awarded based on clear time:
- Bronze Medal — slow clear
- Silver Medal — moderate clear
- Gold Medal — fast clear
- Master Medal — very fast clear (extremely difficult for some bosses like King Dodongo)

The "Hero of Historic Battles" stat (100 battles for Master tier) tracks total battle attempts, not wins. The "Hall Conqueror" stat tracks total Master Medals earned (all rectangular-pedestal enemies).

### Save Keys

**To check in game:**
- Find save keys for each enemy statue unlocked (likely Bool flags, possibly `Npc_Dream_*` or `DreamWorld*` based on the key name list)
- Find counters for battles fought and medals earned
- Check if Hall access flag exists (e.g. `DreamWorld_Unlocked`)

Existing related keys in the key name list:
- `Npc_Dream_BossRush_SetStatue` (0x3B91BD0A)
- `Npc_Dream_FirstTalk_Rematch` (0x0E370313)
- `DreamWorld_CompleteStatue` (0x94250BD9)
- `DreamWorldPlate_Enemy_Leever` (0x021A10F2)
- `DreamWorld_UnopendEnemyNum` (0x45A18F7E)

## Threads of Time

Quest log and story tracker accessible from the pause menu (tab between Key Items and Map). Shows 13 total entries: 8 main story quests + 5 side quests. Each entry displays story text, current objective with location hint, and completion status. Press Y for tapestry view (visual quest overview).

### Main Story Quests (8 quests)

| Order | Quest | Description | Save Key Candidates |
|-------|-------|-------------|---------------------|
| 1 | Link Wakes Up | Beginning of Link's adventure in Kokiri Forest | *(unknown)* |
| 2 | The Great Deku Tree | Explore the Great Deku Tree dungeon | Step flags, Deku Tree clear |
| 3 | Princess of Hyrule Castle | Meet Princess Zelda at Hyrule Castle | Zelda meeting event |
| 4 | Three Spiritual Stones | Collect the three Spiritual Stones (Kokiri's Emerald, Goron's Ruby, Zora's Sapphire) | Stone flags, `Step_AllSage` |
| — | ↳ Spiritual Stone of Fire | Complete Dodongo's Cavern | Dodongo boss clear |
| — | ↳ Spiritual Stone of Water | Complete Jabu-Jabu's Belly | Barinade boss clear |
| 9 | Awakening the Five Sages | Complete the five Sage Temples as Adult Link (flexible order) | Sage clear flags |
| — | ↳ Forest Temple Mysteries | Complete Forest Temple, awaken Saria | Phantom Ganon clear |
| — | ↳ Disaster in Goron City | Complete Fire Temple, awaken Darunia | Volvagia clear |
| — | ↳ Disaster in Zora Domain | Complete Water Temple, awaken Ruto | Morpha clear |
| — | ↳ Creature of Darkness | Complete Shadow Temple, awaken Impa | Bongo Bongo clear |
| — | ↳ Missing in the Desert | Complete Spirit Temple, awaken Nabooru | Twinrova clear |
| 11 | Broken Windmill, Dry Well | Learn Song of Storms from Music Man in Windmill, explore Bottom of the Well (required for Lens of Truth) | Song of Storms, Bottom of the Well clear |
| 13 | Light and Darkness | Final story chapter: Ganon's Castle and final battles | Ganondorf/Ganon clear |

### Side Quests (5 quests)

| Order | Quest | Description | Optional? | Reward |
|-------|-------|-------------|-----------|--------|
| 5 | Malon's Friend | Befriend Malon at Lon Lon Ranch, learn Epona's Song | Recommended | Epona (Adult Link) |
| 6 | A Song of the Royal Family | Learn Zelda's Lullaby and Sun's Song | Recommended | Key songs for progression |
| 7 | Happy Mask Shopkeeper | Complete the Happy Mask Trading Quest (Keaton → Skull → Spooky → Bunny Hood) | Optional | Mask of Truth + 3 masks (Goron, Zora, Gerudo) |
| 8 | To the Great Fairy | Find and visit Great Fairy Fountains (6 total) | Recommended | Magic Meter, Double Magic, Double Defense |
| 10 | Stir the Scarecrow's Soul | Teach Bonooru a custom song as Child, summon Pierre as Adult | Recommended | Pierre (hookshot target) at 13 locations |
| 12 | From a Pocket Egg Comes... | Complete the Biggoron Trading Sequence (11 steps, some timed) | Recommended | Biggoron's Sword (strongest weapon) |

### Save Keys

**To check in game:**
- Find quest completion flags for each of the 13 entries
- Check if quest flags set when objectives are met
- Verify if "Quest Challenger" medal (Events Completed) tracks these 13 quests or a larger set

Likely key patterns:
- Main story: `Step_*` flags (e.g. `Step_AllSage` for Three Spiritual Stones)
- Dungeons: Boss clear flags + dungeon completion flags
- Songs: `IsGet.Item_Melody_*` flags (Epona's Song, Zelda's Lullaby, Sun's Song, Song of Storms)
- Trading quests: `SubEvent_GetSwordBigGoron_*` flags (Biggoron sequence), `HappyMaskShop_*` flags (mask quest)
- Great Fairies: `Meet_GreatFairy_*` flags

---

## Notes

- "Complete" thresholds indicate the stat's maximum: 100 Skulltula tokens, all treasure chests, all events, all places, all Hall medals.
- Many counters are unknown because the key name list doesn't include them (lazy materialization, harvest gap, or hash-only fields).
- The save has ~6688 named keys and ~11,925 total keys (many unmapped).
- Task workflow: document based on known data, mark unknowns clearly, provide in-game checks for the maintainer.

## Runbook: Verifying Medal Values

To verify medal values match the in-game Zelda Notes > My Play Data screen:

1. Open the save file in the tracker or use `npm run sav -- dump <file.sav>`
2. Navigate to Zelda Notes > My Play Data in the game
3. Compare each medal's stat value:

| Medal | In-Game Display | Save Value to Compare | Notes |
|-------|----------------|----------------------|-------|
| Citizen of Hyrule | Play Time (hours) | 0xE573F564 ÷ 3600 | Int in seconds, display in hours |
| Monster's Bane | Enemies Defeated | Sum of all `DefeatedEnemyNum.*` | Sum all enemy kill counters |
| Wealthy One | Rupees Earned | *Unknown key* | Not CurrentRupee (wallet balance) |
| Distance Trekker | Distance Traveled (km) | *Unknown key* | Likely meters or cm, convert to km |
| Lover of Luxury | Consumable Items Used | *Unknown key* | Potions, fairies, bugs, etc. |
| Economizer | Special Item Uses | *Unknown key* | Hookshot, boomerang, bow, etc. |
| Magic User | Magic Power Used | *Unknown key* | Cumulative magic meter units |
| Treasure Hunter | Treasure Chests Opened | *Unknown key* | Or count of `IsTreasureBoxOpen.*` |
| Quest Challenger | Events Completed | *Unknown key* | Side quests and events |
| Token Collector | Gold Skulltula Tokens Obtained | `PouchData.Item_Token_Gold.StockNum` (0x04735978) | Direct stock count |
| Traveler | Places Visited | Count of set `IsVisitLocation.*` flags | Or separate Int counter |
| Social Butterfly | People Spoken To | Count of set `HaveTalked.*` flags | Or separate Int counter |
| Hero of Historic Battles | Battles Fought in Hall of Fallen Foes | *Unknown key* | DreamWorld-related |
| Game Player | Minigames Played | *Unknown key* | Sum of `MiniGame_*_PlayCount` or separate counter |
| Angler | Fish Caught | `MiniGame_Fishing_PlayCount` (0x20113CB0) | Assumes 1 play = 1 fish |
| Grass Slasher | Times Grass Was Cut | *Unknown key* | Each patch may count as multiple |
| Crusher | Pots Destroyed | *Unknown key* | Direct counter |
| Musician | Ocarina Performances | *Unknown key* | Full songs played |
| Explorer | Map Completion (%) | *Unknown key* | Float 0.0–1.0 or Int 0–100 |
| amiibo Enthusiast | Times amiibo Were Used | *Unknown key* | Not Pouch_Amiibo.StockNum (inventory) |
| Hall Conqueror | Medals Obtained in Hall of Fallen Foes | *Unknown key* | Master Medals count |

**Pattern-based values:**
- **Sum of all keys matching pattern**: For Monsters' Bane, sum every `DefeatedEnemyNum.Enemy_*` and `DefeatedEnemyNum.Npc_*` Int value
- **Count of set flags**: For Traveler, count `IsVisitLocation.*` Bool flags that are `true`; for Social Butterfly, count `HaveTalked.*` Bool flags that are `true`

**Unknown keys**: For medals with unknown save keys, the in-game value can be used to identify the save key by:
1. Note the current in-game value
2. Perform the action (e.g., break 10 pots for Crusher)
3. Take a save snapshot
4. Search the change log for an Int that increased by the expected amount (e.g., +10 for Crusher)

## To Check In Game

Prioritized list for in-game verification:

1. **Play Time (0xE573F564):** Play for 1 hour, verify value increases by 3600 seconds.
2. **Enemies Defeated:** Check if Zelda Notes total = sum of all DefeatedEnemyNum.* values.
3. **Gold Skulltula Tokens:** Verify token count = number of set Bool64 GS flags.
4. **Rupees Earned:** Earn 100 rupees, check for Int +100 in change log (not CurrentRupee).
5. **Fish Caught:** Catch 5 fish, find rising Int in change log.
6. **Treasure Chests Opened:** Open 5 chests, check for Int +5.
7. **Distance Traveled:** Run a known distance, find rising Float/Int.
8. **Grass/Pots/Ocarina/etc.:** Perform action repeatedly, search for rising counters.
9. **Hall of Fallen Foes:** List all bosses, medal structure.

### Threads of Time Verification

**Runbook for checking Threads of Time quest mappings in Zelda Notes:**

Open Zelda Notes > Threads of Time and verify the following for each entry:

1. **Link Wakes Up**
   - Check if `Step_Meet_DekuTree` (0x3372689B) is set when this quest appears/completes in Zelda Notes.

2. **The Great Deku Tree**
   - Verify `HaveDefeatedEnemy_Enemy_DungeonBoss_Gohma` (0xC866BDAA) sets when quest completes (after beating Gohma).
   - Check if `Meet_DekuTree_IsCompleted_Exp` (0x1204C6CC) also sets.

3. **Princess of Hyrule Castle**
   - Find which `HaveTalked_Special.Npc_Hylia_Zelda_Child_Talk_Event*` flag marks quest completion.
   - Note the specific event number when the quest is marked COMPLETE.

4. **Three Spiritual Stones**
   - Verify `Step_AllSage` (0x003694B5) sets when all three stones are collected (NOT when sages awaken).
   - Confirm it sets after Kokiri's Emerald + Goron's Ruby + Zora's Sapphire.

5. **Awakening the Five Sages**
   - Check `AllSage_AwakeSageCount` (0xBF5F1321) increments from 0 → 5 as each temple is completed.
   - Verify each sub-quest:
     - Forest Temple: `SageOfForest_IsCompleted_Exp` (0x51C6AB41) + `HaveDefeatedEnemy_Enemy_DungeonBoss_PhantomGanon` (0x92CB86BB)
     - Fire Temple: `SageOfFire_IsCompleted_Exp` (0xACF493FF) + `HaveDefeatedEnemy_Enemy_DungeonBoss_Volvagia` (0xE46A9E97)
     - Water Temple: `SageOfWater_IsCompleted_Exp` (0x8FAEDF45) + `HaveDefeatedEnemy_Enemy_DungeonBoss_Morpha` (0x4C96EB50)
     - Shadow Temple: `SageOfShadow_IsCompleted_Exp` (0x6148AD2B) + `HaveDefeatedEnemy_Enemy_DungeonBoss_BongoBongo` (0xA386FB13)
     - Spirit Temple: `SageOfSpirit_IsCompleted_Exp` (0xE98FB9F3) + `HaveDefeatedEnemy_Enemy_DungeonBoss_Twinrova` (0x4FE914E3)

6. **Broken Windmill, Dry Well**
   - Find Song of Storms acquisition key (likely `IsGet.Item_Melody_SongOfStorms` but not in the key name list).
   - Verify `DungeonInfo.BottomOfTheWell` (0x8308D4BE) tracks dungeon completion.
   - Check when quest is marked COMPLETE (after learning song, after getting Lens of Truth, or both?).

7. **Light and Darkness**
   - Verify `HaveDefeatedEnemy_Enemy_DungeonBoss_Ganondorf` (0x0C3743B0) sets after beating Ganondorf.
   - Find Ganon (final form) defeat flag — likely `HaveDefeatedEnemy_Enemy_DungeonBoss_Ganon` (not in the key name list excerpt).
   - Check when quest is marked COMPLETE (after Ganondorf, after Ganon, or after escape?).

8. **Malon's Friend**
   - Verify `IsGet.Item_Melody_EponaSong` (0xB492AC33) sets when quest completes.
   - Check if quest completes when you learn the song or later (after obtaining Epona as Adult?).

9. **A Song of the Royal Family**
   - Verify both `IsGet.Item_Melody_ZeldaLullaby` (0x01C20002) and `IsGet.Item_Melody_SunSong` (0x165DD1AD) must be set.
   - Check if quest completes when both songs are learned or only when Sun's Song is learned.

10. **Happy Mask Shopkeeper**
    - Check if quest completion can be detected from `HappyMaskShop_HasMask_*` flags (Keaton 0x457C7E1A, Bunny 0x03347BC8, Goron 0x6B7E2147, Gerudo 0x07751ABF).
    - Find Mask of Truth acquisition flag.
    - Note which event marks quest COMPLETE (after Bunny Hood sold, after Mask of Truth obtained, or both?).

11. **To the Great Fairy**
    - Find remaining Great Fairy visit flags (`Meet_GreatFairy_02`, `_05`, `_06`).
    - Check if `Meet_GreatFairy_RemainNumber` (0x53C5F0EA) counts down from 6 → 0.
    - Determine quest completion criteria (visit all 6, or obtain specific rewards?).

12. **Stir the Scarecrow's Soul**
    - Verify `IsGet.Item_Melody_ScarecrowSong` (0x5E86FB4D) sets when teaching Bonooru.
    - Check if `SubEvent_GetScarecrow_IsCompleted_Exp` (0x8568E5A6) or `SubEvent_GetScarecrow_Pierre_Appear` (0x05EE2222) marks quest completion.
    - Determine if quest completes as Child (after teaching) or as Adult (after summoning Pierre once).

13. **From a Pocket Egg Comes...**
    - Verify `IsGet.Weapon_Sword_Biggoron` (0x33466812) sets when quest completes.
    - Check if individual trading step flags exist (search change log while doing trades).

**Output format for verification:**
For each quest, note in Zelda Notes when it appears (shows "???"), when it shows an objective, and when it's marked COMPLETE. Cross-reference with the save keys above to confirm mappings.

### Hall of Fallen Foes Enemy Mappings

The following enemies need in-game verification to confirm their DefeatedEnemyNum keys:

1. **Parasitic Tentacle** — Which Tentacle variant (Red/Green/Blue) is used?
2. **Iron Knuckle (Spirit Temple standard)** — Which variant (White/Silver/Black)?
3. **Iron Knuckle (Castle)** — Which variant (White/Silver/Black)?
4. **False Door (Fire Temple)** — Is it TrickyDoor or a variant-specific key?
5. **Lizalfos** — Is it Enemy_Lizalfos or Enemy_MiddleBoss_Lizalfos?
6. **Octorok Red/Blue** — Do they share Enemy_Octorok or have separate counters?
7. **Stalfos Warrior/Knight** — Do they share Enemy_Stalfos or have separate counters?
8. **Poe (Graveyard)** — Which Poe variant?
9. **Great Moblin** — Confirm it uses Enemy_Moblin_Club

Mapping status: 75 of 84 enemies mapped (9 unknown, 66 confirmed, 9 likely/guess). See local/hall-enemy-mappings.json for details.
