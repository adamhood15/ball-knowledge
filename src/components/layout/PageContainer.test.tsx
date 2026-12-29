import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageContainer } from "@/components/layout/PageContainer";

describe("PageContainer", () => {
  it("names the page for screen readers without showing a title", () => {
    render(<PageContainer name="Your Leagues">content</PageContainer>);

    expect(screen.getByRole("heading", { level: 1, name: "Your Leagues" })).toHaveClass("sr-only");
  });

  it("gives every page the same gutters, and lists more room than forms", () => {
    const { container, rerender } = render(<PageContainer name="League">content</PageContainer>);
    expect(container.firstChild).toHaveClass("px-4", "py-6");
    expect(screen.getByText("content")).toHaveClass("w-full", "max-w-3xl");

    rerender(
      <PageContainer name="Trade builder" width="form">
        content
      </PageContainer>,
    );
    expect(container.firstChild).toHaveClass("px-4", "py-6");
    expect(screen.getByText("content")).toHaveClass("w-full", "max-w-lg");
  });
});
