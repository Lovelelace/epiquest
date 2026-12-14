import type { DatabaseConnection, SrdDatabase } from "@epiquest/db";
import { DATABASE } from "../../shared/database/database.module.js";

/** Jeton d'injection de la base des comptes (remplacée par PGlite dans les tests). */
export const AUTH_DATABASE = Symbol("AUTH_DATABASE");

export const authDatabaseProvider = {
  provide: AUTH_DATABASE,
  inject: [DATABASE],
  useFactory: (connection: DatabaseConnection): SrdDatabase => connection.db,
};
