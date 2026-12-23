-- Characters and drafts created before accounts belong to nobody and cannot be given to anyone:
-- they are removed, with their history and rolls.
DELETE FROM "characters";--> statement-breakpoint
DELETE FROM "character_drafts";--> statement-breakpoint
ALTER TABLE "character_drafts" ADD COLUMN "owner_id" uuid;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "owner_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_members" ADD COLUMN "character_id" uuid;--> statement-breakpoint
ALTER TABLE "character_drafts" ADD CONSTRAINT "character_drafts_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "characters" ADD CONSTRAINT "characters_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_members" ADD CONSTRAINT "campaign_members_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "characters_owner_id_idx" ON "characters" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_members_character_id_idx" ON "campaign_members" USING btree ("character_id");