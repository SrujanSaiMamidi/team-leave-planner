import postgres from "postgres";
import { SCHEMA } from "./db/schema";
import { seedIfEmpty } from "./seed";

// Load local env files when running outside Playwright (existing process.env wins).
try {
  process.loadEnvFile(".env");
} catch {
  // Optional in production environments where env vars are already injected.
}
try {
  process.loadEnvFile(".env.local");
} catch {
  // Optional when env vars are supplied by the host or test runner.
}

function resolveDatabaseUrl(): string {
  if (process.env.USE_TEST_DATABASE === "1") {
    const testUrl = process.env.TEST_DATABASE_URL?.trim();
    const prodUrl = process.env.DATABASE_URL?.trim();
    if (!testUrl) {
      throw new Error("TEST_DATABASE_URL is not set. Add it in .env.local.");
    }
    if (prodUrl && testUrl === prodUrl) {
      throw new Error("TEST_DATABASE_URL must be different from DATABASE_URL.");
    }
    return testUrl;
  }

  const boltUrl = process.env.BOLT_DATABASE_URL?.trim();
  const useBoltUrl = Boolean(boltUrl && /^postgres(ql)?:\/\//.test(boltUrl));
  const url = (useBoltUrl ? boltUrl : undefined) ?? process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not set. Add it in .env.local.");
  }
  return url;
}

const url = resolveDatabaseUrl();

export const sql = postgres(url, { ssl: "require", max: 5 });

await sql.unsafe(SCHEMA);
await seedIfEmpty(sql);
