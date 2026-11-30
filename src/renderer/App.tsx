import { useEffect, useMemo, useRef, useState } from 'react';
import { formatCount } from '../gamedata/detect';
import type { AppState, TrackedCategory, TrackedItem, UiPrefs, ChangeRow, OverlayMode, OverlaySections, AvailableEntry, AvailableFilters, PadState, ChecklistLayout, ListOrder } from '../shared/types';
import { api } from './api';
import { recentLabel, recentTitle, slotLabel, slotTitle, timeAgo } from './slot-label';
import { shortLabel } from './tile-label';
import { symbolIcons, categoryColor, areaColor } from './icons';
import { itemIcons } from './item-icons';
import { Symbol, categorySymbol } from './symbols';
import { applyPreset, overlayFollows, setFollow, toggleCategory } from './visibility';
import { buildCards, fitCardWidth, tileItems, tileCollected, cardCounts, tileMatchesConfidenceFilter, visibleCounts, Card, TileModel } from './view';
import { categoryVisible } from './visibility';
import { CardFlow, type FlowItem } from './CardFlow';
import { GridControls } from './GridControls';
import { filterCanGetNowCards, groupByLocation, getCurrentArea } from './grid-view';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { Shell } from './Shell';
import { WipCardView } from './WipSections';
import { GuideTour } from './GuideTour';
import { guideSteps, updatesStepFor } from './guide';
import { useUpdates, UpdatesSection, UpdateBanner } from './updates';
import { wipCards } from './wip';
import { NO_FILTERS, entryLabel, filterCanGetNow, filterChoices, hasActiveFilters } from './filter';
import { CanGetNow } from './CanGetNow';
import { DetailsPanel, StackDetailsPanel, QuestDetailsPanel, MedalDetailsPanel } from './DetailsPanel';
import { SettingsPanel as NewSettingsPanel } from './SettingsPanel';
import { sortRows, distanceLabel, hasKnownDistances } from './order';
import { Recap } from './Recap';
import { Sidebar } from './Sidebar';
import { AmiiboGrantDialog } from './AmiiboGrantDialog';

const icons = symbolIcons;

/** Format counter value with unit conversion (e.g., seconds to hours). */
function formatCounterValue(value: number, unit?: string, displayUnit?: string): string {
  if (unit === 'seconds' && displayUnit === 'hours') {
    const hours = value / 3600;
    return `${hours.toFixed(1)} h`;
  }
  return value.toString();
}

/** Format value in short form for medal badges (e.g., 1.2k, 23 h, 259 km). */
function formatShortValue(value: number, unit?: string, displayUnit?: string): string {
  if (unit === 'seconds' && displayUnit === 'hours') {
    const hours = value / 3600;
    return hours >= 100 ? `${Math.floor(hours)} h` : `${hours.toFixed(hours >= 10 ? 0 : 1)} h`;
  }
  if (unit === 'meters' && displayUnit === 'kilometers') {
    const km = value / 1000;
    return km >= 100 ? `${Math.floor(km)} km` : `${km.toFixed(km >= 10 ? 0 : 1)} km`;
  }
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return value.toString();
}

export function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [prefs, setPrefs] = useState<UiPrefs | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [showRecap, setShowRecap] = useState(false);
  const [showAmiiboGrant, setShowAmiiboGrant] = useState(false);
  const [, tick] = useState(0);
  /** Update state from the main process: the banner + the guide's opt-in step. */
  const updates = useUpdates();

  useEffect(() => {
    void api.getState().then(setState);
    void api.getPrefs().then(setPrefs);
    const off = api.onState(setState);
    const t = setInterval(() => tick(x => x + 1), 15000); // keep "x min ago" fresh
    return () => { off(); clearInterval(t); };
  }, []);
  // Settings live in a separate window; re-read prefs when this window is focused
  // again so changes there (and a replayed guide) apply without a reload.
  useEffect(() => {
    const h = () => { void api.getPrefs().then(setPrefs); };
    window.addEventListener('focus', h);
    return () => window.removeEventListener('focus', h);
  }, []);

  // saveAfterMs: wait before writing settings (typing). Any later change writes the newest prefs anyway.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const updatePrefs = (p: UiPrefs, saveAfterMs = 0) => {
    setPrefs(p);
    clearTimeout(saveTimer.current);
    if (saveAfterMs) saveTimer.current = setTimeout(() => void api.setPrefs(p), saveAfterMs);
    else void api.setPrefs(p);
  };

  const cards = useMemo(() => (state ? buildCards(state.categories) : []), [state]);

  // Grid filtering and grouping (sanitize prefs with defaults)
  const gridShowCanGetNow = prefs?.gridShowCanGetNow ?? false;
  const gridGroupBy = (prefs?.gridGroupBy === 'location' ? 'location' : 'category') as 'category' | 'location';

  // Apply grid transformations
  const transformedCards = useMemo(() => {
    if (!state || !prefs) return cards;

    // Start with visible cards
    let result = cards.filter(c => categoryVisible(prefs, c, 'main'));

    // Filter by "can get now" if enabled
    if (gridShowCanGetNow && state.available.length > 0) {
      result = filterCanGetNowCards(result, state.available, cat => categoryVisible(prefs, { id: cat } as Card, 'main'));
    }

    // Group by location if enabled
    if (gridGroupBy === 'location') {
      const currentArea = getCurrentArea(state.available);
      result = groupByLocation(result, prefs.availableOrder ?? 'nearest', currentArea);
    }

    return result;
  }, [cards, state, prefs, gridShowCanGetNow, gridGroupBy]);
  type Selection = { stack: Extract<TileModel, { kind: 'stack' }> } | { medal: Extract<TileModel, { kind: 'medal' }> } | { quest: Extract<TileModel, { kind: 'quest' }> } | { cat: TrackedCategory; item: TrackedItem } | null;
  const selectedItem = useMemo((): Selection => {
    if (!state || !selected) return null;
    for (const card of cards) for (const s of card.sections) for (const t of s.tiles) {
      if (t.kind === 'stack' && t.key === selected) return { stack: t };
      if (t.kind === 'medal' && t.key === selected) return { medal: t };
      if (t.kind === 'quest' && t.key === selected) return { quest: t };
    }
    for (const c of state.categories) for (const i of [...c.items, ...(c.spots ?? [])]) if (i.id === selected) return { cat: c, item: i };
    return null;
  }, [state, cards, selected]);

  if (!state || !prefs) return <div className="loading">Loading…</div>;

  if (state.status !== 'ok') {
    return (
      <div className="setup">
        <h1>Boomerang Tracker</h1>
        {state.status === 'loading' ? <p>Looking for your saves…</p> : <p className="error-text">{state.message}</p>}
        {state.status !== 'loading' && (
          <>
            {state.platform === 'linux'
              ? <p className="muted">Pick Hookshot's save folder (<code>~/.local/share/hookshot/save/&lt;id&gt;</code>), the game folder (Hookshot, Longshot, NX2navi's Triforce folder, ReLink, or Rekarina: <code>game/profile/save/&lt;id&gt;</code>), or the emulator's data folder. The tracker only ever reads your saves.</p>
              : <p className="muted">Pick the game folder (Hookshot, Longshot, NX2navi's Triforce folder, ReLink, or Rekarina), Fritchii's data folder (<code>%APPDATA%\fritchii</code>), or the <code>user\save\&lt;id&gt;</code> folder inside it (Rekarina: <code>game\profile\save\&lt;id&gt;</code>). The tracker only ever reads your saves.</p>}
            <button className="primary" onClick={() => void api.browseFolder()}>Choose save folder…</button>
          </>
        )}
      </div>
    );
  }

  // The middle column shows the cards outside the main hidden set: a card is hidden when it
  // is in mainHidden (parts are presets, not a gate) or removed from the left bar.
  const visible = (c: Card) => categoryVisible(prefs, c, 'main');
  const parts: { part: 'A' | 'B' | 'C' | 'D'; title: string }[] = [
    { part: 'A', title: '100% checklist' },
    { part: 'B', title: 'Quest progress' },
    { part: 'C', title: 'Extras (not counted)' },
    { part: 'D', title: 'Achievements (not counted)' },
  ];
  // Use transformedCards instead of visibleCards for rendering
  const displayCards = transformedCards;
  // Toggle one card in the main hidden set.
  const toggleCategory = (id: string) => {
    const hidden = new Set(prefs.mainHidden);
    if (hidden.has(id)) hidden.delete(id); else hidden.add(id);
    updatePrefs({ ...prefs, mainHidden: [...hidden] });
  };
  const showAllCategories = () => updatePrefs({ ...prefs, mainHidden: [] });
  const adv = !!prefs.advanced; // advanced surfaces: live read, change log, dev tools (default off)

  // Card flow (Settings → Advanced): balanced (default) keeps the columns level —
  // every card goes, in checklist order, into the currently shortest column by
  // measured height; fit sizes each card to its tiles and wraps; stack is one
  // card per row.
  const layout = prefs.layout ?? 'masonry';
  // The right rail appears only when it has something to show.
  const showSide = state.identify.length > 0 || selectedItem !== null || (adv && state.devPanel);
  const cardNode = (c: Card) => (
    <CardView key={c.id} card={c} hideCollected={prefs.hideCollected} showUnconfirmedAchievements={prefs.showUnconfirmedAchievements !== false} selected={selected} onSelect={setSelected}
      width={layout === 'fit' ? fitCardWidth(c) : undefined} tileNames={prefs.tileNames !== false} />
  );
  // Settings → Advanced → Developer options: the WIP 100% sections follow the checklist cards.
  const wipNodes = adv && state.wipFeatures ? wipCards.map(w => ({ key: w.id, node: <WipCardView key={w.id} card={w} categories={state.categories} fit={layout === 'fit'} /> })) : [];
  const renderCards = (list: Card[]) => {
    const items = [...list.map(c => ({ key: c.id, node: cardNode(c) })), ...wipNodes];
    return layout === 'masonry'
      ? <CardFlow items={items} isWide={k => k === 'gold_skulltulas'} />
      : <div className={`cards ${layout}`}>{items.map(i => i.node)}</div>;
  };

  const availOpen = !(prefs.collapsed ?? []).includes('__available');
  return (
    <div className="app">
      <h1 className="sr-only">Boomerang Tracker</h1>
      <UpdateBanner updates={updates} />
      {state.message && <div className="banner">{state.message}</div>}
      <Shell
        sidebar={<Sidebar cards={cards} parts={parts} prefs={prefs} state={state}
          onToggleCategory={toggleCategory} onShowAll={showAllCategories} onPrefs={updatePrefs} onShowRecap={() => setShowRecap(true)}
          onAmiiboGrant={() => setShowAmiiboGrant(true)} />}
        gridControls={<GridControls
          showCanGetNow={gridShowCanGetNow}
          groupBy={gridGroupBy}
          onShowCanGetNow={show => updatePrefs({ ...prefs, gridShowCanGetNow: show })}
          onGroupBy={groupBy => updatePrefs({ ...prefs, gridGroupBy: groupBy })} />}
        cards={
          displayCards.length === 0 && gridShowCanGetNow
            ? <div className="flex items-center justify-center h-full text-1 text-muted">Nothing to get with what you have right now.</div>
            : renderCards(displayCards)
        }
        canget={prefs.showCanGetNow !== false && !(gridShowCanGetNow && (prefs.hideCanGetNowWhenGridFiltered ?? true)) ? (
          <CanGetNow state={state} open={availOpen} selected={selected} onSelect={setSelected}
            filters={{ ...NO_FILTERS, ...prefs.availableFilters }} onFilters={(f, saveAfterMs) => updatePrefs({ ...prefs, availableFilters: f }, saveAfterMs)}
            order={prefs.availableOrder ?? 'nearest'}
            onToggle={open => updatePrefs({ ...prefs, collapsed: open ? (prefs.collapsed ?? []).filter(x => x !== '__available') : [...(prefs.collapsed ?? []), '__available'] })} />
        ) : undefined}
        side={showSide ? (
          <>
            {state.identify.length > 0 && <IdentifyCard q={state.identify[0]} more={state.identify.length - 1} onShow={setSelected} />}
            {selectedItem && 'stack' in selectedItem
              ? <StackDetailsPanel stack={selectedItem.stack} onShow={setSelected} onClose={() => setSelected(null)} />
              : selectedItem && 'quest' in selectedItem
              ? <QuestDetailsPanel quest={selectedItem.quest} onShow={setSelected} onClose={() => setSelected(null)} />
              : selectedItem && 'medal' in selectedItem
              ? <MedalDetailsPanel medal={selectedItem.medal} onClose={() => setSelected(null)} />
              : selectedItem ? <DetailsPanel cat={selectedItem.cat} item={selectedItem.item} dev={adv && state.devPanel} onClose={() => setSelected(null)} /> : null}
            {adv && state.devPanel && <DevPanel state={state} />}
          </>
        ) : undefined}
      />
      <div className="toasts">
        {state.toasts.map(t => <div key={t.id} className="toast">{t.text}</div>)}
      </div>
      {prefs.guideSeen !== true && (
        <GuideTour
          steps={guideSteps({ hasCards: displayCards.length > 0, showCanGetNow: prefs.showCanGetNow !== false, updates: updatesStepFor(updates?.mode ?? 'off') })}
          onDone={() => updatePrefs({ ...prefs, guideSeen: true })}
        />
      )}
      {showRecap && <Recap days={7} onClose={() => setShowRecap(false)} />}
      {showAmiiboGrant && <AmiiboGrantDialog onClose={() => setShowAmiiboGrant(false)} />}
    </div>
  );
}


function CardView({ card, hideCollected, showUnconfirmedAchievements, selected, onSelect, width, tileNames }: { card: Card; hideCollected: boolean; showUnconfirmedAchievements: boolean; selected: string | null; onSelect: (id: string) => void; width?: number; tileNames: boolean }) {
  const shownCounts = card.part === 'D' ? cardCounts(card, showUnconfirmedAchievements) : { done: card.done, total: card.total };
  const pct = shownCounts.total ? (shownCounts.done / shownCounts.total) * 100 : 0;
  const complete = shownCounts.total > 0 && shownCounts.done === shownCounts.total;
  const wide = !!card.wide;
  const isLocationCard = card.id.startsWith('location:');
  const color = isLocationCard ? areaColor(card.label) : categoryColor(card.colorCat);
  return (
    <div className={`card ${wide ? 'wide' : ''} ${complete ? 'complete' : ''} ${isLocationCard ? 'loc' : ''}`} data-guide="card" style={{ ['--cat' as string]: color, ...(width ? { width: `${width}px` } : {}) }}>
      <div className="card-head">
        <span className="card-title">{card.symbol && <Symbol name={card.symbol} size={18} />}{card.label}</span>
        <span className="card-count">{card.kind === 'counter' && card.value === null ? `?/${card.total}` : card.id === 'achievements' ? `${shownCounts.done}/${shownCounts.total} medals` : formatCount({ ...card, ...shownCounts })}</span>
      </div>
      <div className="bar"><div className="fill" style={{ width: `${pct}%` }} /></div>
      {card.hint && <div className="hint">{card.hint}</div>}
          {card.kind === 'counter' && (
            <div className="counter-note">{card.value == null ? 'Not in this save yet' : `${formatCounterValue(card.value, card.unit, card.displayUnit)} of ${formatCounterValue(card.max ?? 0, card.unit, card.displayUnit)}`}</div>
          )}
          {card.kind === 'counter' && card.tiers && card.tiers.length > 0 && (
            <div className="medal-tiers">
              {card.tiers.map(tier => {
                const achieved = card.value != null && card.value >= tier.threshold;
                const current = card.currentTier === tier.name;
                return (
                  <div key={tier.name} className={`medal-tier ${achieved ? 'achieved' : ''} ${current ? 'current' : ''}`} title={`${tier.name.charAt(0).toUpperCase() + tier.name.slice(1)}: ${tier.threshold} ${card.unit ?? ''}`}>
                    <span className="tier-name">{tier.name.charAt(0).toUpperCase() + tier.name.slice(1)}</span>
                    <span className="tier-threshold">{tier.threshold}</span>
                  </div>
                );
              })}
            </div>
          )}
          {card.sections.map((s, i) => {
            const shown = card.part === 'D' ? s.tiles.filter(t => tileMatchesConfidenceFilter(t, showUnconfirmedAchievements)) : s.tiles;
            const tiles = hideCollected ? shown.filter(t => !tileCollected(t)) : shown;
            return (
              <div key={i} className={`section ${s.style ?? ''}`}>
                {s.title && <div className="section-title">{s.title}</div>}
                <div className="tiles">
                  {tiles.map(t => t.kind === 'single'
                    ? <Tile key={t.key} catId={t.categoryId} item={t.item} numbered={s.style === 'numbered'} tileNames={tileNames} selected={selected === t.item.id} onSelect={onSelect} />
                    : t.kind === 'stack'
                    ? <StackTile key={t.key} stack={t} tileNames={tileNames} selected={selected === t.key} onSelect={onSelect} />
                    : t.kind === 'quest'
                    ? <QuestTile key={t.key} quest={t} tileNames={tileNames} selected={selected === t.key} onSelect={onSelect} />
                    : <MedalTile key={t.key} medal={t} tileNames={tileNames} selected={selected === t.key} onSelect={onSelect} showUnconfirmed={showUnconfirmedAchievements} />)}
                  {!tiles.length && shown.length > 0 && hideCollected && <div className="muted small">All collected</div>}
                  {!shown.length && s.tiles.length > 0 && <div className="muted small">Nothing confirmed yet. Turn on 'Show unconfirmed achievements' in Settings to see the rest.</div>}
                </div>
              </div>
            );
          })}
    </div>
  );
}

/** One tile for several rows (an item and its upgrades, or all bottles). */
function StackTile({ stack, selected, onSelect, tileNames }: { stack: Extract<TileModel, { kind: 'stack' }>; selected: boolean; onSelect: (id: string) => void; tileNames: boolean }) {
  const items = stack.members.map(m => m.item);
  const n = items.filter(i => i.done).length;
  const icon = icons.get('', stack.categoryId === 'bottles' ? 'bottles' : 'items', stack.iconName);
  const cls = ['tile', 'stack', n === items.length ? 'done' : n > 0 ? 'partial' : 'todo', items.some(i => i.justCollected) ? 'glow' : '', selected ? 'selected' : '', tileNames ? '' : 'nolabel'].join(' ');
  const tip = `${stack.label}: ${n} of ${items.length}`;
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <button className={cls} style={{ ['--c' as string]: icon.color }} onClick={() => onSelect(stack.key)}
          aria-label={tileNames ? undefined : tip}
          title={`${tip}\n${stack.members.map(m => `${m.item.done ? '✓' : '·'} ${m.item.name}`).join('\n')}`}>
          <span className="glyph">{icon.symbol ? <Symbol name={icon.symbol} size={32} /> : icon.glyph}</span>
          <span className="level">{n}/{items.length}</span>
          <span className="pips">{items.map(i => <i key={i.id} className={i.done ? 'on' : ''} />)}</span>
          {tileNames && <span className="tile-label">{shortLabel(stack.label)}</span>}
        </button>
      </TooltipTrigger>
      <TooltipContent>
        <b>{tip}</b>
        {stack.members.map((m, i) => (
          <span key={m.item.id}>{i > 0 && <br />}{m.item.done ? '✓' : '·'} {m.item.name}</span>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

/** One tile for a quest object (pickup + turn-in shown as one with state progression). */
function QuestTile({ quest, selected, onSelect, tileNames }: { quest: Extract<TileModel, { kind: 'quest' }>; selected: boolean; onSelect: (id: string) => void; tileNames: boolean }) {
  const { pickup, turnIn } = quest;
  const done = pickup.done && turnIn.done ? 2 : pickup.done ? 1 : 0;
  const state = done === 2 ? 'done' : done === 1 ? 'partial' : 'todo';
  const icon = icons.get(pickup.iconId, quest.categoryId, pickup.name);
  const url = pickup.iconId ? itemIcons[pickup.iconId] : undefined;
  const cls = ['tile', 'quest', state, pickup.justCollected || turnIn.justCollected ? 'glow' : '', selected ? 'selected' : '', tileNames ? '' : 'nolabel'].join(' ');
  const label = pickup.name;
  const tip = `${label}: ${done === 2 ? 'turned in' : done === 1 ? 'picked up' : 'not started'}`;
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <button className={cls} style={{ ['--c' as string]: icon.color, ['--icon' as string]: url ? `url("${url}")` : undefined }} onClick={() => onSelect(quest.key)}
          aria-label={tileNames ? undefined : tip}
          title={`${tip}\n${pickup.done ? '✓' : '·'} ${pickup.name}\n${turnIn.done ? '✓' : '·'} ${turnIn.name}`}>
          <span className="glyph">
            {url ? <img className="tile-icon" src={url} width={32} height={32} alt="" /> : icon.symbol ? <Symbol name={icon.symbol} size={32} /> : <span style={{ fontSize: '24px' }}>{icon.glyph}</span>}
          </span>
          {done > 0 && <span className="badge">{done}/2</span>}
          <span className="pips">
            <i className={pickup.done ? 'on' : ''} />
            <i className={turnIn.done ? 'on' : ''} />
          </span>
          {tileNames && <span className="tile-label">{shortLabel(label)}</span>}
        </button>
      </TooltipTrigger>
      <TooltipContent>
        <b>{tip}</b>
        <span><br />{pickup.done ? '✓' : '·'} {pickup.name}</span>
        <span><br />{turnIn.done ? '✓' : '·'} {turnIn.name}</span>
      </TooltipContent>
    </Tooltip>
  );
}

/** One tile for an achievement medal with tier icon and value badge. */
function MedalTile({ medal, selected, onSelect, tileNames, showUnconfirmed }: { medal: Extract<TileModel, { kind: 'medal' }>; selected: boolean; onSelect: (id: string) => void; tileNames: boolean; showUnconfirmed: boolean }) {
  const tier = medal.currentTier ?? 'none';
  const iconId = `medal_${tier}`;
  const url = itemIcons[iconId];
  const isUnmapped = medal.value === null || medal.confidence === 'unknown';
  const isUnconfirmed = showUnconfirmed && medal.confidence !== 'confirmed';
  const icon = icons.get('', medal.categoryId, '');
  // Medal tiles: use a neutral tile state (no 'done'/'todo' class) to avoid double opacity/grayscale.
  // Styling is handled inline on the icon.
  const cls = ['tile', 'medal', isUnmapped ? 'unmapped' : '', isUnconfirmed ? 'unconfirmed' : '', selected ? 'selected' : '', tileNames ? '' : 'nolabel'].join(' ');
  const shortValue = isUnmapped ? '?' : formatShortValue(medal.value ?? 0, medal.unit, medal.displayUnit);
  const tip = isUnmapped ? `${medal.label}: Not tracked yet` : isUnconfirmed ? `${medal.label}: ${shortValue} (Not confirmed yet)` : `${medal.label}: ${shortValue}`;
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <button className={cls} style={{ ['--c' as string]: icon.color, ['--icon' as string]: url ? `url("${url}")` : undefined }} onClick={() => onSelect(medal.key)} aria-label={tileNames ? undefined : tip} title={tip}>
          <span className="glyph">
            <img className="tile-icon" src={url} width={32} height={32} alt="" style={{ opacity: tier === 'none' || isUnmapped ? 0.4 : 1, filter: tier === 'none' || isUnmapped ? 'grayscale(1)' : 'none' }} />
          </span>
          {!isUnmapped && <span className="badge">{shortValue}</span>}
          {isUnconfirmed && <span className="badge unconfirmed-badge" title="Not confirmed yet">?</span>}
          {tileNames && <span className="tile-label">{shortLabel(medal.label)}</span>}
        </button>
      </TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  );
}

function Tile({ catId, item, selected, onSelect, numbered, tileNames }: { catId: string; item: TrackedItem; selected: boolean; onSelect: (id: string) => void; numbered?: boolean; tileNames: boolean }) {
  const icon = icons.get(item.iconId, catId, item.name);
  const url = item.iconId ? itemIcons[item.iconId] : undefined;
  const cls = [
    'tile',
    item.done ? 'done' : 'todo',
    item.manual ? 'manual' : '',
    item.justCollected ? 'glow' : '',
    selected ? 'selected' : '',
    tileNames ? '' : 'nolabel',
  ].join(' ');
  const tip = `${numbered ? `#${item.number} ` : ''}${item.name}${item.where ? ` — ${item.where}` : ''}`;
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <button className={cls} style={{ ['--c' as string]: icon.color, ['--icon' as string]: url ? `url("${url}")` : undefined }} onClick={() => onSelect(item.id)}
          onDoubleClick={() => item.state !== 'yes' && void api.toggleManual(item.id)}
          aria-label={tileNames ? undefined : tip}
          // The native title is kept for the dev screenshot hook (OOT_SCREENSHOT_CLICK
          // in main.ts clicks a tile by its title); the Radix tooltip shows the same.
          title={tip}>
          <span className="glyph">{url ? <img className="tile-icon" src={url} width={32} height={32} alt="" /> : icon.symbol ? <Symbol name={icon.symbol} size={32} /> : icon.glyph}</span>
          {item.manual && <span className="badge m">M</span>}
          {tileNames && <span className="tile-label">{shortLabel(shortName(item.name))}</span>}
        </button>
      </TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  );
}

/** Tile caption: "Heart Container (Gohma)" -> "Gohma", "Kokiri Tunic (Hero's Clothes)" -> "Kokiri Tunic". */
function shortName(n: string): string {
  const inner = n.match(/^Heart Container \((.+)\)$/);
  if (inner) return inner[1];
  const afterColon = n.includes(': ') ? n.slice(n.indexOf(': ') + 2) : n;
  return afterColon.replace(/\s*\([^()]*\)$/, '').slice(0, 30);
}

/** Details for a combined tile: each part with its own status and hand-tick button. */
function StackDetails({ stack, onShow, onClose }: { stack: Extract<TileModel, { kind: 'stack' }>; onShow: (id: string) => void; onClose: () => void }) {
  const n = stack.members.filter(m => m.item.done).length;
  return (
    <div className="panel details">
      <div className="panel-head">
        <span className="dot" style={{ background: categoryColor(stack.categoryId) }} />
        <span>{stack.label}: {n} of {stack.members.length}</span>
        <button className="x" onClick={onClose} aria-label={`Close ${stack.label}`} title="Close">×</button>
      </div>
      <h3>{stack.label}</h3>
      <div className="members">
        {stack.members.map(({ categoryLabel, item }) => (
          <div key={item.id} className={`member ${item.done ? 'is-done' : ''}`}>
            <span className="mark">{item.done ? '✓' : '·'}</span>
            <div className="member-body">
              <button className="link" onClick={() => onShow(item.id)}>{item.name}</button>
              <span className="muted small"> {categoryLabel} #{item.number}{item.chapter ? ` · ${item.chapter}` : ''}</span>
              {!item.done && item.logic?.ages.length ? <span className="age ok-tag">can get now</span> : null}
              {item.manual && <span className="muted small"> (ticked by hand)</span>}
            </div>
            {item.state !== 'yes' && (
              <button className="small-btn" onClick={() => void api.toggleManual(item.id)}>{item.manual ? 'Untick' : 'Tick'}</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Details({ cat, item, dev, onClose }: { cat: TrackedCategory; item: TrackedItem; dev: boolean; onClose: () => void }) {
  const stateText = item.state === 'yes' ? 'Collected'
    : item.manual ? 'Ticked by hand'
    : 'Not collected yet';
  // "Lake Hylia: Tunnel on the south-west shore" -> heading "Tunnel on the south-west shore", area below it.
  const title = item.chapter && item.name.startsWith(`${item.chapter}: `) ? item.name.slice(item.chapter.length + 2) : item.name;
  const identified = ['Identified by you', 'You identified', 'Recognised automatically'].some(p => item.evidence?.startsWith(p));
  // Checklist columns from a local checklist, shown with the developer tools.
  const shown = new Set([item.chapter, item.requirement].filter(Boolean));
  const extra = dev ? Object.entries(item.details ?? {}).filter(([, v]) => !shown.has(v) && !item.name.includes(v)) : [];
  return (
    <div className="panel details">
      <div className="panel-head">
        <span className="dot" style={{ background: categoryColor(cat.id) }} />
        <span>{cat.label} #{item.number}</span>
        <button className="x" onClick={onClose} aria-label="Close details" title="Close">×</button>
      </div>
      <h3>{title}{item.newInRemake && <span className="new">new in remake</span>}</h3>
      {item.chapter && <p className="area">{item.chapter}</p>}
      {item.where && <p className="where">{item.where}</p>}
      <p className={`status ${item.done ? 's-done' : 's-no'}`}>{stateText}</p>
      {item.logic && !item.done && (
        <p className="logic small">
          {item.logic.ages.length
            ? <><b className="ok">You can get this now</b> as {item.logic.ages.join(' or ')}{item.logic.night ? ', at night' : ''}.</>
            : <><b>Not yet.</b> Still needed: {item.logic.missing.map(needText).join('; ')}.</>}
          {item.logic.note && <><br />{item.logic.note}</>}
        </p>
      )}
      {item.state !== 'yes' && (
        <button className="primary" onClick={() => void api.toggleManual(item.id)}>{item.manual ? 'Remove hand tick' : 'Tick by hand'}</button>
      )}
      {identified && (
        <button className="link" onClick={() => void api.forgetIdentification(item.id)}>Wrong spot? Undo this match</button>
      )}
      {dev && (
        <div className="dev-info small">
          {item.requirement && <p><b>Requirement:</b> {item.requirement}</p>}
          {extra.map(([k, v]) => <p key={k}><b>{k}:</b> {v}</p>)}
          {item.logic?.needs && <p><b>Logic:</b> <code>{item.logic.needs}</code></p>}
          {item.confidence
            ? <p><b>Detection:</b> {item.confidence}{item.evidence ? `: ${item.evidence}` : ''}</p>
            : item.evidence && <p>{item.evidence}</p>}
        </div>
      )}
    </div>
  );
}

/** A "still needed" entry as a phrase: "adult" -> "to be an adult", "reach X as child" -> "a way to X as a child". */
function needText(m: string): string {
  if (m === 'adult') return 'to be an adult';
  if (m === 'child') return 'to be a child';
  const r = m.match(/^reach (.+) as (child|adult)$/);
  if (r) return `a way to ${r[1]} as ${r[2] === 'adult' ? 'an adult' : 'a child'}`;
  return m;
}

function IdentifyCard({ q, more, onShow }: { q: AppState['identify'][number]; more: number; onShow: (id: string) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [showOthers, setShowOthers] = useState(false);
  useEffect(() => { setPicked([]); setShowOthers(false); }, [q.id]);
  const one = q.pick === 1;
  const shown = showOthers && q.others ? [...q.candidates, ...q.others] : q.candidates;
  const toggle = (id: string) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : p.length < q.pick ? [...p, id] : p));
  return (
    <div className="panel identify">
      <div className="panel-head"><span>Which one was it?</span>{more > 0 && <span className="muted">+{more} more</span>}</div>
      <p>
        You collected {one ? 'a' : q.pick} <b>{q.categoryLabel.replace(/s$/, '')}{one ? '' : 's'}</b> in <b>{q.area}</b>.
        {one ? ' Which one?' : ` Pick the ${q.pick} you got.`}
      </p>
      <div className="cands">
        {shown.map(c => (
          <button key={c.id} className={picked.includes(c.id) ? 'on' : ''}
            onClick={() => (one ? void api.answerIdentify(q.id, [c.id]) : toggle(c.id))}
            onMouseEnter={() => onShow(c.id)}>
            <b>#{c.number}</b> {c.name.replace(/^[^:]+: /, '')}
          </button>
        ))}
      </div>
      <div className="row">
        {!one && <button className="primary" disabled={picked.length !== q.pick} onClick={() => void api.answerIdentify(q.id, picked)}>Save ({picked.length}/{q.pick})</button>}
        {q.others?.length && !showOthers ? (
          <button className="link" onClick={() => setShowOthers(true)}>Not here? Show the {q.others.length} in other areas</button>
        ) : null}
        <button className="link" onClick={() => void api.skipIdentify(q.id)}>Not sure, skip</button>
      </div>
    </div>
  );
}

function DevPanel({ state }: { state: AppState }) {
  const [label, setLabel] = useState('');
  const [tab, setTab] = useState<'changes' | 'mapping'>('changes');
  const ch = state.lastChanges;
  return (
    <div className="panel dev">
      <div className="panel-head"><span>Developer tools</span></div>
      <div className="tabs">
        <button className={tab === 'changes' ? 'active' : ''} onClick={() => setTab('changes')}>Changes</button>
        <button className={tab === 'mapping' ? 'active' : ''} onClick={() => setTab('mapping')}>Mapping</button>
      </div>
      {tab === 'changes' && (
        <>
          <div className="row">
            <input placeholder="snapshot label, e.g. before-skulltula" value={label} onChange={e => setLabel(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { void api.takeSnapshot(label); setLabel(''); } }} />
            <button className="primary" onClick={() => { void api.takeSnapshot(label); setLabel(''); }}>Snapshot</button>
          </div>
          <button className="link" onClick={() => void api.openSnapshotFolder()}>Open snapshot folder</button>
          <p className="small">Spots you identified: <b>{state.learnedCount}</b>{' '}
            <button className="link" onClick={() => void api.exportLearned().then(msg => alert(msg))}>Write them into the mapping file</button>
          </p>
          {state.snapshotDiff && (
            <>
              <h4>Since previous snapshot ({state.snapshotDiff.rows.length})</h4>
              <Rows rows={state.snapshotDiff.rows} />
            </>
          )}
          <h4>Latest save {ch ? `(${ch.slot}, ${timeAgo(ch.atMs)})` : ''}</h4>
          {!ch && <p className="muted small">Changes appear here after the game writes its next save.</p>}
          {ch && (
            <>
              <p className="small"><b>Tracked keys</b> ({ch.known.length})</p>
              <Rows rows={ch.known} />
              <p className="small"><b>Other keys</b> ({ch.unknown.length}, {ch.hiddenNoise} play-time/position keys hidden)</p>
              <Rows rows={ch.unknown} />
            </>
          )}
        </>
      )}
      {tab === 'mapping' && <MappingTab />}
    </div>
  );
}

function MappingTab() {
  const [report, setReport] = useState<Awaited<ReturnType<typeof api.getMappingReport>> | 'loading'>();
  const [filter, setFilter] = useState<'all' | 'unmapped' | 'confirmed' | 'likely' | 'guess'>('all');

  useEffect(() => {
    setReport('loading');
    void api.getMappingReport().then(setReport);
  }, []);

  if (report === 'loading') return <p className="muted">Loading...</p>;
  if (!report) return <p className="muted">No save loaded</p>;

  const totalMapped = report.categories.reduce((sum, c) => sum + c.mapped, 0);
  const totalItems = report.categories.reduce((sum, c) => sum + c.total, 0);
  const byConf = report.categories.reduce((acc, c) => {
    for (const [k, v] of Object.entries(c.byConfidence)) {
      acc[k] = (acc[k] ?? 0) + v;
    }
    return acc;
  }, {} as Record<string, number>);

  return (
    <>
      <div className="row">
        <p className="small"><b>{totalMapped}/{totalItems}</b> mapped</p>
        {byConf.confirmed && <p className="small">{byConf.confirmed} confirmed</p>}
        {byConf.likely && <p className="small">{byConf.likely} likely</p>}
        {byConf.guess && <p className="small">{byConf.guess} guess</p>}
        {byConf.unmapped && <p className="small">{byConf.unmapped} unmapped</p>}
      </div>
      <div className="row">
        <label>Filter:</label>
        <select value={filter} onChange={e => setFilter(e.target.value as typeof filter)}>
          <option value="all">All</option>
          <option value="unmapped">Unmapped only</option>
          <option value="confirmed">Confirmed</option>
          <option value="likely">Likely</option>
          <option value="guess">Guess</option>
        </select>
      </div>
      {report.categories.map(cat => {
        if (cat.kind === 'counter') {
          if (filter === 'unmapped' && cat.counter?.mapped) return null;
          if (filter !== 'all' && filter !== 'unmapped' && filter !== cat.counter?.confidence) return null;
          return (
            <div key={cat.id} className="mapping-category">
              <h4>{cat.label} [counter]</h4>
              <p className="small">
                {cat.counter?.mapped ? (
                  <>
                    <b>{cat.counter.confidence}</b> · value: {cat.counter.value ?? '?'}
                  </>
                ) : (
                  <b>unmapped</b>
                )}
              </p>
            </div>
          );
        }

        const items = cat.items?.filter(it => {
          if (filter === 'all') return true;
          return it.confidence === filter;
        }) ?? [];

        if (!items.length) return null;

        return (
          <div key={cat.id} className="mapping-category">
            <h4>{cat.label} ({cat.mapped}/{cat.total})</h4>
            <table className="mapping-items">
              <tbody>
                {items.slice(0, 100).map(it => (
                  <tr key={it.id}>
                    <td className="mono">{it.number}</td>
                    <td>{it.name}</td>
                    <td className="mono small">{it.state ?? '—'}</td>
                    <td className="small">{it.confidence}</td>
                    <td className="mono small">{it.keys?.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {cat.items && cat.items.length > 100 && <p className="muted small">...{cat.items.length - 100} more</p>}
          </div>
        );
      })}
      {report.derived.length > 0 && (
        <>
          <h4>Derived values</h4>
          <table className="rows">
            <tbody>
              {report.derived.map(d => (
                <tr key={d.key}>
                  <td className="mono">{d.key}</td>
                  <td className="mono">{d.name}</td>
                  <td className="mono">{d.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}

function Rows({ rows }: { rows: ChangeRow[] }) {
  if (!rows.length) return <p className="muted small">none</p>;
  return (
    <table className="rows">
      <tbody>
        {rows.slice(0, 80).map(r => (
          <tr key={r.key} title={r.entries?.join('\n')}>
            <td className="mono">{r.name ?? r.key}</td>
            <td className="mono">{r.old} → {r.new}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function SettingsWindow() {
  const [prefs, setPrefs] = useState<UiPrefs | null>(null);
  const [state, setState] = useState<AppState | null>(null);
  useEffect(() => {
    void api.getPrefs().then(setPrefs);
    void api.getState().then(setState);
    // The body doesn't scroll in the main window; the settings window needs it to.
    document.body.classList.add('settings-body');
    const off = api.onState(setState);
    return () => { off(); document.body.classList.remove('settings-body'); };
  }, []);
  const updatePrefs = (p: UiPrefs) => {
    setPrefs(p);
    void api.setPrefs(p);
  };
  if (!state || !prefs) return <div className="settings-page scroll-thin loading">Loading…</div>;
  return (
    <div className="settings-page scroll-thin">
      <NewSettingsPanel state={state} adv={!!prefs.advanced} onAdv={on => updatePrefs({ ...prefs, advanced: on })} prefs={prefs} onPrefs={updatePrefs} />
    </div>
  );
}

