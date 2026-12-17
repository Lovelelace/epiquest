import type { DatabaseConnection, SrdDatabase } from "@epiquest/db";
import { DATABASE } from "../../shared/database/database.module.js";

/** Injection token for the games database (replaced by PGlite in tests). */
export const CAMPAIGNS_DATABASE = Symbol("CAMPAIGNS_DATABASE");

export const campaignsDatabaseProvider = {
  provide: CAMPAIGNS_DATABASE,
  inject: [DATABASE],
  useFactory: (connection: DatabaseConnection): SrdDatabase => connection.db,
};
