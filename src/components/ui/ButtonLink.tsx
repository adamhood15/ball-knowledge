import Link from "next/link";
import type { ComponentProps } from "react";
import { buttonClasses, type ButtonVariant } from "@/components/ui/Button";

/** A link that looks like a Button, for actions that open another page. */
export function ButtonLink({
  variant = "primary",
  className = "",
  ...linkProps
}: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link {...linkProps} className={buttonClasses(variant, `text-center ${className}`)} />;
}
