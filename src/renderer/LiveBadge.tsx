// Where the numbers come from right now: the running game, or the save files.
// Lives in the sidebar head so the source is always visible (audit: the badge
// must not be hidden behind a hover).
import type { AppState } from '../shared/types';

export function LiveBadge({ state }: { state: AppState }) {
  const l = state.live;
  // No live tracking on this system: always the saves, and why.
  if (state.platform !== 'win32') return <span className="live-badge" title={l.detail}>○ Saves</span>;
  if (!l.enabled || l.status === 'off' || l.status === 'unavailable') return null;
  if (l.using) return <span className="live-badge on" title="Reading progress live from the game (read-only)">● Live</span>;
  const text: Record<string, string> = {
    'no-game': 'Game not running: using saves',
    searching: 'Looking for the game\'s progress…',
    waiting: l.detail ?? 'Waiting for the game',
  };
  return <span className="live-badge" title={text[l.status] ?? ''}>{l.status === 'searching' ? '◌ Live…' : '○ Saves'}</span>;
}
