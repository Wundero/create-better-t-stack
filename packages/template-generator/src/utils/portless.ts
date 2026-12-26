export function sanitizePortlessName(projectName: string): string {
  const sanitized = projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return sanitized.length > 0 ? sanitized : "app";
}

export function getPortlessNames(projectName: string) {
  const slug = sanitizePortlessName(projectName);
  return { web: slug, server: `api.${slug}`, native: `native.${slug}` };
}
