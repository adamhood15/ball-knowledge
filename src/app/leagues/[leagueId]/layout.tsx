import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export default async function LeagueLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ leagueId: string }>;
}) {
  const { leagueId } = await params;

  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const league = await prisma.league.findUnique({ where: { id: leagueId } });
  if (!league) {
    notFound();
  }

  const isCommissioner = league.createdByUserId === session.user.id;
  const ownsATeamInLeague = isCommissioner
    ? true
    : Boolean(await prisma.team.findFirst({ where: { leagueId, ownerId: session.user.id } }));
  if (!isCommissioner && !ownsATeamInLeague) {
    notFound();
  }

  return <div className="flex flex-1 flex-col">{children}</div>;
}
