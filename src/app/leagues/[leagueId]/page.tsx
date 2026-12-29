import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { teamDisplayName } from "@/lib/leagueSync/teamDisplayName";
import { attachProjectedValuesToRoster } from "@/lib/leagueSync/attachProjectedValuesToRoster";
import { getTeamRosterView } from "@/lib/leagueSync/getTeamRosterView";
import { TeamRosterCard } from "@/components/leagues/TeamRosterCard";
import { TeamCard } from "@/components/leagues/TeamCard";
import { SelectTeamGrid } from "@/components/leagues/SelectTeamGrid";
import { claimTeamAction } from "@/app/leagues/[leagueId]/actions";
import { PageContainer } from "@/components/layout/PageContainer";

export default async function MyTeamPage({ params }: { params: Promise<{ leagueId: string }> }) {
  const { leagueId } = await params;

  // Auth already enforced by the layout for this route segment.
  const session = await auth();
  const currentUserId = session!.user!.id!;

  const teams = await prisma.team.findMany({
    where: { leagueId },
    orderBy: { externalTeamId: "asc" },
  });

  const myTeam = teams.find((team) => team.ownerId === currentUserId);

  if (!myTeam) {
    return (
      <PageContainer name="Select your team">
        <p className="text-center text-sm text-muted-text">Tap your team to get started.</p>
        <SelectTeamGrid
          leagueId={leagueId}
          teams={teams.map((team) => ({
            teamId: team.id,
            teamName: teamDisplayName(team),
            avatarUrl: team.platformAvatarUrl,
          }))}
          claimTeamAction={claimTeamAction}
        />
      </PageContainer>
    );
  }

  const rosterView = await getTeamRosterView({ prisma, teamId: myTeam.id });
  const { players, projectionsUnavailable, rankingsStatus } = await attachProjectedValuesToRoster({
    leagueId,
    prisma,
    players: rosterView!.players,
  });

  return (
    <PageContainer name="My team">
      <TeamCard teamName={rosterView!.teamName} avatarUrl={rosterView!.avatarUrl} variant="row" isSelected />
      <TeamRosterCard
        players={players}
        projectionsUnavailable={projectionsUnavailable}
        rankingsStatus={rankingsStatus}
      />
    </PageContainer>
  );
}
