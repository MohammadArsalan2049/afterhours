import { scrubSecrets } from './scrub.js';

export function formatNeedsHumanIssue(item, { rule, attempts, reason } = {}) {
  const resolvedRule = rule ?? item.rule;
  const resolvedAttempts = attempts ?? item.attempts;
  const resolvedReason = reason ?? item.reason ?? 'unknown';
  const fileLine = item.line ? `${item.component}:${item.line}` : item.component;

  const title = scrubSecrets(`[AfterHours] Needs human: ${resolvedRule} in ${fileLine}`);

  const body = scrubSecrets([
    `issue key: ${item.issueKey}`,
    `rule: ${resolvedRule}`,
    `file/line: ${fileLine}`,
    `severity: ${item.severity}`,
    `attempts: ${resolvedAttempts}`,
    `reason: ${resolvedReason}`,
    `original message: ${item.message}`,
    ``,
    `### What a human should do`,
    `Review and resolve the issue manually in ${fileLine}.`
  ].join('\n'));

  return {
    title,
    body,
    labels: ['needs-human', 'afterhours']
  };
}

export async function fileNeedsHuman(githubClient, item, details = {}) {
  if (!githubClient || typeof githubClient.createIssue !== 'function') return null;
  const issue = formatNeedsHumanIssue(item, details);
  return githubClient.createIssue(issue);
}
