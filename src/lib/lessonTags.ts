export function normalizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .filter((tag): tag is string => typeof tag === "string")
        .map((tag) => tag.trim().toLowerCase().slice(0, 24))
        .filter(Boolean),
    ),
  ].slice(0, 8);
}

export function parseLessonTags(value: string | undefined): Record<string, string[]> {
  try {
    const parsed: unknown = JSON.parse(value ?? "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).map(([path, tags]) => [path, normalizeTags(tags)]),
    );
  } catch {
    return {};
  }
}

export function tagTone(tag: string): number {
  return Array.from(tag).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) % 5;
}
