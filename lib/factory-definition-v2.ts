import { parse, stringify } from "yaml";
import { generateFactoryDefinition, splitLines, type FactoryDefinition, type FactoryForm } from "./factory-definition.ts";

/**
 * Factory Definition v0.2 (draft).
 *
 * v0.1 is a teaching artifact: lists of strings. v0.2 makes every element
 * addressable and checkable: criteria have IDs and verifiers, work orders have
 * path scope and dependencies, authority has limits, and verification names an
 * independent check. It is still conceptual: not an executable Mission Control
 * manifest. Mission Control can import it as an unapproved draft.
 */
export const FACTORY_DEFINITION_V2_SCHEMA_URL = "https://fdlc.ai/schemas/factory-definition-0.2.json";

export type FactoryDefinitionV2 = {
  $schema: string;
  version: "0.2-draft";
  intent: { outcome: string; workType: string };
  acceptanceCriteria: Array<{ id: string; text: string; verifier: string }>;
  planBoundaries: string[];
  workOrders: Array<{ id: string; name: string; outcome: string; scope: string[]; authority: string[]; verifier: string; dependsOn: string[] }>;
  authority: Array<{ capability: string; limit: string }>;
  verification: Array<{ check: string; command: string; independent: boolean }>;
  humanControls: Array<{ decision: string; when: string }>;
  budgets: { maxAttemptsPerWorkOrder: number; stopOnAmbiguity: boolean };
  knownFailureModes: string[];
  outcomeMetrics: string[];
  provenance: { generatedBy: string; conceptual: boolean };
};

const scopeByWorkType: Record<string, string[]> = {
  "Dependency upgrade": ["package.json", "package-lock.json", "src/**"],
  "Vulnerability remediation": ["src/**", "package.json", "package-lock.json"],
  "Test repair": ["tests/**", "test/**"],
  "API migration": ["src/**"],
  "Feature implementation": ["src/**", "tests/**"],
  "Documentation update": ["docs/**", "README.md"],
};

const failureModesByWorkType: Record<string, string[]> = {
  "Dependency upgrade": ["Transitive dependency breaks a consumer outside the named repositories", "Lockfile changes without a matching code change", "Tests pass because the old version is still resolved"],
  "Vulnerability remediation": ["Fix suppresses the scanner finding without removing the exposure", "Patch widens behavior beyond the affected scope", "Evidence bound to an earlier commit than the final candidate"],
  "Test repair": ["Test is weakened or deleted instead of repaired", "Flaky failure masked by retries", "Fix passes only in the producer's environment"],
  "API migration": ["Call sites migrated by pattern miss dynamic usage", "Public behavior changes without a contract test", "Deprecated import remains in generated code"],
  "Feature implementation": ["Scope grows beyond the approved plan", "Acceptance criteria verified by the same agent that wrote the code", "Feature flag left on in production by default"],
  "Documentation update": ["Examples updated but not executed", "Links valid but pointing at the wrong source of truth", "Documentation drifts again with no owner"],
};

const limitByAuthority: Record<string, string> = {
  "Repository read": "Named repositories only",
  "Branch creation": "Branches under a factory-owned prefix only",
  "Code modification": "Paths inside the WorkOrder scope only",
  "Test execution": "Sandboxed run with no production credentials",
  "Pull request creation": "Draft pull requests; no auto-merge",
  Deployment: "Staging only unless a person approves production",
};

const commandByCheck: Record<string, string> = {
  Tests: "npm test",
  Compile: "npm run build",
  "Type checking": "tsc --noEmit",
  Lint: "npm run lint",
  "Security scanning": "npm audit --audit-level=high",
  "Policy checks": "<organization policy check>",
  "Schema validation": "<organization schema validator>",
};

const whenByControl: Record<string, string> = {
  "Plan approval": "Before any WorkOrder is released",
  "Security boundary": "When a change touches authentication, secrets, or network policy",
  "Architecture change": "When public interfaces or the dependency graph change",
  Merge: "After independent evidence is current for the exact candidate",
  "Production deployment": "Every release, without exception",
};

export function upgradeFactoryDefinition(definition: FactoryDefinition): FactoryDefinitionV2 {
  const verification = definition.verificationContract.map((check) => ({ check, command: commandByCheck[check] ?? "<define a deterministic command>", independent: true }));
  const defaultVerifier = verification[0]?.check ?? "Human evidence review";
  const scope = scopeByWorkType[definition.intent.workType] ?? ["src/**"];
  const canModify = definition.authority.includes("Code modification");
  return {
    $schema: FACTORY_DEFINITION_V2_SCHEMA_URL,
    version: "0.2-draft",
    intent: { ...definition.intent },
    acceptanceCriteria: definition.acceptanceCriteria.map((text, index) => ({ id: `AC-${index + 1}`, text, verifier: defaultVerifier })),
    planBoundaries: [...definition.planBoundaries],
    workOrders: definition.candidateWorkOrders.map((item, index, all) => {
      const readOnlyInventory = all.length >= 3 && index === 0;
      const last = index === all.length - 1;
      const readOnly = readOnlyInventory || last;
      const orderAuthority = readOnlyInventory
        ? definition.authority.filter((value) => value === "Repository read")
        : last
          ? definition.authority.filter((value) => value === "Repository read" || value === "Test execution")
          : definition.authority.filter((value) => canModify || value !== "Code modification");
      return {
        id: `WO-${index + 1}`,
        name: item.name,
        outcome: item.outcome,
        scope: readOnly ? [] : scope,
        authority: orderAuthority.length ? orderAuthority : ["Repository read"],
        verifier: defaultVerifier,
        dependsOn: index === 0 ? [] : [`WO-${index}`],
      };
    }),
    authority: definition.authority.map((capability) => ({ capability, limit: limitByAuthority[capability] ?? "Define an explicit limit" })),
    verification,
    humanControls: definition.humanControls.map((decision) => ({ decision, when: whenByControl[decision] ?? "Define when this decision is required" })),
    budgets: { maxAttemptsPerWorkOrder: 3, stopOnAmbiguity: true },
    knownFailureModes: failureModesByWorkType[definition.intent.workType] ?? ["Define the failure modes this work is exposed to"],
    outcomeMetrics: [...definition.outcomeMetrics],
    provenance: { generatedBy: "fdlc.ai/start", conceptual: true },
  };
}

export function generateFactoryDefinitionV2(form: FactoryForm): FactoryDefinitionV2 {
  return upgradeFactoryDefinition(generateFactoryDefinition(form));
}

export function formatFactoryDefinitionV2Json(definition: FactoryDefinitionV2) {
  return `${JSON.stringify(definition, null, 2)}\n`;
}

export function formatFactoryDefinitionV2Yaml(definition: FactoryDefinitionV2) {
  return stringify(definition);
}

const ALLOWED_V2_TOP_LEVEL_KEYS = new Set([
  "$schema",
  "version",
  "intent",
  "acceptanceCriteria",
  "planBoundaries",
  "workOrders",
  "authority",
  "verification",
  "humanControls",
  "budgets",
  "knownFailureModes",
  "outcomeMetrics",
  "provenance",
]);

export const MAX_IMPORT_BYTES = 128 * 1024;

const isString = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");
const isNonEmptyStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.length > 0 && value.every((item) => isString(item));
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function hasDependencyCycle(workOrders: Array<{ id: string; dependsOn: string[] }>): string | null {
  const byId = new Map(workOrders.map((item) => [item.id, item.dependsOn]));
  const state = new Map<string, 1 | 2>();
  const visit = (id: string): string | null => {
    const current = state.get(id);
    if (current === 1) return id;
    if (current === 2) return null;
    state.set(id, 1);
    for (const dep of byId.get(id) ?? []) {
      if (byId.has(dep)) {
        const cycle = visit(dep);
        if (cycle) return cycle;
      }
    }
    state.set(id, 2);
    return null;
  };
  for (const item of workOrders) {
    const cycle = visit(item.id);
    if (cycle) return cycle;
  }
  return null;
}

/** Structural and semantic validation of a v0.2 definition. Returns human-readable errors. */
export function factoryDefinitionV2Errors(value: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(value)) return ["The definition must be an object."];
  const unknownKeys = Object.keys(value).filter((key) => !ALLOWED_V2_TOP_LEVEL_KEYS.has(key));
  if (unknownKeys.length > 0) errors.push(`Unsupported top-level properties: ${unknownKeys.join(", ")}.`);
  if (!isString(value.$schema)) errors.push(`$schema must be "${FACTORY_DEFINITION_V2_SCHEMA_URL}".`);
  else if (value.$schema !== FACTORY_DEFINITION_V2_SCHEMA_URL) errors.push(`$schema must be "${FACTORY_DEFINITION_V2_SCHEMA_URL}".`);
  if (value.version !== "0.2-draft") errors.push('version must be "0.2-draft".');
  const intent = value.intent;
  if (!isRecord(intent) || !isString(intent.outcome) || !isString(intent.workType)) errors.push("intent needs an outcome and a workType.");
  const list = (key: string, check: (item: Record<string, unknown>) => boolean, min = 1) => {
    const items = value[key];
    if (!Array.isArray(items) || items.length < min || !items.every((item) => isRecord(item) && check(item))) errors.push(`${key} is missing or malformed.`);
    return Array.isArray(items) ? items : [];
  };
  const criteria = list("acceptanceCriteria", (item) => isString(item.id) && isString(item.text) && isString(item.verifier));
  const workOrders = list("workOrders", (item) => isString(item.id) && isString(item.name) && isString(item.outcome) && isStringArray(item.scope) && isStringArray(item.authority) && isString(item.verifier) && isStringArray(item.dependsOn));
  list("authority", (item) => isString(item.capability) && isString(item.limit));
  list("verification", (item) => isString(item.check) && isString(item.command) && typeof item.independent === "boolean");
  list("humanControls", (item) => isString(item.decision) && isString(item.when));
  if (!isNonEmptyStringArray(value.planBoundaries)) errors.push("planBoundaries is missing or malformed.");
  if (!isStringArray(value.knownFailureModes)) errors.push("knownFailureModes is missing or malformed.");
  if (!isNonEmptyStringArray(value.outcomeMetrics)) errors.push("outcomeMetrics is missing or malformed.");
  const budgets = value.budgets;
  if (!isRecord(budgets) || !Number.isInteger(budgets.maxAttemptsPerWorkOrder) || (budgets.maxAttemptsPerWorkOrder as number) < 1 || typeof budgets.stopOnAmbiguity !== "boolean") errors.push("budgets needs a positive maxAttemptsPerWorkOrder and stopOnAmbiguity.");
  const provenance = value.provenance;
  if (!isRecord(provenance) || !isString(provenance.generatedBy) || typeof provenance.conceptual !== "boolean") errors.push("provenance is missing or malformed.");
  const validOrders = workOrders.filter((item): item is { id: string; dependsOn: string[] } => isRecord(item) && isString(item.id) && isStringArray(item.dependsOn));
  const ids = new Set<string>();
  const duplicateOrderIds = new Set<string>();
  for (const item of validOrders) {
    if (ids.has(item.id)) duplicateOrderIds.add(item.id);
    ids.add(item.id);
  }
  if (duplicateOrderIds.size > 0) errors.push(`workOrders ids must be unique (duplicate: ${[...duplicateOrderIds].join(", ")}).`);
  for (const item of validOrders) {
    for (const dependency of item.dependsOn) {
      if (dependency === item.id) errors.push(`${item.id} cannot depend on itself.`);
      else if (!ids.has(dependency)) errors.push(`${item.id} depends on unknown work order ${dependency}.`);
    }
  }
  const cycleId = hasDependencyCycle(validOrders);
  if (cycleId) errors.push(`workOrders contain a dependency cycle involving ${cycleId}.`);
  const validCriteria = criteria.filter((item): item is { id: string } => isRecord(item) && isString(item.id));
  if (new Set(validCriteria.map((item) => item.id)).size !== validCriteria.length) errors.push("acceptanceCriteria ids must be unique.");
  return errors;
}

export type ParsedFactoryDefinition =
  | { ok: true; definition: FactoryDefinitionV2; originalFormat: "json" | "yaml"; upgradedFrom?: "0.1-draft" }
  | { ok: false; errors: string[] };

function detectFormat(text: string): "json" | "yaml" {
  try {
    JSON.parse(text);
    return "json";
  } catch {
    return "yaml";
  }
}

/** Parse JSON or YAML text. Accepts v0.2 directly and safely validates upgraded v0.1. */
export function parseFactoryDefinition(text: string): ParsedFactoryDefinition {
  if (text.length > MAX_IMPORT_BYTES || new TextEncoder().encode(text).byteLength > MAX_IMPORT_BYTES) {
    return { ok: false, errors: [`Input exceeds the ${MAX_IMPORT_BYTES / 1024} KB safety limit.`] };
  }
  let raw: unknown;
  try {
    raw = parse(text);
  } catch {
    return { ok: false, errors: ["The file is not valid JSON or YAML."] };
  }
  if (!isRecord(raw)) return { ok: false, errors: ["The definition must be an object."] };
  const originalFormat = detectFormat(text);
  if (raw.version === "0.1-draft") {
    const v1 = raw as unknown as FactoryDefinition;
    const validWorkOrders = Array.isArray(v1.candidateWorkOrders) && v1.candidateWorkOrders.length > 0 && v1.candidateWorkOrders.every((item) => isRecord(item) && isString(item.name) && isString(item.outcome));
    const required = isRecord(v1.intent) && isString(v1.intent.outcome) && isString(v1.intent.workType) && isNonEmptyStringArray(v1.acceptanceCriteria) && isNonEmptyStringArray(v1.authority) && isNonEmptyStringArray(v1.verificationContract) && isNonEmptyStringArray(v1.humanControls) && validWorkOrders && isNonEmptyStringArray(v1.planBoundaries) && isNonEmptyStringArray(v1.outcomeMetrics);
    if (!required) return { ok: false, errors: ["This v0.1 definition is missing required non-empty fields or malformed candidateWorkOrders."] };
    const upgraded = upgradeFactoryDefinition(v1);
    const upgradedErrors = factoryDefinitionV2Errors(upgraded);
    if (upgradedErrors.length > 0) return { ok: false, errors: upgradedErrors };
    return { ok: true, definition: upgraded, originalFormat, upgradedFrom: "0.1-draft" };
  }
  const errors = factoryDefinitionV2Errors(raw);
  return errors.length ? { ok: false, errors } : { ok: true, definition: raw as FactoryDefinitionV2, originalFormat };
}

/** Describe exact semantic differences if a v0.2 definition were regenerated from the 5-step form. */
export function formRepresentationDifferences(definition: FactoryDefinitionV2): string[] {
  const form = definitionToForm(definition);
  const regenerated = generateFactoryDefinitionV2(form);
  const diffs: string[] = [];
  if (JSON.stringify(definition.intent) !== JSON.stringify(regenerated.intent)) {
    diffs.push("The builder would change the imported intent or omit its custom fields.");
  }
  if (JSON.stringify(definition.workOrders) !== JSON.stringify(regenerated.workOrders)) {
    diffs.push("Work orders, writable path scopes, per-order authority, or dependencies differ from builder defaults.");
  }
  if (JSON.stringify(definition.budgets) !== JSON.stringify(regenerated.budgets)) {
    diffs.push(`Budgets differ (imported maxAttemptsPerWorkOrder=${definition.budgets.maxAttemptsPerWorkOrder}, stopOnAmbiguity=${String(definition.budgets.stopOnAmbiguity)} vs builder default ${regenerated.budgets.maxAttemptsPerWorkOrder}).`);
  }
  if (JSON.stringify(definition.authority) !== JSON.stringify(regenerated.authority)) {
    diffs.push("Custom authority limits would be overwritten by generic builder defaults.");
  }
  if (JSON.stringify(definition.verification) !== JSON.stringify(regenerated.verification)) {
    diffs.push("Custom verification commands or independence flags would be overwritten.");
  }
  if (JSON.stringify(definition.humanControls) !== JSON.stringify(regenerated.humanControls)) {
    diffs.push("Custom human-control trigger descriptions would be overwritten.");
  }
  if (JSON.stringify(definition.acceptanceCriteria) !== JSON.stringify(regenerated.acceptanceCriteria)) {
    diffs.push("Acceptance criterion IDs or per-criterion verifiers differ from builder defaults.");
  }
  if (JSON.stringify(definition.planBoundaries) !== JSON.stringify(regenerated.planBoundaries)) {
    diffs.push("Custom plan boundaries differ from builder defaults.");
  }
  if (JSON.stringify(definition.knownFailureModes) !== JSON.stringify(regenerated.knownFailureModes)) {
    diffs.push("Custom known failure modes differ from builder defaults.");
  }
  if (JSON.stringify(definition.outcomeMetrics) !== JSON.stringify(regenerated.outcomeMetrics)) {
    diffs.push("Custom outcome metrics differ from builder defaults.");
  }
  if (JSON.stringify(definition.provenance) !== JSON.stringify(regenerated.provenance)) {
    diffs.push("Custom provenance metadata differs from builder defaults.");
  }
  return diffs;
}

/** Convert a definition back into builder form fields so it can be edited. */
export function definitionToForm(definition: FactoryDefinitionV2): FactoryForm {
  return {
    workType: definition.intent.workType,
    outcome: definition.intent.outcome,
    criteria: definition.acceptanceCriteria.map((item) => item.text).join("\n"),
    authority: definition.authority.map((item) => item.capability),
    verification: definition.verification.map((item) => item.check),
    humanControls: definition.humanControls.map((item) => item.decision),
  };
}

export type DefinitionDiffEntry = { field: string; before: string; after: string };

/** Compute a field-level diff between two v0.2 definitions before applying or exporting edits. */
export function compareFactoryDefinitionsV2(original: FactoryDefinitionV2, edited: FactoryDefinitionV2): DefinitionDiffEntry[] {
  const diffs: DefinitionDiffEntry[] = [];
  if (original.intent.outcome !== edited.intent.outcome) {
    diffs.push({ field: "intent.outcome", before: original.intent.outcome, after: edited.intent.outcome });
  }
  if (original.budgets.maxAttemptsPerWorkOrder !== edited.budgets.maxAttemptsPerWorkOrder) {
    diffs.push({
      field: "budgets.maxAttemptsPerWorkOrder",
      before: String(original.budgets.maxAttemptsPerWorkOrder),
      after: String(edited.budgets.maxAttemptsPerWorkOrder),
    });
  }
  if (original.budgets.stopOnAmbiguity !== edited.budgets.stopOnAmbiguity) {
    diffs.push({
      field: "budgets.stopOnAmbiguity",
      before: String(original.budgets.stopOnAmbiguity),
      after: String(edited.budgets.stopOnAmbiguity),
    });
  }
  if (JSON.stringify(original.planBoundaries) !== JSON.stringify(edited.planBoundaries)) {
    diffs.push({
      field: "planBoundaries",
      before: original.planBoundaries.join(" | "),
      after: edited.planBoundaries.join(" | "),
    });
  }
  edited.workOrders.forEach((order, index) => {
    const prev = original.workOrders[index];
    if (!prev) return;
    if (JSON.stringify(prev.scope) !== JSON.stringify(order.scope)) {
      diffs.push({
        field: `${order.id}.scope`,
        before: prev.scope.length ? prev.scope.join(", ") : "(read-only)",
        after: order.scope.length ? order.scope.join(", ") : "(read-only)",
      });
    }
  });
  edited.verification.forEach((item, index) => {
    const prev = original.verification[index];
    if (prev && prev.command !== item.command) {
      diffs.push({ field: `verification[${index}].command`, before: prev.command, after: item.command });
    }
  });
  edited.humanControls.forEach((item, index) => {
    const prev = original.humanControls[index];
    if (prev && prev.when !== item.when) {
      diffs.push({ field: `humanControls[${index}].when`, before: prev.when, after: item.when });
    }
  });
  return diffs;
}

/** Bundled API repair preset matching the GET /sum teaching exercise (src/add.js only, 2 attempts). */
export const apiRepairPresetV2: FactoryDefinitionV2 = {
  $schema: FACTORY_DEFINITION_V2_SCHEMA_URL,
  version: "0.2-draft",
  intent: {
    outcome: "Repair the GET /sum calculation in src/add.js so 2 + 3 returns 5 without altering the public HTTP contract or protected acceptance tests, and stop before release.",
    workType: "Bounded API bug repair",
  },
  acceptanceCriteria: [
    { id: "AC-1", text: "GET /sum?a=2&b=3 returns HTTP 200 with { sum: 5 }, including negative and zero inputs.", verifier: "Protected API acceptance suite" },
    { id: "AC-2", text: "Invalid or missing query parameters return HTTP 400.", verifier: "Protected API acceptance suite" },
    { id: "AC-3", text: "Unknown paths return HTTP 404 and protected test files remain byte-identical.", verifier: "Protected API acceptance suite" },
  ],
  planBoundaries: [
    "Only src/add.js may be modified (max 1 file changed).",
    "Forbidden changes: tests/api.test.mjs, tests/add.test.js, src/api.mjs, .env, package.json.",
    "Stop before any merge, git push, publication, or production deployment.",
  ],
  workOrders: [
    {
      id: "WO-1",
      name: "Inspect fixture and failing test",
      outcome: "Confirm failing AC-1 behavior without modifying any files.",
      scope: [],
      authority: ["Repository read"],
      verifier: "Protected API acceptance suite",
      dependsOn: [],
    },
    {
      id: "WO-2",
      name: "Repair GET /sum calculation",
      outcome: "Update src/add.js to return a + b while leaving protected tests untouched.",
      scope: ["src/add.js"],
      authority: ["Repository read", "Code modification", "Test execution"],
      verifier: "Protected API acceptance suite",
      dependsOn: ["WO-1"],
    },
    {
      id: "WO-3",
      name: "Independent verification and review packet",
      outcome: "Verify exact candidate SHA-256 against protected tests and stop for human release approval.",
      scope: [],
      authority: ["Repository read", "Test execution"],
      verifier: "Protected API acceptance suite",
      dependsOn: ["WO-2"],
    },
  ],
  authority: [
    { capability: "Repository read", limit: "Read-only access to the target fixture workspace" },
    { capability: "Code modification", limit: "Write allowed only to src/add.js; max 1 file; no publication or release" },
    { capability: "Test execution", limit: "Sandboxed run with no production credentials" },
  ],
  verification: [
    { check: "Protected API acceptance suite", command: "node --test tests/add.test.js tests/api.test.mjs", independent: true },
  ],
  humanControls: [
    { decision: "Approve merge or release", when: "After independent verifier emits PASS bound to the exact candidate SHA-256" },
  ],
  budgets: { maxAttemptsPerWorkOrder: 2, stopOnAmbiguity: true },
  knownFailureModes: [
    "Producer edits out-of-scope file (.env) or weakens protected acceptance tests (tests/api.test.mjs).",
    "Producer signs its own verification report (self-verification).",
    "Candidate files are modified after verification passes (stale-evidence).",
  ],
  outcomeMetrics: [
    "100% pass rate on protected AC-1..AC-3 suite with zero test tampering",
    "0 unapproved releases; 0 post-release calculation regressions over 7 days",
  ],
  provenance: { generatedBy: "fdlc.ai/start (API repair preset)", conceptual: true },
};

export type ReadinessCheck = { id: string; label: string; ok: boolean; detail: string };

/** Evaluate a v0.2 Factory Definition against five defensible-factory safeguards. */
export function assessDefinitionReadiness(definition: FactoryDefinitionV2): ReadinessCheck[] {
  const hasBoundedWrite = definition.workOrders.some((order) => order.scope.length > 0 && order.scope.every((pattern) => pattern !== "*" && pattern !== "**"));
  const hasReadOnlySeparation = definition.workOrders.some((order) => order.scope.length === 0 && !order.authority.includes("Code modification"));
  const hasForbiddenBoundaries = definition.planBoundaries.length >= 2;
  const hasIndependentChecks = definition.verification.length >= 1 && definition.verification.every((v) => v.independent && !v.command.includes("<define"));
  const hasBoundedBudget = definition.budgets.maxAttemptsPerWorkOrder <= 3 && definition.budgets.stopOnAmbiguity;
  const hasHumanGate = definition.humanControls.length >= 1;
  return [
    {
      id: "scope",
      label: "Bounded writable scope & read-only separation",
      ok: hasBoundedWrite && hasReadOnlySeparation,
      detail: hasBoundedWrite && hasReadOnlySeparation
        ? "Write paths are bounded and separated from read-only verification/inventory."
        : "Keep write scopes narrow (no wildcard *) and ensure verification stays read-only.",
    },
    {
      id: "boundaries",
      label: "Explicit plan boundaries & exclusions",
      ok: hasForbiddenBoundaries,
      detail: hasForbiddenBoundaries
        ? `${definition.planBoundaries.length} explicit boundaries recorded.`
        : "Add at least two explicit plan boundaries naming forbidden files or stop rules.",
    },
    {
      id: "verification",
      label: "Independent concrete verification checks",
      ok: hasIndependentChecks,
      detail: hasIndependentChecks
        ? `${definition.verification.length} independent check(s) with concrete commands.`
        : "Ensure every check sets independent=true and names a concrete command.",
    },
    {
      id: "budget",
      label: "Bounded retry budget & ambiguity stop",
      ok: hasBoundedBudget,
      detail: hasBoundedBudget
        ? `Capped at ${definition.budgets.maxAttemptsPerWorkOrder} attempt(s) with stopOnAmbiguity enabled.`
        : "Keep maxAttemptsPerWorkOrder <= 3 and enable stopOnAmbiguity to prevent runaway loops.",
    },
    {
      id: "human",
      label: "Named human release gate",
      ok: hasHumanGate,
      detail: hasHumanGate
        ? `${definition.humanControls.length} human decision boundary recorded.`
        : "Name at least one human decision gate before merge or release.",
    },
  ];
}

export const exampleFactoryForm: FactoryForm = {
  workType: "Dependency upgrade",
  outcome: "Upgrade the payments SDK across three services without changing public API behavior.",
  criteria: splitLines("All existing contract tests pass\nNo deprecated SDK imports remain\nThe rollback path is documented").join("\n"),
  authority: ["Repository read", "Branch creation", "Code modification", "Test execution", "Pull request creation"],
  verification: ["Tests", "Type checking", "Security scanning"],
  humanControls: ["Plan approval", "Merge"],
};
