// Core Janitor types + re-exports. Implementation: src/core/*.js (deterministic,
// no build step), Omega graph: src/agents/omega-workflow.js.
// Invariants: checkpoint per issue, idempotency key = Sonar issue key,
// merge only on gate green, honest skip after 2 attempts, dry-run never
// claims a fix.
export interface WorkItem {
  issueKey: string; rule: string;
  severity: "BLOCKER" | "CRITICAL" | "MAJOR" | "MINOR" | "INFO";
  component: string; line?: number | null; message: string;
  status: "queued" | "fixing" | "verifying" | "fixed" | "skipped" | "needs-human";
  attempts: number; effortMinutes?: number; source?: string; reason?: string;
}
export interface NightState {
  runId: string; startedAt: string; finishedAt: string | null;
  mode: "dry-run" | "live"; queue: WorkItem[]; currentIssueKey: string | null;
  gateBefore: string | null; gateAfter: string | null;
  coverageBefore: number | null; coverageAfter: number | null;
  spendCapUsd: number; maxItems: number; modelRequests: number;
}
export const STEP_IDS = ["scout", "fix", "verify", "merge-or-revert", "report"] as const;
