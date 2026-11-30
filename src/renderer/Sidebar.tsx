// Left column of the main window: the toolbar and summary head, then the
// category list grouped in three parts. The head always renders even when the
// category list is hidden via settings, or settings becomes unreachable
// (tracker-ui-work rule). The nav width is set by the shell grid track
// (minmax(15rem, max-content), capped at 22rem); the legacy width/padding
// border-right/overflow come from the kept .sidebar name.
import type { AppState, UiPrefs } from '../shared/types';
import { formatCount } from '../gamedata/detect';
import type { Card } from './view';
import { cardCounts } from './view';
import { categoryColor } from './icons';
import { PartHeader } from './PartHeader';
import { SidebarEntry } from './SidebarEntry';
import { SummaryHeader } from './SummaryHeader';
import { Toolbar } from './Toolbar';

export function Sidebar({ cards, parts, prefs, state, onToggleCategory, onShowAll, onPrefs, onShowRecap, onAmiiboGrant }: {
  cards: Card[];
  parts: { part: 'A' | 'B' | 'C' | 'D'; title: string }[];
  prefs: UiPrefs;
  state: AppState;
  onToggleCategory: (id: string) => void;
  onShowAll: () => void;
  onPrefs: (p: UiPrefs) => void;
  onShowRecap?: () => void;
  onAmiiboGrant?: () => void;
}) {
  const s = state.summary!;
  const sidebarHidden = prefs.sidebarHidden ?? [];
  const onLeft = (c: Card) => !sidebarHidden.includes(c.id);
  // A card is "on" in the left bar when it is in the main checklist (not in the hidden set).
  const shown = (c: Card) => !prefs.mainHidden.includes(c.id);
  // "Full checklist" is on while nothing is hidden; turning it off starts from a blank
  // checklist (every left-bar card hidden).
  const full = prefs.mainHidden.length === 0;
  const leftIds = cards.filter(onLeft).map(c => c.id);
  const setFull = (on: boolean) => {
    if (on) onShowAll();
    else onPrefs({ ...prefs, mainHidden: leftIds });
  };
  // A part is "on" while at least one of its cards is in the main checklist; clicking the
  // title hides or shows every card of that part (a preset, not a gate).
  const partOn = (part: 'A' | 'B' | 'C' | 'D') => cards.some(c => c.part === part && !prefs.mainHidden.includes(c.id));
  const togglePart = (part: 'A' | 'B' | 'C' | 'D') => {
    const ids = cards.filter(c => c.part === part).map(c => c.id);
    const hiding = partOn(part);
    const hidden = new Set(prefs.mainHidden);
    ids.forEach(id => { if (hiding) hidden.add(id); else hidden.delete(id); });
    onPrefs({ ...prefs, mainHidden: [...hidden] });
  };
  return (
    <nav className="sidebar scroll-thin" aria-label="Checklist categories" data-guide="sidebar">
      <div className="side-head">
        <Toolbar state={state} prefs={prefs} onPrefs={onPrefs} onShowRecap={onShowRecap} onAmiiboGrant={onAmiiboGrant} />
        <SummaryHeader state={state} adv={!!prefs.advanced} />
      </div>
      {prefs.showSidebar !== false && (
        <>
          <SidebarEntry
            label="Full checklist"
            title={full ? 'Turn off to start from a blank checklist' : 'Show the full checklist'}
            count={`${s.doneA}/${s.totalA}`}
            color="var(--color-accent)"
            hidden={!full}
            bold
            pressed={full}
            onToggle={() => setFull(!full)}
          />
          {parts.map(({ part, title }) => {
            const on = part === 'A' || partOn(part);
            const list = cards.filter(c => c.part === part && onLeft(c));
            if (!list.length) return null;
            return (
              <div key={part} className="side-part">
                <PartHeader title={title} on={on} onToggle={part === 'A' ? undefined : () => togglePart(part)} />
                {on && list.map(c => {
                  const counts = c.part === 'D' ? { ...c, ...cardCounts(c, prefs.showUnconfirmedAchievements !== false) } : c;
                  return (
                    <SidebarEntry
                      key={c.id}
                      label={c.label}
                      title={shown(c) ? `Hide from the checklist: ${c.label}` : `Show in the checklist: ${c.label}`}
                      count={formatCount(counts)}
                      color={categoryColor(c.colorCat)}
                      hidden={!shown(c)}
                      pressed={shown(c)}
                      onToggle={() => onToggleCategory(c.id)}
                    />
                  );
                })}
              </div>
            );
          })}
        </>
      )}
    </nav>
  );
}
