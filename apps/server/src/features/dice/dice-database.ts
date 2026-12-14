import type { DatabaseConnection, SrdDatabase } from "@epiquest/db";
import { DATABASE } from "../../shared/database/database.module.js";

/** Injection token for the rolls database (replaced by PGlite in tests). */
export const DICE_DATABASE = Symbol("DICE_DATABASE");

export const diceDatabaseProvider = {
  provide: DICE_DATABASE,
  inject: [DATABASE],
  useFactory: (connection: DatabaseConnection): SrdDatabase => connection.db,
};
