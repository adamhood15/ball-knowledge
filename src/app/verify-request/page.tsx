import { getLastDevMagicLinkUrl } from "@/lib/dev-mail";
import { CenteredPanel } from "@/components/ui/CenteredPanel";
import { PageTitle } from "@/components/ui/PageTitle";

export default function VerifyRequestPage() {
  const isDevelopment = process.env.NODE_ENV !== "production";
  const devMagicLinkUrl = isDevelopment ? getLastDevMagicLinkUrl() : null;

  return (
    <CenteredPanel>
      <PageTitle>Check your email</PageTitle>
      <p className="text-sm text-muted-text">
        We sent you a sign-in link. Click it to finish signing in — you can close this tab.
      </p>
      {devMagicLinkUrl ? (
        <div className="mt-4 flex flex-col gap-2 rounded-none border-2 border-muted-text/30 p-4 text-left">
          <p className="text-xs text-muted-text">
            Dev mode: no real email was sent. Use this link instead.
          </p>
          <a
            href={devMagicLinkUrl}
            className="break-all text-sm text-secondary-accent underline hover:opacity-80"
          >
            {devMagicLinkUrl}
          </a>
        </div>
      ) : null}
    </CenteredPanel>
  );
}
