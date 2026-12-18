import test from "node:test";
import assert from "node:assert/strict";
import { migrationOnly, verifyMigration } from "./cutover.mjs";

const head = "a".repeat(40);
const env = { BOOTSTRAP_SHA: head, GITHUB_SHA: head, GITHUB_REF: "refs/heads/main",
  GITHUB_EVENT_NAME: "workflow_dispatch", CLOUD_ACTIVE: "false" };

test("cutover requires an explicit dispatch at the paused main revision", () => {
  assert.equal(migrationOnly(env, head), true);
  assert.equal(migrationOnly({}, head), false);
  assert.equal(migrationOnly(env, "b".repeat(40)), false);
  for (const change of [{ GITHUB_EVENT_NAME: "schedule" }, { GITHUB_EVENT_NAME: "pull_request" },
    { GITHUB_REF: "refs/heads/other" }, { CLOUD_ACTIVE: "true" }, { CLOUD_ACTIVE: "" },
    { GITHUB_SHA: "b".repeat(40) }]) {
    assert.throws(() => migrationOnly({ ...env, ...change }, head));
  }
});

test("only a migration merge directly following today's live review can qualify", () => {
  const merge = { parents: ["live", "candidate"], live: "live", reviewed: "live",
    files: [".github/workflows/factory-updates.yml", "scripts/factory-updates/release.mjs",
      "docs/runbooks/factory-updates-daily.md"] };
  const check = (...merges) => verifyMigration({ ...merges[0], merges });
  check(merge);
  const fix = { ...merge, parents: ["migration", "fix"], files: ["scripts/factory-updates/release.mjs"] };
  check({ ...merge, revision: "migration" }, fix);
  const prior = { ...merge, revision: "migration" };
  verifyMigration({live:"migration",reviewed:"live",merges:[prior,fix]});
  assert.throws(() => verifyMigration({live:"other",reviewed:"live",merges:[prior,fix]}));
  assert.throws(() => verifyMigration({live:"migration",reviewed:"live",
    merges:[{...prior,files:["app/page.tsx"]},fix]}));
  assert.throws(() => check(merge, fix));
  assert.throws(() => check({ ...merge, revision: "migration", files: ["package.json"] }, fix));
  assert.throws(() => check({ ...merge, revision: "migration" }, { ...fix, files: ["app/page.tsx"] }));
  for (const change of [{ parents: ["live"] }, { live: "other" }, { reviewed: "older" },
    { files: [] }, ...["data/factory-updates.ts", "docs/reviews/other.md", "app/page.tsx",
      "package.json", ".github/workflows/other.yml"].map(path => ({ files: [...merge.files, path] }))]) {
    assert.throws(() => check({ ...merge, ...change }));
  }
});
