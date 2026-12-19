import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { scrubSecrets } from "./scrub.js";

export function parseConnectorOutput(stdout) {
  try {
    const trimmed = stdout.trim();
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object") {
      if (parsed.ok === true && parsed.result && typeof parsed.result === "object") {
        const res = parsed.result;
        if (Array.isArray(res.content)) {
          for (const item of res.content) {
            if (item && item.type === "text" && typeof item.text === "string") {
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
              if (item && item.type === "text" && typeof item.text === "string") {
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

export function createGithubClient({ owner, repo, token, tokenFile, fetchImpl = fetch, apiBase = "https://api.github.com" } = {}) {
  const resolveToken = () => {
    if (token) return token;
    if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
    const defaultTokenFile = tokenFile || join(homedir(), ".afterhours", "github-token");
    if (existsSync(defaultTokenFile)) {
      try {
        const t = readFileSync(defaultTokenFile, "utf8").trim();
        if (t) return t;
      } catch {}
    }
    return null;
  };

  const request = async (method, path, body) => {
    const t = resolveToken();
    const url = `${apiBase.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
    const headers = {
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "afterhours-janitor"
    };
    if (t) {
      headers["Authorization"] = `Bearer ${t}`;
    }
    const opts = {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    };
    let res;
    try {
      res = await fetchImpl(url, opts);
    } catch (err) {
      const msg = scrubSecrets(err.message || "Network error");
      throw new Error(`GitHub API error (${method} ${path}): ${msg}`);
    }

    if (!res.ok) {
      let errText = "";
      try {
        errText = await res.text();
      } catch {}
      const scrubbedErr = scrubSecrets(errText);
      const scrubbedUrl = scrubSecrets(url);
      throw new Error(`GitHub API error ${res.status} on ${method} ${scrubbedUrl}: ${scrubbedErr}`);
    }

    if (res.status === 204) return null;
    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("json")) {
      return await res.json();
    }
    return await res.text();
  };

  return {
    async getRepo() {
      return request("GET", `repos/${owner}/${repo}`);
    },
    async createBranch(branch, from = "main") {
      let sha;
      try {
        const refData = await request("GET", `repos/${owner}/${repo}/git/ref/heads/${from}`);
        sha = refData?.object?.sha;
      } catch (err) {
        const refData = await request("GET", `repos/${owner}/${repo}/git/ref/heads/main`);
        sha = refData?.object?.sha;
      }
      try {
        const res = await request("POST", `repos/${owner}/${repo}/git/refs`, {
          ref: `refs/heads/${branch}`,
          sha
        });
        return res;
      } catch (err) {
        const msg = String(err.message || "");
        if (msg.includes("422") || msg.includes("already exists")) {
          return { ref: `refs/heads/${branch}`, object: { sha } };
        }
        throw err;
      }
    },
    async pushFiles(branch, files, message = "Automated fix update") {
      const refData = await request("GET", `repos/${owner}/${repo}/git/ref/heads/${branch}`);
      const commitSha = refData?.object?.sha;

      const commitData = await request("GET", `repos/${owner}/${repo}/git/commits/${commitSha}`);
      const baseTreeSha = commitData?.tree?.sha;

      const treeItems = [];
      for (const file of files) {
        const blobRes = await request("POST", `repos/${owner}/${repo}/git/blobs`, {
          content: file.content,
          encoding: "utf-8"
        });
        treeItems.push({
          path: file.path,
          mode: "100644",
          type: "blob",
          sha: blobRes.sha
        });
      }

      const treeRes = await request("POST", `repos/${owner}/${repo}/git/trees`, {
        base_tree: baseTreeSha,
        tree: treeItems
      });

      const newCommitRes = await request("POST", `repos/${owner}/${repo}/git/commits`, {
        message,
        tree: treeRes.sha,
        parents: [commitSha]
      });
      const newCommitSha = newCommitRes.sha;

      await request("PATCH", `repos/${owner}/${repo}/git/refs/heads/${branch}`, {
        sha: newCommitSha
      });

      return { sha: newCommitSha };
    },
    async listPullRequests({ head, state = "open" } = {}) {
      const q = new URLSearchParams({ state });
      if (head) q.set("head", head);
      return request("GET", `repos/${owner}/${repo}/pulls?${q.toString()}`);
    },
    async createPullRequest({ title, head, base = "main", body = "" }) {
      return request("POST", `repos/${owner}/${repo}/pulls`, {
        title,
        head,
        base,
        body
      });
    },
    async mergePullRequest(n, { title, message } = {}) {
      const payload = { merge_method: "squash" };
      if (title) payload.commit_title = title;
      if (message) payload.commit_message = message;
      return request("PUT", `repos/${owner}/${repo}/pulls/${n}/merge`, payload);
    },
    async closePullRequest(n) {
      return request("PATCH", `repos/${owner}/${repo}/pulls/${n}`, {
        state: "closed"
      });
    },
    async createIssue({ title, body, labels }) {
      const payload = { title, body };
      if (labels) payload.labels = labels;
      return request("POST", `repos/${owner}/${repo}/issues`, payload);
    },
    getPullRequestUrl(n) {
      return `https://github.com/${owner}/${repo}/pull/${n}`;
    }
  };
}
