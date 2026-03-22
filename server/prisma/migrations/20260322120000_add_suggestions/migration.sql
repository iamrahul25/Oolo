-- CreateTable
CREATE TABLE "suggestions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" VARCHAR(500) NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "status" VARCHAR(50) NOT NULL DEFAULT 'new',
    "author_id" UUID NOT NULL,
    "author_name" VARCHAR(255) NOT NULL DEFAULT 'Anonymous',
    "author_image_url" TEXT NOT NULL DEFAULT '',
    "upvotes" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suggestions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suggestion_votes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "suggestion_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suggestion_votes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_suggestions_author_id" ON "suggestions"("author_id");

-- CreateIndex
CREATE INDEX "idx_suggestions_status" ON "suggestions"("status");

-- CreateIndex
CREATE INDEX "idx_suggestions_created_at" ON "suggestions"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_suggestions_upvotes" ON "suggestions"("upvotes" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_suggestion_votes_suggestion_user" ON "suggestion_votes"("suggestion_id", "user_id");

-- CreateIndex
CREATE INDEX "idx_suggestion_votes_user_id" ON "suggestion_votes"("user_id");

-- AddForeignKey
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suggestion_votes" ADD CONSTRAINT "suggestion_votes_suggestion_id_fkey" FOREIGN KEY ("suggestion_id") REFERENCES "suggestions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suggestion_votes" ADD CONSTRAINT "suggestion_votes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
