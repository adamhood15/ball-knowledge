import type { ReactNode } from "react";

/** The one title style for every page and full-screen panel. Sections within a page use `text-lg`. */
export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-center font-display text-2xl text-body-text">{children}</h1>;
}
