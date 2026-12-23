/**
 * Drizzle schema entry point.
 *
 * Each feature declares its tables in its own file, `src/schema/<feature>.ts`,
 * which is then re-exported here: `export * from "./<feature>.js";`
 * drizzle-kit reads this file to generate the migrations.
 */
export * from "./srd/index.js";
export * from "./characters.js";
export * from "./dice.js";
export * from "./accounts.js";
export * from "./table.js";
export * from "./table-snapshots.js";
export * from "./campaigns.js";
export * from "./maps.js";
