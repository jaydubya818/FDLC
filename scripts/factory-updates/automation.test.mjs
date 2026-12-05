import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { factoryUpdates, factoryUpdatesReviewed } from "../../data/factory-updates.ts";
import { render, recordPath, topicTags } from "./apply.mjs";
import { createRequire } from "node:module";
import { canonical, datedReleases, evidenceConcern, sourcePassages } from "./sources.mjs";
import { uploadedSourceDigests } from "./verify.mjs";
import { requestEditorial } from "./editorial.mjs";

const source=await readFile(new URL("../../data/factory-updates.ts",import.meta.url),"utf8");
const day=factoryUpdatesReviewed;
const review={version:1,day,previous:day,start:day,archived:factoryUpdates.length,candidates:1,shortlisted:1,selected:[],
  inventory:Array.from({length:12},(_,i)=>({status:"read",publisher:"Source "+i}))};
const sample={entry:{id:"fdlc-cloud-fixture",date:day,title:"A first-party release adds evidence to the review",
  source:"Example Research",url:"https://example.org/fixture",summary:'A published change records the evidence used in a review and retains quoted "before" values.',
  whyItMatters:"Evidence: compare both timestamps in an independent review before signing off.",touches:"Evidence",tags:["review evidence"]},
  evidence:"The new release records each review decision separately."};

test("a completed review with no news preserves the archive byte for byte",()=>{
  assert.equal(render(source,review,factoryUpdates),source);
});
test("a qualified update is serialized as data and retains every historical entry",()=>{
  const result=render(source,{...review,selected:[sample]},factoryUpdates);
  const first='\n  {\n    id: "'+sample.entry.id+'",';
  const original='\n  {\n    id: "'+factoryUpdates[0].id+'",';
  assert.equal(result.slice(0,result.indexOf(first))+result.slice(result.indexOf(original)),source);
  assert.ok(result.includes(JSON.stringify(sample.entry.summary)));
});
test("duplicate, unsafe, stale or under-researched proposals cannot be applied",()=>{
  const apply=entry=>render(source,{...review,selected:[{...sample,entry:{...sample.entry,...entry}}]},factoryUpdates);
  const duplicate = new URL(factoryUpdates[0].url);
  duplicate.searchParams.set("utm_source", "review");
  assert.throws(()=>apply({url:duplicate.href}));
  assert.throws(()=>apply({id:factoryUpdates[0].id}));
  assert.throws(()=>apply({summary:"<script>invalid</script>"}));
  assert.throws(()=>apply({url:"http://example.org/file"}));
  assert.throws(()=>apply({date:"2099-12-31"}));
  assert.throws(()=>render(source,{...review,inventory:[]},factoryUpdates));
  assert.throws(()=>recordPath("../../elsewhere"));
  assert.equal(canonical("https://www.arxiv.org/abs/2611.12345v2?a=1#one"),canonical("https://arxiv.org/abs/2611.12345v1"));
});

test("explicit dated release sections remain distinct on the same publisher page",()=>{
  const base="https://docs.tessl.io/changelog-cli";
  const {parse}=createRequire(import.meta.url)("next/dist/compiled/node-html-parser");
  const doc=parse('<main><div id="update-2026-11-27-0-126-0"><h2 id="01260">0.126.0</h2><p>Release evidence</p></div></main>');
  const [release]=datedReleases(doc,"Tessl CLI",base);
  assert.equal(release.date,"2026-11-27"); assert.equal(release.url,base+"#01260");
  assert.notEqual(canonical(release.url),canonical(base+"#01250"));
  assert.equal(canonical(base+"#navigation"),canonical(base));
});

test("editorial evidence comes from real, contiguous publisher text",()=>{
  const text="The release records every approval decision alongside its source revision. Operators can compare both independent checks before promoting any production revision.";
  const passages=sourcePassages(text);
  assert.equal(passages.length,2);
  assert.ok(passages.every(p=>text.includes(p) && p.split(" ").length<=18));
  assert.deepEqual(sourcePassages("Two words."),[]);
});

test("tag formatting cannot discard a supported story or introduce unsafe labels", () => {
  assert.deepEqual(topicTags(["#Review", "review", " CI   evidence ", "#Agents", "automation"], "Evidence"),
    ["Review", "CI evidence", "Agents"]);
  assert.deepEqual(topicTags(["<script>", "https://example.org", "##", "x".repeat(41)], "Human control"), ["human control"]);
  assert.deepEqual(topicTags([], "unrecognized touchpoint"), []);
});

test("the deployment receipt checks the uploaded source tree even when build output has the same path", () => {
  const directory = (name, children) => ({name, type: "directory", children});
  const data = uid => directory("data", [{name: "factory-updates.ts", type: "file", uid}]);
  const src = directory("src", [data("source-digest")]);
  const out = directory("out", [data("build-digest")]);
  const path = "data/factory-updates.ts";
  assert.equal(uploadedSourceDigests([out, src]).get(path), "source-digest");
  assert.equal(uploadedSourceDigests([data("source-digest")]).get(path), "source-digest");
  assert.throws(() => uploadedSourceDigests([out]), /without uploaded source/);
});

test("editorial checks preserve units, comparison limits, and source evidence", () => {
  const title = "A study of automated review";
  const passage = "Using the review history raised recall by 7.32 percentage points.";
  const source = passage + " The accuracy difference between models is unresolved.";
  const verify = (summary, implication = "Compare an owned fixture with and without the review history.") =>
    evidenceConcern({title, summary, implication}, source, title, passage);
  assert.equal(verify("The authors report a gain of 7.32 percentage points."), null);
  assert.match(verify("The gain in recall was 7.32%."), /Quantity or unit/);
  assert.match(verify("The authors reported 32 percentage points."), /Quantity or unit/);
  assert.match(verify("The smaller model was less accurate."), /Unresolved comparison/);
  assert.match(verify("The researchers compared review methods.", "Try CVE-2000-12345."), /Named vulnerability/);
});

test("a slow local editorial request retries the same input once without credentials", () => {
  const payload = {messages: [{role: "user", content: "fixture"}]};
  const calls = [];
  const response = requestEditorial(payload, (program, args, options) => {
    calls.push(options.input);
    assert.equal(program, "curl");
    assert.equal(args.at(-1), "http://127.0.0.1:8091/v1/chat/completions");
    assert.equal(args[args.indexOf("--max-time") + 1], "600");
    assert.deepEqual(Object.keys(options.env), ["PATH"]);
    return calls.length === 1 ? {status: 28} : {status: 0, stdout: '{"choices":[]}'};
  });
  assert.deepEqual(response, {choices: []});
  assert.deepEqual(calls, [JSON.stringify(payload), JSON.stringify(payload)]);
  let attempts = 0;
  assert.throws(() => requestEditorial(payload, () => { attempts++; return {status: 28}; }), /failed \(28\)/);
  assert.equal(attempts, 2);
});
