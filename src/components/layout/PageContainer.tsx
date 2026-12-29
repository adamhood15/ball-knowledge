import type { ReactNode } from "react";

const PAGE_WIDTHS = {
  /** Rosters, players, standings and settings. */
  list: "max-w-3xl",
  form: "max-w-lg",
} as const;

/** The gutters, spacing and width shared by every signed-in page. */
export function PageContainer({
  name,
  width = "list",
  children,
}: {
  /** Read out by screen readers only; the navigation already shows where you are. */
  name: string;
  width?: keyof typeof PAGE_WIDTHS;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col px-4 py-6">
      <h1 className="sr-only">{name}</h1>
      <div className={`mx-auto flex w-full flex-col gap-6 ${PAGE_WIDTHS[width]}`}>{children}</div>
    </div>
  );
}
