/**
 * Runs one or more .sql files against the Aurora database using the Data API.
 *
 * Usage:
 *   npx tsx database/run-sql.ts database/schema.sql database/seed.sql
 *
 * Uses the AWS credentials configured on your machine.
 */
import { readFileSync } from "node:fs";
import { database } from "../amplify/database";
import { createDb } from "../amplify/functions/fitness-api/db";

const db = createDb(database);

function splitStatements(sql: string): string[] {
  return sql
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);
}

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("Usage: npx tsx database/run-sql.ts <file.sql> [more.sql ...]");
  process.exit(1);
}

async function main() {
  for (const file of files) {
    const statements = splitStatements(readFileSync(file, "utf8"));
    console.log(`${file}: running ${statements.length} statement(s)`);
    for (const statement of statements) {
      const rows = await db.execute(statement);
      console.log(`  ok (${rows} row(s)) ${statement.split("\n")[0].slice(0, 70)}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
