import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { signOutAction } from "@/lib/auth/signOutAction";
import { Button } from "@/components/ui/Button";
import { CenteredPanel } from "@/components/ui/CenteredPanel";

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in");
  }

  return (
    <CenteredPanel>
      <h1 className="sr-only">Account</h1>
      {session.user.email ? (
        <p className="text-sm break-words text-muted-text">Signed in as {session.user.email}</p>
      ) : null}
      <form action={signOutAction}>
        <Button type="submit" variant="secondary" className="w-full">
          Sign Out
        </Button>
      </form>
    </CenteredPanel>
  );
}
