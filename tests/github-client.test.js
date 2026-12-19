import test from "node:test";
import assert from "node:assert/strict";
import { createGithubClient, parseConnectorOutput } from "../src/core/github-client.js";

test("parseConnectorOutput parses normal JSON and nested content/text", () => {
  assert.deepEqual(parseConnectorOutput('{"number": 42, "html_url": "https://github.com"}'), { number: 42, html_url: "https://github.com" });
  assert.deepEqual(parseConnectorOutput('Some log\n{"content": "{\\"number\\": 100}"}'), { number: 100 });
});

test("createGithubClient calls connector CLI via fake execImpl", async () => {
  let called = [];
  const fakeExec = (file, args, cb) => {
    called.push({ file, args });
    cb(null, JSON.stringify({ number: 7, html_url: "https://github.com/pr/7" }), "");
  };

  const client = createGithubClient({ owner: "foo", repo: "bar", execImpl: fakeExec });
  const res = await client.createPullRequest({ title: "Fix", head: "branch", base: "main", body: "body" });
  assert.equal(res.number, 7);
  assert.equal(called.length, 1);
  assert.equal(called[0].file, "/opt/hatch/bin/github");
  assert.ok(called[0].args.includes("create_pull_request"));
});
