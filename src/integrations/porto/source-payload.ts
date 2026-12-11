export function sanitizePortoSourcePayload(value: unknown, depth = 0): unknown {
  if (depth > 12) return null;
  if (Array.isArray(value)) {
    return value
      .slice(0, 500)
      .map((entry) => sanitizePortoSourcePayload(entry, depth + 1));
  }
  if (typeof value === "string") {
    return value
      .replace(/https?:\/\/[^\s"'<>]+/gi, (match) => {
        try {
          const url = new URL(match);
          return url.origin + url.pathname;
        } catch {
          return "[URL REMOVIDA]";
        }
      })
      .replace(
        /\b[A-Za-z0-9_-]{25,}\.[A-Za-z0-9_-]{25,}\.[A-Za-z0-9_-]{15,}\b/g,
        "[TOKEN REMOVIDO]",
      );
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = Object.create(null);
    for (const [key, child] of Object.entries(value)) {
      if (
        /(?:auth(?:orization)?|bearer|access.?token|refresh.?token|sm.?session|ps.?session|jwt|api.?key|secret|password|passwd|cookie|credential)/i.test(
          key,
        )
      ) {
        continue;
      }
      result[key] = sanitizePortoSourcePayload(child, depth + 1);
    }
    return result;
  }
  return value;
}
