import { execFile } from "node:child_process";

export function parseConnectorOutput(stdout) {
  try {
    const trimmed = stdout.trim();
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object") {
      if (parsed.ok === true && parsed.result && typeof parsed.result === "object") {
        const res = parsed.result;
        if (Array.isArray(res.content)) {
          for (const item of res.content) {
            if (item && typeof item === "text" && typeof item.text === "string") {
              try {
                const inner = JSON.parse(item.text);
                if (inner && typeof inner === "object") {
                  if (Array.isArray(inner.items)) {
                    return inner.items;
                  }
                  return inner;
                }
              } catch {}
            }
          }
        }
      }
      if (typeof parsed.content === "string") {
        try {
          const inner = JSON.parse(parsed.content);
          if (inner && typeof inner === "object") return inner;
        } catch {}
      }
      if (typeof parsed.text === "string") {
        try {
          const inner = JSON.parse(parsed.text);
          if (inner && typeof inner === "object") return inner;
        } catch {}
      }
      return parsed;
    }
  } catch {}

  // try extracting JSON object from mixed stdout
  const start = stdout.indexOf('{');
  const end = stdout.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    try {
      const sub = JSON.parse(stdout.substring(start, end + 1));
      if (sub && typeof sub === "object") {
        if (sub.ok === true && sub.result && typeof sub.result === "object") {
          const res = sub.result;
          if (Array.isArray(res.content)) {
            for (const item of res.content) {
              if (item && typeof item === "text" && typeof item.text === "string") {
                try {
                  const inner = JSON.parse(item.text);
                  if (inner && typeof inner === "object") {
                    if (Array.isArray(inner.items)) {
                      return inner.items;
                    }
                    return inner;
                  }
                } catch {}
              }
            }
          }
        }
        if (typeof sub.content === "string") {
          try {
            const inner = JSON.parse(sub.content);
            if (inner && typeof inner === "object") return inner;
          } catch {}
        }
        return sub;
      }
    } catch {}
  }
  return { raw: stdout };
}

export function createGithubClient({ owner, repo, execImpl = execFile } = {}) {
  const run = (toolName, argsObj) => {
    const fullArgs = [
      "call-tool",
      "--name", toolName,
      "--arguments-json", JSON.stringify({ owner, repo, ...argsObj })
    ];
    return new Promise((resolve, reject) => {
      execImpl("/opt/hatch/bin/github", fullArgs, (err, stdout, stderr) => {
        if (err) {
          const msg = String(stderr || stdout || err.message || "Unknown error").trim();
          return reject(new Error(`GitHub connector error: ${msg}`));
        }
        const parsed = parseConnectorOutput(stdout);
        resolve(parsed);
      });
    });
  };

  return {
    async createBranch(branch, from_branch = "main") {
      return run("create_branch", { branch, from_branch });
    },
    async pushFiles(branch, files, message = "Automated fix update") {
      return run("push_files", { branch, files, message });
    },
    async createPullRequest({ title, head, base = "main", body = "" }) {
      return run("create_pull_request", { title, head, base, body });
    },
    async mergePullRequest(pullNumber, { title = "", message = "" } = {}) {
      const args = { pullNumber: Number(pullNumber), merge_method: "squash" };
      if (title) args.commit_title = title;
      if (message) args.commit_message = message;
      return run("merge_pull_request", args);
    },
    async closePullRequest(pullNumber, message = "Closing PR") {
      return run("update_pull_request", { pullNumber: Number(pullNumber), state: "closed" });
    },
    async createIssue({ title, body, labels }) {
      const args = { title, body };
      if (labels) args.labels = labels;
      return run("issue_write", args);
    }
  };
}
