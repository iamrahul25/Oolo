-- AlterTable
ALTER TABLE "users" ADD COLUMN "rated_sum" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN "no_of_user_rated" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "peer_ratings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "rater_id" UUID NOT NULL,
    "rated_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "peer_ratings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_peer_ratings_rater_rated" ON "peer_ratings"("rater_id", "rated_id");

-- CreateIndex
CREATE INDEX "idx_peer_ratings_rated_id" ON "peer_ratings"("rated_id");

-- AddForeignKey
ALTER TABLE "peer_ratings" ADD CONSTRAINT "peer_ratings_rater_id_fkey" FOREIGN KEY ("rater_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "peer_ratings" ADD CONSTRAINT "peer_ratings_rated_id_fkey" FOREIGN KEY ("rated_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
