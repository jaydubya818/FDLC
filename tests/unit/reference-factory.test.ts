// The public, dependency-free contract suite is the same suite used by the site.
import "../../reference-factory/contract.test.mjs";

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
test("the public Lab download and readable source match the executable contract suite", () => {
  execFileSync("python3", ["scripts/package-reference-lab.py", "--check"]);
});

test("WP-08: Lab manifest digest matches published archive and contains zero unsafe traversal entries", () => {
  const manifest = JSON.parse(readFileSync(new URL("../../public/reference-factory/source/manifest.json", import.meta.url), "utf8"));
  assert.match(manifest.archive, /^\/downloads\/fdlc-reference-lab-v\d+\.\d+\.\d+\.zip$/);
  const zipBytes = readFileSync(new URL(`../../public${manifest.archive}`, import.meta.url));
  const actualSha = createHash("sha256").update(zipBytes).digest("hex");
  assert.equal(actualSha, manifest.sha256);
  const zipListing = execFileSync("python3", ["-c", "import sys, zipfile; print('\\n'.join(zipfile.ZipFile(sys.argv[1]).namelist()))", `public${manifest.archive}`], { encoding: "utf8" }).trim().split("\n");
  assert.ok(zipListing.length >= 10, "archive contains expected lab files");
  for (const entry of zipListing) {
    assert.ok(!entry.startsWith("/") && !entry.includes(".."), `unsafe archive path: ${entry}`);
    assert.ok(!entry.includes("\\"), `archive path must use POSIX separators: ${entry}`);
  }
});
