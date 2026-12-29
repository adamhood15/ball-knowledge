import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { attachProjectedValuesToRoster } from "@/lib/leagueSync/attachProjectedValuesToRoster";
import { getTeamRosterView } from "@/lib/leagueSync/getTeamRosterView";
import { TradeBuilder } from "@/components/trade/TradeBuilder";

export default async function TradeBuilderPage({
  params,
}: {
  params: Promise<{ leagueId: string; opponentTeamId: string }>;
}) {
  const { leagueId, opponentTeamId } = await params;

  const session = await auth();
  const currentUserId = session!.user!.id!;

  const myTeamRow = await prisma.team.findFirst({ where: { leagueId, ownerId: currentUserId } });
  const opponentTeamRow = await prisma.team.findUnique({ where: { id: opponentTeamId } });
  if (!myTeamRow || !opponentTeamRow || opponentTeamRow.leagueId !== leagueId || opponentTeamRow.id === myTeamRow.id) {
    notFound();
  }

  const [myRosterView, opponentRosterView] = await Promise.all([
    getTeamRosterView({ prisma, teamId: myTeamRow.id }),
    getTeamRosterView({ prisma, teamId: opponentTeamRow.id }),
  ]);
  if (!myRosterView || !opponentRosterView) {
    notFound();
  }

  const [myRoster, opponentRoster] = await Promise.all([
    attachProjectedValuesToRoster({ leagueId, prisma, players: myRosterView.players }),
    attachProjectedValuesToRoster({ leagueId, prisma, players: opponentRosterView.players }),
  ]);

  return (
    <TradeBuilder
      myTeam={{ teamName: myRosterView.teamName, ...myRoster }}
      opponentTeam={{ teamName: opponentRosterView.teamName, ...opponentRoster }}
    />
  );
}
