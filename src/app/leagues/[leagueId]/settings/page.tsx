import { prisma } from "@/lib/prisma";
import { ScoringSettingsTable } from "@/components/leagues/ScoringSettingsTable";
import { RosterConstructionTable } from "@/components/leagues/RosterConstructionTable";
import { PageContainer } from "@/components/layout/PageContainer";

export default async function LeagueSettingsPage({
  params,
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const { leagueId } = await params;

  // Auth + commissioner-ownership already enforced by the layout for this route segment.
  const league = await prisma.league.findUniqueOrThrow({ where: { id: leagueId } });

  return (
    <PageContainer name="League settings">
      <section className="mb-4">
        <h2 className="mb-4 font-display text-lg text-body-text">Roster construction</h2>
        <RosterConstructionTable rosterConstruction={(league.rosterConstruction as Record<string, number>) ?? {}} />
      </section>
      <section>
        <h2 className="mb-4 font-display text-lg text-body-text">Scoring settings</h2>
        <ScoringSettingsTable scoringSettings={(league.scoringSettings as Record<string, number>) ?? {}} />
      </section>
    </PageContainer>
  );
}
