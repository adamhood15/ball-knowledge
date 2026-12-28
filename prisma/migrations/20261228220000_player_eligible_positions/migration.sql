-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "eligiblePositions" TEXT[] DEFAULT ARRAY[]::TEXT[];
