ALTER TABLE "office_bearers" ADD COLUMN IF NOT EXISTS "email" text;--> statement-breakpoint
ALTER TABLE "committee_members" ADD COLUMN IF NOT EXISTS "email" text;
