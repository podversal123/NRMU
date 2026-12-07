ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "meet_link" text;--> statement-breakpoint
ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "meet_event_id" text;
