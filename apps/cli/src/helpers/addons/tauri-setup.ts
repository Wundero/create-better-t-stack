import path from "node:path";

import { Result } from "better-result";
import { execa } from "execa";
import fs from "fs-extra";

import { desktopWebFrontends, type ProjectConfig } from "../../types";
import { AddonSetupError } from "../../utils/errors";
import { shouldSkipExternalCommands } from "../../utils/external-commands";
import { getPackageRunnerPrefix } from "../../utils/package-runner";
import { createSpinner } from "../../utils/terminal-output";

function getWebFrontend(frontend: Pick<ProjectConfig, "frontend">["frontend"]) {
  return frontend.find((value) => (desktopWebFrontends as readonly string[]).includes(value));
}

function sanitizePortlessName(projectName: string): string {
  const sanitized = projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return sanitized.length > 0 ? sanitized : "app";
}

type TauriInitConfig = Pick<ProjectConfig, "packageManager" | "frontend" | "projectDir"> &
  Partial<Pick<ProjectConfig, "projectName" | "portless">>;

function getTauriDevUrl(
  config: Pick<ProjectConfig, "frontend"> &
    Partial<Pick<ProjectConfig, "projectName" | "portless">>,
) {
  if (config.portless && config.projectName) {
    return `https://${sanitizePortlessName(config.projectName)}.localhost`;
  }

  const webFrontend = getWebFrontend(config.frontend);

  switch (webFrontend) {
    case "react-router":
    case "svelte":
      return "http://localhost:5173";
    case "astro":
      return "http://localhost:4321";
    default:
      return "http://localhost:3001";
  }
}

function getTauriFrontendDist(frontend: Pick<ProjectConfig, "frontend">["frontend"]) {
  const webFrontend = getWebFrontend(frontend);

  switch (webFrontend) {
    case "react-router":
      return "../build/client";
    case "tanstack-start":
      return "../dist/client";
    case "next":
      return "../out";
    case "nuxt":
      return "../.output/public";
    case "svelte":
      return "../build";
    default:
      return "../dist";
  }
}

function getTauriBeforeBuildCommand(
  packageManager: Pick<ProjectConfig, "packageManager">["packageManager"],
  frontend: Pick<ProjectConfig, "frontend">["frontend"],
) {
  return frontend.includes("nuxt")
    ? `${packageManager} run generate`
    : `${packageManager} run build`;
}

export function buildTauriInitArgs(config: TauriInitConfig) {
  const { packageManager, frontend, projectDir } = config;

  return [
    ...getPackageRunnerPrefix(packageManager),
    "@tauri-apps/cli@latest",
    "init",
    "--ci",
    "--app-name",
    path.basename(projectDir),
    "--window-title",
    path.basename(projectDir),
    "--frontend-dist",
    getTauriFrontendDist(frontend),
    "--dev-url",
    getTauriDevUrl(config),
    "--before-dev-command",
    `${packageManager} run dev`,
    "--before-build-command",
    getTauriBeforeBuildCommand(packageManager, frontend),
  ];
}

export async function setupTauri(config: ProjectConfig): Promise<Result<void, AddonSetupError>> {
  if (shouldSkipExternalCommands()) {
    return Result.ok(undefined);
  }

  const { packageManager, frontend, projectDir, projectName, portless } = config;
  const s = createSpinner();
  const clientPackageDir = path.join(projectDir, "apps/web");

  if (!(await fs.pathExists(clientPackageDir))) {
    return Result.ok(undefined);
  }

  s.start("Setting up Tauri desktop app support...");

  const [command, ...args] = buildTauriInitArgs({
    packageManager,
    frontend,
    projectDir,
    projectName,
    portless,
  });

  const result = await Result.tryPromise({
    try: async () => {
      await execa(command, args, {
        cwd: clientPackageDir,
        env: { CI: "true" },
      });
    },
    catch: (e) =>
      new AddonSetupError({
        addon: "tauri",
        message: `Failed to set up Tauri: ${e instanceof Error ? e.message : String(e)}`,
        cause: e,
      }),
  });

  if (result.isErr()) {
    s.stop("Failed to set up Tauri");
    return result;
  }

  s.stop("Tauri desktop app support configured successfully!");
  return Result.ok(undefined);
}
