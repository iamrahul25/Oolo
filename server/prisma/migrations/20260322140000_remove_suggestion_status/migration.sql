-- DropIndex
DROP INDEX IF EXISTS "idx_suggestions_status";

-- AlterTable
ALTER TABLE "suggestions" DROP COLUMN IF EXISTS "status";
