import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { canViewLeague } from "@/lib/leagues/canViewLeague";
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

  if (!(await canViewLeague({ prisma, leagueId, userId: session.user.id }))) {
    notFound();
  }

  return <div className="flex flex-1 flex-col">{children}</div>;
}
