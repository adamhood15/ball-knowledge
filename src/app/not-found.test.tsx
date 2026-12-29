import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import NotFoundPage from "@/app/not-found";

describe("NotFoundPage", () => {
  it("says the page is missing and offers a way back", () => {
    render(<NotFoundPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to your leagues" })).toHaveAttribute("href", "/dashboard");
  });
});
