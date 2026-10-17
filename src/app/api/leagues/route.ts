import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET(): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentUserId = session.user.id;

  const leaguesOwnedByUser = await prisma.league.findMany({
    where: { createdByUserId: currentUserId },
    select: { id: true, name: true, platform: true, mode: true },
  });

  const myTeamsByLeagueId = await prisma.team.findMany({
    where: { leagueId: { in: leaguesOwnedByUser.map((league) => league.id) }, ownerId: currentUserId },
    select: { leagueId: true, platformTeamName: true, platformDisplayName: true, platformAvatarUrl: true },
  });

  const leagues = leaguesOwnedByUser.map((league) => {
    const myTeam = myTeamsByLeagueId.find((team) => team.leagueId === league.id);
    return {
      ...league,
      myTeam: myTeam
        ? {
            name: myTeam.platformTeamName ?? myTeam.platformDisplayName ?? "My Team",
            avatarUrl: myTeam.platformAvatarUrl,
          }
        : null,
    };
  });

  return NextResponse.json({ leagues });
}
