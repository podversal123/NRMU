ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "actual_start" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "actual_end" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "record_source" text;--> statement-breakpoint
ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "headcount" integer;
