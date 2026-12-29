import Link from "next/link";
import { CenteredPanel } from "@/components/ui/CenteredPanel";
import { PageTitle } from "@/components/ui/PageTitle";

const ERROR_MESSAGES: Record<string, string> = {
  Verification: "That sign-in link is invalid or has expired. Request a new one below.",
  AccessDenied: "That sign-in attempt was denied.",
  Configuration: "There's a configuration problem with sign-in. Please try again shortly.",
};

const DEFAULT_ERROR_MESSAGE = "Something went wrong while signing in. Please try again.";

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const message = (error && ERROR_MESSAGES[error]) ?? DEFAULT_ERROR_MESSAGE;

  return (
    <CenteredPanel>
      <PageTitle>Sign-in problem</PageTitle>
      <p className="text-sm text-muted-text">{message}</p>
      <Link href="/sign-in" className="text-sm text-secondary-accent underline hover:opacity-80">
        Back to sign in
      </Link>
    </CenteredPanel>
  );
}
