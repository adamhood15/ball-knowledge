import { prisma } from "@/lib/prisma";
import { teamDisplayName } from "@/lib/leagueSync/teamDisplayName";
import { LeagueStandingsList } from "@/components/leagues/LeagueStandingsList";
import { PageContainer } from "@/components/layout/PageContainer";

export default async function LeagueTeamsPage({ params }: { params: Promise<{ leagueId: string }> }) {
  const { leagueId } = await params;

  const teams = await prisma.team.findMany({ where: { leagueId }, orderBy: { externalTeamId: "asc" } });

  return (
    <PageContainer name="League">
      <p className="text-center text-sm text-muted-text">Tap a team to view their roster.</p>
      <LeagueStandingsList
        leagueId={leagueId}
        teams={teams.map((team) => ({
          teamId: team.id,
          teamName: teamDisplayName(team),
          avatarUrl: team.platformAvatarUrl,
          wins: team.wins,
          losses: team.losses,
          ties: team.ties,
          pointsFor: team.pointsFor,
          pointsAgainst: team.pointsAgainst,
          waiverPosition: team.waiverPosition,
        }))}
      />
    </PageContainer>
  );
}
