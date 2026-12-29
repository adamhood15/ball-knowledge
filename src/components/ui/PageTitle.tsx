import type { ReactNode } from "react";

/**
 * The one style for a title that carries the page's message, e.g. "Check your email". Signed-in pages
 * show no title (see PageContainer).
 */
export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-center font-display text-2xl text-body-text">{children}</h1>;
}
