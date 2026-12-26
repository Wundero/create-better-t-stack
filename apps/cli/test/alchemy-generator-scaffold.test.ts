import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";

import type { ProjectConfig } from "@better-t-stack/types";

import { generateAlchemyRun } from "../../../packages/template-generator/src/generators/alchemy/render";

const common = {
  projectDir: "/tmp/alchemy-scaffold",
  relativePath: "alchemy-scaffold",
  database: "postgres",
  backend: "hono",
  runtime: "bun",
  addons: [],
  examples: ["todo"],
  auth: "better-auth",
  payments: "none",
  emailRenderer: "none",
  emailDeploy: "none",
  i18n: "none",
  git: false,
  install: false,
  packageManager: "bun",
  api: "orpc",
} satisfies Partial<ProjectConfig>;

const SCAFFOLD_CONFIGS = {
  "cloudflare-self": {
    ...common,
    projectName: "alchemy-scaffold-cloudflare-self",
    webDeploy: "cloudflare",
    serverDeploy: "none",
    backend: "self",
    runtime: "none",
    orm: "prisma",
    dbSetup: "neon",
    frontend: ["next"],
  },
  "cloudflare-split": {
    ...common,
    projectName: "alchemy-scaffold-cloudflare-split",
    webDeploy: "cloudflare",
    serverDeploy: "cloudflare",
    runtime: "workers",
    orm: "prisma",
    dbSetup: "neon",
    frontend: ["next"],
  },
  "prisma-web": {
    ...common,
    projectName: "alchemy-scaffold-prisma-web",
    webDeploy: "prisma",
    serverDeploy: "none",
    backend: "self",
    runtime: "none",
    orm: "prisma",
    dbSetup: "neon",
    frontend: ["solid"],
  },
  "prisma-server": {
    ...common,
    projectName: "alchemy-scaffold-prisma-server",
    webDeploy: "none",
    serverDeploy: "prisma",
    orm: "prisma",
    dbSetup: "neon",
    frontend: ["none"],
    examples: ["none"],
  },
  "aws-lambda": {
    ...common,
    projectName: "alchemy-scaffold-aws-lambda",
    webDeploy: "none",
    serverDeploy: "aws",
    runtime: "lambda",
    orm: "drizzle",
    dbSetup: "none",
    frontend: ["none"],
    examples: ["none"],
  },
  "aws-fargate": {
    ...common,
    projectName: "alchemy-scaffold-aws-fargate",
    webDeploy: "none",
    serverDeploy: "aws",
    orm: "drizzle",
    dbSetup: "none",
    frontend: ["none"],
    examples: ["none"],
  },
} satisfies Record<string, ProjectConfig>;

const GOLDEN_HASHES = {
  "cloudflare-self": "918b466b617a6b980722b82b15a3dc2d0a5866b01f94461cae8621e9fbe45578",
  "cloudflare-self+axiom": "96cfa9eeb59eae33c2fa836e55dbdf11b25030888a8b1e34a2f7cb0818a27c0f",
  "cloudflare-split": "46d360a739874a76e357fd79fd1b43cb560d7af603ea6d53add865ef46ab3643",
  "cloudflare-split+axiom": "c533c6a9925c525bbe18d0af795f9445720bcdd6e1b4a52cb887b4c686ee4ea6",
  "prisma-web": "63fa721759a22589af8169594f5c39bab24fb11379609937276c1f76c756dfb5",
  "prisma-web+axiom": "058834eb8eb170d24f55369d8ca2f9bcb41cc45ddde0792ddf697052c1ebe07b",
  "prisma-server": "3406315503b354ca6157bccd86c613cb5c60b8557018e78b332e57ec840257e4",
  "prisma-server+axiom": "93a9512a75d4e55dd2a7795064e130d96090bdc259e561c56b6fc4ab201ffb67",
  "aws-lambda": "570299713662ec0236b3af8b52f0a80886c30ed48a8679bb34fedd0c60a34ac5",
  "aws-lambda+axiom": "5bd2c220af5bd5ab2b6f4f4e97417cbace4d951cb1d4f91d2ef8ff47ecc15a8c",
  "aws-fargate": "cc20b887b96059e7ee84d038175544d92d1e3b13bc0b3397ea28e856f80dacd0",
  "aws-fargate+axiom": "61cf018e44b00b3df10db324f69030052a886e60fd1a8fe589ae6537e5817317",
};

function renderHash(config: ProjectConfig): string {
  return createHash("sha256").update(generateAlchemyRun(config)).digest("hex");
}

describe("Alchemy generator scaffold", () => {
  it("keeps generated alchemy.run.ts byte-identical for the canonical matrix", () => {
    const rendered = new Map<string, string>();

    for (const [name, config] of Object.entries(SCAFFOLD_CONFIGS)) {
      for (const axiom of [false, true]) {
        const full: ProjectConfig = axiom
          ? { ...config, addons: [...config.addons, "axiom"] }
          : config;
        rendered.set(`${name}${axiom ? "+axiom" : ""}`, renderHash(full));
      }
    }

    expect(rendered).toEqual(new Map(Object.entries(GOLDEN_HASHES)));
  });
});
