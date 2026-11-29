// Tooltip (shadcn-style Radix wrapper, docs/ui-tailwind-plan.md phase 1): one
// shared style for hover/focus tooltips across the chrome. The content is
// portaled to <body>; no animation (DESIGN.md: MOTION 1).
import type { ComponentProps } from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cx } from './cx';

export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;
export const TooltipArrow = TooltipPrimitive.Arrow;

export function TooltipContent({ className, children, ...props }: ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={6}
        className={cx(
          'z-50 max-w-[40ch] overflow-hidden rounded-md border border-line bg-panel-2 px-2 py-1 text-1 text-text shadow-lg',
          className,
        )}
        {...props}
      >
        {children}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}
