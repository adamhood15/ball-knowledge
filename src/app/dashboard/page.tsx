import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { DashboardLeagueCard } from "@/components/dashboard/DashboardLeagueCard";
import { EmptyDashboardState } from "@/components/dashboard/EmptyDashboardState";
import { SyncLeagueForm } from "@/components/dashboard/SyncLeagueForm";
import { PageContainer } from "@/components/layout/PageContainer";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const leaguesOwnedByUser = await prisma.league.findMany({
    where: { createdByUserId: session.user.id },
  });

  return (
    <PageContainer name="Your Leagues" width="form">
      {leaguesOwnedByUser.length === 0 ? (
        <EmptyDashboardState />
      ) : (
        <ul className="flex flex-col gap-3">
          {leaguesOwnedByUser.map((league) => (
            <li key={league.id}>
              <DashboardLeagueCard
                leagueId={league.id}
                name={league.name}
                platform={league.platform}
                mode={league.mode}
              />
            </li>
          ))}
        </ul>
      )}
      <SyncLeagueForm />
    </PageContainer>
  );
}
