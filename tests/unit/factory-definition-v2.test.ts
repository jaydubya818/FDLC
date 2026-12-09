import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { generateFactoryDefinition } from "../../lib/factory-definition.ts";
import {
  apiRepairPresetV2,
  assessDefinitionReadiness,
  compareFactoryDefinitionsV2,
  definitionToForm,
  exampleFactoryForm,
  factoryDefinitionV2Errors,
  formatFactoryDefinitionV2Json,
  formatFactoryDefinitionV2Yaml,
  formRepresentationDifferences,
  generateFactoryDefinitionV2,
  MAX_IMPORT_BYTES,
  parseFactoryDefinition,
  upgradeFactoryDefinition,
} from "../../lib/factory-definition-v2.ts";

const workTypes = ["Dependency upgrade", "Vulnerability remediation", "Test repair", "API migration", "Feature implementation", "Documentation update"];

test("every work type produces a valid, distinct v0.2 definition", () => {
  const scopes = new Set<string>();
  for (const workType of workTypes) {
    const definition = generateFactoryDefinitionV2({ ...exampleFactoryForm, workType });
    assert.deepEqual(factoryDefinitionV2Errors(definition), [], workType);
    assert.ok(definition.knownFailureModes.length >= 3, `${workType} lists failure modes`);
    scopes.add(JSON.stringify(definition.workOrders[1].scope));
  }
  assert.ok(scopes.size >= 4, "work types get different path scopes");
});

test("work orders are chained, inventory is read-only, and verification cannot modify code", () => {
  const definition = generateFactoryDefinitionV2(exampleFactoryForm);
  assert.deepEqual(definition.workOrders.map((item) => item.dependsOn), [[], ["WO-1"], ["WO-2"]]);
  assert.deepEqual(definition.workOrders[0].scope, []);
  assert.ok(!definition.workOrders[0].authority.includes("Code modification"));
  assert.ok(definition.workOrders[1].scope.length > 0);
  const last = definition.workOrders.at(-1)!;
  assert.deepEqual(last.scope, []);
  assert.ok(!last.authority.includes("Code modification"));
});

test("every criterion has an id and a verifier; verification is independent", () => {
  const definition = generateFactoryDefinitionV2(exampleFactoryForm);
  assert.deepEqual(definition.acceptanceCriteria.map((item) => item.id), ["AC-1", "AC-2", "AC-3"]);
  assert.ok(definition.acceptanceCriteria.every((item) => item.verifier));
  assert.ok(definition.verification.every((item) => item.independent));
});

test("JSON and YAML export round-trip through the parser", () => {
  const definition = generateFactoryDefinitionV2(exampleFactoryForm);
  for (const text of [formatFactoryDefinitionV2Json(definition), formatFactoryDefinitionV2Yaml(definition)]) {
    const parsed = parseFactoryDefinition(text);
    assert.ok(parsed.ok);
    if (parsed.ok) assert.deepEqual(parsed.definition, definition);
  }
});

test("a v0.1 definition upgrades on import", () => {
  const v1 = generateFactoryDefinition(exampleFactoryForm);
  const parsed = parseFactoryDefinition(JSON.stringify(v1));
  assert.ok(parsed.ok);
  if (parsed.ok) {
    assert.equal(parsed.upgradedFrom, "0.1-draft");
    assert.deepEqual(parsed.definition, upgradeFactoryDefinition(v1));
  }
});

test("import then edit then export preserves the builder fields", () => {
  const definition = generateFactoryDefinitionV2(exampleFactoryForm);
  const form = definitionToForm(definition);
  assert.deepEqual(form, exampleFactoryForm);
  assert.deepEqual(generateFactoryDefinitionV2(form), definition);
});

test("rejects malformed input with readable errors", () => {
  assert.equal(parseFactoryDefinition("{ not json").ok, false);
  assert.equal(parseFactoryDefinition("42").ok, false);
  const broken = generateFactoryDefinitionV2(exampleFactoryForm);
  broken.workOrders[1].dependsOn = ["WO-99"];
  const parsed = parseFactoryDefinition(JSON.stringify(broken));
  assert.equal(parsed.ok, false);
  if (!parsed.ok) assert.match(parsed.errors.join(" "), /unknown work order WO-99/);
  broken.workOrders[1].dependsOn = ["WO-1"];
  broken.acceptanceCriteria[1].id = "AC-1";
  assert.match(factoryDefinitionV2Errors(broken).join(" "), /unique/);
});

test("the published JSON Schema requires the same top-level keys as the validator", () => {
  const schema = JSON.parse(readFileSync(new URL("../../public/schemas/factory-definition-0.2.json", import.meta.url), "utf8"));
  const definition = generateFactoryDefinitionV2(exampleFactoryForm);
  assert.equal(schema.$id, definition.$schema);
  assert.deepEqual([...schema.required].sort(), Object.keys(definition).sort());
  assert.equal(schema.properties.version.const, "0.2-draft");
});

test("WP-01: detects custom scope and budget limits that would be widened by form regeneration", () => {
  const tightened = generateFactoryDefinitionV2(exampleFactoryForm);
  tightened.workOrders[0].scope = ["src/add.js"];
  tightened.budgets.maxAttemptsPerWorkOrder = 1;
  const serialized = formatFactoryDefinitionV2Json(tightened);
  const parsed = parseFactoryDefinition(serialized);
  assert.ok(parsed.ok);
  if (parsed.ok) {
    assert.deepEqual(parsed.definition.workOrders[0].scope, ["src/add.js"]);
    assert.equal(parsed.definition.budgets.maxAttemptsPerWorkOrder, 1);
    const diffs = formRepresentationDifferences(parsed.definition);
    assert.ok(diffs.length >= 2, "must flag both custom scope and custom budget differences");
    assert.match(diffs.join(" "), /scope|Work orders/i);
    assert.match(diffs.join(" "), /maxAttemptsPerWorkOrder=1/);
  }
});

test("WP-01: rejects missing $schema, unknown top-level keys, duplicate work order IDs, cycles, oversized input, and malformed v0.1", () => {
  const valid = generateFactoryDefinitionV2(exampleFactoryForm);

  const missingSchema = { ...valid } as Record<string, unknown>;
  delete missingSchema.$schema;
  assert.match(factoryDefinitionV2Errors(missingSchema).join(" "), /\$schema/);

  const extraKey = { ...valid, extraUnsafeField: true };
  assert.match(factoryDefinitionV2Errors(extraKey).join(" "), /Unsupported top-level properties/);

  const duplicateOrder = structuredClone(valid);
  duplicateOrder.workOrders[1].id = duplicateOrder.workOrders[0].id;
  assert.match(factoryDefinitionV2Errors(duplicateOrder).join(" "), /workOrders ids must be unique/);

  const cyclic = structuredClone(valid);
  cyclic.workOrders[0].dependsOn = ["WO-2"];
  cyclic.workOrders[1].dependsOn = ["WO-1"];
  assert.match(factoryDefinitionV2Errors(cyclic).join(" "), /dependency cycle/);

  const selfDep = structuredClone(valid);
  selfDep.workOrders[0].dependsOn = ["WO-1"];
  assert.match(factoryDefinitionV2Errors(selfDep).join(" "), /cannot depend on itself/);

  const oversized = parseFactoryDefinition(" ".repeat(MAX_IMPORT_BYTES + 1));
  assert.equal(oversized.ok, false);

  const malformedV1 = parseFactoryDefinition(JSON.stringify({
    version: "0.1-draft",
    intent: { outcome: "Fix bug in API", workType: "API migration" },
    acceptanceCriteria: [],
    planBoundaries: ["bounded"],
    candidateWorkOrders: ["not-an-object"],
    requiredCapabilities: [],
    authority: ["Repository read"],
    verificationContract: ["Tests"],
    humanControls: ["Merge"],
    outcomeMetrics: ["0 regressions"],
  }));
  assert.equal(malformedV1.ok, false);
});

test("WP-07: bundled API repair preset validates cleanly, bounds writes to src/add.js, and tracks field-level diffs", () => {
  assert.deepEqual(factoryDefinitionV2Errors(apiRepairPresetV2), []);
  assert.deepEqual(apiRepairPresetV2.workOrders[0].scope, []);
  assert.deepEqual(apiRepairPresetV2.workOrders[1].scope, ["src/add.js"]);
  assert.deepEqual(apiRepairPresetV2.workOrders[2].scope, []);
  assert.equal(apiRepairPresetV2.budgets.maxAttemptsPerWorkOrder, 2);

  const edited = structuredClone(apiRepairPresetV2);
  edited.budgets.maxAttemptsPerWorkOrder = 3;
  edited.workOrders[1].scope = ["src/add.js", "src/math.js"];
  const diffs = compareFactoryDefinitionsV2(apiRepairPresetV2, edited);
  assert.deepEqual(diffs.map((d) => d.field), ["budgets.maxAttemptsPerWorkOrder", "WO-2.scope"]);
  assert.deepEqual(factoryDefinitionV2Errors(edited), []);
});

test("Release 4: readiness scorecard passes all 5 safeguards for API preset and flags unsafe edits", () => {
  const presetChecks = assessDefinitionReadiness(apiRepairPresetV2);
  assert.equal(presetChecks.length, 5);
  assert.ok(presetChecks.every((c) => c.ok), "API repair preset satisfies all 5 safeguards");

  const unsafe = structuredClone(apiRepairPresetV2);
  unsafe.budgets.maxAttemptsPerWorkOrder = 8;
  unsafe.verification[0].independent = false;
  const unsafeChecks = assessDefinitionReadiness(unsafe);
  assert.equal(unsafeChecks.find((c) => c.id === "budget")?.ok, false);
  assert.equal(unsafeChecks.find((c) => c.id === "verification")?.ok, false);
});

test("v0.2 import enforces UTF-8 byte limits and preserves custom intent fields", () => {
  const definition = generateFactoryDefinitionV2(exampleFactoryForm);
  const custom = { ...definition, intent: { ...definition.intent, owner: "Reviewer" } };
  const parsed = parseFactoryDefinition(JSON.stringify(custom));
  assert.ok(parsed.ok);
  assert.ok(formRepresentationDifferences(parsed.definition).some((reason) => reason.includes("intent")));
  const multibyte = JSON.stringify({ ...definition, intent: { ...definition.intent, outcome: "界".repeat(46000) } });
  assert.ok(multibyte.length < MAX_IMPORT_BYTES);
  assert.ok(Buffer.byteLength(multibyte) > MAX_IMPORT_BYTES);
  assert.equal(parseFactoryDefinition(multibyte).ok, false);
  const exact = JSON.stringify(definition).padEnd(MAX_IMPORT_BYTES);
  assert.equal(parseFactoryDefinition(exact).ok, true);
  assert.equal(parseFactoryDefinition(exact + " ").ok, false);
});
