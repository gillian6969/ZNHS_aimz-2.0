export function normalizeStringArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];

    // JSON array string (e.g. ["Math","Science"])
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
      } catch {
        // fall through
      }
    }

    // Comma-separated string
    if (trimmed.includes(',')) {
      return trimmed
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }

    // Single subject string
    return [trimmed];
  }

  // MySQL JSON can sometimes arrive as object/other shape
  if (typeof value === 'object') {
    try {
      return Object.values(value).filter((v) => typeof v === 'string' && v.trim());
    } catch {
      return [];
    }
  }

  return [];
}

export function normalizeSubjects(subjects) {
  return normalizeStringArray(subjects);
}

