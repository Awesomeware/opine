CREATE TABLE "feedback_review" (
	"post_id" uuid PRIMARY KEY NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"reviewed_at" timestamp (3) with time zone,
	"reviewed_by" text,
	"handled_through" timestamp (3) with time zone,
	CONSTRAINT "feedback_review_version_positive" CHECK ("feedback_review"."version" > 0)
);
--> statement-breakpoint
ALTER TABLE "feedback_official_response" DROP CONSTRAINT "feedback_response_status_delta_valid";--> statement-breakpoint
DROP INDEX "feedback_post_status_newest_idx";--> statement-breakpoint
ALTER TABLE "feedback_review" ADD CONSTRAINT "feedback_review_post_id_feedback_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."feedback_post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_review" ADD CONSTRAINT "feedback_review_reviewed_by_auth_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."auth_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_official_response" DROP COLUMN "previous_status";--> statement-breakpoint
ALTER TABLE "feedback_official_response" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "feedback_post" DROP COLUMN "workflow_version";--> statement-breakpoint
ALTER TABLE "feedback_post" DROP COLUMN "status";--> statement-breakpoint
DROP TYPE "public"."feedback_status";