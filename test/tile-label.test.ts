import { describe, it, expect } from 'vitest';
import { shortLabel } from '../src/renderer/tile-label';

// Every line of the result (split the way the tile wraps it) must be at most 10 characters.
const fits = (s: string) => {
  const lines: string[] = [];
  for (const w of s.split(' ')) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${w}`.length <= 10) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  return lines.length <= 2 && lines.every(l => l.length <= 10);
};

describe('shortLabel', () => {
  it('keeps names that fit in two lines', () => {
    expect(shortLabel('Kakariko Village')).toBe('Kakariko Village');
    expect(shortLabel('Bean pillar')).toBe('Bean pillar');
    expect(shortLabel('Richard the dog')).toBe('Richard the dog');
  });

  it('cuts between words, never inside one', () => {
    for (const [name, want] of [
      ["Dampé's gravedigging tour", "Dampé's…"],
      ['Ledge below the crater entrance', 'Ledge below the…'],
      ['House of Skulltula: 50 tokens', 'House of Skulltula…'],
      ['Richard the lost puppy at the market', 'Richard the lost…'],
    ]) {
      const got = shortLabel(name);
      expect(got).toBe(want);
      expect(fits(got)).toBe(true);
    }
  });

  it('shortens only a first word that is longer than a line', () => {
    expect(shortLabel('Supercalifragilistic')).toBe('Supercali…');
    expect(fits(shortLabel('Extraordinarilylongword short'))).toBe(true);
  });
});
