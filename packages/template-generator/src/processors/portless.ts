import type { ProjectConfig } from "@better-t-stack/types";

import type { VirtualFileSystem } from "../core/virtual-fs";
import { addPackageDependency } from "../utils/add-deps";
import { getPortlessNames } from "../utils/portless";

export { getPortlessNames } from "../utils/portless";

const WEB_APP_DIR = "apps/web";
const SERVER_APP_DIR = "apps/server";
const NATIVE_APP_DIR = "apps/native";
const INFRA_APP_DIR = "packages/infra";
const DEV_ENV_FILE = ".env.development";

const WEB_FRONTENDS = [
  "tanstack-router",
  "react-router",
  "tanstack-start",
  "next",
  "nuxt",
  "solid",
  "svelte",
  "astro",
];

const NATIVE_FRONTENDS = ["native-bare", "native-uniwind", "native-unistyles"];

type PortlessContext = {
  webName: string;
  serverName: string;
  nativeName: string;
  hasWebApp: boolean;
  hasWebFrontend: boolean;
  hasNativeApp: boolean;
  hasNativeFrontend: boolean;
};

function hasWebFrontend(frontend: ProjectConfig["frontend"]): boolean {
  return frontend.some((value) => WEB_FRONTENDS.some((candidate) => candidate === value));
}

function hasNativeFrontend(frontend: ProjectConfig["frontend"]): boolean {
  return frontend.some((value) => NATIVE_FRONTENDS.some((candidate) => candidate === value));
}

function getClientServerEnvVar(frontend: ProjectConfig["frontend"]): string {
  if (frontend.includes("next")) return "NEXT_PUBLIC_SERVER_URL";
  if (frontend.includes("nuxt")) return "NUXT_PUBLIC_SERVER_URL";
  if (frontend.includes("svelte") || frontend.includes("astro")) return "PUBLIC_SERVER_URL";
  return "VITE_SERVER_URL";
}

function writeEnvFile(
  vfs: VirtualFileSystem,
  envPath: string,
  entries: readonly [string, string][],
): boolean {
  if (entries.length === 0) return false;
  const content = entries.map(([key, value]) => `${key}=${value}`).join("\n");
  vfs.writeFile(envPath, `${content}\n`);
  return true;
}

function hasDevScript(vfs: VirtualFileSystem, packagePath: string): boolean {
  const pkgJson = vfs.readJson<{ scripts?: Record<string, string> }>(packagePath);
  return Boolean(pkgJson?.scripts?.dev);
}

function wrapDevScript(vfs: VirtualFileSystem, packagePath: string, name: string): boolean {
  const pkgJson = vfs.readJson<{ scripts?: Record<string, string> }>(packagePath);
  const devScript = pkgJson?.scripts?.dev;
  if (!pkgJson?.scripts || !devScript || devScript.startsWith("portless ")) return false;

  pkgJson.scripts.dev = `portless ${name} ${devScript}`;
  vfs.writeJson(packagePath, pkgJson);
  return true;
}

/**
 * Worker deployments run the server through Alchemy's dev stack, so the server
 * proxy target is the infra workspace rather than an apps/server dev script.
 */
function getServerDevTarget(
  vfs: VirtualFileSystem,
  config: ProjectConfig,
): { dir: string; packagePath: string } | null {
  if (config.backend === "self" || config.backend === "none" || config.backend === "convex") {
    return null;
  }

  const infraPath = `${INFRA_APP_DIR}/package.json`;
  if (
    config.serverDeploy === "cloudflare" &&
    vfs.fileExists(infraPath) &&
    hasDevScript(vfs, infraPath)
  ) {
    return { dir: INFRA_APP_DIR, packagePath: infraPath };
  }

  const serverPath = `${SERVER_APP_DIR}/package.json`;
  if (vfs.fileExists(serverPath) && hasDevScript(vfs, serverPath)) {
    return { dir: SERVER_APP_DIR, packagePath: serverPath };
  }
  return null;
}

function writeWebDevEnv(
  vfs: VirtualFileSystem,
  config: ProjectConfig,
  context: PortlessContext,
): boolean {
  if (!context.hasWebApp || !context.hasWebFrontend) return false;

  const webOrigin = `https://${context.webName}.localhost`;
  const entries: [string, string][] = [];

  if (config.backend === "self") {
    // Mirror the base .env declarations (env-vars.ts): CORS_ORIGIN only exists
    // for self+clerk, BETTER_AUTH_URL only for better-auth. Writing an override
    // for an undeclared var would trip the generated varlock schema.
    if (config.auth === "clerk") entries.push(["CORS_ORIGIN", webOrigin]);
    if (config.auth === "better-auth") entries.push(["BETTER_AUTH_URL", webOrigin]);
  } else if (config.backend !== "none" && config.backend !== "convex") {
    entries.push([
      getClientServerEnvVar(config.frontend),
      `https://${context.serverName}.localhost`,
    ]);
  }

  return writeEnvFile(vfs, `${WEB_APP_DIR}/${DEV_ENV_FILE}`, entries);
}

function writeServerDevEnv(
  vfs: VirtualFileSystem,
  config: ProjectConfig,
  context: PortlessContext,
): boolean {
  if (
    config.backend === "self" ||
    config.backend === "none" ||
    config.backend === "convex" ||
    !vfs.fileExists(`${SERVER_APP_DIR}/package.json`)
  ) {
    return false;
  }

  const clientOrigin = context.hasWebApp
    ? `https://${context.webName}.localhost`
    : context.hasNativeApp
      ? `https://${context.nativeName}.localhost`
      : `https://${context.webName}.localhost`;
  const apiOrigin = `https://${context.serverName}.localhost`;
  const entries: [string, string][] = [["CORS_ORIGIN", clientOrigin]];

  if (config.auth === "better-auth") {
    entries.push(["BETTER_AUTH_URL", apiOrigin]);
  }

  if (config.payments === "polar") {
    entries.push([
      "POLAR_SUCCESS_URL",
      context.hasNativeApp && !context.hasWebApp
        ? `${apiOrigin}/polar/success`
        : `${clientOrigin}/success?checkout_id={CHECKOUT_ID}`,
    ]);
  }

  return writeEnvFile(vfs, `${SERVER_APP_DIR}/${DEV_ENV_FILE}`, entries);
}

function writeNativeDevEnv(
  vfs: VirtualFileSystem,
  config: ProjectConfig,
  context: PortlessContext,
): boolean {
  if (!context.hasNativeApp || !context.hasNativeFrontend) return false;

  const entries: [string, string][] = [];
  if (config.backend === "self") {
    entries.push(["EXPO_PUBLIC_SERVER_URL", `https://${context.webName}.localhost`]);
  } else if (config.backend !== "none" && config.backend !== "convex") {
    entries.push(["EXPO_PUBLIC_SERVER_URL", `https://${context.serverName}.localhost`]);
  }

  return writeEnvFile(vfs, `${NATIVE_APP_DIR}/${DEV_ENV_FILE}`, entries);
}

function appendGitignoreEntry(vfs: VirtualFileSystem, entry: string): void {
  const content = vfs.readFile(".gitignore");
  if (content === undefined) return;
  if (content.split("\n").some((line) => line.trim() === entry)) return;

  const base = content.endsWith("\n") ? content : `${content}\n`;
  vfs.writeFile(".gitignore", `${base}${entry}\n`);
}

export function processPortlessMode(vfs: VirtualFileSystem, config: ProjectConfig): void {
  if (config.portless !== true) return;

  const {
    web: webName,
    server: serverName,
    native: nativeName,
  } = getPortlessNames(config.projectName);
  const context: PortlessContext = {
    webName,
    serverName,
    nativeName,
    hasWebApp: vfs.directoryExists(WEB_APP_DIR),
    hasWebFrontend: hasWebFrontend(config.frontend),
    hasNativeApp: vfs.directoryExists(NATIVE_APP_DIR),
    hasNativeFrontend: hasNativeFrontend(config.frontend),
  };

  const apps: Record<string, { name: string }> = {};
  if (context.hasWebApp && wrapDevScript(vfs, `${WEB_APP_DIR}/package.json`, webName)) {
    apps[WEB_APP_DIR] = { name: webName };
  }

  const serverTarget = getServerDevTarget(vfs, config);
  if (serverTarget && wrapDevScript(vfs, serverTarget.packagePath, serverName)) {
    apps[serverTarget.dir] = { name: serverName };
  }

  if (context.hasNativeApp && wrapDevScript(vfs, `${NATIVE_APP_DIR}/package.json`, nativeName)) {
    apps[NATIVE_APP_DIR] = { name: nativeName };
  }

  if (Object.keys(apps).length === 0) return;

  vfs.writeJson("portless.json", { apps });
  addPackageDependency({
    vfs,
    packagePath: "package.json",
    devDependencies: ["portless"],
  });

  const wroteDevEnv = [
    writeWebDevEnv(vfs, config, context),
    writeServerDevEnv(vfs, config, context),
    writeNativeDevEnv(vfs, config, context),
  ].some(Boolean);
  if (wroteDevEnv) appendGitignoreEntry(vfs, DEV_ENV_FILE);
}
