/**
 * Shared form styles for the website and the dashboard. Inputs keep a 3:1 border against
 * white (WCAG 1.4.11), a 44px touch target and the global focus outline.
 */
export const fieldClass = 'flex flex-col gap-1.5 font-ui text-label font-semibold';

export const controlClass =
  'min-h-11 w-full rounded-md border border-border-strong bg-surface px-3.5 py-2 font-sans text-body font-normal text-ink transition-colors duration-150 ease-out placeholder:text-ink-subtle hover:border-ink-muted aria-[invalid=true]:border-danger disabled:bg-surface-sunken disabled:text-ink-subtle';

export const hintClass = 'font-sans text-body-sm font-normal text-ink-muted';
