// Join class names, skipping falsy parts (shadcn convention, used by the
// rebuilt components in docs/ui-tailwind-plan.md).
export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');
