import { createLoader } from "nuqs/server";

import { sanitizeStackState } from "./sanitize-stack-addons";
import { resolveStackCompatibility } from "./stack-compatibility";
import { composeI18nOptions } from "./stack-i18n";
import { stackParsers } from "./stack-parsers";
import { stackUrlKeys } from "./stack-url-keys";
import { formatProjectName } from "./stack-utils";

const rawLoadStackParams = createLoader(stackParsers, { urlKeys: stackUrlKeys });

export async function loadStackParams(searchParams: Parameters<typeof rawLoadStackParams>[0]) {
  const raw = await rawLoadStackParams(searchParams);
  const { locales, sourceLocale, routing, domains, ...stackFields } = raw;
  const stackState = {
    ...stackFields,
    i18nOptions: composeI18nOptions({
      i18n: stackFields.i18n,
      locales,
      sourceLocale,
      routing,
      domains,
    }),
  };
  const { stack } = resolveStackCompatibility(sanitizeStackState(stackState));
  return { ...stack, projectName: formatProjectName(stack.projectName) };
}

export type LoadedStackState = Awaited<ReturnType<typeof loadStackParams>>;

export { serializeStackParams } from "./stack-parsers";
