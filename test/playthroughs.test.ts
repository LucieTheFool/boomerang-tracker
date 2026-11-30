import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, afterAll } from 'vitest';
import { readPlaythrough, profileInfo, playthroughContext, resolveUserFolders, listSlots } from '../src/gamedata/saves.js';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-playthroughs-'));
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

const UID = 'a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4';

function writeJson(file: string, obj: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj));
}

function putSlot(slotDir: string) {
  fs.mkdirSync(slotDir, { recursive: true });
  fs.writeFileSync(path.join(slotDir, 'progress.sav'), '');
  fs.writeFileSync(path.join(slotDir, 'caption.sav'), '');
}

describe('playthrough reading', () => {
  it('reads playthrough.json when present', () => {
    const dir = path.join(root, 'profile-a');
    writeJson(path.join(dir, 'playthrough.json'), { name: 'Test Run', created: 1234567890 });
    expect(readPlaythrough(dir)).toEqual({ name: 'Test Run', created: 1234567890 });
  });

  it('returns undefined when playthrough.json is missing or invalid', () => {
    expect(readPlaythrough(path.join(root, 'missing'))).toBeUndefined();
    const bad = path.join(root, 'bad');
    writeJson(path.join(bad, 'playthrough.json'), { not: 'valid' });
    expect(readPlaythrough(bad)).toBeUndefined();
  });
});

describe('profile info', () => {
  it('returns undefined for non-Rekarina folders', () => {
    const dir = path.join(root, 'hookshot');
    fs.mkdirSync(dir, { recursive: true });
    expect(profileInfo(dir)).toBeUndefined();
  });

  it('reads active playthrough and finds archived ones', () => {
    const profile = path.join(root, 'profile-full');
    writeJson(path.join(profile, 'playthrough.json'), { name: 'Active Run', created: 1000 });
    fs.mkdirSync(path.join(profile, 'save-tx'), { recursive: true });

    writeJson(path.join(profile, 'playthroughs', 'First', 'playthrough.json'), { name: 'First', created: 500 });
    fs.mkdirSync(path.join(profile, 'playthroughs', 'First', 'save'), { recursive: true });

    writeJson(path.join(profile, 'playthroughs', 'Second', 'playthrough.json'), { name: 'Second', created: 750 });
    fs.mkdirSync(path.join(profile, 'playthroughs', 'Second', 'save'), { recursive: true });

    const info = profileInfo(profile);
    expect(info).toMatchObject({
      dir: profile,
      active: { name: 'Active Run', created: 1000 },
    });
    expect(info?.archived).toHaveLength(2);
    expect(info?.archived.map(a => a.name).sort()).toEqual(['First', 'Second']);
  });

  it('works when there are no archived playthroughs', () => {
    const profile = path.join(root, 'profile-no-archive');
    writeJson(path.join(profile, 'playthrough.json'), { name: 'Only One', created: 1000 });
    fs.mkdirSync(path.join(profile, 'save-tx'), { recursive: true });

    expect(profileInfo(profile)).toMatchObject({
      active: { name: 'Only One', created: 1000 },
      archived: [],
    });
  });
});

describe('playthrough context', () => {
  it('returns undefined for non-Rekarina user folders', () => {
    const user = path.join(root, 'user-plain');
    putSlot(path.join(user, 'slot_00'));
    expect(playthroughContext(user)).toBeUndefined();
  });

  it('detects a new playthrough with no saves', () => {
    const profile = path.join(root, 'profile-new');
    writeJson(path.join(profile, 'playthrough.json'), { name: 'New Game', created: 2000 });
    fs.mkdirSync(path.join(profile, 'save-tx'), { recursive: true });
    const user = path.join(profile, 'save', UID);
    fs.mkdirSync(user, { recursive: true });

    const ctx = playthroughContext(user);
    expect(ctx).toMatchObject({
      active: 'New Game',
      newPlaythrough: true,
      archived: [],
    });
  });

  it('reports active playthrough with saves', () => {
    const profile = path.join(root, 'profile-with-saves');
    writeJson(path.join(profile, 'playthrough.json'), { name: 'In Progress', created: 3000 });
    fs.mkdirSync(path.join(profile, 'save-tx'), { recursive: true });
    const user = path.join(profile, 'save', UID);
    putSlot(path.join(user, 'slot_00'));

    writeJson(path.join(profile, 'playthroughs', 'Old', 'playthrough.json'), { name: 'Old', created: 1000 });
    fs.mkdirSync(path.join(profile, 'playthroughs', 'Old', 'save'), { recursive: true });

    const ctx = playthroughContext(user);
    expect(ctx).toMatchObject({
      active: 'In Progress',
      newPlaythrough: false,
    });
    expect(ctx?.archived).toHaveLength(1);
    expect(ctx?.archived[0].name).toBe('Old');
  });
});

describe('archived playthrough save layout', () => {
  it('finds slots directly under save/ with no <id> subfolder', () => {
    const profile = path.join(root, 'profile-archived-layout');
    fs.mkdirSync(path.join(profile, 'save-tx'), { recursive: true });
    const archived = path.join(profile, 'playthroughs', 'Completed');
    const saveDir = path.join(archived, 'save');
    putSlot(path.join(saveDir, 'slot_00'));
    putSlot(path.join(saveDir, 'slot_01'));

    const slots = listSlots(saveDir);
    expect(slots.map(s => s.name)).toEqual(['slot_00', 'slot_01']);
  });

  it('resolves archived playthrough folders', () => {
    const profile = path.join(root, 'profile-resolve-archived');
    fs.mkdirSync(path.join(profile, 'save-tx'), { recursive: true });
    const archived = path.join(profile, 'playthroughs', 'Done');
    const saveDir = path.join(archived, 'save');
    putSlot(path.join(saveDir, 'slot_00'));

    // resolveUserFolders should find the archived save folder
    const users = resolveUserFolders(archived);
    expect(users).toContain(saveDir);
  });
});
