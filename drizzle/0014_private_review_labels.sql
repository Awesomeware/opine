CREATE TYPE "public"."feedback_review_label" AS ENUM('needs_action', 'resolved');--> statement-breakpoint
ALTER TABLE "feedback_review" DROP CONSTRAINT "feedback_review_reviewed_by_auth_user_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_review" ADD COLUMN "label" "feedback_review_label";--> statement-breakpoint
ALTER TABLE "feedback_review" DROP COLUMN "reviewed_at";--> statement-breakpoint
ALTER TABLE "feedback_review" DROP COLUMN "reviewed_by";--> statement-breakpoint
ALTER TABLE "feedback_review" DROP COLUMN "handled_through";