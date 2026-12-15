CREATE TYPE "public"."round_status" AS ENUM('tbd', 'published');--> statement-breakpoint
CREATE TABLE "exam" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exam_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "exam_round" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_id" uuid NOT NULL,
	"name" text NOT NULL,
	"status" "round_status" NOT NULL,
	"registration_start" date,
	"registration_end" date,
	"exam_date" date,
	"result_date" date,
	"source_url" text NOT NULL,
	"source_checked_at" timestamp with time zone NOT NULL,
	"source_published_at" date,
	"reflected_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exam_round_source_url_not_blank" CHECK (length(btrim("exam_round"."source_url")) > 0),
	CONSTRAINT "exam_round_tbd_has_no_dates" CHECK ("exam_round"."status" <> 'tbd' OR ("exam_round"."registration_start" IS NULL AND "exam_round"."registration_end" IS NULL AND "exam_round"."exam_date" IS NULL AND "exam_round"."result_date" IS NULL)),
	CONSTRAINT "exam_round_registration_order" CHECK ("exam_round"."registration_start" IS NULL OR "exam_round"."registration_end" IS NULL OR "exam_round"."registration_end" >= "exam_round"."registration_start")
);
--> statement-breakpoint
CREATE TABLE "admin_action" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_email" text NOT NULL,
	"action" text NOT NULL,
	"target_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exam_round" ADD CONSTRAINT "exam_round_exam_id_exam_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exam"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "exam_round_exam_id_idx" ON "exam_round" USING btree ("exam_id");