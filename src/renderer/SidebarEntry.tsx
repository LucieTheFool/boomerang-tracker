// One checklist category row (or the "Full checklist" head, bold). One
// encoding only: a dot in the category colour (accent for the head) plus a
// count (audit finding 7: no tinted backgrounds, no coloured borders, no
// per-row progress bar under a count that already says the same). A hidden
// row shows an explicit hidden state, an eye-off and muted text, instead of
// just dimming (audit finding 8). The label wraps to at most two lines, never
// truncates, and the full name is always in title (audit finding 1).
import { EyeOff } from 'lucide-react';
import { cx } from './ui/cx';

export function SidebarEntry({ label, title, count, color, hidden, bold, pressed, onToggle }: {
  label: string;
  title: string;
  count: string;
  color: string;
  hidden: boolean;
  bold?: boolean;
  pressed?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className={cx(
        'side-row flex w-full items-start gap-2 rounded border-0 bg-none px-2.5 py-1.5 text-left',
        'hover:bg-panel-2',
        'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
      )}
      title={title}
      aria-pressed={pressed}
      onClick={onToggle}
    >
      {hidden
        ? <EyeOff size={13} strokeWidth={1.8} className="mt-[2px] flex-none text-muted" aria-hidden="true" />
        : <span className="mt-[5px] h-2 w-2 flex-none rounded-full" style={{ background: color }} aria-hidden="true" />}
      <span className={cx('side-row-label line-clamp-2 min-w-0 flex-1 text-2 leading-snug', bold && 'font-semibold', hidden ? 'text-muted' : 'text-text')}>
        {label}
      </span>
      <span className={cx('flex-none text-1 tabular-nums', hidden ? 'text-muted' : 'text-text')}>{count}</span>
    </button>
  );
}
