CREATE TABLE IF NOT EXISTS "grievance_answers" (
	"id" serial PRIMARY KEY NOT NULL,
	"question_en" text NOT NULL,
	"question_hi" text,
	"answer_en" text NOT NULL,
	"answer_hi" text,
	"keywords" text DEFAULT '' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "magazine_subscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer NOT NULL,
	"amount_paise" integer NOT NULL,
	"months" integer NOT NULL,
	"order_id" text NOT NULL,
	"payment_id" text,
	"status" text DEFAULT 'created' NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "magazine_subscriptions_order_id_unique" UNIQUE("order_id")
);--> statement-breakpoint
ALTER TABLE "magazine_subscriptions" ADD CONSTRAINT "magazine_subscriptions_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "magazine_subscriptions_member_idx" ON "magazine_subscriptions" USING btree ("member_id","status","ends_at");
