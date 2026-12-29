import type { ReactNode } from "react";

/** A single box in the middle of an otherwise empty page, e.g. "Check your email". */
export function CenteredPanel({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-16">
      <div className="mx-auto flex w-full max-w-sm flex-col gap-4 rounded-none border-2 border-muted-text/30 bg-background p-8 text-center shadow-[4px_4px_0_0_var(--color-neutral-shadow)]">
        {children}
      </div>
    </div>
  );
}
