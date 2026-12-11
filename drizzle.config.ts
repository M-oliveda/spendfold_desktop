import { defineConfig } from "drizzle-kit";

// `npx drizzle-kit generate` writes SQL migrations to drizzle/ from the
// schema; no database connection is needed (MASTERPLAN 4.3). Migrations are
// committed and never edited once released (forward-only).
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/main/db/schema.ts",
  out: "./drizzle",
});
