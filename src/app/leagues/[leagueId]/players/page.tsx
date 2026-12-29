import { PageContainer } from "@/components/layout/PageContainer";
import { LeaguePlayerList } from "@/components/players/LeaguePlayerList";
import { getLeaguePlayerList } from "@/lib/leaguePlayers/getLeaguePlayerList";
import { prisma } from "@/lib/prisma";

function firstValue(searchParam: string | string[] | undefined): string | undefined {
  return Array.isArray(searchParam) ? searchParam[0] : searchParam;
}

export default async function LeaguePlayersPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<{ position?: string | string[] }>;
}) {
  // Access to the league is already enforced by the layout for this route segment.
  const [{ leagueId }, { position }] = await Promise.all([params, searchParams]);
  const playerList = await getLeaguePlayerList({
    prisma,
    leagueId,
    requestedTabName: firstValue(position),
    offset: 0,
  });

  return (
    <PageContainer name="Players">
      <LeaguePlayerList leagueId={leagueId} playerList={playerList} now={new Date()} />
    </PageContainer>
  );
}
