CREATE TABLE "dice_rolls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"expression" text NOT NULL,
	"label" text,
	"total" integer NOT NULL,
	"groups" jsonb NOT NULL,
	"detail" text NOT NULL,
	"rolled_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "dice_rolls_rolled_at_idx" ON "dice_rolls" USING btree ("rolled_at");