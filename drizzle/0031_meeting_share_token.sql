ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "share_token" text NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "meetings_share_token_idx" ON "meetings" ("share_token");
