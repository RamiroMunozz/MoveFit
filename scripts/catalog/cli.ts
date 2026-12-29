// Local catalog commands. Run with tsx.

import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { assertReachable, loadLocalEnv } from "./env";
import { connect, seedCatalog } from "./store";

async function seed(): Promise<void> {
  const env = loadLocalEnv();
  await assertReachable(env);
  const sql = connect(env.databaseUrl);
  try {
    await seedCatalog(sql, sampleCatalog);
  } finally {
    await sql.end();
  }
  console.log("The fictional catalog was loaded.");
}

async function main(args: readonly string[]): Promise<void> {
  if (args.length !== 1 || args[0] !== "seed") {
    throw new Error("Usage: cli.ts seed");
  }
  await seed();
}

main(process.argv.slice(2)).catch((error: unknown) => {
  // Only the message: an underlying client error can repeat a configured value.
  console.error((error as Error).message);
  process.exitCode = 1;
});
