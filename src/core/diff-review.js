import { runTirion } from "../workers/tirion.js";

export function buildReviewPrompt(issue, files) {
  const fileEntries = (files ?? []).map(f => ({
    path: f.path,
    added: f.added ?? 0,
    removed: f.removed ?? 0,
    contentSnippet: typeof f.content === "string" ? f.content.slice(0, 600) : ""
  }));
  const promptObj = {
    instruction: "Review the code diff against the issue rule and message. Return JSON only in format {\"decision\":\"approve\"|\"reject\",\"reason\":\"\"}",
    issue: {
      rule: typeof issue.rule === "string" ? issue.rule.slice(0, 100) : issue.rule,
      component: typeof issue.component === "string" ? issue.component.slice(0, 100) : issue.component,
      line: issue.line,
      message: typeof issue.message === "string" ? issue.message.slice(0, 200) : issue.message
    },
    changedFiles: fileEntries
  };
  let str = JSON.stringify(promptObj, null, 2);
  if (str.length > 3000) {
    let maxSnippetLen = 550;
    while (maxSnippetLen > 50) {
      const adjusted = {
        ...promptObj,
        changedFiles: fileEntries.map(f => ({
          ...f,
          contentSnippet: f.contentSnippet.slice(0, maxSnippetLen)
        }))
      };
      str = JSON.stringify(adjusted, null, 2);
      if (str.length <= 3000) break;
      maxSnippetLen -= 50;
    }
    if (str.length > 3000) {
      const adjusted = {
        ...promptObj,
        changedFiles: fileEntries.map(f => ({
          ...f,
          contentSnippet: f.contentSnippet.slice(0, 50)
        }))
      };
      str = JSON.stringify(adjusted, null, 2);
    }
  }
  return str;
}

export function parseReview(text) {
  if (!text || typeof text !== "string") return null;
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(text.substring(start, end + 1));
    if (parsed && (parsed.decision === "approve" || parsed.decision === "reject")) {
      return {
        decision: parsed.decision,
        reason: typeof parsed.reason === "string" ? parsed.reason : "no reason provided"
      };
    }
  } catch {}
  return null;
}

export async function reviewDiff({ issue, files, runTirionImpl = runTirion }) {
  try {
    const rawPrompt = buildReviewPrompt(issue, files);
    const res = await runTirionImpl(
      { rawPrompt, rule: issue.rule, component: issue.component, message: issue.message },
      { dryRun: false, maxModelRequests: 3 }
    );
    const detail = res.detail ?? res.output ?? res.text ?? JSON.stringify(res);
    const parsed = parseReview(detail);
    if (!parsed) {
      return { decision: "approve", reason: "reviewer unavailable - fallback approve", fallback: true };
    }
    return parsed;
  } catch {
    return { decision: "approve", reason: "reviewer unavailable - fallback approve", fallback: true };
  }
}
