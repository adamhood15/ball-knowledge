import { prisma } from "@/lib/prisma";
import { teamDisplayName } from "@/lib/leagueSync/teamDisplayName";
import { LeagueStandingsList } from "@/components/leagues/LeagueStandingsList";

export default async function LeagueTeamsPage({ params }: { params: Promise<{ leagueId: string }> }) {
  const { leagueId } = await params;

  const teams = await prisma.team.findMany({ where: { leagueId }, orderBy: { externalTeamId: "asc" } });

  return (
    <div className="flex flex-1 flex-col gap-6 px-4 py-10">
      <h1 className="mx-auto font-display text-xl text-body-text">League</h1>
      <p className="mx-auto text-sm text-muted-text">Click a team to view their roster.</p>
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
    </div>
  );
}
