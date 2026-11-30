// Every area name in use must have a color in data/area-colors.json (or use the fallback).
// In Location mode, each area card gets a color that fits the place.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '..');
const logic = JSON.parse(fs.readFileSync(path.join(root, 'data/logic.json'), 'utf8'));
const areaColors = JSON.parse(fs.readFileSync(path.join(root, 'data/area-colors.json'), 'utf8'));

describe('area colors', () => {
  it('has a fallback color', () => {
    expect(areaColors.fallback).toBeTruthy();
    expect(typeof areaColors.fallback).toBe('string');
  });

  it('has an areas object', () => {
    expect(areaColors.areas).toBeTruthy();
    expect(typeof areaColors.areas).toBe('object');
  });

  it('every area name in use has a color or uses the fallback', () => {
    // Gather all region names from logic.json locations
    const areaNames = new Set<string>();
    for (const [key, value] of Object.entries(logic.locations ?? {})) {
      if (typeof value === 'object' && value !== null && 'region' in value) {
        areaNames.add((value as { region: string }).region);
      }
    }

    // Add "Anywhere" as it's used for items without a region
    areaNames.add('Anywhere');

    expect(areaNames.size).toBeGreaterThan(0);

    for (const area of areaNames) {
      const color = areaColors.areas[area] ?? areaColors.fallback;
      expect(color, `Area "${area}" should have a color or use fallback`).toBeTruthy();
      expect(typeof color).toBe('string');
    }
  });

  it('all colors are valid hex strings', () => {
    const colors = [areaColors.fallback, ...Object.values(areaColors.areas)];
    const hexPattern = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/;

    for (const color of colors) {
      expect(color, `Color "${color}" should be a valid hex color`).toMatch(hexPattern);
    }
  });

  it('"Anywhere" area has a color', () => {
    // The "Anywhere" area is used for tiles without a region
    expect(areaColors.areas.Anywhere).toBeTruthy();
  });
});
