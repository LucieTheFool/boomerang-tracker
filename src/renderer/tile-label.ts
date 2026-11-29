/**
 * Fit a tile label into `lines` lines of at most `maxPerLine` characters, breaking only between
 * words (the full name stays in the tooltip). Words are laid out greedily line by line, the way
 * the tile wraps them; when the next word doesn't fit, the label ends with "…". A word longer than
 * a whole line can't be shown without cutting it, so it ends the label too; only a first word
 * that is itself too long gets shortened.
 */
export function shortLabel(name: string, maxPerLine = 10, lines = 2): string {
  const words = name.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = line ? `${line} ${w}` : w;
    if (next.length <= maxPerLine) { line = next; continue; }
    if (w.length <= maxPerLine && out.length + 1 < lines) { out.push(line); line = w; continue; }
    // w doesn't fit on this line or the next one: stop here.
    if (!line && !out.length) return w.slice(0, maxPerLine - 1) + '…';
    const last = line || out.pop()!;
    const room = out.length + 1 < lines || `${last}…`.length <= maxPerLine;
    if (room) return [...out, `${last}…`].join(' ');
    const trimmed = last.replace(/\s*\S+$/, '');
    return [...out, trimmed ? `${trimmed}…` : last.slice(0, maxPerLine - 1) + '…'].join(' ');
  }
  return [...out, line].join(' ');
}
