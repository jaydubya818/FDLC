import assert from "node:assert/strict";
import { appendFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const repository = "jaydubya818/FDLC";
const owner = "jaydubya818";
const thresholds = [30, 14, 7, 0];
const bot = "github-actions[bot]";
const dayLength = 86_400_000;

function midnight(date) {
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/, "Set the issuer's expiry date as YYYY-MM-DD");
  const time = Date.parse(date + "T00:00:00Z");
  assert.ok(Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date, "Invalid calendar date");
  return time;
}
export function renewalWindow(today, expiry) {
  const days = (midnight(expiry) - midnight(today)) / dayLength;
  const threshold = thresholds.findLast(value => days <= value);
  const next = thresholds.find(value => days > value);
  const nextDate = next === undefined ? null : new Date(midnight(expiry) - next * dayLength).toISOString().slice(0, 10);
  return { days, threshold, nextDate };
}
export async function notifyRenewal(credential, expiry, today, github) {
  const { days, threshold, nextDate } = renewalWindow(today, expiry);
  if (threshold === undefined) return { action: "current", nextDate };
  const key = credential.id + ":" + expiry;
  const threadMarker = "<!-- fdlc-credential-renewal:" + key + " -->";
  const noticeMarker = "<!-- fdlc-renewal-notice:" + key + ":" + threshold + " -->";
  const own = item => item.user?.login === bot;
  const issues = await github.list("issues?state=all&creator=github-actions%5Bbot%5D");
  const issue = issues.find(item => own(item) && !item.pull_request && item.body?.includes(threadMarker));
  const title = "Renew " + credential.name + " for FDLC by " + expiry;
  const remaining = days > 0 ? days + " calendar days remain." : "The recorded expiration date has arrived.";
  const body = "@" + owner + " " + remaining + " The " + credential.name + " used by the daily FDLC publisher expires on " + expiry +
    ". Follow the [rotation procedure](https://github.com/" + repository + "/blob/main/docs/runbooks/factory-updates-daily.md#credential-rotation-and-revocation) and verify the next hosted publication.\n\n" + noticeMarker;
  if (!issue) {
    await github.post("issues", {title, body: body + "\n" + threadMarker, assignees: [owner]});
    return {action: "opened", threshold, nextDate};
  }
  const comments = await github.list("issues/" + issue.number + "/comments");
  if (issue.body.includes(noticeMarker) || comments.some(item => own(item) && item.body?.includes(noticeMarker))) {
    return {action: "already sent", threshold, nextDate};
  }
  await github.post("issues/" + issue.number + "/comments", {body});
  return {action: "reminded", threshold, nextDate};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assert.equal(process.env.GITHUB_REPOSITORY, repository);
  assert.equal(process.env.GITHUB_REF, "refs/heads/main");
  assert.ok(["schedule", "workflow_dispatch"].includes(process.env.GITHUB_EVENT_NAME));
  const token = process.env.GH_TOKEN;
  assert.ok(token, "Missing temporary issue-notification token");
  async function request(path, body) {
    const response = await fetch("https://api.github.com/repos/" + repository + "/" + path, {
      method: body ? "POST" : "GET", redirect: "error", signal: AbortSignal.timeout(30000),
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      ...(body ? {body: JSON.stringify(body)} : {}),
    });
    assert.ok(response.ok, "GitHub renewal notification returned HTTP " + response.status);
    return response.json();
  }
  const github = {
    post: request,
    async list(path) {
      const entries = [];
      for (let page = 1; ; page++) {
        const batch = await request(path + (path.includes("?") ? "&" : "?") + "per_page=100&page=" + page);
        entries.push(...batch);
        if (batch.length < 100) return entries;
      }
    },
  };
  const today = new Intl.DateTimeFormat("en-CA", {timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit"}).format(new Date());
  const credentials = [
    {id: "github-pr", name: "GitHub pull-request credential", expiry: process.env.PR_EXPIRY},
    {id: "vercel-production", name: "Vercel production credential", expiry: process.env.VERCEL_EXPIRY},
  ];
  const lines = ["## Credential renewal", ""];
  for (const credential of credentials) {
    const result = await notifyRenewal(credential, credential.expiry, today, github);
    lines.push("- " + credential.name + " expires " + credential.expiry + ". Reminder status is " + result.action +
      (result.nextDate ? ". Next notice is due " + result.nextDate : "") + ".");
  }
  await appendFile(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
}
