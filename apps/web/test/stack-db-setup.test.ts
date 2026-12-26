import { describe, expect, test } from "bun:test";

import { DEFAULT_STACK, type StackState } from "../src/lib/constant";
import { applyStackUpdate } from "../src/lib/stack-compatibility";
import { getDisabledReason } from "../src/lib/stack-validation";

const neonPostgresStack: StackState = {
  ...DEFAULT_STACK,
  database: "postgres",
  orm: "drizzle",
  dbSetup: "neon",
};

describe("builder database setup switching", () => {
  test("selecting SQLite clears an incompatible db setup", () => {
    expect(getDisabledReason(neonPostgresStack, "database", "sqlite")).toBeNull();

    const result = applyStackUpdate(neonPostgresStack, { database: "sqlite" });

    expect(result.stack.database).toBe("sqlite");
    expect(result.stack.orm).toBe("drizzle");
    expect(result.stack.dbSetup).toBe("none");
  });

  test("selecting Cloudflare D1 switches an incompatible database to SQLite", () => {
    expect(getDisabledReason(neonPostgresStack, "dbSetup", "d1")).toBeNull();

    const result = applyStackUpdate(neonPostgresStack, { dbSetup: "d1" });

    expect(result.stack.database).toBe("sqlite");
    expect(result.stack.orm).toBe("drizzle");
    expect(result.stack.dbSetup).toBe("d1");
    expect(result.stack.runtime).toBe("workers");
  });

  test("selecting D1 with no database selects SQLite and Drizzle", () => {
    const noDatabaseStack: StackState = {
      ...DEFAULT_STACK,
      database: "none",
      orm: "none",
      dbSetup: "none",
    };

    expect(getDisabledReason(noDatabaseStack, "dbSetup", "d1")).toBeNull();

    const result = applyStackUpdate(noDatabaseStack, { dbSetup: "d1" });

    expect(result.stack.database).toBe("sqlite");
    expect(result.stack.orm).toBe("drizzle");
    expect(result.stack.dbSetup).toBe("d1");
  });
});
