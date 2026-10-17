/*
  Warnings:

  - You are about to drop the `LeagueInvite` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "LeagueInvite" DROP CONSTRAINT "LeagueInvite_leagueId_fkey";

-- DropForeignKey
ALTER TABLE "LeagueInvite" DROP CONSTRAINT "LeagueInvite_teamId_fkey";

-- DropTable
DROP TABLE "LeagueInvite";

-- DropEnum
DROP TYPE "InviteStatus";
