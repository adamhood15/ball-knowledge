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
  searchParams: Promise<{ position?: string | string[]; page?: string | string[] }>;
}) {
  // Access to the league is already enforced by the layout for this route segment.
  const [{ leagueId }, { position, page }] = await Promise.all([params, searchParams]);
  const playerList = await getLeaguePlayerList({
    prisma,
    leagueId,
    requestedTabName: firstValue(position),
    requestedPageNumber: Number(firstValue(page) ?? 1),
  });

  return (
    <div className="flex flex-1 flex-col px-4 py-6">
      {/* Read out by screen readers only; the header link already shows where you are. */}
      <h1 className="sr-only">Players</h1>
      <div className="mx-auto w-full max-w-3xl">
        <LeaguePlayerList leagueId={leagueId} playerList={playerList} now={new Date()} />
      </div>
    </div>
  );
}
