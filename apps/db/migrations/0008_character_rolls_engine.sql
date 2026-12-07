-- Les jets de la fiche passent au format du moteur de dés (groups, detail). Les anciens jets,
-- au format dés + modificateur, sont supprimés : la base ne contient que des données de test.
DELETE FROM "character_rolls";--> statement-breakpoint
ALTER TABLE "character_rolls" ADD COLUMN "groups" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "character_rolls" ADD COLUMN "detail" text NOT NULL;--> statement-breakpoint
ALTER TABLE "character_rolls" DROP COLUMN "dice";--> statement-breakpoint
ALTER TABLE "character_rolls" DROP COLUMN "modifier";