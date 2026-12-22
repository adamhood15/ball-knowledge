-- AlterEnum
BEGIN;
CREATE TYPE "LeaguePlatform_new" AS ENUM ('SLEEPER', 'ESPN');
ALTER TABLE "League" ALTER COLUMN "platform" TYPE "LeaguePlatform_new" USING ("platform"::text::"LeaguePlatform_new");
ALTER TABLE "LinkedCredential" ALTER COLUMN "platform" TYPE "LeaguePlatform_new" USING ("platform"::text::"LeaguePlatform_new");
ALTER TYPE "LeaguePlatform" RENAME TO "LeaguePlatform_old";
ALTER TYPE "LeaguePlatform_new" RENAME TO "LeaguePlatform";
DROP TYPE "LeaguePlatform_old";
COMMIT;
