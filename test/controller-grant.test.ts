import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Controller, type ControllerPaths } from '../src/main/controller';
import { SettingsStore } from '../src/main/settings';
import { LiveSource } from '../src/main/live';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

describe('Controller amiibo grant', () => {
  let controller: Controller;
  let tempDir: string;
  let settingsStore: SettingsStore;
  let paths: ControllerPaths;
  let n = 0;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'controller-grant-test-'));
    const userData = path.join(tempDir, `user-${++n}`);
    fs.mkdirSync(userData, { recursive: true });

    paths = { appDir: process.cwd(), userData, snapshots: path.join(userData, 'snapshots'), version: 'test' };
    settingsStore = new SettingsStore(path.join(userData, 'settings.json'));
    settingsStore.update(s => (s.amiiboGrant = true));

    controller = new Controller(paths, settingsStore, { platform: 'win32' });
  });

  afterEach(() => {
    controller.stop();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('refuses when amiibo grant is not enabled', async () => {
    settingsStore.update(s => (s.amiiboGrant = false));
    const result = await controller.grantAmiiboMask(0);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/not enabled/);
  });

  it("refuses when live status is not 'live'", async () => {
    // Create a mock live source that's not live
    const mockLive = {
      info: { status: 'searching', detail: 'Looking for tables' },
      located: () => undefined,
      pid: () => undefined,
      stop: () => {},
    } as unknown as LiveSource;
    (controller as any).live = mockLive;

    const result = await controller.grantAmiiboMask(0);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/isn't matched to your save/);
  });

  it('refuses when live tables not located', async () => {
    // Create a mock live source that's live but tables not located
    const mockLive = {
      info: { status: 'live' },
      located: () => undefined,
      pid: () => 1234,
      stop: () => {},
    } as unknown as LiveSource;
    (controller as any).live = mockLive;

    const result = await controller.grantAmiiboMask(0);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/not located/);
  });

  it('refuses when PID is not available', async () => {
    // Create a mock live source with tables but no PID
    const mockTables = { records: [], b64: { start: 0n, count: 0 } };
    const mockLive = {
      info: { status: 'live' },
      located: () => mockTables,
      pid: () => undefined,
      stop: () => {},
    } as unknown as LiveSource;
    (controller as any).live = mockLive;

    const result = await controller.grantAmiiboMask(0);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/not running/);
  });

  it('refuses when no active slot', async () => {
    // Create a mock live source that's ready
    const mockTables = { records: [], b64: { start: 0n, count: 0 } };
    const mockLive = {
      info: { status: 'live' },
      located: () => mockTables,
      pid: () => 1234,
      stop: () => {},
    } as unknown as LiveSource;
    (controller as any).live = mockLive;
    controller.state = { ...controller.state, activeSlot: undefined };

    const result = await controller.grantAmiiboMask(0);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/No active slot/);
  });

  // Note: Tests for successful grant (backup creation, write, logging) are covered by integration
  // tests that use fake process memory and don't touch real game processes.
});
