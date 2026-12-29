import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";

describe("ButtonLink", () => {
  it("is a link styled exactly like the matching Button", () => {
    render(
      <>
        <Button variant="secondary">Button</Button>
        <ButtonLink href="/sign-in" variant="secondary">
          Get started
        </ButtonLink>
      </>,
    );

    const link = screen.getByRole("link", { name: "Get started" });
    expect(link).toHaveAttribute("href", "/sign-in");
    expect(link).toHaveClass(...screen.getByRole("button").className.split(" "));
  });
});
