"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  RotateCcw,
} from "lucide-react";
import { REALISTIC_DEMO_JOURNEY } from "@/data/demoJourney";
import { useFinancialMemory } from "@/context/FinancialMemoryContext";
import { NavSectionId } from "@/types/financial";

interface DemoJourneyGuideProps {
  onNavigate: (section: NavSectionId) => void;
  onLaunchTalkPrompt?: (utterance: string) => void;
}

export function DemoJourneyGuide({
  onNavigate,
  onLaunchTalkPrompt,
}: DemoJourneyGuideProps) {
  const { state, resetToDemo } = useFinancialMemory();
  const [expanded, setExpanded] = useState(true);

  const stepCompletion = useMemo(() => {
    const hasCommuteExpense = state.expenses.some(
      (e) =>
        e.id !== "exp-2" &&
        /auto|metro|commute/i.test(`${e.category} ${e.description}`)
    );
    const raviLoan = state.exchanges.find(
      (e) => e.id === "exc-1" || e.person.toLowerCase() === "ravi"
    );
    const hasRaviRepayment = Boolean(raviLoan && raviLoan.amountRepaid > 0);
    const electricityBill = state.commitments.find((c) => c.id === "com-1");
    const electricityPaid = Boolean(
      electricityBill && electricityBill.status === "paid"
    );
    const laptopGoal = state.savingsGoals.find((g) => g.id === "sav-1");
    const hasExtraSavings = Boolean(
      laptopGoal && laptopGoal.contributions.length > 2
    );

    return {
      "step-expense": hasCommuteExpense,
      "step-repayment": hasRaviRepayment,
      "step-bill": electricityPaid,
      "step-savings": hasExtraSavings,
      "step-qa": false,
      "step-timeline": false,
    } as Record<string, boolean>;
  }, [state]);

  const completedActionSteps = [
    "step-expense",
    "step-repayment",
    "step-bill",
    "step-savings",
  ].filter((id) => stepCompletion[id]).length;

  return (
    <section
      aria-label="Realistic Indian demo walkthrough"
      className="rounded-2xl border border-[#C8DDD4] bg-[var(--accent-tint)]/65 p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-forest)] text-white">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Realistic Demo Walkthrough
              </h2>
              <span className="rounded-full border border-[var(--accent-tint-border)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-forest)]">
                {completedActionSteps}/4 live actions tried
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              Walk through Aarav&apos;s realistic financial week using real
              voice/text capture, confirmation, and live Financial Memory Engine
              calculations.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {completedActionSteps > 0 && (
            <button
              type="button"
              onClick={resetToDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--accent-forest)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset demo</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <span>{expanded ? "Hide steps" : "Show steps"}</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {REALISTIC_DEMO_JOURNEY.map((step) => {
            const done = stepCompletion[step.id];
            return (
              <div
                key={step.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  done
                    ? "border-[var(--accent-forest)]/40 bg-[var(--bg-surface)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wide text-[var(--accent-teal)] uppercase">
                      Step {step.stepNumber}
                    </span>
                    {done && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-settled-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--status-settled-ink)]">
                        <CheckCircle2 className="h-3 w-3" />
                        Recorded
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
                    {step.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {step.whatToWatch}
                  </p>
                  {step.utterance && (
                    <p className="mt-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-primary)]">
                      &ldquo;{step.utterance}&rdquo;
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (step.utterance && onLaunchTalkPrompt) {
                      onLaunchTalkPrompt(step.utterance);
                    } else {
                      onNavigate(step.targetSection);
                    }
                  }}
                  className="mt-3 inline-flex items-center justify-between gap-2 rounded-lg border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-3 py-2 text-xs font-semibold text-[var(--accent-forest)] hover:bg-[#DCECE5] cursor-pointer"
                >
                  <span>{step.actionLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
