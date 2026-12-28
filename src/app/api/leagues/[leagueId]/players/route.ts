import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getLeaguePlayerList } from "@/lib/leaguePlayers/getLeaguePlayerList";
import { canViewLeague } from "@/lib/leagues/canViewLeague";
import { prisma } from "@/lib/prisma";

function parseOffset(requestedOffset: string | null): number {
  const offset = Number(requestedOffset ?? 0);
  return Number.isInteger(offset) && offset >= 0 ? offset : 0;
}

/** The next batch of a Players page list, as the user scrolls. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ leagueId: string }> },
): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { leagueId } = await params;
  if (!(await canViewLeague({ prisma, leagueId, userId: session.user.id }))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const { status, players, nextOffset } = await getLeaguePlayerList({
    prisma,
    leagueId,
    requestedTabName: searchParams.get("position") ?? undefined,
    offset: parseOffset(searchParams.get("offset")),
  });
  if (status !== "ready") {
    return NextResponse.json({ error: "Players are unavailable right now" }, { status: 503 });
  }
  return NextResponse.json({ players, nextOffset });
}
