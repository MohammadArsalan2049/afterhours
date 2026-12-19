import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export const SEVERITY_RANK = { BLOCKER: 0, CRITICAL: 1, MAJOR: 2, MINOR: 3, INFO: 4 };

export const RULE_PRIORITY = { S2245: 0, S4036: 1, S5443: 2, S1523: 3, S5852: 5, S4790: 6 };

export function rulePriority(rule) {
  if (!rule) return 4;
  const suffix = rule.includes(":") ? rule.split(":").pop() : rule;
  return Object.prototype.hasOwnProperty.call(RULE_PRIORITY, suffix) ? RULE_PRIORITY[suffix] : 4;
}

export function rankQueue(items) {
  return [...items].sort((a, b) =>
    (rulePriority(a.rule) - rulePriority(b.rule)) ||
    (SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]) ||
    ((a.effortMinutes ?? 30) - (b.effortMinutes ?? 30)) ||
    a.issueKey.localeCompare(b.issueKey));
}
const RULES = [
  { rule: "javascript:S1481", severity: "MINOR", effortMinutes: 5,
    re: /^([ \t]*const\s+(\w+)\s*=)/gm, msg: m => `Remove unused import '${m[2]}'` },
  { rule: "javascript:S1481", severity: "MINOR", effortMinutes: 5,
    re: /^([ \t]*import\s+(\w+)\s+from)/gm, msg: m => `Remove unused import '${m[2]}'`, checkUnused: true },
  { rule: "javascript:S1854", severity: "MAJOR", effortMinutes: 5,
    re: /^([ \t]*(?:const|let)\s+(unused\w*)\s*=)/gm, msg: m => `Remove unused variable '${m[2]}'` },
  { rule: "javascript:S2486", severity: "MAJOR", effortMinutes: 10,
    re: /catch\s*\([^)]*\)\s*\{\s*\}/g, msg: () => "Handle or rethrow the caught exception (empty catch)" },
  { rule: "javascript:S2068", severity: "CRITICAL", effortMinutes: 20,
    re: /(?:password|secret|apiKey)\s*=\s*["'][^"'\n]*["']/gi, msg: () => "Hard-coded credential (seeded demo value — move to env)" },
  { rule: "javascript:S3776", severity: "MAJOR", effortMinutes: 45,
    re: /\/\/ SEEDED-COMPLEXITY/g, msg: () => "Reduce cognitive complexity of this function" },
  { rule: "javascript:S4144", severity: "MINOR", effortMinutes: 15,
    re: /\/\/ SEEDED-DUPLICATION/g, msg: () => "Extract duplicated block into a shared helper" },
  { rule: "javascript:S117", severity: "MINOR", effortMinutes: 5,
    re: /\b(let|const)\s+([A-Z][A-Za-z0-9_]*)\s*=/g, msg: m => `Rename '${m[2]}' to camelCase` },
  { rule: "javascript:S1871", severity: "MINOR", effortMinutes: 10,
    re: /\/\/ SEEDED-DEAD-CODE/g, msg: () => "Remove dead code branch" },
  { rule: "javascript:S3699", severity: "MAJOR", effortMinutes: 10,
    re: /\/\/ SEEDED-EMPTY-RETURN/g, msg: () => "Function returns undefined on some paths" },
];
function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : (/\.(js|mjs)$/.test(name) ? [p] : []);
  });
}
/** Deterministic local Scout: Sonar-style scan of the seeded sample app.
 *  Used until SonarQube Cloud is connected; same WorkItem shape either way. */
export function scoutLocal(targetDir = "target-seed/sample-app/src") {
  const items = [];
  for (const file of walk(targetDir)) {
    const text = readFileSync(file, "utf8");
    const component = relative(process.cwd(), file);
    for (const r of RULES) {
      for (const m of text.matchAll(r.re)) {
        if (r.checkUnused) {
          const body = text.replace(/^[ \t]*import[^\n]*$/gm, '');
          const uses = (body.match(new RegExp('\\b'+m[2]+'\\b','g')) ?? []).length;
          if (uses > 0) continue;
        }
        const line = text.slice(0, m.index).split("\n").length;
        items.push({ issueKey: `local:${component}:${line}:${r.rule}`,
          rule: r.rule, severity: r.severity, component, line,
          message: r.msg(m), effortMinutes: r.effortMinutes,
          status: "queued", attempts: 0, source: "fixture-local" });
      }
    }
  }
  return rankQueue(items);
}

/** Live Scout via SonarQube Cloud API. Works without token for public projects. */
export async function scoutSonar({
  token,
  org = "mohammadarsalan2049",
  project = "MohammadArsalan2049_afterhours",
  fetchImpl = fetch
} = {}) {
  const orgName = org;
  const projKey = project;
  const url = `https://sonarcloud.io/api/issues/search?organization=${encodeURIComponent(orgName)}` +
    `&componentKeys=${encodeURIComponent(projKey)}&resolved=false&ps=500`;

  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetchImpl(url, { headers });
    if (!res.ok) {
      if (!token) {
        // Fallback to local fixture if public fetch fails without token
        return scoutLocal();
      }
      throw new Error(`SonarQube issues search failed: HTTP ${res.status}`);
    }
    const data = await res.json();
    return rankQueue((data.issues ?? []).map(i => {
      let comp = i.component ?? "";
      if (comp.includes(":")) {
        comp = comp.split(":").slice(1).join(":");
      } else if (comp.startsWith(projKey)) {
        comp = comp.slice(projKey.length).replace(/^[:\/]/, "");
      }
      return {
        issueKey: i.key,
        rule: i.rule,
        severity: i.severity ?? "MAJOR",
        component: comp,
        line: i.line ?? null,
        message: i.message,
        effortMinutes: parseEffort(i.effort),
        status: "queued",
        attempts: 0,
        source: "sonarcloud"
      };
    }));
  } catch (err) {
    if (!token) {
      return scoutLocal();
    }
    throw err;
  }
}

export function parseEffort(e) {
  if (!e) return 30;
  const m = String(e).match(/^(?:(\d+)h)?\s*(?:(\d+)min)?$/);
  return ((+m?.[1] || 0) * 60) + (+m?.[2] || 0) || 30;
}
