export const DEFAULT_WHITELIST = [
  "S1481", "S1854", "S2486", "S117", "S1871", "S3699", "S8786", "S4036", "S2068",
  "S5852", "S5443", "S4790", "S2245", "S1523"
];

export function checkDiff({ files = [], rule, maxFiles = 3, maxLines = 60, whitelist = DEFAULT_WHITELIST } = {}) {
  const reasons = [];

  if (files.length > maxFiles) {
    reasons.push(`Too many files changed: ${files.length} > ${maxFiles}`);
  }

  let totalAddedRemoved = 0;

  for (const f of files) {
    const path = f.path ?? "";
    const added = f.added ?? 0;
    const removed = f.removed ?? 0;
    const content = f.content ?? "";

    totalAddedRemoved += added + removed;

    if (/NOSONAR/i.test(content)) {
      reasons.push(`Forbidden NOSONAR comment found in ${path}`);
    }

    if (
      path === "sonar-project.properties" ||
      path.startsWith(".github/") ||
      path.includes("gate/") ||
      path.includes("sonar")
    ) {
      reasons.push(`Modified forbidden config or gate file: ${path}`);
    }

    if (path.startsWith("tests/") || path.endsWith(".test.js") || path.endsWith(".test.ts")) {
      // Check for deleted or skipped tests
      if (removed > added && added === 0) {
        reasons.push(`Deleted test file or test code: ${path}`);
      }
      if (/\.skip\s*\(|\bxit\b|\bxtest\b/i.test(content)) {
        reasons.push(`Skipped test detected in ${path}`);
      }
      reasons.push(`Changed test expectations under tests/: ${path}`);
    }
  }

  if (totalAddedRemoved > maxLines) {
    reasons.push(`Total added + removed lines exceed max: ${totalAddedRemoved} > ${maxLines}`);
  }

  if (whitelist && rule) {
    // rule might be "javascript:S1481" or "S1481"
    const cleanRule = rule.split(":").pop();
    if (!whitelist.includes(cleanRule)) {
      reasons.push(`Rule ${rule} (cleaned: ${cleanRule}) not in whitelist`);
    }
  }

  return {
    ok: reasons.length === 0,
    reasons
  };
}
