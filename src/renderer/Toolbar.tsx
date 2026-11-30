// The five icon buttons in the sidebar head. Every icon is lucide (direction
// update, 2026-11-25), every button carries an aria-label and a Radix tooltip,
// so no icon-only control is nameless (audit finding 10). The 28px box, the
// border, and the .on active state come from the legacy .side-icons button
// rules (components layer); the flex centering is a utility.
import { Calendar, Eye, EyeOff, Settings, Sparkles, SquareStack, Scan } from 'lucide-react';
import type { AppState, UiPrefs } from '../shared/types';
import { api } from './api';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';
import { cx } from './ui/cx';

export function Toolbar({ state, prefs, onPrefs, onShowRecap, onAmiiboGrant }: {
  state: AppState;
  prefs: UiPrefs;
  onPrefs: (p: UiPrefs) => void;
  onShowRecap?: () => void;
  onAmiiboGrant?: () => void;
}) {
  const hotkey = state.hotkeys.toggleOverlay;
  const btn = 'flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';
  return (
    <TooltipProvider>
      <div className="side-icons" role="toolbar" aria-label="View">
        <Tooltip delayDuration={300}>
          <TooltipTrigger asChild>
            <button type="button" className={btn} aria-label="Settings" onClick={() => void api.openSettings()}>
              <Settings size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent>Open settings</TooltipContent>
        </Tooltip>
        {onShowRecap && (
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              <button type="button" className={btn} aria-label="This week" onClick={onShowRecap}>
                <Calendar size={15} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent>This week</TooltipContent>
          </Tooltip>
        )}
        <Tooltip delayDuration={300}>
          <TooltipTrigger asChild>
            <button type="button" className={cx(btn, state.overlay.visible && 'on')} onClick={() => void api.toggleOverlay()}
              aria-label={state.overlay.visible ? 'Hide overlay' : 'Show overlay'}>
              <SquareStack size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent>Overlay on top of the game ({hotkey})</TooltipContent>
        </Tooltip>
        <Tooltip delayDuration={300}>
          <TooltipTrigger asChild>
            <button type="button" className={cx(btn, prefs.hideCollected && 'on')}
              onClick={() => onPrefs({ ...prefs, hideCollected: !prefs.hideCollected })}
              aria-label={prefs.hideCollected ? 'Show collected items' : 'Hide collected items'}>
              {prefs.hideCollected ? <EyeOff size={15} strokeWidth={1.8} aria-hidden="true" /> : <Eye size={15} strokeWidth={1.8} aria-hidden="true" />}
            </button>
          </TooltipTrigger>
          <TooltipContent>{prefs.hideCollected ? 'Show collected items' : 'Hide collected items'}</TooltipContent>
        </Tooltip>
        <Tooltip delayDuration={300}>
          <TooltipTrigger asChild>
            <button type="button" className={cx(btn, prefs.showCanGetNow !== false && 'on')}
              onClick={() => onPrefs({ ...prefs, showCanGetNow: prefs.showCanGetNow === false })}
              aria-label={prefs.showCanGetNow !== false ? 'Hide the can get now panel' : 'Show the can get now panel'}>
              <Sparkles size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent>{prefs.showCanGetNow !== false ? 'Hide the "can get now" list' : 'Show the "can get now" list'}</TooltipContent>
        </Tooltip>
        {state.amiiboGrant && onAmiiboGrant && (
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              <button type="button" className={btn} onClick={onAmiiboGrant} aria-label="Simulated amiibo scan">
                <Scan size={15} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent>Simulated amiibo scan</TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  );
}
