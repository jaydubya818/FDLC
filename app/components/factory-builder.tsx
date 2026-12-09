"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { factoryDefinitionBridge, factoryDefinitionNextSteps } from "../../data/maturity-actions";
import { ArtifactExport } from "./artifact-export";
import { factoryFormErrors, formatFactoryDefinitionJson, formatFactoryDefinitionMarkdown, formatFactoryDefinitionYaml, generateFactoryDefinition, type FactoryForm } from "../../lib/factory-definition";
import { apiRepairPresetV2, assessDefinitionReadiness, compareFactoryDefinitionsV2, definitionToForm, exampleFactoryForm, factoryDefinitionV2Errors, formatFactoryDefinitionV2Json, formatFactoryDefinitionV2Yaml, formRepresentationDifferences, generateFactoryDefinitionV2, parseFactoryDefinition, type FactoryDefinitionV2 } from "../../lib/factory-definition-v2";

const workTypes = ["Dependency upgrade", "Vulnerability remediation", "Test repair", "API migration", "Feature implementation", "Documentation update"];
const authorityOptions = ["Read repositories", "Create branches", "Modify code", "Run tests", "Open pull requests", "Deploy software"];
const verificationOptions = ["Automated tests", "Compilation", "Type checking", "Linting", "Security scanning", "Policy checks", "Schema validation"];
const humanOptions = ["Approve the plan", "Review security boundaries", "Approve architecture changes", "Approve merge", "Approve production deployment"];
const draftKey = "fdlc.factory-definition.draft.v1";

const canonicalValue: Record<string, string> = {
  "Read repositories": "Repository read",
  "Create branches": "Branch creation",
  "Modify code": "Code modification",
  "Run tests": "Test execution",
  "Open pull requests": "Pull request creation",
  "Deploy software": "Deployment",
  "Automated tests": "Tests",
  Compilation: "Compile",
  Linting: "Lint",
  "Approve the plan": "Plan approval",
  "Review security boundaries": "Security boundary",
  "Approve architecture changes": "Architecture change",
  "Approve merge": "Merge",
  "Approve production deployment": "Production deployment",
};

const initialForm: FactoryForm = { workType: "", outcome: "", criteria: "", authority: [], verification: [], humanControls: [] };

type ImportedReviewState = {
  originalText: string;
  originalFormat: "json" | "yaml";
  definition: FactoryDefinitionV2;
  upgradedFrom?: "0.1-draft";
  lossyDifferences: string[];
};

type DraftState =
  | { mode?: "native"; step: number; form: FactoryForm; submitted: boolean; importedReview?: null }
  | { mode: "imported-review"; step: number; form: FactoryForm; submitted: boolean; importedReview: ImportedReviewState; edited?: FactoryDefinitionV2 };

function hasMeaningfulFormWork(form: FactoryForm) {
  return Boolean(form.workType.trim() || form.outcome.trim() || form.criteria.trim() || form.authority.length || form.verification.length || form.humanControls.length);
}

function toggle(values: string[], value: string) { return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]; }
function slugify(value: string) { return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "factory"; }

function focusBuilderSection(section: HTMLElement | null) {
  if (!section) return;
  section.focus({ preventScroll: true });
  section.scrollIntoView({ block: "start", behavior: "instant" });
}

function readDraft(): DraftState | null {
  try {
    const raw = sessionStorage.getItem(draftKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DraftState;
    if (!parsed.form || !Number.isInteger(parsed.step) ||
      ![parsed.form.workType, parsed.form.outcome, parsed.form.criteria].every((value) => typeof value === "string") ||
      ![parsed.form.authority, parsed.form.verification, parsed.form.humanControls].every((value) => Array.isArray(value) && value.every((item) => typeof item === "string"))) return null;
    if (parsed.mode === "imported-review") {
      const review = parsed.importedReview;
      if (!review || typeof review.originalText !== "string" || (review.originalFormat !== "json" && review.originalFormat !== "yaml") || !Array.isArray(review.lossyDifferences) || factoryDefinitionV2Errors(review.definition).length > 0) return null;
      return parsed;
    }
    if (parsed.submitted && factoryFormErrors(parsed.form).length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function FactoryBuilder() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FactoryForm>(initialForm);
  const [submitted, setSubmitted] = useState(false);
  const [importedReview, setImportedReview] = useState<ImportedReviewState | null>(null);
  const [v2Draft, setV2Draft] = useState<FactoryDefinitionV2 | null>(null);
  const [editingV2, setEditingV2] = useState(false);
  const [presetPreview, setPresetPreview] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"example" | "blank" | null>(null);
  const [storageFailed, setStorageFailed] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [importText, setImportText] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const focusOnGenerate = useRef(false);
  const resultRef = useRef<HTMLElement>(null);
  const stepRef = useRef<HTMLElement>(null);
  const errors = useMemo(() => factoryFormErrors(form), [form]);
  const definition = !importedReview && submitted ? generateFactoryDefinition(form) : null;
  const slug = slugify(importedReview?.definition.intent.workType ?? definition?.intent.workType ?? "factory");
  const artifacts = definition ? [
    { id: "markdown", label: "Markdown", filename: `${slug}-factory-definition.md`, mime: "text/markdown", text: formatFactoryDefinitionMarkdown(definition) },
    { id: "json", label: "JSON", filename: `${slug}-factory-definition.json`, mime: "application/json", text: formatFactoryDefinitionJson(definition) },
    { id: "yaml", label: "YAML", filename: `${slug}-factory-definition.yaml`, mime: "text/yaml", text: formatFactoryDefinitionYaml(definition) },
    { id: "json-v02", label: "JSON (v0.2)", filename: `${slug}-factory-definition-0.2.json`, mime: "application/json", text: formatFactoryDefinitionV2Json(generateFactoryDefinitionV2(form)) },
    { id: "yaml-v02", label: "YAML (v0.2)", filename: `${slug}-factory-definition-0.2.yaml`, mime: "text/yaml", text: formatFactoryDefinitionV2Yaml(generateFactoryDefinitionV2(form)) },
  ] : [];
  const activeV2 = v2Draft ?? importedReview?.definition ?? null;
  const v2Diffs = importedReview && v2Draft ? compareFactoryDefinitionsV2(importedReview.definition, v2Draft) : [];
  const v2EditErrors = v2Draft ? factoryDefinitionV2Errors(v2Draft) : [];
  const importedArtifacts = importedReview && activeV2 ? [
    {
      id: "original",
      label: importedReview.upgradedFrom ? `Original v${importedReview.upgradedFrom} (${importedReview.originalFormat.toUpperCase()})` : `Original (${importedReview.originalFormat.toUpperCase()})`,
      filename: `${slug}-factory-definition-original.${importedReview.originalFormat}`,
      mime: importedReview.originalFormat === "json" ? "application/json" : "text/yaml",
      text: importedReview.originalText,
    },
    ...(v2EditErrors.length === 0 ? [
      { id: "json-v02", label: v2Diffs.length ? "Edited JSON (v0.2)" : "JSON (v0.2)", filename: `${slug}-factory-definition-0.2.json`, mime: "application/json", text: formatFactoryDefinitionV2Json(activeV2) },
      { id: "yaml-v02", label: v2Diffs.length ? "Edited YAML (v0.2)" : "YAML (v0.2)", filename: `${slug}-factory-definition-0.2.yaml`, mime: "text/yaml", text: formatFactoryDefinitionV2Yaml(activeV2) },
    ] : []),
  ] : [];

  useEffect(() => {
    const draft = readDraft();
    /* eslint-disable react-hooks/set-state-in-effect -- restore sessionStorage draft after mount */
    if (draft) {
      setStep(Math.max(0, Math.min(4, draft.step)));
      setForm({ ...initialForm, ...draft.form });
      setSubmitted(Boolean(draft.submitted));
      if (draft.mode === "imported-review" && draft.importedReview) {
        setImportedReview(draft.importedReview);
        const restored = draft.edited && !factoryDefinitionV2Errors(draft.edited).length
          ? draft.edited : draft.importedReview.definition;
        setV2Draft(structuredClone(restored));
      }
    }
    if (window.location.hash === "#template=api-repair") {
      setPresetPreview(true);
    }
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: DraftState = importedReview
        ? { mode: "imported-review", step, form, submitted: false, importedReview, edited: v2Draft ?? undefined }
        : { mode: "native", step, form, submitted, importedReview: null };
      sessionStorage.setItem(draftKey, JSON.stringify(payload));
    } catch {
      // Storage is optional; keep the current in-memory draft usable.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStorageFailed(true);
    }
  }, [form, hydrated, importedReview, step, submitted, v2Draft]);

  useEffect(() => {
    if ((submitted || importedReview) && focusOnGenerate.current) {
      focusBuilderSection(resultRef.current);
      focusOnGenerate.current = false;
    }
  }, [importedReview, submitted]);

  function restart(force = false) {
    if (!force && (importedReview || hasMeaningfulFormWork(form))) {
      setConfirmAction("blank");
      return;
    }
    setConfirmAction(null);
    setImportedReview(null);
    setV2Draft(null);
    setEditingV2(false);
    setPresetPreview(false);
    setStep(0);
    setForm(initialForm);
    setSubmitted(false);
    setImportMessage("");
    requestAnimationFrame(() => focusBuilderSection(stepRef.current));
    try { sessionStorage.removeItem(draftKey); } catch { setStorageFailed(true); }
  }
  function loadApiRepairPreset() {
    const originalText = formatFactoryDefinitionV2Json(apiRepairPresetV2);
    focusOnGenerate.current = true;
    setConfirmAction(null);
    setPresetPreview(false);
    setSubmitted(false);
    setImportedReview({
      originalText,
      originalFormat: "json",
      definition: structuredClone(apiRepairPresetV2),
      lossyDifferences: formRepresentationDifferences(apiRepairPresetV2),
    });
    setV2Draft(structuredClone(apiRepairPresetV2));
    setEditingV2(false);
    setImportMessage("Loaded the GET /sum API repair preset (src/add.js only, 2 attempts total).");
  }
  function setList(key: "authority" | "verification" | "humanControls", label: string) {
    const value = canonicalValue[label] ?? label;
    setForm((current) => ({ ...current, [key]: toggle(current[key], value) }));
  }
  function loadExample(force = false) {
    if (!force && hasMeaningfulFormWork(form)) {
      setConfirmAction("example");
      return;
    }
    setConfirmAction(null);
    setImportedReview(null);
    setSubmitted(false);
    setForm(exampleFactoryForm);
    setImportMessage("Loaded the dependency-upgrade example. Edit any step, or continue to see the result.");
    setStep(0);
  }
  function importDefinition() {
    const rawText = importText;
    const result = parseFactoryDefinition(rawText);
    if (!result.ok) {
      setImportMessage(`Could not import: ${result.errors.join("; ")} Your existing draft was not changed.`);
      return;
    }
    const lossyDifferences = formRepresentationDifferences(result.definition);
    const hasCustomFormValues =
      !workTypes.includes(result.definition.intent.workType) ||
      result.definition.authority.some((item) => !Object.values(canonicalValue).includes(item.capability)) ||
      result.definition.verification.some((item) => !verificationOptions.some((opt) => (canonicalValue[opt] ?? opt) === item.check)) ||
      result.definition.humanControls.some((item) => !humanOptions.some((opt) => (canonicalValue[opt] ?? opt) === item.decision));
    const allDifferences = hasCustomFormValues
      ? [...lossyDifferences, "Imported custom work type or checklist labels are not representable in the 5-step form."]
      : lossyDifferences;

    if (allDifferences.length > 0 || result.upgradedFrom) {
      focusOnGenerate.current = true;
      setConfirmAction(null);
      setSubmitted(false);
      setImportedReview({
        originalText: rawText,
        originalFormat: result.originalFormat,
        definition: result.definition,
        upgradedFrom: result.upgradedFrom,
        lossyDifferences: allDifferences,
      });
      setV2Draft(structuredClone(result.definition));
      setEditingV2(false);
      setImportMessage(
        result.upgradedFrom
          ? `Imported from v${result.upgradedFrom}. Review the inferred v0.2 defaults below; your original file is preserved.`
          : "Original v0.2 definition preserved. Review any edits before exporting.",
      );
      return;
    }
    setConfirmAction(null);
    setImportedReview(null);
    setSubmitted(false);
    setForm(definitionToForm(result.definition));
    setImportMessage("Imported a v0.2 Factory Definition that matches the 5-step builder.");
    setStep(0);
  }
  function moveToStep(next: number) {
    setStep(next);
    requestAnimationFrame(() => focusBuilderSection(stepRef.current));
  }

  if (importedReview && activeV2) {
    const reviewed = activeV2;
    const canConvertToForm = !v2EditErrors.length && !v2Diffs.length && !importedReview.lossyDifferences.length && !formRepresentationDifferences(reviewed).length;
    return <section className="factory-result" id="factory-builder" aria-labelledby="factory-result-title" ref={resultRef} tabIndex={-1}>
      {v2EditErrors.length > 0 ? <p role="status">Invalid edits will not be restored on reload. The original is preserved.</p> : storageFailed
        ? <p role="status">Draft could not be saved in this browser. Download your original or v0.2 copy before leaving.</p>
        : <p className="builder-storage-note">Saved in this tab only. Download a copy before closing it.</p>}
      <header>
        <div>
          <p className="section-label">Factory Definition / v{reviewed.version} · {v2Diffs.length ? "Edited v0.2 draft (original preserved)" : "Preserved v0.2 review"}</p>
          <h2 id="factory-result-title">{reviewed.intent.workType}</h2>
        </div>
        <div className="builder-header-actions">
          <button className="button button-dark" onClick={() => setEditingV2((value) => !value)} type="button" aria-expanded={editingV2}>{editingV2 ? "Hide v0.2 field editor" : "Edit fields safely (v0.2)"}</button>
          {v2Diffs.length > 0 && <button className="button button-light" onClick={() => setV2Draft(structuredClone(importedReview.definition))} type="button">Revert edits</button>}
          {canConvertToForm && <button className="button button-light" onClick={() => { setForm(definitionToForm(reviewed)); setImportedReview(null); setV2Draft(null); setStep(0); }} type="button">Edit in 5-step builder</button>}
          <button className="button button-light" onClick={() => restart(false)} type="button">Start a blank draft</button>
        </div>
      </header>
      {confirmAction === "blank" && <div className="callout" role="alert"><strong>Discard preserved import and start a blank draft?</strong><p>Download your original copy first if you still need it.</p><div className="builder-actions"><button className="button button-dark" onClick={() => restart(true)} type="button">Confirm blank draft</button><button className="button button-light" onClick={() => setConfirmAction(null)} type="button">Cancel</button></div></div>}
      {presetPreview && <div className="callout" role="region" aria-label="API repair preset preview"><strong>Bundled preset: GET /sum API repair (v0.2-draft)</strong><p>Writable scope: <code>src/add.js</code> only · Read-only inventory (WO-1) and verification (WO-3) · Max 2 attempts · Human approval required before release. Does not overwrite your preserved draft unless you confirm.</p><div className="builder-actions"><button className="button button-dark" onClick={loadApiRepairPreset} type="button">Load API repair preset</button><button className="button button-light" onClick={() => setPresetPreview(false)} type="button">Keep preserved draft</button></div></div>}
      {editingV2 && (
        <fieldset className="v2-field-editor">
          <legend>Canonical v0.2 field editor (original file stays unchanged)</legend>
          <label htmlFor="v2-outcome">Intent outcome</label>
          <textarea id="v2-outcome" rows={3} value={reviewed.intent.outcome} onChange={(event) => setV2Draft({ ...reviewed, intent: { ...reviewed.intent, outcome: event.target.value } })} />
          <div className="v2-editor-row">
            <div>
              <label htmlFor="v2-max-attempts">Max attempts per Work Order</label>
              <input id="v2-max-attempts" type="number" min={1} max={10} value={reviewed.budgets.maxAttemptsPerWorkOrder} onChange={(event) => setV2Draft({ ...reviewed, budgets: { ...reviewed.budgets, maxAttemptsPerWorkOrder: Number.parseInt(event.target.value, 10) || 1 } })} />
            </div>
            <label className="v2-checkbox-inline">
              <input type="checkbox" checked={reviewed.budgets.stopOnAmbiguity} onChange={(event) => setV2Draft({ ...reviewed, budgets: { ...reviewed.budgets, stopOnAmbiguity: event.target.checked } })} />
              <span>Stop on ambiguity</span>
            </label>
          </div>
          {reviewed.workOrders.map((order, idx) => (
            <div key={order.id}>
              <label htmlFor={`v2-scope-${order.id}`}>{order.id} ({order.name}) writable path scope (comma-separated, leave blank for read-only)</label>
              <input id={`v2-scope-${order.id}`} type="text" value={order.scope.join(", ")} onChange={(event) => {
                const nextScope = event.target.value.split(",").map((s) => s.trim()).filter(Boolean);
                const nextOrders = reviewed.workOrders.map((item, i) => i === idx ? { ...item, scope: nextScope } : item);
                setV2Draft({ ...reviewed, workOrders: nextOrders });
              }} />
            </div>
          ))}
          <label htmlFor="v2-boundaries">Plan boundaries &amp; forbidden changes (one per line)</label>
          <textarea id="v2-boundaries" rows={4} value={reviewed.planBoundaries.join("\n")} onChange={(event) => setV2Draft({ ...reviewed, planBoundaries: event.target.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) })} />
          {reviewed.verification[0] && <>
            <label htmlFor="v2-command">Independent verification command (stored as text; never executed here)</label>
            <input id="v2-command" type="text" value={reviewed.verification[0].command} onChange={(event) => {
              const nextVerification = reviewed.verification.map((item, i) => i === 0 ? { ...item, command: event.target.value } : item);
              setV2Draft({ ...reviewed, verification: nextVerification });
            }} />
          </>}
          {reviewed.humanControls[0] && <>
            <label htmlFor="v2-human-when">Human control trigger ({reviewed.humanControls[0].decision})</label>
            <input id="v2-human-when" type="text" value={reviewed.humanControls[0].when} onChange={(event) => {
              const nextControls = reviewed.humanControls.map((item, i) => i === 0 ? { ...item, when: event.target.value } : item);
              setV2Draft({ ...reviewed, humanControls: nextControls });
            }} />
          </>}
          {v2EditErrors.length > 0 && <div className="callout" role="alert"><strong>Fix validation errors before exporting edited v0.2:</strong><ul>{v2EditErrors.map((err) => <li key={err}>{err}</li>)}</ul></div>}
        </fieldset>
      )}
      {v2Diffs.length > 0 && (
        <aside className="callout" role="status" aria-label="Comparison of proposed edits against original definition">
          <strong>Review changes before exporting ({v2Diffs.length} field{v2Diffs.length === 1 ? "" : "s"} modified)</strong>
          <ul>{v2Diffs.map((entry) => <li key={entry.field}><code>{entry.field}</code>: <s>{entry.before}</s> → <strong>{entry.after}</strong></li>)}</ul>
          <p>Your original file remains available unchanged in the export switcher below.</p>
        </aside>
      )}
      {importedReview.lossyDifferences.length > 0 && !editingV2 && v2Diffs.length === 0 ? (
        <aside className="callout" role="status">
          <strong>Custom limits protected</strong>
          <p>Your original file and exact v0.2 constraints are preserved below without replacing them with generic defaults. Use <strong>Edit fields safely (v0.2)</strong> above to adjust individual fields with a live diff.</p>
          <ul>{importedReview.lossyDifferences.map((diff, index) => <li key={`${diff}-${index}`}>{diff}</li>)}</ul>
        </aside>
      ) : importedReview.upgradedFrom ? (
        <aside className="callout" role="status">
          <strong>Upgraded preview from v{importedReview.upgradedFrom} to v0.2-draft</strong>
          <p>Review the inferred scopes, budgets, and commands below. Your original v{importedReview.upgradedFrom} file remains available to download unchanged, or you can open the upgraded copy in the 5-step builder.</p>
        </aside>
      ) : null}
      <ArtifactExport artifacts={importedArtifacts} copyLabel="Copy preserved artifact" downloadLabel="Download preserved artifact" />
      <ReadinessScorecard definition={reviewed} />
      <div className="factory-result-grid">
        <article className="factory-goal"><span>Intent</span><p>{reviewed.intent.outcome}</p></article>
        <article><span>Acceptance criteria</span><ul>{reviewed.acceptanceCriteria.map((item) => <li key={item.id}><strong>{item.id}:</strong> {item.text} <small>(verifier: {item.verifier})</small></li>)}</ul></article>
        <article><span>Plan boundaries</span><ul>{reviewed.planBoundaries.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></article>
        <article><span>Work orders &amp; scopes</span><ol>{reviewed.workOrders.map((item) => <li key={item.id}><strong>{item.id} · {item.name}</strong><small>{item.outcome} · Scope: {item.scope.length ? item.scope.join(", ") : "read-only (no write paths)"} · Authority: {item.authority.join(", ")}</small></li>)}</ol></article>
        <article><span>Delegated authority &amp; limits</span><ul>{reviewed.authority.map((item, index) => <li key={`${item.capability}-${index}`}><strong>{item.capability}:</strong> {item.limit}</li>)}</ul></article>
        <article><span>Independent verification</span><ul>{reviewed.verification.map((item, index) => <li key={`${item.check}-${index}`}><strong>{item.check}:</strong> <code>{item.command}</code> ({item.independent ? "independent" : "not independent"})</li>)}</ul></article>
        <article><span>Human controls</span><ul>{reviewed.humanControls.map((item, index) => <li key={`${item.decision}-${index}`}><strong>{item.decision}:</strong> {item.when}</li>)}</ul></article>
        <article><span>Budgets &amp; stop conditions</span><ul><li>Max attempts per Work Order: <strong>{reviewed.budgets.maxAttemptsPerWorkOrder}</strong></li><li>Stop on ambiguity: <strong>{reviewed.budgets.stopOnAmbiguity ? "Yes" : "No"}</strong></li></ul></article>
        <article><span>Outcome metrics</span><ul>{reviewed.outcomeMetrics.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></article>
      </div>
      <aside className="callout"><strong>Definition ≠ qualified runtime</strong><p>This document is a reviewable conceptual contract. Commands are stored as text and are never executed here. {factoryDefinitionBridge.definition} {factoryDefinitionBridge.version} {factoryDefinitionBridge.boundary}</p></aside>
    </section>;
  }

  if (definition) {
    return <section className="factory-result" id="factory-builder" aria-labelledby="factory-result-title" ref={resultRef} tabIndex={-1}>
      {storageFailed
        ? <p role="status">Draft could not be saved in this browser. Copy or download your result before leaving.</p>
        : <p className="builder-storage-note">Saved in this tab only. Download a copy before closing it.</p>}
      <header><div><p className="section-label">Factory Definition / v0.2-draft (and legacy v{definition.version})</p><h2 id="factory-result-title">{definition.intent.workType}</h2></div><button className="button button-light" onClick={() => restart(false)} type="button">Start over</button></header>
      {confirmAction === "blank" && <div className="callout" role="alert"><strong>Clear this definition and start over?</strong><p>Copy or download your artifact first if you want to keep it.</p><div className="builder-actions"><button className="button button-dark" onClick={() => restart(true)} type="button">Confirm start over</button><button className="button button-light" onClick={() => setConfirmAction(null)} type="button">Cancel</button></div></div>}
      {presetPreview && <div className="callout" role="region" aria-label="API repair preset preview"><strong>Bundled preset: GET /sum API repair (v0.2-draft)</strong><p>Writable scope: <code>src/add.js</code> only · Read-only inventory (WO-1) and verification (WO-3) · Max 2 attempts · Human approval required before release. Does not overwrite your current draft unless you confirm.</p><div className="builder-actions"><button className="button button-dark" onClick={loadApiRepairPreset} type="button">Load API repair preset</button><button className="button button-light" onClick={() => setPresetPreview(false)} type="button">Keep current draft</button></div></div>}
      <p className="factory-result-success" role="status">Your conceptual Factory Definition is ready. Save the Markdown version for review, or choose JSON (v0.2) / YAML (v0.2).</p>
      <ArtifactExport artifacts={artifacts} copyLabel="Copy Factory Definition" downloadLabel="Download Factory Definition" />
      <ReadinessScorecard definition={generateFactoryDefinitionV2(form)} />
      <div className="factory-result-grid">
        <article className="factory-goal"><span>Intent</span><p>{definition.intent.outcome}</p></article>
        <article><span>Acceptance criteria</span><ul>{definition.acceptanceCriteria.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></article>
        <article><span>Plan boundaries</span><ul>{definition.planBoundaries.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></article>
        <article><span>Candidate Work Orders</span><ol>{definition.candidateWorkOrders.map((item) => <li key={item.name}><strong>{item.name}</strong><small>{item.outcome}</small></li>)}</ol></article>
        <article><span>Required capabilities</span><ul>{definition.requiredCapabilities.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></article>
        <article><span>Delegated authority</span><ul>{definition.authority.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></article>
        <article><span>Verification contract</span><ul>{definition.verificationContract.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></article>
        <article><span>Human controls</span><ul>{definition.humanControls.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></article>
        <article><span>Outcome metrics</span><ul>{definition.outcomeMetrics.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></article>
      </div>
      <aside className="callout"><strong>What to do with it</strong><p>Keep it with the work as the reviewable design, then exercise the same contracts in the Reference Lab. The Lab runs its own sample fixture; compare its rules with yours. Markdown is for people; JSON (v0.2) and YAML (v0.2) follow the <a href="/schemas/factory-definition-0.2.json">published v0.2 schema</a>. It is not an executable manifest for any particular runtime or a formal FDLC Specification document. {factoryDefinitionBridge.definition} {factoryDefinitionBridge.version} {factoryDefinitionBridge.boundary}</p></aside>
      <nav className="factory-result-actions" aria-label="Continue from Factory Definition">
        {factoryDefinitionNextSteps.map(([href, label], index) => href.startsWith("/guide")
          ? <a className={index === 0 ? "button button-dark" : "text-action"} href={href} key={href}>{label}</a>
          : <Link className={index === 0 ? "button button-dark" : "text-action"} href={href} key={href}>{label}</Link>)}
        <Link className="text-action" href="/factory-skills">Try the optional Factory Skills starter kit →</Link>
      </nav>
    </section>;
  }

  const panels = [
    <div className="builder-question" key="outcome"><label htmlFor="work-type">What engineering outcome are you trying to produce?</label><p>Choose a bounded class, then state the concrete result.</p><select id="work-type" onChange={(event) => setForm((current) => ({ ...current, workType: event.target.value }))} value={form.workType}><option value="">Choose a work type</option>{workTypes.map((item) => <option key={item}>{item}</option>)}</select><label className="sub-label" htmlFor="outcome">Describe the outcome</label><textarea id="outcome" onChange={(event) => setForm((current) => ({ ...current, outcome: event.target.value }))} placeholder="Upgrade the payments SDK across three services without changing public API behavior." rows={4} value={form.outcome} /></div>,
    <div className="builder-question" key="criteria"><label htmlFor="criteria">What proves the work succeeded?</label><p>Add one acceptance criterion per line. Prefer observable outcomes over implementation instructions.</p><textarea id="criteria" onChange={(event) => setForm((current) => ({ ...current, criteria: event.target.value }))} placeholder={"All existing contract tests pass\nNo deprecated SDK imports remain\nThe rollback path is documented"} rows={7} value={form.criteria} /></div>,
    <Checklist key="authority" legend="What may the factory do?" options={authorityOptions} selected={form.authority} onToggle={(value) => setList("authority", value)} />,
    <Checklist key="verification" legend="Which checks can prove the result?" options={verificationOptions} selected={form.verification} onToggle={(value) => setList("verification", value)} />,
    <Checklist key="human" legend="Which decisions still require a person?" options={humanOptions} selected={form.humanControls} onToggle={(value) => setList("humanControls", value)} />,
  ];

  const stepErrors = [
    errors.filter((error) => error.includes("work type") || error.includes("engineering outcome")),
    errors.filter((error) => error.includes("acceptance")),
    errors.filter((error) => error.includes("authority")),
    errors.filter((error) => error.includes("verification")),
    errors.filter((error) => error.includes("human")),
  ][step];
  const stepValid = stepErrors.length === 0;
  return <section aria-label={`Factory Definition builder, step ${step + 1} of 5`} className="factory-builder" id="factory-builder" ref={stepRef} tabIndex={-1}>
    {storageFailed
      ? <p role="status">Draft could not be saved in this browser. Keep this page open until you export your result.</p>
      : <p className="builder-storage-note">Saved in this tab. Download a copy before closing it.</p>}
    <div className="builder-progress"><span>Step {step + 1} of 5</span><div aria-hidden="true"><i style={{ width: `${((step + 1) / 5) * 100}%` }} /></div></div>
    <div className="builder-import">
      <button className="button button-light" onClick={() => loadExample(false)} type="button">Load dependency example</button>
      <button className="button button-light" onClick={() => setPresetPreview(true)} type="button">Preview GET /sum API preset</button>
      <details><summary>Import a Factory Definition (JSON or YAML, v0.1 or v0.2)</summary>
        <label htmlFor="import-definition">Paste a definition</label>
        <textarea id="import-definition" rows={6} value={importText} onChange={(event) => setImportText(event.target.value)} />
        <button className="button button-light" disabled={!importText.trim()} onClick={importDefinition} type="button">Import</button>
      </details>
      {presetPreview && <div className="callout" role="region" aria-label="API repair preset preview"><strong>Bundled preset: GET /sum API repair (v0.2-draft)</strong><p>Writable scope: <code>src/add.js</code> only · Read-only inventory (WO-1) and verification (WO-3) · Max 2 attempts · Human approval required before release. Does not overwrite your current draft unless you confirm.</p><div className="builder-actions"><button className="button button-dark" onClick={loadApiRepairPreset} type="button">Load API repair preset</button><button className="button button-light" onClick={() => setPresetPreview(false)} type="button">Keep current draft</button></div></div>}
      {confirmAction === "example" && <div className="callout" role="alert"><strong>Replace your current draft with the dependency-upgrade example?</strong><p>Your current answers in this tab will be replaced.</p><div className="builder-actions"><button className="button button-dark" onClick={() => loadExample(true)} type="button">Confirm replace</button><button className="button button-light" onClick={() => setConfirmAction(null)} type="button">Cancel</button></div></div>}
      {importMessage && <p role="status">{importMessage}</p>}
    </div>
    {panels[step]}
    <div className={`builder-validation${stepValid ? " is-valid" : ""}`} aria-live="polite"><strong>{stepValid ? "Ready to continue" : "Required before continuing"}</strong>{stepErrors.length > 0 && <ul>{stepErrors.map((error) => <li key={error}>{error}</li>)}</ul>}</div>
    <div className="builder-actions"><button className="button button-light" disabled={step === 0} onClick={() => moveToStep(step - 1)} type="button">Previous</button>{step < 4 ? <button className="button button-dark" disabled={!stepValid} onClick={() => moveToStep(step + 1)} type="button">Continue</button> : <button className="button button-dark" disabled={!stepValid} onClick={() => { focusOnGenerate.current = true; setSubmitted(true); }} type="button">Generate Factory Definition</button>}</div>
  </section>;
}

function ReadinessScorecard({ definition }: { definition: FactoryDefinitionV2 }) {
  const checks = assessDefinitionReadiness(definition);
  const passed = checks.filter((item) => item.ok).length;
  return (
    <section className="readiness-scorecard" aria-label="Defensible factory definition readiness scorecard">
      <header>
        <span>Review readiness scorecard</span>
        <strong>{passed} / {checks.length} safeguards satisfied</strong>
      </header>
      <ul>
        {checks.map((item) => (
          <li key={item.id} className={item.ok ? "is-pass" : "is-warn"}>
            <span aria-hidden="true">{item.ok ? "✓" : "!"}</span>
            <div>
              <strong>{item.label}</strong>
              <small>{item.detail}</small>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Checklist({ legend, options, selected, onToggle }: { legend: string; options: string[]; selected: string[]; onToggle: (value: string) => void }) {
  return <fieldset className="builder-checklist"><legend>{legend}</legend><p>Select every boundary that applies. FDLC records these as explicit authority, verification, or human-control constraints.</p><div>{options.map((option) => { const value = canonicalValue[option] ?? option; return <label className={selected.includes(value) ? "is-selected" : ""} key={option}><input checked={selected.includes(value)} onChange={() => onToggle(option)} type="checkbox" /><span aria-hidden="true">{selected.includes(value) ? "✓" : "+"}</span><strong>{option}</strong></label>; })}</div></fieldset>;
}
