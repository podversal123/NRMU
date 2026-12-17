ALTER TABLE "admin_users" ADD COLUMN IF NOT EXISTS "branch_id" integer REFERENCES "public"."branches"("id") ON DELETE set null;--> statement-breakpoint
ALTER TABLE "grievances" ADD COLUMN IF NOT EXISTS "branch_id" integer REFERENCES "public"."branches"("id") ON DELETE set null;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "grievances_branch_idx" ON "grievances" USING btree ("branch_id","status");
