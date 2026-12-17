ALTER TABLE "members" ADD COLUMN IF NOT EXISTS "photo_url" text;--> statement-breakpoint
ALTER TABLE "members" ALTER COLUMN "consent_at" DROP NOT NULL;
