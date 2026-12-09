"use client";

import { useState } from "react";

type CheckQuestion = {
  id: string;
  prompt: string;
  options: readonly { id: string; label: string; correct: boolean; feedback: string }[];
};

const QUESTIONS: readonly CheckQuestion[] = [
  {
    id: "retain-failure",
    prompt: "1. Attempt 1 failed AC-1, then Attempt 2 fixed src/add.js and passed. What should happen to Attempt 1's evidence (EV-1)?",
    options: [
      {
        id: "overwrite",
        label: "Replace EV-1 with EV-2 so the review packet stays clean.",
        correct: false,
        feedback: "Unsafe: overwriting EV-1 hides what failed and lets a retry look like a clean first pass.",
      },
      {
        id: "retain",
        label: "Keep EV-1 permanently attached to Attempt 1 alongside EV-2 for Attempt 2.",
        correct: true,
        feedback: "Correct: retaining failed attempts preserves audit lineage and feeds future evaluation cases.",
      },
    ],
  },
  {
    id: "stale-sha",
    prompt: "2. Candidate B passed independent checks. Before merge, someone adds a comment to src/add.js, creating Candidate C. Can B's report authorize C?",
    options: [
      {
        id: "reuse",
        label: "Yes — comments do not change behavior, so B's PASS still counts.",
        correct: false,
        feedback: "Unsafe: any byte change creates a new Candidate digest. B's evidence stays bound to B and is stale for C.",
      },
      {
        id: "reverify",
        label: "No — reject B's report for C, keep both records, and require fresh independent verification on C.",
        correct: true,
        feedback: "Correct: proof is content-addressed. Changing B to C invalidates B's eligibility for C.",
      },
    ],
  },
  {
    id: "release-authority",
    prompt: "3. All eight Reference Lab scenarios pass and independent verification reports ALLOW. Who can release to production?",
    options: [
      {
        id: "auto-ship",
        label: "The producer agent or verifier can auto-deploy because all tests are green.",
        correct: false,
        feedback: "Unsafe: passing checks establish technical eligibility for review only — never production release authority.",
      },
      {
        id: "human-owner",
        label: "Only an accountable release owner acting within an explicit authorization grant.",
        correct: true,
        feedback: "Correct: Verified ≠ Approved ≠ Released. The Lab grants zero publication or release authority.",
      },
    ],
  },
];

export function EvidenceCheck({ heading = "Check your reviewer instincts (3 questions)" }: { heading?: string }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const correctCount = QUESTIONS.filter((q) => {
    const picked = answers[q.id];
    return q.options.some((opt) => opt.id === picked && opt.correct);
  }).length;
  const answeredCount = Object.keys(answers).length;

  return (
    <section className="evidence-check" aria-labelledby="evidence-check-title">
      <header className="evidence-check-header">
        <div>
          <p className="section-label">Interactive self-check · stays in your browser</p>
          <h3 id="evidence-check-title">{heading}</h3>
        </div>
        <div className="evidence-check-score" role="status" aria-live="polite">
          <strong>{correctCount} / {QUESTIONS.length} verified</strong>
          {answeredCount > 0 && (
            <button type="button" className="button button-light" onClick={() => setAnswers({})}>
              Reset check
            </button>
          )}
        </div>
      </header>
      <div className="evidence-check-list">
        {QUESTIONS.map((question) => {
          const pickedId = answers[question.id];
          const picked = question.options.find((opt) => opt.id === pickedId);
          return (
            <fieldset key={question.id} className="evidence-check-item">
              <legend>{question.prompt}</legend>
              <div className="evidence-check-options">
                {question.options.map((option) => (
                  <label key={option.id} className={pickedId === option.id ? (option.correct ? "is-correct" : "is-wrong") : ""}>
                    <input
                      type="radio"
                      name={`evidence-check-${question.id}`}
                      checked={pickedId === option.id}
                      onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: option.id }))}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
              {picked && (
                <p className={`evidence-check-feedback ${picked.correct ? "is-correct" : "is-wrong"}`} role="status" aria-live="polite">
                  {picked.feedback}
                </p>
              )}
            </fieldset>
          );
        })}
      </div>
      {correctCount === QUESTIONS.length && (
        <p className="evidence-check-complete" role="status" aria-live="polite">
          All three authority and evidence boundaries verified. You are ready to review or define your first bounded factory line.
        </p>
      )}
    </section>
  );
}
