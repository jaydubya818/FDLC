import assert from "node:assert/strict";

export function migrationOnly(env, head) {
  if (!env.BOOTSTRAP_SHA || env.BOOTSTRAP_SHA !== head) return false;
  assert.match(head, /^[a-f0-9]{40}$/);
  assert.equal(env.GITHUB_EVENT_NAME, "workflow_dispatch");
  assert.equal(env.GITHUB_REF, "refs/heads/main");
  assert.equal(env.GITHUB_SHA, head, "main moved since dispatch");
  assert.equal(env.CLOUD_ACTIVE, "false", "Cutover requires paused publication");
  return true;
}

export function migrationPath(path) {
  return path.startsWith("scripts/factory-updates/") ||
    [".github/workflows/factory-updates.yml", ".github/workflows/ci.yml",
      "docs/runbooks/factory-updates-daily.md"].includes(path);
}

// A completed daily review can precede the migration PR and its fixes.
// The whole first-parent chain must consist of migration-only merges.
export function verifyMigration({ live, reviewed, merges }) {
  assert.ok(merges.length, "Expected at least one migration merge");
  // A prior attempt can have moved both aliases before recording its receipt.
  // Require the live revision on the verified chain starting at today's review.
  let previous = reviewed;
  let foundLive = false;
  for (const { revision, parents, files } of merges) {
    assert.equal(parents.length, 2, "Expected a reviewed merge");
    assert.equal(parents[0], previous, "Broken migration chain");
    if (previous === live) foundLive = true;
    assert.ok(files.length && files.every(migrationPath), "Unrelated migration changes");
    previous = revision;
  }
  assert.ok(foundLive, "Live deployment is outside the migration chain");
}
