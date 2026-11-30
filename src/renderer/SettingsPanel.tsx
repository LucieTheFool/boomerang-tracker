// Settings panel (phase 4): full settings using Tailwind and Radix Switch for
// toggles (direction update, 2026-11-25). Sections: View, Categories, Left bar, Saves, Live
// tracking, Overlay, Hotkeys, Controller, Advanced. The layout uses flex columns
// with consistent spacing; labels pair with the Switch component (antislop-human:
// all controls accessible). Native selects stay (Radix Select is for filters, not
// wide dropdowns with many options). Focus states, 150ms transitions.
import { useEffect, useState } from 'react';
import type { AppState, ChecklistLayout, OverlayMode, PadState, UiPrefs } from '../shared/types';
import type { Card } from './view';
import { api } from './api';
import { categoryColor } from './icons';
import { recentLabel, recentTitle, slotLabel, slotTitle } from './slot-label';
import { UpdatesSection } from './updates';
import { buildCards } from './view';
import { Switch } from './ui/switch';
import { Symbol, categorySymbol } from './symbols';
import { applyPreset, overlayFollows, setFollow, toggleCategory } from './visibility';

function PadSettings({ pad }: { pad: PadState }) {
  if (!pad.supported) {
    return (
      <div className="flex flex-col gap-2">
        <h3 className="text-2 font-semibold">Controller</h3>
        <p className="text-1 text-muted">Show/hide the overlay with a controller button. {pad.status}.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-2 font-semibold">Controller</h3>
      <label className="flex items-center gap-3">
        <Switch checked={pad.enabled} onCheckedChange={on => void api.setPad({ enabled: on })} />
        <span className="text-1">Show/hide the overlay with a controller button</span>
      </label>
      <p className="text-1">
        Button: {pad.button}{pad.custom ? '' : ' (default)'}
      </p>
      <div className="flex gap-2">
        {pad.learning ? (
          <button
            className="px-3 py-1.5 rounded-md text-1 text-text border border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            onClick={() => void api.cancelPadLearn()}
          >
            Cancel
          </button>
        ) : (
          <button
            className="px-3 py-1.5 rounded-md text-1 text-text border border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            onClick={() => void api.learnPadButton()}
          >
            Choose button…
          </button>
        )}
        {pad.custom && !pad.learning && (
          <button
            className="px-3 py-1.5 rounded-md text-1 text-text border border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            onClick={() => void api.setPad({ resetButton: true })}
          >
            Use the default (L3)
          </button>
        )}
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-1">How</span>
        <select
          value={pad.mode}
          disabled={!pad.enabled}
          onChange={e => void api.setPad({ mode: e.target.value as PadState['mode'] })}
          className="h-9 px-3 rounded-md border border-line bg-panel text-1 text-text transition-colors duration-150 hover:border-line-hover focus-visible:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <option value="hold">Hold the button</option>
          <option value="press">Single press</option>
        </select>
      </label>
      {pad.mode === 'hold' && (
        <label className="flex flex-col gap-1">
          <span className="text-1">Hold for {(pad.holdMs / 1000).toFixed(pad.holdMs % 100 ? 2 : 1)} s</span>
          <input
            type="range"
            min={100}
            max={3000}
            step={50}
            value={pad.holdMs}
            disabled={!pad.enabled}
            onChange={e => void api.setPad({ holdMs: Number(e.target.value) })}
            className="w-full h-2 bg-line rounded-lg appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </label>
      )}
      <p className="text-1 text-muted">{pad.status}</p>
      {pad.needsChoose && (
        <p className="text-1 text-muted">
          There's no default button for this controller: press Choose button… to pick one.
        </p>
      )}
      {pad.note && !pad.learning && <p className="text-1 text-muted">{pad.note}</p>}
      <p className="text-1 text-muted">
        Works while the game has focus. Read-only: the tracker only reads the controller's buttons, it never sends anything to it.
      </p>
    </div>
  );
}

export function SettingsPanel({ state, adv, onAdv, prefs, onPrefs }: {
  state: AppState;
  adv: boolean;
  onAdv: (on: boolean) => void;
  prefs: UiPrefs;
  onPrefs: (p: UiPrefs) => void;
}) {
  const [hk, setHk] = useState({ toggleOverlay: state.hotkeys.toggleOverlay, lockOverlay: state.hotkeys.lockOverlay });
  useEffect(() => setHk({ toggleOverlay: state.hotkeys.toggleOverlay, lockOverlay: state.hotkeys.lockOverlay }), [state.hotkeys.toggleOverlay, state.hotkeys.lockOverlay]);
  const o = state.overlay;
  // Live tracking is Windows-only for now: elsewhere the toggle is off, with the reason.
  const liveOff = state.platform !== 'win32';
  const cats = buildCards(state.categories);
  const recent = [...state.slots].sort((a, b) => b.mtimeMs - a.mtimeMs)[0];

  return (
    <div className="flex flex-col gap-6 p-4">
      {/* View */}
      <div className="flex flex-col gap-3">
        <h3 className="text-2 font-semibold">View</h3>
        <label className="flex items-center gap-3">
          <Switch checked={prefs.showSidebar !== false} onCheckedChange={on => onPrefs({ ...prefs, showSidebar: on })} />
          <span className="text-1">Category sidebar</span>
        </label>
        <label className="flex items-center gap-3">
          <Switch checked={prefs.showCanGetNow !== false} onCheckedChange={on => onPrefs({ ...prefs, showCanGetNow: on })} />
          <span className="text-1">"Can get now" column</span>
        </label>
        <label className="flex items-center gap-3">
          <Switch checked={prefs.tileNames !== false} onCheckedChange={on => onPrefs({ ...prefs, tileNames: on })} />
          <span className="text-1">Names under tiles (off = icons only)</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-1">List order (overlay + "can get now")</span>
          <select
            value={prefs.availableOrder ?? 'nearest'}
            onChange={e => onPrefs({ ...prefs, availableOrder: e.target.value as 'nearest' | 'area' })}
            className="h-9 px-3 rounded-md border border-line bg-panel text-1 text-text transition-colors duration-150 hover:border-line-hover focus-visible:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          >
            <option value="nearest">Nearest first</option>
            <option value="area">By area</option>
          </select>
        </label>
        <p className="text-1 text-muted">Closest things first, or grouped by area.</p>
      </div>

      {/* Categories */}
      <div className="flex flex-col gap-3">
        <h3 className="text-2 font-semibold">Categories</h3>
        <div className="flex gap-2">
          <button
            className="px-3 py-1.5 rounded-md text-1 text-text border border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            onClick={() => onPrefs(applyPreset(prefs, cats, 'A'))}
            title="Show only the core items"
          >
            Items only
          </button>
          <button
            className="px-3 py-1.5 rounded-md text-1 text-text border border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            onClick={() => onPrefs(applyPreset(prefs, cats, 'AB'))}
            title="Core items plus quest progress"
          >
            + Quest progress
          </button>
          <button
            className="px-3 py-1.5 rounded-md text-1 text-text border border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            onClick={() => onPrefs(applyPreset(prefs, cats, 'ABC'))}
            title="Show every category"
          >
            Everything
          </button>
        </div>
        <label className="flex items-center gap-3">
          <Switch checked={overlayFollows(prefs)} onCheckedChange={on => onPrefs(setFollow(prefs, on))} />
          <span className="text-1">Overlay follows the main window</span>
        </label>
        <label className="flex items-center gap-3">
          <Switch checked={prefs.showUnconfirmedAchievements !== false} onCheckedChange={on => onPrefs({ ...prefs, showUnconfirmedAchievements: on })} />
          <span className="text-1">Show unconfirmed achievements</span>
        </label>
        <p className="text-1 text-muted">Achievement medals, Hall of Fallen Foes, and Threads of Time entries without confirmed save mapping.</p>
        <div className="flex flex-col gap-1 border border-line rounded-md p-2 max-h-64 overflow-y-auto scroll-thin">
          {cats.map(c => {
            const main = !prefs.mainHidden.includes(c.id);
            const overlay = !(prefs.overlayHidden ?? prefs.mainHidden).includes(c.id);
            return (
              <div key={c.id} className="flex items-center gap-3 py-1.5 px-2 rounded hover:bg-panel-hover transition-colors duration-150">
                <span className="shrink-0"><Symbol name={c.symbol ?? categorySymbol(c.colorCat)} size={16} /></span>
                <span className="flex-1 text-1">{c.label}</span>
                <span className="text-1 text-muted">{c.done}/{c.total}</span>
                <label className="flex items-center gap-2 text-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={main}
                    onChange={() => onPrefs(toggleCategory(prefs, c.id, 'main'))}
                    className="w-4 h-4 cursor-pointer"
                    title="Show in the main window"
                  />
                  <span>Main</span>
                </label>
                <label className="flex items-center gap-2 text-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={overlay}
                    onChange={() => onPrefs(toggleCategory(prefs, c.id, 'overlay'))}
                    className="w-4 h-4 cursor-pointer"
                    title="Show in the overlay"
                  />
                  <span>Overlay</span>
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* Left bar */}
      <div className="flex flex-col gap-3">
        <h3 className="text-2 font-semibold">Left bar</h3>
        <p className="text-1 text-muted">Choose which areas appear on the left bar:</p>
        <div className="grid grid-cols-2 gap-2">
          {cats.map(c => (
            <label key={c.id} className="flex items-center gap-2">
              <Switch
                checked={!(prefs.sidebarHidden ?? []).includes(c.id)}
                onCheckedChange={on => onPrefs({
                  ...prefs,
                  sidebarHidden: on
                    ? (prefs.sidebarHidden ?? []).filter(x => x !== c.id)
                    : [...(prefs.sidebarHidden ?? []), c.id],
                })}
              />
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: categoryColor(c.colorCat) }} aria-hidden="true" />
              <span className="text-1">{c.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Saves */}
      <div className="flex flex-col gap-3">
        <h3 className="text-2 font-semibold">Saves</h3>
        <label className="flex flex-col gap-1">
          <span className="text-1">Slot</span>
          <select
            value={state.slotMode === 'recent' ? '' : state.activeSlot}
            onChange={e => void api.pinSlot(e.target.value || null)}
            className="h-9 px-3 rounded-md border border-line bg-panel text-1 text-text transition-colors duration-150 hover:border-line-hover focus-visible:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          >
            <option value="" title={recentTitle(recent)}>{recentLabel(recent)}</option>
            {state.slots.map(sl => (
              <option key={sl.name} value={sl.name} title={slotTitle(sl)}>{slotLabel(sl)}</option>
            ))}
          </select>
        </label>
        <p className="text-1 text-muted truncate" title={state.saveDir}>
          {state.playthrough && <span className="font-medium">{state.playthrough} · </span>}
          {state.saveDir ?? 'No folder chosen'}
        </p>
        <button
          className="px-4 py-2 rounded-md text-1 text-text border border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          onClick={() => void api.browseFolder()}
        >
          Change save folder…
        </button>
      </div>

      {/* Live tracking */}
      {adv && (
        <div className="flex flex-col gap-3">
          <h3 className="text-2 font-semibold">Live tracking</h3>
          <label className="flex items-center gap-3">
            <Switch
              checked={state.live.enabled}
              disabled={liveOff}
              onCheckedChange={on => void api.setLive(on)}
            />
            <span className="text-1">Read progress live from the running game</span>
          </label>
          <p className="text-1 text-muted">
            {liveOff
              ? state.live.detail
              : "Works with Hookshot, Longshot, NX2navi, ReLink, Rekarina and Fritchii. Read-only: the tracker only looks at the game's memory, it never changes anything. Uses your saves whenever the game isn't running."}
          </p>
        </div>
      )}

      {/* Overlay */}
      <div className="flex flex-col gap-3">
        <h3 className="text-2 font-semibold">Overlay</h3>
        <label className="flex flex-col gap-1">
          <span className="text-1">Opacity: {Math.round(o.opacity * 100)}%</span>
          <input
            type="range"
            min={0.2}
            max={1}
            step={0.05}
            value={o.opacity}
            onChange={e => void api.setOverlay({ opacity: Number(e.target.value) })}
            className="w-full h-2 bg-line rounded-lg appearance-none cursor-pointer"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-1">Shows</span>
          <select
            value={o.mode}
            onChange={e => void api.setOverlay({ mode: e.target.value as OverlayMode })}
            className="h-9 px-3 rounded-md border border-line bg-panel text-1 text-text transition-colors duration-150 hover:border-line-hover focus-visible:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          >
            <option value="counters">Category counters</option>
            <option value="remaining">Remaining in the current area</option>
            <option value="available">Can get now</option>
          </select>
        </label>
        <div className="flex flex-col gap-2">
          <span className="text-1">Shown on the overlay</span>
          <label className="flex items-center gap-3">
            <Switch checked={o.sections.area} onCheckedChange={on => void api.setOverlay({ sections: { ...o.sections, area: on } })} />
            <span className="text-1">Current area</span>
          </label>
          <label className="flex items-center gap-3">
            <Switch checked={o.sections.counters} onCheckedChange={on => void api.setOverlay({ sections: { ...o.sections, counters: on } })} />
            <span className="text-1">Counters (hearts, tokens, percent)</span>
          </label>
          <label className="flex items-center gap-3">
            <Switch checked={o.sections.list} onCheckedChange={on => void api.setOverlay({ sections: { ...o.sections, list: on } })} />
            <span className="text-1">List</span>
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-1">Max list rows: {o.maxRows}</span>
          <input
            type="range"
            min={3}
            max={30}
            step={1}
            value={o.maxRows}
            onChange={e => void api.setOverlay({ maxRows: Number(e.target.value) })}
            className="w-full h-2 bg-line rounded-lg appearance-none cursor-pointer"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-1">Text size: {Math.round(o.textScale * 100)}%</span>
          <input
            type="range"
            min={0.8}
            max={1.5}
            step={0.05}
            value={o.textScale}
            onChange={e => void api.setOverlay({ textScale: Number(e.target.value) })}
            className="w-full h-2 bg-line rounded-lg appearance-none cursor-pointer"
          />
        </label>
        <button
          className="px-4 py-2 rounded-md text-1 text-text border border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          onClick={() => void api.toggleOverlayLock()}
        >
          {o.locked ? 'Unlock overlay (to move/resize)' : 'Lock overlay (click-through)'}
        </button>
      </div>

      {/* Hotkeys */}
      <div className="flex flex-col gap-3">
        <h3 className="text-2 font-semibold">Hotkeys</h3>
        <label className="flex flex-col gap-1">
          <span className="text-1">Show/hide overlay</span>
          <input
            value={hk.toggleOverlay}
            onChange={e => setHk({ ...hk, toggleOverlay: e.target.value })}
            className="h-9 px-3 rounded-md border border-line bg-panel text-1 text-text transition-colors duration-150 hover:border-line-hover focus-visible:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-1">Lock/unlock overlay</span>
          <input
            value={hk.lockOverlay}
            onChange={e => setHk({ ...hk, lockOverlay: e.target.value })}
            className="h-9 px-3 rounded-md border border-line bg-panel text-1 text-text transition-colors duration-150 hover:border-line-hover focus-visible:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          />
        </label>
        <p className="text-1 text-muted">Format like Control+Shift+O, Alt+F9. Works while the game has focus.</p>
        <button
          className="px-4 py-2 rounded-md text-1 text-bg bg-accent transition-colors duration-150 hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={() => void api.setHotkeys(hk)}
        >
          Save hotkeys
        </button>
        {state.hotkeys.errors.map(e => (
          <p key={e} className="text-1 text-red-400">{e}</p>
        ))}
      </div>

      {/* Controller */}
      <PadSettings pad={state.pad} />

      {/* Updates */}
      <UpdatesSection />

      {/* Advanced */}
      <div className="flex flex-col gap-3">
        <h3 className="text-2 font-semibold">Advanced</h3>
        <label className="flex items-center gap-3">
          <Switch checked={adv} onCheckedChange={onAdv} />
          <span className="text-1">Show advanced options</span>
        </label>
      </div>

      {/* Advanced options */}
      {adv && (
        <>
          <div className="flex flex-col gap-3">
            <label className="flex items-center gap-3">
              <Switch checked={state.changeLog.enabled} onCheckedChange={on => void api.setChangeLog(on)} />
              <span className="text-1">Keep a change log</span>
            </label>
            <p className="text-1 text-muted">
              Notes every change the tracker sees, with the time and area, in a file on this PC.
            </p>
            <button
              className="px-4 py-2 rounded-md text-1 text-text border border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
              onClick={() => void api.openLogFolder()}
            >
              Open log folder
            </button>
            <label className="flex items-center gap-3">
              <Switch checked={state.devPanel} onCheckedChange={on => void api.setDevPanel(on)} />
              <span className="text-1">Developer tools</span>
            </label>
            <p className="text-1 text-muted">
              Adds a panel with save snapshots and the raw values that changed, and shows how each entry is detected.
            </p>
            <label className="flex flex-col gap-1">
              <span className="text-1">Checklist layout</span>
              <select
                value={prefs.layout ?? 'masonry'}
                onChange={e => onPrefs({ ...prefs, layout: e.target.value as ChecklistLayout })}
                className="h-9 px-3 rounded-md border border-line bg-panel text-1 text-text transition-colors duration-150 hover:border-line-hover focus-visible:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
              >
                <option value="masonry">Balanced: level columns (default)</option>
                <option value="fit">Fit: cards sized to their tiles</option>
                <option value="stack">Stack: one full-width card per row</option>
              </select>
            </label>
            <p className="text-1 text-muted">
              Balanced places each card, in checklist order, into the currently shortest column, so the columns stay level; Gold Skulltulas span two columns when there are three or more. Fit sizes each card to its tiles and wraps. Stack keeps one full-width card per row.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-2 font-semibold">Developer options</h3>
            <label className="flex items-center gap-3">
              <Switch checked={state.wipFeatures} onCheckedChange={on => void api.setWipFeatures(on)} />
              <span className="text-1">Show WIP 100% features</span>
            </label>
            <p className="text-1 text-muted">
              Adds My Play Data, Hall of Fallen Foes and Threads of Time after the checklist. Entries the checklist already tracks show their state; the rest are hatched until the tracker can read them from your save.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-2 font-semibold">Simulated amiibo scan</h3>
            <label className="flex items-center gap-3">
              <Switch checked={state.amiiboGrant} onCheckedChange={on => void api.setAmiiboGrant(on)} />
              <span className="text-1">Enable simulated amiibo scan (writes to game memory)</span>
            </label>
            <p className="text-1 text-muted">
              When on, adds a tool to grant the amiibo masks by writing to the running game's memory. The mask appears straight away without reloading. This is the only feature that writes: the grant opens the game process with write access for the moment of the grant, then closes the handle. Every other part of the tracker stays read-only.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-2 font-semibold">First-run guide</h3>
            <button
              className="px-4 py-2 rounded-md text-1 text-text border border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
              onClick={() => onPrefs({ ...prefs, guideSeen: false })}
            >
              Show the guide again
            </button>
            <p className="text-1 text-muted">It appears the next time you come back to the main window.</p>
          </div>
        </>
      )}

      <p className="text-1 text-muted text-center">Boomerang Tracker v{state.version}</p>
    </div>
  );
}
