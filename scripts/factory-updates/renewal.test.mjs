import assert from "node:assert/strict";
import test from "node:test";
import { notifyRenewal, renewalWindow } from "./renewal.mjs";

const expiry = "2027-02-26";
const token = { id: "github-pr", name: "GitHub pull-request credential" };
test("expiration reminders follow calendar days in the configured time zone", () => {
  for (const [day, days, threshold] of [
    ["2027-01-26",31,undefined], ["2027-01-27",30,30], ["2027-02-12",14,14],
    ["2027-02-19",7,7], ["2027-02-26",0,0], ["2027-02-27",-1,0],
  ]) {
    const result = renewalWindow(day, expiry);
    assert.equal(result.days, days);
    assert.equal(result.threshold, threshold);
  }
  assert.equal(renewalWindow("2027-10-29","2027-11-28").threshold,30);
  assert.equal(renewalWindow("2027-11-14","2027-11-28").threshold,14);
  assert.equal(renewalWindow("2027-11-21","2027-11-28").threshold,7);
  assert.equal(renewalWindow("2026-11-29",expiry).nextDate, "2027-01-27");
  assert.throws(() => renewalWindow("2027-02-30",expiry));
});
test("each issuer expiry creates one assigned issue and one notice per threshold across retries", async () => {
  const issues = [], comments = [], sent = [];
  const github = {
    async list(path) { return path.includes("comments") ? comments : issues; },
    async post(path, data) {
      const item = {...data, number: 1, user: { login: "github-actions[bot]" }};
      (path === "issues" ? issues : comments).push(item);
      sent.push(path);
    },
  };
  // A matching marker in another user's post cannot suppress a real reminder.
  issues.push({body:"<!-- fdlc-credential-renewal:github-pr:2027-02-26 -->", user:{login:"other"}});
  assert.equal((await notifyRenewal(token,expiry,"2027-01-26",github)).action,"current");
  for (const [day,action] of [["2027-01-27","opened"],["2027-02-13","reminded"],["2027-02-19","reminded"],["2027-02-26","reminded"]]) {
    assert.equal((await notifyRenewal(token,expiry,day,github)).action,action);
    assert.equal((await notifyRenewal(token,expiry,day,github)).action,"already sent");
  }
  assert.deepEqual(sent, ["issues","issues/1/comments","issues/1/comments","issues/1/comments"]);
  assert.deepEqual(issues[1].assignees,["jaydubya818"]);
});
