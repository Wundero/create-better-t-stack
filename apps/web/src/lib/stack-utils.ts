import { DEFAULT_STACK, isStackDefault, type StackState, TECH_OPTIONS } from "@/lib/constant";
import { DEFAULT_SHADCN_BASE, DEFAULT_SHADCN_PRESET, getShadcnConfig } from "@/lib/shadcn-config";
import { SITE_URL } from "@/lib/site";
import { flattenI18nOptions } from "@/lib/stack-i18n";

import { getStackBackend, getStackFrontends, isSelfHostedFullstackBackend } from "./stack-model";
import { serializeStackParams } from "./stack-parsers";

const CATEGORY_ORDER: Array<keyof typeof TECH_OPTIONS> = [
  "webFrontend",
  "nativeFrontend",
  "backend",
  "runtime",
  "api",
  "database",
  "orm",
  "dbSetup",
  "webDeploy",
  "serverDeploy",
  "auth",
  "payments",
  "packageManager",
  "addons",
  "i18n",
  "examples",
  "git",
  "install",
];

const desktopAddonNames = {
  tauri: "Tauri",
  electrobun: "Electrobun",
} as const;

const staticDesktopFrontendNames = {
  "tanstack-start": "TanStack Start",
  next: "Next.js",
  nuxt: "Nuxt",
  svelte: "SvelteKit",
  astro: "Astro",
} as const;

export function formatProjectName(name: string | null | undefined) {
  return (name || "my-better-t-app").replace(/\s+/g, "-");
}

function quoteShellArgument(value: string) {
  if (/^[a-zA-Z0-9_./-]+$/.test(value)) {
    return value;
  }

  return `'${value.replaceAll("'", `'\\''`)}'`;
}

export type SelectedTech = {
  category: keyof typeof TECH_OPTIONS;
  id: string;
  name: string;
  icon: string;
  className?: string;
  experimental?: boolean;
};

export const stackCategoryLabels = {
  addons: "Addon",
  api: "API",
  auth: "Authentication",
  backend: "Backend",
  database: "Database",
  dbSetup: "Database setup",
  examples: "Example",
  git: "Git",
  install: "Dependency installation",
  nativeFrontend: "Native frontend",
  orm: "ORM",
  packageManager: "Package manager",
  payments: "Payments",
  runtime: "Runtime",
  serverDeploy: "Server deployment",
  webDeploy: "Web deployment",
  webFrontend: "Web frontend",
  i18n: "Internationalization",
} satisfies Record<SelectedTech["category"], string>;

export function getSelectedTechs(stack: StackState): SelectedTech[] {
  const selected: SelectedTech[] = [];
  for (const category of CATEGORY_ORDER) {
    const options = TECH_OPTIONS[category];
    const value = stack[category];
    if (!options || value === undefined) continue;

    const ids = Array.isArray(value) ? value : [value];
    for (const id of ids) {
      if (
        id === "none" ||
        id === "false" ||
        (["git", "install", "auth"].includes(category) && id === "true")
      ) {
        continue;
      }
      const tech = options.find((opt) => opt.id === id);
      if (tech) {
        selected.push({
          category,
          id: tech.id,
          name: tech.name,
          icon: tech.icon,
          className: tech.className,
          experimental: tech.experimental,
        });
      }
    }
  }
  return selected;
}

export function generateStackSummary(stack: StackState) {
  const selectedTechs = getSelectedTechs(stack).map((tech) => tech.name);
  return selectedTechs.length > 0 ? selectedTechs.join(" • ") : "Custom stack";
}

export function getDesktopBuildNote(stack: Pick<StackState, "addons" | "backend" | "webFrontend">) {
  const selectedDesktopAddons = stack.addons.filter(
    (addon): addon is keyof typeof desktopAddonNames => addon in desktopAddonNames,
  );

  if (selectedDesktopAddons.length === 0) {
    return null;
  }

  const staticFrontend = stack.webFrontend.find(
    (frontend): frontend is keyof typeof staticDesktopFrontendNames =>
      frontend in staticDesktopFrontendNames,
  );

  if (!staticFrontend) {
    return null;
  }

  const addonLabel =
    selectedDesktopAddons.length === 2
      ? "Tauri and Electrobun desktop builds"
      : `${desktopAddonNames[selectedDesktopAddons[0]]} desktop builds`;

  if (isSelfHostedFullstackBackend(stack.backend)) {
    return `${addonLabel} package static web assets and require a separate backend or no backend. Fullstack self backends emit server routes inside the web app, so they cannot be bundled for desktop packaging.`;
  }

  return `${addonLabel} package static web assets. ${staticDesktopFrontendNames[staticFrontend]} needs a static/export build configuration before desktop packaging will work.`;
}

export function generateStackCommand(stack: StackState) {
  const packageManagerCommands = {
    npm: "npx create-better-t-stack@latest",
    pnpm: "pnpm create better-t-stack@latest",
    default: "bun create better-t-stack@latest",
  };

  const base =
    packageManagerCommands[stack.packageManager as keyof typeof packageManagerCommands] ||
    packageManagerCommands.default;
  const projectName = quoteShellArgument(stack.projectName || "my-better-t-app");

  const isStackDefaultExceptProjectName = Object.entries(DEFAULT_STACK).every(
    ([key]) =>
      key === "projectName" ||
      isStackDefault(stack, key as keyof StackState, stack[key as keyof StackState]),
  );

  if (isStackDefaultExceptProjectName) {
    return `${base} ${projectName} --yes`;
  }

  const flags = [
    `--frontend ${getStackFrontends(stack).join(" ")}`,
    `--backend ${getStackBackend(stack.backend)}`,
    `--runtime ${stack.runtime}`,
    `--api ${stack.api}`,
    `--auth ${stack.auth}`,
    `--payments ${stack.payments}`,
    `--database ${stack.database}`,
    `--orm ${stack.orm}`,
    `--db-setup ${stack.dbSetup}`,
    `--package-manager ${stack.packageManager}`,
    stack.git === "false" ? "--no-git" : "--git",
    `--web-deploy ${stack.webDeploy}`,
    `--server-deploy ${stack.serverDeploy}`,
    stack.install === "false" ? "--no-install" : "--install",
    `--addons ${
      stack.addons.length > 0
        ? stack.addons
            .filter(
              (addon) =>
                addon !== "none" && TECH_OPTIONS.addons.some((option) => option.id === addon),
            )
            .join(" ") || "none"
        : "none"
    }`,
    `--examples ${stack.examples.join(" ") || "none"}`,
  ];

  if (stack.i18n !== "none") {
    flags.push(`--i18n ${stack.i18n}`);
    const options = stack.i18nOptions;
    if (options) {
      flags.push(`--i18n-locales ${options.locales.join(",")}`);
      if (options.sourceLocale !== options.locales[0]) {
        flags.push(`--i18n-source-locale ${options.sourceLocale}`);
      }
      const strategy = options.routing?.strategy ?? "cookie";
      flags.push(`--i18n-routing ${strategy}`);
      if (strategy === "domain" && options.routing?.domains) {
        for (const [locale, host] of Object.entries(options.routing.domains)) {
          flags.push(`--i18n-domain ${locale}=${host}`);
        }
      }
      if (options.translateSkill === false) {
        flags.push("--no-i18n-skill");
      }
    }
  }

  const shadcn = getShadcnConfig(stack);
  if (shadcn) {
    flags.push(`--shadcn-preset ${shadcn.preset ?? DEFAULT_SHADCN_PRESET}`);
    if (shadcn.base && shadcn.base !== DEFAULT_SHADCN_BASE) {
      flags.push(`--shadcn-base ${shadcn.base}`);
    }
    if (shadcn.rtl) {
      flags.push("--shadcn-rtl");
    }
    if (shadcn.pointer) {
      flags.push("--shadcn-pointer");
    }
  }

  if (stack.yolo === "true") {
    flags.push("--yolo");
  }

  return `${base} ${projectName} ${flags.join(" ")}`;
}

export function formatStackCommandForDisplay(command: string) {
  return command.replaceAll(" --", ` ${"\\"}\n  --`);
}

function stackToUrlState(stack: StackState) {
  const { i18nOptions, ...stem } = stack;
  return stack.i18n === "none" ? stem : { ...stem, ...flattenI18nOptions(i18nOptions) };
}

function serializeStackUrl(origin: string, stack: StackState) {
  return serializeStackParams(
    origin,
    stackToUrlState(stack) as Parameters<typeof serializeStackParams>[1],
  );
}

export function generateStackUrlFromState(stack: StackState, baseUrl = SITE_URL) {
  return serializeStackUrl(baseUrl + "/new", stack);
}

export function generateStackSharingUrl(stack: StackState, baseUrl = SITE_URL) {
  return serializeStackUrl(baseUrl + "/stack", stack);
}

export function generateStackOgImageUrl(stack: StackState, baseUrl = "") {
  return serializeStackUrl(baseUrl + "/og/stack", stack);
}

export { CATEGORY_ORDER };
