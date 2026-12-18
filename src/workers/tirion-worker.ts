// Canonical implementation in ./tirion.js (runs on Node >=22.18 without a
// build step); this typed wrapper keeps the scaffold's import path stable.
export { buildPrompt, runTirion } from "./tirion.js";
export interface TirionResult { ok: boolean; dryRun: boolean; exitCode: number;
  resultFile: string; findings: number | null; }
