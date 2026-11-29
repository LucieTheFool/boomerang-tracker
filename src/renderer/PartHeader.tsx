// One small-caps label per part. All three parts share exactly this style
// (audit finding 6: one label style, no filled banners, no per-part
// decoration). Part A is a static label; parts B and C are toggle buttons
// whose off state is muted and dimmed, with the state in aria-pressed.
import { cx } from './ui/cx';

export function PartHeader({ title, on, onToggle }: { title: string; on: boolean; onToggle?: () => void }) {
  const cls = cx(
    'part-title w-full border-0 bg-none px-2.5 pb-[5px] pt-2 text-left text-1 font-bold uppercase tracking-[0.08em]',
    on ? 'text-text' : 'text-muted opacity-55',
  );
  if (!onToggle) return <div className={cls}>{title}</div>;
  return (
    <button
      type="button"
      className={cx(cls, 'cursor-pointer underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent')}
      aria-pressed={on}
      title={on ? 'Hide this part' : 'Show this part'}
      onClick={onToggle}
    >
      {title}
    </button>
  );
}
