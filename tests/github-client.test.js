import test from "node:test";
import assert from "node:assert/strict";
import { createGithubClient, parseConnectorOutput } from "../src/core/github-client.js";

test("parseConnectorOutput parses normal JSON and nested content/text", () => {
  assert.deepEqual(parseConnectorOutput('{"number": 42, "html_url": "https://github.com"}'), { number: 42, html_url: "https://github.com" });
  assert.deepEqual(parseConnectorOutput('Some log\n{"content": "{\\"number\\": 100}"}'), { number: 100 });
});

test("createGithubClient uses REST API with fetchImpl, auth header, scrubbed error, and covers operations", async () => {
  let fetched = [];
  const fakeFetch = async (url, opts) => {
    fetched.push({ url, opts });
    if (url.includes("/pulls")) {
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => ({ number: 42, html_url: "https://github.com/foo/bar/pull/42" })
      };
    }
    if (url.includes("/git/ref/heads/")) {
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => ({ object: { sha: "abc123sha" } })
      };
    }
    if (url.includes("/git/commits/") || url.includes("/git/commits")) {
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => ({ sha: "commitsha123", tree: { sha: "treesha123" } })
      };
    }
    if (url.includes("/git/blobs") || url.includes("/git/trees") || url.includes("/git/refs/")) {
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => ({ sha: "blobsha123" })
      };
    }
    if (url.includes("/issues")) {
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => ({ number: 99, html_url: "https://github.com/foo/bar/issues/99" })
      };
    }
    return {
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => ({})
    };
  };

  const client = createGithubClient({
    owner: "foo",
    repo: "bar",
    token: "ghp_mocktoken1234567890",
    fetchImpl: fakeFetch
  });

  const pr = await client.createPullRequest({ title: "Fix", head: "branch", base: "main", body: "body" });
  assert.equal(pr.number, 42);
  assert.equal(fetched.length, 1);
  assert.equal(fetched[0].opts.headers["Authorization"], "Bearer ghp_mocktoken1234567890");
  assert.equal(client.getPullRequestUrl(42), "https://github.com/foo/bar/pull/42");

  // Test branch and push files
  await client.createBranch("afterhours/test");
  await client.pushFiles("afterhours/test", [{ path: "src/foo.js", content: "console.log('hi')" }], "Commit message");

  // Test error scrubbing
  const errorFetch = async () => ({
    ok: false,
    status: 401,
    text: async () => "Bad credentials for token ghp_mocktoken1234567890"
  });
  const errClient = createGithubClient({
    owner: "foo",
    repo: "bar",
    token: "ghp_mocktoken1234567890",
    fetchImpl: errorFetch
  });

  await assert.rejects(async () => {
    await errClient.getRepo();
  }, err => {
    assert.match(err.message, /401/);
    assert.doesNotMatch(err.message, /ghp_mocktoken1234567890/);
    assert.match(err.message, /\[REDACTED\]/);
    return true;
  });
});
