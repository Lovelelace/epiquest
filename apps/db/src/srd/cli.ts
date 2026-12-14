import { createDatabase } from "../client.js";
import { getDatabaseUrl, loadRootEnvFile } from "../env.js";
import { importSrd } from "./import.js";
import { SRD_SOURCE } from "./version.js";

loadRootEnvFile();
const { db, close } = createDatabase(getDatabaseUrl());

try {
  const { monsterAttacks: report } = await importSrd(db);
  console.info(`SRD ${SRD_SOURCE.srdVersion} imported (${SRD_SOURCE.sourceRef}).`);
  const converted = report.full + report.partial;
  const rate = ((100 * converted) / report.attacks).toFixed(1);
  console.info(
    `Monster attacks converted: ${converted}/${report.attacks} (${rate}%), ` +
      `including ${report.partial} with an extra effect to apply by hand.`,
  );
  for (const { monster, action, reason } of report.unconverted) {
    console.info(`  not converted: ${monster} / ${action} (${reason})`);
  }
} catch (error) {
  console.error("SRD import failed:", error);
  process.exitCode = 1;
} finally {
  await close();
}
