import { describe, expect, it } from "bun:test";

import { supportsPortlessMode } from "../../../packages/types/src/compatibility";
import {
  BetterTStackConfigSchema,
  CreateInputSchema,
  ProjectConfigSchema,
} from "../../../packages/types/src/schemas";
import type { ProjectConfig } from "../src/types";
import { validatePortlessCompatibility } from "../src/utils/compatibility-rules";
import {
  validateConfigForProgrammaticUse,
  validateFullConfig,
} from "../src/utils/config-validation";

const PROJECT_CONFIG = {
  projectName: "portless-app",
  projectDir: "/tmp/portless-app",
  relativePath: "../portless-app",
  database: "sqlite",
  orm: "drizzle",
  backend: "hono",
  runtime: "bun",
  frontend: ["next"],
  addons: ["none"],
  examples: ["none"],
  auth: "none",
  payments: "none",
  emailRenderer: "none",
  emailDeploy: "none",
  i18n: "none",
  git: true,
  packageManager: "bun",
  install: true,
  dbSetup: "none",
  api: "trpc",
  webDeploy: "none",
  serverDeploy: "none",
} as const;

type PortlessInput = Parameters<typeof supportsPortlessMode>[0];

const ALLOWED_STACK: PortlessInput = {
  frontend: ["next"],
  addons: [],
  backend: "hono",
  runtime: "bun",
  webDeploy: "none",
  serverDeploy: "none",
};

describe("portless option schemas", () => {
  it("accepts portless: true and portless omitted in CreateInputSchema", () => {
    const withPortless = CreateInputSchema.safeParse({ projectName: "app", portless: true });
    const withoutPortless = CreateInputSchema.safeParse({ projectName: "app" });

    expect(withPortless.success).toBe(true);
    expect(withPortless.success && withPortless.data.portless).toBe(true);
    expect(withoutPortless.success).toBe(true);
    expect(withoutPortless.success && withoutPortless.data.portless).toBeUndefined();
  });

  it("accepts portless: true and portless omitted in ProjectConfigSchema", () => {
    const withPortless = ProjectConfigSchema.safeParse({ ...PROJECT_CONFIG, portless: true });
    const withoutPortless = ProjectConfigSchema.safeParse(PROJECT_CONFIG);

    expect(withPortless.success).toBe(true);
    expect(withPortless.success && withPortless.data.portless).toBe(true);
    expect(withoutPortless.success).toBe(true);
    expect(withoutPortless.success && withoutPortless.data.portless).toBeUndefined();
  });

  it("accepts portless: true and portless omitted in BetterTStackConfigSchema", () => {
    const base = {
      ...PROJECT_CONFIG,
      version: "0.0.0",
      createdAt: new Date(0).toISOString(),
    };
    const withPortless = BetterTStackConfigSchema.safeParse({ ...base, portless: true });
    const withoutPortless = BetterTStackConfigSchema.safeParse(base);

    expect(withPortless.success).toBe(true);
    expect(withPortless.success && withPortless.data.portless).toBe(true);
    expect(withoutPortless.success).toBe(true);
    expect(withoutPortless.success && withoutPortless.data.portless).toBeUndefined();
  });
});

describe("supportsPortlessMode", () => {
  it("allows every supported selection", () => {
    const allowedCases: { name: string; input: PortlessInput }[] = [
      { name: "web stack", input: ALLOWED_STACK },
      { name: "native frontend", input: { ...ALLOWED_STACK, frontend: ["native-bare"] } },
      { name: "tauri addon", input: { ...ALLOWED_STACK, addons: ["tauri"] } },
      { name: "electrobun addon", input: { ...ALLOWED_STACK, addons: ["electrobun"] } },
      { name: "convex backend", input: { ...ALLOWED_STACK, backend: "convex" } },
      { name: "workers runtime", input: { ...ALLOWED_STACK, runtime: "workers" } },
      { name: "docker webDeploy", input: { ...ALLOWED_STACK, webDeploy: "docker" } },
      { name: "docker serverDeploy", input: { ...ALLOWED_STACK, serverDeploy: "docker" } },
    ];

    for (const { name, input } of allowedCases) {
      expect(supportsPortlessMode(input), name).toBe(true);
    }
  });
});

const PORTLESS_RULE_CONFIG = {
  frontend: ["next"],
  addons: [],
  backend: "hono",
  runtime: "bun",
  webDeploy: "none",
  serverDeploy: "none",
  portless: true,
} satisfies Partial<ProjectConfig>;

const PORTLESS_FULL_CONFIG = {
  ...PORTLESS_RULE_CONFIG,
  projectName: "portless-app",
  projectDir: "/tmp/portless-app",
  relativePath: "../portless-app",
  database: "sqlite",
  orm: "drizzle",
  examples: ["none"],
  auth: "none",
  payments: "none",
  dbSetup: "none",
  api: "trpc",
} satisfies Partial<ProjectConfig>;

const PORTLESS_ALLOWED_CASES: {
  name: string;
  rule: Partial<ProjectConfig>;
  full: Partial<ProjectConfig>;
}[] = [
  {
    name: "native frontend",
    rule: { frontend: ["native-bare"] },
    full: { frontend: ["native-bare"] },
  },
  {
    name: "tauri addon",
    rule: { addons: ["tauri"] },
    full: { addons: ["tauri"] },
  },
  {
    name: "electrobun addon",
    rule: { addons: ["electrobun"] },
    full: { addons: ["electrobun"] },
  },
  {
    name: "convex backend",
    rule: { backend: "convex" },
    full: {
      backend: "convex",
      runtime: "none",
      database: "none",
      orm: "none",
      api: "none",
      webDeploy: "none",
      serverDeploy: "none",
      dbSetup: "none",
    },
  },
  {
    name: "workers runtime",
    rule: { runtime: "workers", serverDeploy: "cloudflare" },
    full: { runtime: "workers", serverDeploy: "cloudflare" },
  },
  {
    name: "docker web deploy",
    rule: { webDeploy: "docker" },
    full: { webDeploy: "docker" },
  },
  {
    name: "docker server deploy",
    rule: { serverDeploy: "docker" },
    full: { serverDeploy: "docker" },
  },
];

describe("validatePortlessCompatibility", () => {
  it("allows every supported configuration", () => {
    expect(validatePortlessCompatibility(PORTLESS_RULE_CONFIG).isOk()).toBe(true);

    for (const { name, rule } of PORTLESS_ALLOWED_CASES) {
      expect(validatePortlessCompatibility({ ...PORTLESS_RULE_CONFIG, ...rule }).isOk(), name).toBe(
        true,
      );
    }
  });
});

describe("portless validation wiring", () => {
  it("accepts every portless configuration in validateFullConfig", () => {
    expect(validateFullConfig(PORTLESS_FULL_CONFIG, new Set(["portless"]), {}).isOk()).toBe(true);

    for (const { name, full } of PORTLESS_ALLOWED_CASES) {
      const result = validateFullConfig(
        { ...PORTLESS_FULL_CONFIG, ...full },
        new Set(["portless"]),
        {},
      );

      expect(result.isOk(), name).toBe(true);
    }
  });

  it("accepts every portless configuration in validateConfigForProgrammaticUse", () => {
    expect(validateConfigForProgrammaticUse(PORTLESS_FULL_CONFIG).isOk()).toBe(true);

    for (const { name, full } of PORTLESS_ALLOWED_CASES) {
      const result = validateConfigForProgrammaticUse({ ...PORTLESS_FULL_CONFIG, ...full });

      expect(result.isOk(), name).toBe(true);
    }
  });
});
