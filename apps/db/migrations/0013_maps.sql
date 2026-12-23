CREATE TABLE "map_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"data" "bytea" NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"byte_size" integer NOT NULL,
	"sha256" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "maps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"name" text NOT NULL,
	"columns" integer NOT NULL,
	"rows" integer NOT NULL,
	"walls" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"background_image_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "maps" ADD CONSTRAINT "maps_background_image_id_map_images_id_fk" FOREIGN KEY ("background_image_id") REFERENCES "public"."map_images"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "map_images_campaign_idx" ON "map_images" USING btree ("campaign_id","created_at");--> statement-breakpoint
CREATE INDEX "maps_campaign_idx" ON "maps" USING btree ("campaign_id","updated_at");