// App logic for the main process: which folder and slot, reading and evaluating
// saves, manual ticks, snapshots. Sends AppState to the windows.
import fs from 'node:fs';
import path from 'node:path';
import { parseGameData, GameDataFile, GameDataError } from '../gamedata/parser.js';
import { autoDetectUserFolder, resolveUserFolders, listSlots, mostRecentSlot, readSaveStable, userFolderForExe, isMissing, SlotInfo, playthroughContext } from '../gamedata/saves.js';
import { loadNames } from '../gamedata/names.js';
import { Tracker, ChecklistFile, MappingFile, DescriptionsFile, applyDescriptions, withCounterSpots } from '../core/tracker.js';
import { regionsForArea } from '../core/areas.js';
import { evaluateLogic, Logic, LogicFile } from '../core/logic.js';
import { generateReport, type FullReport } from '../core/mapping-report.js';
import { reachableSpots } from '../core/spots.js';
import type { AvailableEntry, ItemLogic, TrackedCategory, TrackedItem } from '../shared/types.js';
import { SaveWatcher } from './watcher.js';
import { LiveSource, liveUnavailableReason } from './live.js';
import { ChangeLog } from './changelog.js';
import { STAGE_KEY, LOCATION_KEY, areaFrom } from '../gamedata/live.js';
import { keyOf } from '../gamedata/detect.js';
import { CaptionCache, prettyArea, slotSummaryFromCaption } from './slot-summary.js';
import { SettingsStore } from './settings.js';
import { NO_PADS, padState } from './gamepad-logic.js';
import { overlayView, type AppState, type Toast, type SlotSummary } from '../shared/types.js';

export interface ControllerPaths {
  appDir: string; // holds data/ (and local/ in development)
  userData: string;
  snapshots: string;
  version: string;
}

/** What to tell someone who has no save folder yet: where the saves are on their system. */
export function noSaveFolderMessage(platform: NodeJS.Platform = process.platform): string {
  if (platform === 'linux') return "No save folder found. Choose Hookshot's save folder (~/.local/share/hookshot/save/<id>), your game folder (Hookshot, Longshot, NX2navi's Triforce, ReLink or Rekarina; Rekarina: game/profile/save/<id>), or the emulator's data folder.";
  return "No save folder found. Choose your game folder (Hookshot, Longshot, NX2navi's Triforce, ReLink or Rekarina) or its user\\save\\<id> folder (Rekarina: game\\profile\\save\\<id>), or Fritchii's data folder (%APPDATA%\\fritchii).";
}

/** The game folder a running exe belongs to: the exe's folder, or the one above bin\ or game\. */
export function gameFolderOfExe(exe: string): string {
  const dir = path.dirname(exe);
  return /^(bin|game)$/i.test(path.basename(dir)) ? path.dirname(dir) : dir;
}

export class Controller {
  private tracker: Tracker;
  private names = new Map<number, string>();
  private enumNames = new Map<number, string>();
  private watcher?: SaveWatcher;
  private userDir?: string;
  /** last parsed save per slot, for "just collected" and the change list */
  private lastParsed = new Map<string, { mtimeMs: number; data: GameDataFile; buf: Buffer }>();
  /** the save shown last (any slot) */
  private lastShown?: { mtimeMs: number; data: GameDataFile; buf: Buffer };
  private captions = new CaptionCache();
  private log!: ChangeLog;
  private toastId = 1;
  private toasts: Toast[] = [];
  state: AppState;
  private listeners = new Set<(s: AppState) => void>();
  /** Slots backed up this session (for amiibo grant). */
  private backedUpSlots = new Set<string>();

  /** The system the tracker runs on (tests inject it): live tracking is Windows-only for now. */
  private readonly platform: NodeJS.Platform;
  /** Why live tracking can't run here, if it can't (then it's never started). */
  private readonly liveOff?: string;

  constructor(readonly paths: ControllerPaths, readonly settings: SettingsStore, opts: { platform?: NodeJS.Platform } = {}) {
    this.platform = opts.platform ?? process.platform;
    this.liveOff = liveUnavailableReason(this.platform);
    const read = (f: string) => JSON.parse(fs.readFileSync(path.join(paths.appDir, 'data', f), 'utf8'));
    // A detailed local checklist (built from your own guide text, never published) wins
    // over the public one; both use the same ids.
    const local = path.join(paths.appDir, 'data', 'checklist.local.json');
    let checklist = read('checklist.json') as ChecklistFile;
    if (fs.existsSync(local)) checklist = withCounterSpots(JSON.parse(fs.readFileSync(local, 'utf8')) as ChecklistFile, checklist);
    try { checklist = applyDescriptions(checklist, read('descriptions.json') as DescriptionsFile); } catch (e) { console.error('descriptions', e); }
    this.tracker = new Tracker(checklist, read('save-mapping.json') as MappingFile, settings.data.learned);
    try { this.logic = read('logic.json') as LogicFile; } catch { this.logic = undefined; }
    this.logicRows = this.tracker.checklist.categories.flatMap(c => c.items.map(i => ({ id: i.id, key: `${c.id}#${i.number}`, chapter: i.chapter })));
    for (const f of [path.join(paths.appDir, 'local', 'names.json'), path.join(paths.userData, 'names.json')]) {
      if (fs.existsSync(f)) { const t = loadNames(f); this.names = t.keys; this.enumNames = t.enums; break; }
    }
    const o = settings.data.overlay;
    this.state = {
      status: 'loading', slots: [], slotMode: 'recent', categories: [], snapshots: [], toasts: [], devPanel: settings.data.devPanel, version: paths.version, platform: this.platform,
      areaRegions: [],
      available: [],
      canBeAdult: false,
      identify: settings.data.pendingIdentify,
      learnedCount: settings.data.learned.length,
      overlay: { visible: false, locked: o.locked, opacity: o.opacity, mode: o.mode, ...overlayView(o) },
      hotkeys: { ...settings.data.hotkeys, errors: [] },
      pad: padState(settings.data.padToggle, this.platform === 'win32' ? NO_PADS : { ...NO_PADS, supported: false, detail: 'Windows only for now' }),
      live: this.liveState(),
      changeLog: { enabled: settings.data.changeLog, dir: path.join(paths.userData, 'logs') },
      wipFeatures: settings.data.wipFeatures,
      amiiboGrant: settings.data.amiiboGrant,
    };
    this.log = new ChangeLog(path.join(paths.userData, 'logs'));
    this.log.enabled = settings.data.changeLog;
    this.allRegions = [...new Set(this.tracker.checklist.categories.flatMap(c => c.items.map(i => i.chapter).filter((x): x is string => !!x)))];
  }
  private allRegions: string[];
  private logic?: LogicFile;
  private logicRows: { id: string; key: string; chapter?: string }[] = [];

  /** Attach "can get now" logic to items and build the list, current area first. */
  private applyLogic(categories: AppState['categories'], save: GameDataFile, areaRegions: string[]): { available: AvailableEntry[]; canBeAdult: boolean } {
    if (!this.logic) return { available: [], canBeAdult: false };
    let statuses;
    try { statuses = evaluateLogic(this.logic, save, this.logicRows); } catch (e) { console.error('logic', e); return { available: [], canBeAdult: false }; }
    const L = new Logic(this.logic, save);
    const here = new Set(areaRegions.map(r => L.resolveRegion(r) ?? r));
    const currentRegion = areaRegions.length > 0 ? L.resolveRegion(areaRegions[0]) : undefined;
    const distances = L.nearestDistances(currentRegion);
    const available: AvailableEntry[] = [];
    const entry = (c: TrackedCategory, it: TrackedItem, s: ItemLogic): AvailableEntry =>
      ({ id: it.id, categoryId: c.id, categoryLabel: c.label, number: it.number, name: it.name, region: s.region, ages: s.ages, night: s.night, unsure: s.unsure, here: here.has(s.region), distance: distances.get(s.region), sameAs: it.sameAs });
    for (const c of categories) {
      for (const it of [...c.items, ...(c.spots ?? [])]) {
        const s = statuses.get(it.id);
        if (s) it.logic = s;
      }
      for (const it of c.items) {
        if (it.stageOf) continue; // skip turn-ins; they're merged into pickups in the UI
        if (c.part === 'A' && !it.done && it.logic?.ages.length) {
          // For quest chains: show the pickup if not done
          available.push(entry(c, it, it.logic));
        } else if (c.part === 'A' && it.done) {
          // If pickup is done, check for a turn-in that's not done yet
          const turnIn = c.items.find(t => t.stageOf === it.id);
          if (turnIn && !turnIn.done && turnIn.logic?.ages.length) {
            available.push(entry(c, turnIn, turnIn.logic));
          }
        }
      }
    }
    // Counter spots (bean planting) as reminders, whatever their part.
    for (const { c, i } of reachableSpots(categories)) available.push(entry(c, i, i.logic!));
    available.sort((a, b) => Number(b.here) - Number(a.here) || a.region.localeCompare(b.region));
    return { available, canBeAdult: L.canBeAdult() };
  }

  onState(fn: (s: AppState) => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private emit() { for (const fn of this.listeners) fn(this.state); }
  /** Update parts of the state owned by main.ts (overlay, hotkeys). */
  patch(p: Partial<AppState>) { this.state = { ...this.state, ...p }; this.emit(); }

  async start() {
    let dir = this.settings.data.saveDir;
    if (!dir || !resolveUserFolders(dir).length) {
      const found = autoDetectUserFolder({ platform: this.platform });
      if (found) { dir = found; this.settings.update(s => (s.saveDir = found)); }
    }
    await this.openFolder(dir);
    if (this.settings.data.live.enabled) await this.startLive();
  }

  // ---- live (read-only) progress from the running game
  private live?: LiveSource;

  /** The live part of the state. Where live tracking can't run, it says why (and shows as off). */
  private liveState(using = false): AppState['live'] {
    if (this.liveOff) return { status: 'unavailable', detail: this.liveOff, enabled: false, using: false };
    return { ...(this.live?.info ?? { status: 'off' }), enabled: this.settings.data.live.enabled, using };
  }

  private async startLive() {
    if (this.live || this.liveOff) return;
    this.live = new LiveSource({
      platform: this.platform,
      // Where the tables were found before, newest first (one per game build, e.g. Hookshot and Longshot).
      hints: [...new Set([...(this.settings.data.live.hints ?? []), this.settings.data.live.hint].filter((h): h is string => !!h))],
      onHint: h => this.settings.update(s => {
        // Keep the older single hint too (settings from before there was a list).
        const prev = [...(s.live.hints ?? []), ...(s.live.hint ? [s.live.hint] : [])];
        s.live.hints = [...new Set([h, ...prev])].slice(0, 4);
        s.live.hint = h;
      }),
      onGame: (exe, attach) => void this.followGame(exe, attach),
      onChange: () => void this.refresh(true),
      onStatus: () => {
        const i = this.live?.info;
        if (i && (i.status === 'live') !== this.state.live.using) this.log.write({ kind: 'source', status: i.status, detail: i.detail });
        void this.refresh(false);
      },
    });
    this.live.watchInts = this.watchedInts();
    if (this.lastShownSave) this.live.setReference(this.lastShownSave);
    await this.live.start();
  }

  async setLiveEnabled(on: boolean) {
    if (this.liveOff) return;
    this.settings.update(s => (s.live.enabled = on));
    if (on) await this.startLive();
    else { this.live?.stop(); this.live = undefined; }
    await this.refresh(false);
  }

  /** Ints the mapping or logic reads (other Ints, like play time, change all the time). */
  private watchedInts(): Set<number> {
    const out = new Set<number>();
    for (const k of this.tracker.keyToEntries.keys()) if (typeof k === 'number') out.add(k >>> 0);
    const walk = (x: unknown) => {
      if (Array.isArray(x)) return x.forEach(walk);
      if (x && typeof x === 'object') {
        const o = x as Record<string, unknown>;
        if (typeof o.name === 'string' || typeof o.key === 'string') { try { out.add(keyOf(o as { name?: string; key?: string }) >>> 0); } catch { /* not a rule */ } }
        Object.values(o).forEach(walk);
      }
    };
    walk(this.logic);
    return out;
  }
  /** Newest save read (the live source's reference). */
  private lastShownSave?: GameDataFile;

  /**
   * The user chose a folder (folder:browse). While a game is attached, it's kept: the
   * running game's saves aren't followed away from it until a game is attached again.
   */
  async useFolder(dir: string | undefined) {
    this.following.chosen = true;
    await this.openFolder(dir);
  }

  private async openFolder(dir: string | undefined) {
    this.watcher?.stop();
    this.watcher = undefined;
    this.lastParsed.clear();
    this.captions.clear();
    this.lastShownBySlot.clear();
    this.lastShown = undefined;
    this.userDir = undefined;
    if (!dir) return this.fail('no-folder', noSaveFolderMessage(this.platform));
    if (!fs.existsSync(dir)) return this.fail('no-folder', `The save folder no longer exists:\n${dir}`);
    const users = resolveUserFolders(dir);
    if (!users.length) return this.fail('no-slots', `No slot_* folders with a progress.sav were found in:\n${dir}`);
    // If a game folder holds several profiles, use the most recently played one.
    this.userDir = users.sort((a, b) => Math.max(0, ...listSlots(b).map(s => s.mtimeMs)) - Math.max(0, ...listSlots(a).map(s => s.mtimeMs)))[0];
    if (this.settings.data.saveDir !== this.userDir) this.settings.update(s => (s.saveDir = this.userDir));

    // Rekarina playthrough awareness
    const ptContext = playthroughContext(this.userDir);
    if (ptContext?.newPlaythrough && ptContext.active) {
      return this.fail('no-slots', `New playthrough "${ptContext.active}": no saves yet.`, ptContext.active);
    }

    this.watcher = new SaveWatcher(this.userDir, () => void this.refresh(true));
    this.watcher.start();
    await this.refresh(false);
  }

  /**
   * Follow the running game's saves: Hookshot, Longshot, NX2navi, ReLink, Rekarina and Fritchii each keep their
   * own. The live source offers this on attach and every few seconds until live, as it can fail for a moment (no
   * exe path yet, Rekarina's save folder swapped away). Not while a slot is pinned (that's a choice of save), not
   * after the user chose a folder during this attach, and only if the game has saves.
   */
  async followGame(exe: string | undefined, attach: number) {
    if (attach !== this.following.attach) this.following = { attach, said: new Set() };
    // Retried every few seconds: say each reason once per attach.
    const skip = (why: string) => {
      if (!this.following.said.has(why)) console.log('[follow]', why);
      this.following.said.add(why);
    };
    if (!exe) return skip('no exe path');
    if (this.settings.data.pinnedSlot) return skip('pinned');
    if (this.following.chosen) return skip(`keeping the folder you chose: ${this.userDir ?? '(none)'}`);
    const dir = userFolderForExe(exe, { platform: this.platform });
    if (!dir) return skip(`no saves found for ${exe}`);
    // Windows paths ignore case; Linux paths don't.
    const same = (a: string, b: string) => (this.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
    if (same(path.resolve(dir), path.resolve(this.userDir ?? ''))) return skip(`already using ${dir}`);
    const game = gameFolderOfExe(exe);
    console.log('[follow] switched to', dir);
    this.log.write({ kind: 'source', status: 'switched', detail: `Following the running game: ${game}` });
    this.toast(`Switched to the saves of the game that's running (${game}).`, 8000);
    await this.openFolder(dir);
  }
  /** Following the attached game (followGame): which attach, reasons already logged, a folder the user chose. */
  private following: { attach?: number; said: Set<string>; chosen?: boolean } = { said: new Set() };

  private fail(status: AppState['status'], message: string, playthrough?: string) {
    this.state = { ...this.state, status, message, slots: [], categories: [], summary: undefined, saveDir: this.userDir, playthrough };
    this.emit();
  }

  /** Re-read the active slot. `fromWatcher` = a new save was written (enables glow and toasts). */
  async refresh(fromWatcher: boolean) {
    if (!this.userDir) return;
    let slots = listSlots(this.userDir);
    if (!slots.length) {
      const ptContext = playthroughContext(this.userDir);
      if (ptContext?.newPlaythrough && ptContext.active) {
        return this.fail('no-slots', `New playthrough "${ptContext.active}": no saves yet.`, ptContext.active);
      }
      return this.fail('no-slots', `No slot_* folders with a progress.sav in:\n${this.userDir}`);
    }
    const pinned = this.settings.data.pinnedSlot;
    let slot: SlotInfo = (pinned && slots.find(s => s.name === pinned)) || mostRecentSlot(slots);

    let read: { mtimeMs: number; data: GameDataFile; buf: Buffer };
    try {
      // Live updates refresh often; don't re-read a save that hasn't changed.
      const cached = this.lastParsed.get(slot.name);
      read = cached && cached.mtimeMs === slot.mtimeMs ? cached : await readSaveStable(slot.progress).catch(async e => {
        // Rekarina swapped a pending save in while it was read: find the slot again, once.
        const relisted = isMissing(e) ? listSlots(this.userDir!) : [];
        const again = relisted.find(s => s.name === slot.name);
        if (!again || again.progress === slot.progress) throw e;
        slots = relisted;
        slot = again;
        return readSaveStable(again.progress);
      });
    } catch (e) {
      // Keep showing the last good state; just report the problem.
      const msg = e instanceof GameDataError ? `This save doesn't look like an Ocarina of Time save: ${e.message}` : `Couldn't read ${slot.name}/progress.sav: ${(e as Error).message}`;
      this.state = { ...this.state, status: this.state.summary ? 'ok' : 'error', message: msg };
      this.emit();
      return;
    }
    const saved = { mtimeMs: read.mtimeMs, data: read.data, buf: read.buf };
    this.lastParsed.set(slot.name, saved);
    // Live data is used only when following the most recent save (it is the game's
    // current state, which a pinned older slot isn't), and only while it matches it.
    if (!pinned) { this.lastShownSave = read.data; this.live?.setReference(read.data); }
    const liveSnap = pinned ? undefined : this.live?.current();
    const cur = liveSnap ? { mtimeMs: liveSnap.atMs, data: liveSnap.data, buf: read.buf } : saved;

    // Compare with the previous state we showed. Autosaves rotate across slots, so when
    // following "most recent" the previous save is usually in a different slot.
    const prev = pinned ? this.lastShownBySlot.get(slot.name) : this.lastShown;
    const isNewSave = !!prev && cur.mtimeMs > prev.mtimeMs;
    // A save from another playthrough loses flags; don't toast, glow or ask about it.
    // (Respawning objects clear their flags again by design; they don't count.)
    const resettable = liveSnap?.resettable;
    const lost = prev ? [...prev.data.bool64].filter(k => !cur.data.bool64.has(k) && !resettable?.has(k)).length : 0;
    const samePlaythrough = isNewSave && lost <= 3;

    // Live: the current stage straight from the game; otherwise the save's caption.
    const liveStage = liveSnap?.data.entries.get(STAGE_KEY)?.value;
    const stageIsLive = typeof liveStage === 'string' && !!liveStage;
    const stage = stageIsLive ? liveStage : this.readRawArea(slot);
    // Lake Hylia and Lon Lon Ranch are inside the Hyrule Field stage; the location list says which.
    const rawArea = stage ? areaFrom(stage, cur.data.entries.get(LOCATION_KEY)?.value) : undefined;
    const areaRegions = regionsForArea(rawArea, this.allRegions);
    // For "which one was it?", also allow the surrounding stage: the place boundaries
    // needn't match the checklist's areas exactly.
    const nearRegions = rawArea !== stage ? [...new Set([...areaRegions, ...regionsForArea(stage, this.allRegions)])] : areaRegions;

    // Where you are only says which spot you just collected when it's read live.
    if (samePlaythrough && fromWatcher) this.collectIdentifications(prev!.data, cur.data, stageIsLive ? nearRegions : undefined);
    const manual = this.manualFor(slot.name);
    const { categories, summary, keys } = this.tracker.evaluate(cur.data, manual, samePlaythrough ? prev!.data : undefined, this.names);
    // A place inside the stage has no age of its own: take the stage's (_Child/_Adult).
    const age = rawArea !== stage ? stage?.match(/_(Adult|Child)$/)?.[0] ?? '' : '';
    summary.area = rawArea ? prettyArea(rawArea.split('/').pop()! + age) : undefined;
    const { available, canBeAdult } = this.applyLogic(categories, cur.data, areaRegions);
    summary.lastSavedMs = read.mtimeMs;

    let lastChanges = this.state.lastChanges;
    if (isNewSave) {
      const rep = this.tracker.describeChanges(prev!.data, cur.data, slot.name, this.names, this.enumNames);
      // Live refreshes often; keep the last report that actually had changes.
      if (rep.known.length || rep.unknown.length || !liveSnap) lastChanges = rep;
      if (samePlaythrough && (rep.known.length || rep.unknown.length)) {
        this.log.write({ kind: 'change', source: liveSnap ? 'live' : 'save', slot: slot.name, area: rawArea, known: rep.known, unknown: rep.unknown, unknownTotal: rep.unknown.length });
      }
      if (fromWatcher && samePlaythrough) this.makeToasts(categories, prev!.data, cur.data);
    }
    this.lastShownBySlot.set(slot.name, cur);
    if (!prev || cur.mtimeMs >= prev.mtimeMs || !liveSnap) this.lastShown = cur;

    const warn = read.data.warnings.length ? `Save format warning: ${read.data.warnings[0]}` : undefined;
    const ptContext = playthroughContext(this.userDir);
    this.state = {
      ...this.state,
      status: 'ok',
      message: warn,
      saveDir: this.userDir,
      playthrough: ptContext?.active,
      slots: slots.map((s): SlotSummary => {
        const { info, rawArea } = this.captions.get(s.caption);
        const sum = slotSummaryFromCaption(s.name, s.mtimeMs, info, rawArea);
        return s.pending ? { ...sum, pending: true } : sum;
      }),
      slotMode: pinned ? 'manual' : 'recent',
      activeSlot: slot.name,
      summary, categories, keys, lastChanges, areaRegions, available, canBeAdult,
      identify: this.settings.data.pendingIdentify,
      learnedCount: this.settings.data.learned.length,
      snapshots: this.listSnapshots(),
      toasts: this.toasts,
      devPanel: this.settings.data.devPanel,
      live: this.liveState(!!liveSnap),
    };
    this.emit();
  }
  private lastShownBySlot = new Map<string, { mtimeMs: number; data: GameDataFile; buf: Buffer }>();

  private makeToasts(categories: AppState['categories'], before: GameDataFile, after: GameDataFile) {
    const add = (text: string) => {
      const t = { id: this.toastId++, text };
      this.toasts = [...this.toasts, t].slice(-5);
      setTimeout(() => { this.toasts = this.toasts.filter(x => x.id !== t.id); this.state = { ...this.state, toasts: this.toasts }; this.emit(); }, 6000);
    };
    for (const c of categories) {
      const n = c.items.filter(i => i.justCollected).length;
      if (n) add(n === 1 ? `+1 ${singular(c.label)}: ${c.items.find(i => i.justCollected)!.name}` : `+${n} ${c.label}`);
    }
    // Tokens have no per-Skulltula mapping yet, so toast on the counter too.
    const tok = (g: GameDataFile) => this.tracker.evaluate(g, {}, undefined, this.names).summary.tokens ?? 0;
    const dt = tok(after) - tok(before);
    if (dt > 0) add(`+${dt} Gold Skulltula${dt > 1 ? 's' : ''} (${tok(after)} total)`);
  }

  /** Area string from caption.sav, e.g. "Market/Market_Child". */
  private readRawArea(slot: SlotInfo): string | undefined {
    return this.captions.get(slot.caption).rawArea;
  }

  // ---- "which one was this?"
  /** New pool flags in this save: learn the obvious ones, queue questions for the rest. */
  private collectIdentifications(before: GameDataFile, after: GameDataFile, here?: string[]) {
    const { ask, auto } = this.tracker.identifications(before, after, here);
    if (!ask.length && !auto.length) return;
    const at = new Date().toISOString();
    this.settings.update(s => {
      for (const g of auto) s.learned.push({ ...g, at });
      for (const q of ask) if (!s.pendingIdentify.some(p => p.id === q.id)) s.pendingIdentify.push({ ...q, at });
    });
    if (auto.length) this.tracker.setLearned(this.settings.data.learned);
    for (const g of auto) this.log.write({ kind: 'identify', how: g.area ? 'auto-area' : 'auto-group', items: g.items, flags: g.flags, area: g.area });
    for (const g of auto) {
      if (!g.area || g.items.length !== 1) continue;
      const d = this.tracker.describe(g.items[0]);
      this.toast(`Recognised ${singular(d.category)} #${d.number} from where you are (${g.area}). Wrong? Undo it in its details.`, 8000);
    }
    for (const q of ask) this.toast(`+${q.pick} ${singular(q.categoryLabel)} in ${q.area}: which one? Answer in the tracker.`, 10000);
  }

  async answerIdentify(reqId: string, itemIds: string[]) {
    const q = this.settings.data.pendingIdentify.find(p => p.id === reqId);
    if (!q || itemIds.length !== q.pick) return;
    this.settings.update(s => {
      s.learned.push({ flags: q.flags, items: itemIds, at: new Date().toISOString() });
      s.pendingIdentify = s.pendingIdentify.filter(p => p.id !== reqId);
      // Other open questions about the same group may now have fewer candidates.
      for (const p of s.pendingIdentify) {
        p.candidates = p.candidates.filter(c => !itemIds.includes(c.id));
        if (p.others) p.others = p.others.filter(c => !itemIds.includes(c.id));
      }
    });
    this.tracker.setLearned(this.settings.data.learned);
    this.log.write({ kind: 'identify', how: 'answer', items: itemIds, flags: q.flags, area: q.area });
    await this.refresh(false);
  }

  async skipIdentify(reqId: string) {
    const q = this.settings.data.pendingIdentify.find(p => p.id === reqId);
    if (q) this.log.write({ kind: 'identify', how: 'skip', items: [], flags: q.flags, area: q.area });
    this.settings.update(s => (s.pendingIdentify = s.pendingIdentify.filter(p => p.id !== reqId)));
    await this.refresh(false);
  }

  /** Undo an answer that included this row (its flags go back into the group). */
  async forgetIdentification(itemId: string) {
    for (const g of this.settings.data.learned) if (g.items.includes(itemId)) this.log.write({ kind: 'identify', how: 'undo', items: g.items, flags: g.flags, area: g.area });
    this.settings.update(s => (s.learned = s.learned.filter(g => !g.items.includes(itemId))));
    this.tracker.setLearned(this.settings.data.learned);
    await this.refresh(false);
  }

  /** Development: write answered spots into data/save-mapping.json as confirmed entries. */
  exportLearned(): string {
    const file = path.join(this.paths.appDir, 'data', 'save-mapping.json');
    const m = JSON.parse(fs.readFileSync(file, 'utf8')) as MappingFile;
    let n = 0;
    for (const g of this.settings.data.learned) {
      if (g.items.length !== 1) continue; // only exact answers
      const id = g.items[0];
      m.entries[id] = g.area
        ? { label: m.entries[id]?.label ?? id, detect: { b64: g.flags[0] }, confidence: 'likely', evidence: `Recognised in the tracker from the area (${g.area})${g.at ? ` on ${g.at.slice(0, 10)}` : ''}: collecting it set 64-bit flag ${g.flags[0]}` }
        : { label: m.entries[id]?.label ?? id, detect: { b64: g.flags[0] }, confidence: 'confirmed', evidence: `Identified in the tracker${g.at ? ` on ${g.at.slice(0, 10)}` : ''}: collecting it set 64-bit flag ${g.flags[0]}` };
      n++;
    }
    fs.writeFileSync(file, JSON.stringify(m, null, 2) + '\n');
    return `Wrote ${n} identified spot${n === 1 ? '' : 's'} into data/save-mapping.json`;
  }

  private toast(text: string, ms = 6000) {
    const t = { id: this.toastId++, text };
    this.toasts = [...this.toasts, t].slice(-5);
    setTimeout(() => { this.toasts = this.toasts.filter(x => x.id !== t.id); this.state = { ...this.state, toasts: this.toasts }; this.emit(); }, ms);
  }

  // ---- user actions
  async pinSlot(name: string | null) {
    this.settings.update(s => (s.pinnedSlot = name));
    await this.refresh(false);
  }

  private manualKey(slot: string) { return `${this.userDir}|${slot}`; }
  private manualFor(slot: string) { return this.settings.data.manual[this.manualKey(slot)] ?? {}; }

  async toggleManual(itemId: string) {
    const slot = this.state.activeSlot;
    if (!slot) return;
    this.settings.update(s => {
      const k = this.manualKey(slot);
      const m = (s.manual[k] ??= {});
      if (m[itemId]) delete m[itemId]; else m[itemId] = true;
    });
    this.log.write({ kind: 'manual', item: itemId, ticked: !!this.manualFor(slot)[itemId], slot });
    await this.refresh(false);
  }

  setChangeLog(on: boolean) {
    this.settings.update(s => (s.changeLog = on));
    this.log.enabled = on;
    this.state = { ...this.state, changeLog: { ...this.state.changeLog, enabled: on } };
    this.emit();
  }

  /** Folder holding the change logs (created if missing). */
  logDir() { fs.mkdirSync(this.log.dir, { recursive: true }); return this.log.dir; }

  getRecap(days = 7) {
    const { buildWeeklyRecap } = require('../core/recap.js');
    const slot = this.state.slotMode === 'recent' ? (this.state.activeSlot ?? null) : null;
    return buildWeeklyRecap(this.log.dir, slot, days);
  }

  setDevPanel(on: boolean) {
    this.settings.update(s => (s.devPanel = on));
    this.state = { ...this.state, devPanel: on };
    this.emit();
  }

  setWipFeatures(on: boolean) {
    this.settings.update(s => (s.wipFeatures = on));
    this.state = { ...this.state, wipFeatures: on };
    this.emit();
  }

  setAmiiboGrant(on: boolean) {
    this.settings.update(s => (s.amiiboGrant = on));
    this.state = { ...this.state, amiiboGrant: on };
    this.emit();
  }

  /** Check if amiibo grant is available: live tables must be located and the game must be running. */
  async checkAmiiboGrantAvailable(): Promise<{ available: boolean; reason?: string; heldMask?: number }> {
    const tables = this.live?.located();
    if (!tables) return { available: false, reason: 'Live tracking not located' };
    // Check if game is running by trying to find it
    const { findGame } = await import('./live.js');
    const game = await findGame(false);
    if (!game) return { available: false, reason: 'Game is not running' };

    // Check which mask is held (StockNum = 1) from the current save
    const save = this.lastShown?.data;
    let heldMask: number | undefined;
    if (save) {
      const { murmur3 } = await import('../gamedata/murmur3.js');
      const h = (s: string) => murmur3(s) >>> 0;
      const stock0 = save.entries.get(h('PouchData.Armor_Child_Mask_Amiibo0.StockNum'));
      const stock1 = save.entries.get(h('PouchData.Armor_Child_Mask_Amiibo1.StockNum'));
      if (stock0?.value === 1) heldMask = 0;
      else if (stock1?.value === 1) heldMask = 1;
    }

    return { available: true, heldMask };
  }

  /** Grant amiibo mask N (0 or 1) by writing its keys to live memory. */
  async grantAmiiboMask(n: number): Promise<{ ok: boolean; reason?: string }> {
    if (!this.settings.data.amiiboGrant) return { ok: false, reason: 'Amiibo grant is not enabled' };
    if (this.live?.info.status !== 'live') return { ok: false, reason: "Live tracking isn't matched to your save yet" };
    const tables = this.live.located();
    if (!tables) return { ok: false, reason: 'Live tracking not located' };

    const pid = this.live.pid();
    if (!pid) return { ok: false, reason: 'Game is not running' };

    // Backup the slot before the first grant this session
    const slot = this.state.activeSlot;
    if (!slot) return { ok: false, reason: 'No active slot' };
    if (!this.backedUpSlots.has(slot)) {
      const slotDir = path.join(this.userDir!, slot);
      const d = new Date();
      const p2 = (n: number) => String(n).padStart(2, '0');
      const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
      const backupDir = path.join(this.paths.userData, 'backups', `${slot}-prewrite-${stamp}`);
      try {
        fs.cpSync(slotDir, backupDir, { recursive: true });
        this.backedUpSlots.add(slot);
      } catch (e) {
        return { ok: false, reason: `Couldn't backup ${slot}: ${(e as Error).message}` };
      }
    }

    const { WritableProcessMemory } = await import('./procmem.js');
    const { grantAmiiboMask } = await import('../gamedata/grant.js');

    let mem: InstanceType<typeof WritableProcessMemory> | undefined;
    try {
      mem = new WritableProcessMemory(pid);
      const result = grantAmiiboMask(mem, tables, n);
      if (!result.ok) return { ok: false, reason: result.reason };

      // Log the grant in the change log with details of each key written
      const writes = result.writes.map((w, i) => `${result.keyNames![i]}=${w.value} (was ${w.old})`).join(', ');
      this.log.write({
        kind: 'source',
        status: 'live-grant',
        detail: `Granted amiibo mask ${n}: ${writes}`,
      });

      return { ok: true };
    } catch (e) {
      return { ok: false, reason: (e as Error).message };
    } finally {
      mem?.close();
    }
  }

  getMappingReport(): FullReport | null {
    const save = this.lastShown?.data;
    if (!save) return null;
    return generateReport(this.tracker.checklist, this.tracker.mapping, save);
  }

  // ---- snapshots (development aid for mapping)
  private listSnapshots() {
    try {
      return fs.readdirSync(this.paths.snapshots).filter(f => f.endsWith('.sav')).sort().reverse().slice(0, 30)
        .map(file => ({ file, label: file.replace(/\.sav$/, '') }));
    } catch { return []; }
  }

  async takeSnapshot(label: string) {
    const slot = this.state.activeSlot;
    const cur = slot && this.lastParsed.get(slot);
    if (!slot || !cur || !this.userDir) return;
    // Re-read so the snapshot is exactly what is on disk now.
    const info = listSlots(this.userDir).find(s => s.name === slot)!;
    const { buf, data } = await readSaveStable(info.progress);
    fs.mkdirSync(this.paths.snapshots, { recursive: true });
    const prevFile = this.listSnapshots()[0]?.file;
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
    const safe = (label || 'snap').replace(/[^\w.-]+/g, '-').slice(0, 60);
    const file = `${stamp}-${slot}-${safe}.sav`;
    fs.writeFileSync(path.join(this.paths.snapshots, file), buf);
    let snapshotDiff = this.state.snapshotDiff;
    if (prevFile) {
      const prev = parseGameData(fs.readFileSync(path.join(this.paths.snapshots, prevFile)));
      const rep = this.tracker.describeChanges(prev, data, slot, this.names, this.enumNames);
      snapshotDiff = { from: prevFile, to: file, rows: [...rep.known, ...rep.unknown] };
    }
    this.state = { ...this.state, snapshots: this.listSnapshots(), snapshotDiff };
    this.emit();
  }

  stop() { this.watcher?.stop(); this.live?.stop(); }
}

function singular(label: string) {
  const map: Record<string, string> = { 'Heart Pieces': 'Piece of Heart', 'Gold Skulltulas': 'Gold Skulltula', 'Bosses': 'Boss', 'Mini-bosses': 'Mini-boss',
    'Dungeons Cleared': 'Dungeon cleared', 'Side Quests': 'Side quest', 'Great Fairies': 'Great Fairy', 'Capacity Upgrades': 'Upgrade', 'Stones & Medallions': 'Stone/Medallion' };
  return map[label] ?? label.replace(/es$/, '').replace(/s$/, '');
}
