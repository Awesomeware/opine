ALTER TABLE "feedback_comment" DROP CONSTRAINT "feedback_comment_version_positive";--> statement-breakpoint
ALTER TABLE "feedback_post" DROP CONSTRAINT "feedback_post_version_positive";--> statement-breakpoint
ALTER TABLE "feedback_review" DROP CONSTRAINT "feedback_review_version_positive";--> statement-breakpoint
ALTER TABLE "feedback_comment" DROP COLUMN "version";--> statement-breakpoint
ALTER TABLE "feedback_post" DROP COLUMN "version";--> statement-breakpoint
ALTER TABLE "feedback_review" DROP COLUMN "version";