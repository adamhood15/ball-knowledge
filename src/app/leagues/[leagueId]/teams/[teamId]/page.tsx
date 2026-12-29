import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { attachProjectedValuesToRoster } from "@/lib/leagueSync/attachProjectedValuesToRoster";
import { getTeamRosterView } from "@/lib/leagueSync/getTeamRosterView";
import { TradeIcon } from "@/components/icons/TradeIcon";
import { PageContainer } from "@/components/layout/PageContainer";
import { TeamRosterCard } from "@/components/leagues/TeamRosterCard";
import { TeamCard } from "@/components/leagues/TeamCard";
import { ButtonLink } from "@/components/ui/ButtonLink";

export default async function LeagueTeamDetailPage({
  params,
}: {
  params: Promise<{ leagueId: string; teamId: string }>;
}) {
  const { leagueId, teamId } = await params;

  const session = await auth();
  const currentUserId = session!.user!.id!;

  const team = await prisma.team.findUnique({ where: { id: teamId } });
  if (!team || team.leagueId !== leagueId) {
    notFound();
  }

  const rosterView = await getTeamRosterView({ prisma, teamId });
  if (!rosterView) {
    notFound();
  }

  const { players, projectionsUnavailable, rankingsStatus } = await attachProjectedValuesToRoster({
    leagueId,
    prisma,
    players: rosterView.players,
  });
  const isOwnTeam = team.ownerId === currentUserId;

  return (
    <PageContainer name={rosterView.teamName}>
      <div className="flex flex-col gap-3">
        <TeamCard teamName={rosterView.teamName} avatarUrl={rosterView.avatarUrl} variant="row" />
        {!isOwnTeam ? (
          <ButtonLink
            href={`/leagues/${leagueId}/trade/${teamId}`}
            variant="secondary"
            className="inline-flex w-fit items-center gap-2"
          >
            <TradeIcon className="h-4 w-4" />
            Trade
          </ButtonLink>
        ) : null}
      </div>
      <TeamRosterCard
        players={players}
        projectionsUnavailable={projectionsUnavailable}
        rankingsStatus={rankingsStatus}
      />
    </PageContainer>
  );
}
