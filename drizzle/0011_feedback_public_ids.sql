ALTER TABLE "feedback_comment" ADD COLUMN "public_id" text;--> statement-breakpoint
ALTER TABLE "feedback_official_response" ADD COLUMN "public_id" text;--> statement-breakpoint
ALTER TABLE "feedback_post" ADD COLUMN "public_id" text;--> statement-breakpoint
-- Use 72 random bits from fresh UUIDs, excluding their fixed version and variant bits.
-- Nine bytes encode to twelve URL-safe characters without padding or extensions.
UPDATE "feedback_comment" SET "public_id" = translate(encode(
  substring(uuid_send(gen_random_uuid()) from 1 for 6) ||
  substring(uuid_send(gen_random_uuid()) from 10 for 3), 'base64'), '+/', '-_');
--> statement-breakpoint
ALTER TABLE "feedback_comment" ALTER COLUMN "public_id" SET NOT NULL;
--> statement-breakpoint
UPDATE "feedback_official_response" SET "public_id" = translate(encode(
  substring(uuid_send(gen_random_uuid()) from 1 for 6) ||
  substring(uuid_send(gen_random_uuid()) from 10 for 3), 'base64'), '+/', '-_');
--> statement-breakpoint
ALTER TABLE "feedback_official_response" ALTER COLUMN "public_id" SET NOT NULL;
--> statement-breakpoint
UPDATE "feedback_post" SET "public_id" = translate(encode(
  substring(uuid_send(gen_random_uuid()) from 1 for 6) ||
  substring(uuid_send(gen_random_uuid()) from 10 for 3), 'base64'), '+/', '-_');
--> statement-breakpoint
ALTER TABLE "feedback_post" ALTER COLUMN "public_id" SET NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "feedback_comment_public_id_unique" ON "feedback_comment" USING btree ("public_id");--> statement-breakpoint
CREATE UNIQUE INDEX "feedback_official_response_public_id_unique" ON "feedback_official_response" USING btree ("public_id");--> statement-breakpoint
CREATE UNIQUE INDEX "feedback_post_public_id_unique" ON "feedback_post" USING btree ("public_id");--> statement-breakpoint
ALTER TABLE "feedback_comment" ADD CONSTRAINT "feedback_comment_public_id_valid" CHECK ("feedback_comment"."public_id" ~ '^[A-Za-z0-9_-]{12}$');--> statement-breakpoint
ALTER TABLE "feedback_official_response" ADD CONSTRAINT "feedback_official_response_public_id_valid" CHECK ("feedback_official_response"."public_id" ~ '^[A-Za-z0-9_-]{12}$');--> statement-breakpoint
ALTER TABLE "feedback_post" ADD CONSTRAINT "feedback_post_public_id_valid" CHECK ("feedback_post"."public_id" ~ '^[A-Za-z0-9_-]{12}$');