CREATE TABLE "schedule_slot_anime" (
	"schedule_slot_id" uuid NOT NULL,
	"anime_id" uuid NOT NULL,
	"episode_count" smallint DEFAULT 1 NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "schedule_slot_anime_schedule_slot_id_anime_id_pk" PRIMARY KEY("schedule_slot_id","anime_id")
);
--> statement-breakpoint
ALTER TABLE "schedule_slot" DROP CONSTRAINT "anime_fk";
--> statement-breakpoint
ALTER TABLE "schedule_slot_anime" ADD CONSTRAINT "schedule_slot_fk" FOREIGN KEY ("schedule_slot_id") REFERENCES "public"."schedule_slot"("schedule_slot_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_slot_anime" ADD CONSTRAINT "anime_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("anime_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "schedule_slot_anime_anime_id_idx" ON "schedule_slot_anime" USING btree ("anime_id");--> statement-breakpoint
INSERT INTO "schedule_slot_anime" ("schedule_slot_id", "anime_id", "episode_count", "position")
SELECT "schedule_slot_id", "anime_id", COALESCE("episode_count", 1), 0
FROM "schedule_slot"
WHERE "anime_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "schedule_slot" DROP COLUMN "anime_id";--> statement-breakpoint
ALTER TABLE "schedule_slot" DROP COLUMN "episode_count";