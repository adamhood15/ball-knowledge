import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageTitle } from "@/components/ui/PageTitle";

const APP_DIRECTORY = join(process.cwd(), "src", "app");

describe("PageTitle", () => {
  it("is the page's main heading, centered at the shared title size", () => {
    render(<PageTitle>Your Leagues</PageTitle>);

    expect(screen.getByRole("heading", { level: 1, name: "Your Leagues" })).toHaveClass(
      "text-center",
      "font-display",
      "text-2xl",
    );
  });

  it("is the only visible title any page uses, so styles can't drift apart", () => {
    const pagePaths = readdirSync(APP_DIRECTORY, { recursive: true, encoding: "utf8" }).filter((filePath) =>
      filePath.endsWith("page.tsx"),
    );
    const pagesWithTheirOwnTitle = pagePaths.filter((pagePath) => {
      const pageSource = readFileSync(join(APP_DIRECTORY, pagePath), "utf8");
      const headingTags = pageSource.match(/<h[12][^>]*>/g) ?? [];
      // Section headings (text-lg) and titles only screen readers hear are fine.
      return headingTags.some((headingTag) => !/sr-only|text-lg/.test(headingTag));
    });

    expect(pagePaths.length).toBeGreaterThan(0);
    expect(pagesWithTheirOwnTitle).toEqual([]);
  });
});
