import type { PrismaClient } from "@/generated/prisma/client";

/** A league is visible to whoever synced it and to anyone who owns a team in it. */
export async function canViewLeague({
  prisma,
  leagueId,
  userId,
}: {
  prisma: Pick<PrismaClient, "league">;
  leagueId: string;
  userId: string;
}): Promise<boolean> {
  const visibleLeague = await prisma.league.findFirst({
    where: { id: leagueId, OR: [{ createdByUserId: userId }, { teams: { some: { ownerId: userId } } }] },
    select: { id: true },
  });
  return visibleLeague !== null;
}
