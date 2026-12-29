import { ButtonLink } from "@/components/ui/ButtonLink";
import { CenteredPanel } from "@/components/ui/CenteredPanel";
import { PageTitle } from "@/components/ui/PageTitle";

export default function NotFoundPage() {
  return (
    <CenteredPanel>
      <PageTitle>Page not found</PageTitle>
      <p className="text-sm text-muted-text">This page doesn&apos;t exist, or you don&apos;t have access to it.</p>
      <ButtonLink href="/dashboard" variant="secondary">
        Go to your leagues
      </ButtonLink>
    </CenteredPanel>
  );
}
