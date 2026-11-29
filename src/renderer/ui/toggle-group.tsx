// ToggleGroup (shadcn-style Radix wrapper, docs/ui-tailwind-plan.md phase 4): mutually
// exclusive button set for Child / Adult / Night only filters. Single-select only.
// Styled to match the token system; focus states and transitions from antislop-human.
import type { ComponentProps } from 'react';
import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group';
import { cx } from './cx';

export const ToggleGroup = ToggleGroupPrimitive.Root;

export function ToggleGroupItem({ className, ...props }: ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      className={cx(
        'inline-flex h-8 items-center justify-center rounded-md px-3 text-1 text-text',
        'border border-line bg-panel transition-colors duration-150',
        'hover:border-line-hover hover:bg-panel-hover',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
        'data-[state=on]:border-accent data-[state=on]:bg-accent/10 data-[state=on]:text-accent',
        'disabled:pointer-events-none disabled:opacity-50',
        'first:rounded-r-none first:border-r-0',
        'last:rounded-l-none',
        '[&:not(:first-child):not(:last-child)]:rounded-none [&:not(:first-child):not(:last-child)]:border-r-0',
        className,
      )}
      {...props}
    />
  );
}
