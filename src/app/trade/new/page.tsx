import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { TradeWizard } from "@/components/trade/TradeWizard";
import { PageContainer } from "@/components/layout/PageContainer";

export default async function NewTradePage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const leagues = await prisma.league.findMany({
    where: { createdByUserId: session.user.id },
    select: { id: true, name: true, mode: true },
    orderBy: { name: "asc" },
  });

  return (
    <PageContainer name="Trade builder" width="form">
      <TradeWizard leagues={leagues} />
    </PageContainer>
  );
}
