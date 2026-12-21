CREATE TABLE "logo_icon" (
	"logo_icon_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar NOT NULL,
	"svg" text NOT NULL,
	"default_color" varchar(7),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "logo_icon_name_unique" UNIQUE("name"),
	CONSTRAINT "check_logo_icon_color_format" CHECK ("logo_icon"."default_color" IS NULL OR "logo_icon"."default_color" ~ '^#[0-9a-fA-F]{6}$')
);
--> statement-breakpoint
ALTER TABLE "schedule_entry" ADD COLUMN "logo_text" varchar(32);--> statement-breakpoint
ALTER TABLE "schedule_entry" ADD COLUMN "logo_icon_id" uuid;--> statement-breakpoint
ALTER TABLE "schedule_entry" ADD COLUMN "logo_color" varchar(7);--> statement-breakpoint
ALTER TABLE "schedule_slot" ADD COLUMN "logo_text" varchar(32);--> statement-breakpoint
ALTER TABLE "schedule_slot" ADD COLUMN "logo_icon_id" uuid;--> statement-breakpoint
ALTER TABLE "schedule_slot" ADD COLUMN "logo_color" varchar(7);--> statement-breakpoint
ALTER TABLE "schedule_entry" ADD CONSTRAINT "schedule_entry_logo_icon_fk" FOREIGN KEY ("logo_icon_id") REFERENCES "public"."logo_icon"("logo_icon_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_slot" ADD CONSTRAINT "schedule_slot_logo_icon_fk" FOREIGN KEY ("logo_icon_id") REFERENCES "public"."logo_icon"("logo_icon_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_entry" ADD CONSTRAINT "check_entry_logo_color_format" CHECK ("schedule_entry"."logo_color" IS NULL OR "schedule_entry"."logo_color" ~ '^#[0-9a-fA-F]{6}$');--> statement-breakpoint
ALTER TABLE "schedule_slot" ADD CONSTRAINT "check_slot_logo_color_format" CHECK ("schedule_slot"."logo_color" IS NULL OR "schedule_slot"."logo_color" ~ '^#[0-9a-fA-F]{6}$');