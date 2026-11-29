// Switch (shadcn-style Radix wrapper, docs/ui-tailwind-plan.md phase 4): toggle
// for boolean settings. Styled to match the token system; focus states and transitions
// from antislop-human. Keyboard-accessible (antislop-human: all controls reachable).
import type { ComponentProps } from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cx } from './cx';

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cx(
        'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent',
        'bg-line transition-colors duration-150',
        'hover:bg-line-hover',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'data-[state=checked]:bg-accent',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cx(
          'pointer-events-none block h-4 w-4 rounded-full bg-panel shadow-lg ring-0 transition-transform duration-150',
          'data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0',
        )}
      />
    </SwitchPrimitive.Root>
  );
}
