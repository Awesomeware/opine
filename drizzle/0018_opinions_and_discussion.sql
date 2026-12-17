DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "feedback_comment") THEN
    RAISE EXCEPTION 'Opinions and Discussion require an explicit prototype reset before migration';
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "feedback_comment" ALTER COLUMN "type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."feedback_contribution_type";--> statement-breakpoint
CREATE TYPE "public"."feedback_contribution_type" AS ENUM('same_experience', 'context', 'different_view', 'suggestion', 'discussion');--> statement-breakpoint
ALTER TABLE "feedback_comment" ALTER COLUMN "type" SET DATA TYPE "public"."feedback_contribution_type" USING "type"::"public"."feedback_contribution_type";--> statement-breakpoint
ALTER TABLE "feedback_comment" ALTER COLUMN "type" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "feedback_opinion_author_unique" ON "feedback_comment" USING btree ("post_id","author_id") WHERE "feedback_comment"."type" <> 'discussion';