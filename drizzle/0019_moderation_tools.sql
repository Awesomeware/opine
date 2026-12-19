CREATE TABLE "posting_restriction" (
	"user_id" text PRIMARY KEY NOT NULL,
	"kind" text,
	"expires_at" timestamp (3) with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "posting_restriction_valid" CHECK (coalesce(("posting_restriction"."kind" is null and "posting_restriction"."expires_at" is null) or ("posting_restriction"."kind" = 'ban' and "posting_restriction"."expires_at" is null) or ("posting_restriction"."kind" = 'timeout' and "posting_restriction"."expires_at" is not null), false)),
	CONSTRAINT "posting_restriction_version_valid" CHECK ("posting_restriction"."version" > 0)
);
--> statement-breakpoint
ALTER TABLE "feedback_comment" ADD COLUMN "archived_at" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "feedback_official_response" ADD COLUMN "archived_at" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "feedback_reaction" ADD COLUMN "archived_at" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "event_log" ADD COLUMN "target_user_id" text;--> statement-breakpoint
ALTER TABLE "posting_restriction" ADD CONSTRAINT "posting_restriction_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_log" ADD CONSTRAINT "event_log_target_user_id_auth_user_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."auth_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_log_moderation_target_idx" ON "event_log" USING btree ("target_user_id","created_at","id");--> statement-breakpoint
CREATE INDEX "event_log_moderation_post_idx" ON "event_log" USING btree (("details"->>'postId'),"created_at","id");