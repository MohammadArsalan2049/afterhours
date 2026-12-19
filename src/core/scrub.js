export function scrubSecrets(text) {
  if (typeof text !== "string") return text;
  return text
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED]")
    .replace(/ghp_[0-9A-Za-z]{10,}/g, "[REDACTED]")
    .replace(/github_pat_[0-9A-Za-z_]{10,}/g, "[REDACTED]")
    .replace(/sk-[0-9A-Za-z_-]{10,}/g, "[REDACTED]")
    .replace(/(Bearer\s+)[0-9A-Za-z._~+\/-]{8,}/gi, "$1[REDACTED]")
    .replace(/(password|passwd|api[_-]?key|secret|token)(\s*[:=]\s*)[^\s"',}]+/gi, "$1$2[REDACTED]");
}

export function scrubValue(value) {
  if (typeof value === "string") {
    return scrubSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map(item => scrubValue(item));
  }
  if (value !== null && typeof value === "object") {
    const copy = {};
    for (const key of Object.keys(value)) {
      copy[key] = scrubValue(value[key]);
    }
    return copy;
  }
  return value;
}
