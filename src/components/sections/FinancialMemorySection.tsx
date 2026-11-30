"use client";

import React, { useMemo, useState } from "react";
import {
  Network,
  ArrowRight,
  CheckCircle2,
  Clock3,
  AlertCircle,
  ShieldCheck,
  Search,
} from "lucide-react";
import { NavSectionId } from "@/types/financial";
import { useFinancialMemory } from "@/context/FinancialMemoryContext";
import { answerFinancialQuestion } from "@/engine/financialQA";
import { FinancialAnswerCard } from "@/components/shared/FinancialAnswerCard";
import { formatINR, getStatusBadgeClasses } from "@/lib/format";
import { CompanionIdentityPreview } from "@/components/level0/CompanionIdentityPreview";

interface FinancialMemorySectionProps {
  onNavigate: (section: NavSectionId) => void;
}

const MEMORY_QUICK_QUERIES = [
  "Give me a summary of my financial situation.",
  "What financial obligations should I remember?",
  "How much money is already committed for the coming week?",
  "What is my outstanding money lent and borrowed?",
];

export function FinancialMemorySection({
  onNavigate,
}: FinancialMemorySectionProps) {
  const { state, integrity } = useFinancialMemory();
  const [queryInput, setQueryInput] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(
    "Give me a summary of my financial situation."
  );

  const qaResult = useMemo(() => {
    if (!submittedQuery) return null;
    return answerFinancialQuestion(submittedQuery, state);
  }, [submittedQuery, state]);

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryInput.trim()) return;
    setSubmittedQuery(queryInput.trim());
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-forest)] text-white">
              <Network className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
                Financial Memory
              </h1>
              <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
                How your commitments, loans, repayments, and savings connect
                into one coherent picture.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${getStatusBadgeClasses(
                integrity.valid ? "completed" : "overdue"
              )}`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {integrity.valid
                ? "Integrity verified · Zero double-counting"
                : `${integrity.issues.length} integrity warning(s)`}
            </span>

            <button
              type="button"
              onClick={() => onNavigate("talk")}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-4 py-2 text-xs font-semibold text-[var(--accent-forest)] hover:bg-[#DCECE5] cursor-pointer"
            >
              <span>Speak in Talk to ArthaSetu</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Ask Your Financial Memory Bar */}
        <form onSubmit={handleAsk} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder='Ask about your money — e.g. "How much does Ravi owe me?" or "What bills are overdue?"'
              aria-label="Ask a financial question"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 pr-4 pl-10 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-forest)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent-forest)] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
          >
            Ask Memory
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          {MEMORY_QUICK_QUERIES.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setQueryInput(q);
                setSubmittedQuery(q);
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                submittedQuery === q
                  ? "border-[var(--accent-forest)] bg-[var(--accent-tint)] text-[var(--accent-forest)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--ink-secondary)] hover:border-[#C8DDD4]"
              }`}
            >
              {q}
            </button>
          ))}
        </div>
      </section>

      {qaResult && (
        <FinancialAnswerCard
          result={qaResult}
          onSelectQuery={(q) => {
            setQueryInput(q);
            setSubmittedQuery(q);
          }}
          onNavigate={onNavigate}
        />
      )}

      {/* Connected Relationship Chains */}
      <section className="grid gap-4 lg:grid-cols-3">
        {/* Loan & Repayment Links */}
        <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Lending &amp; Borrowing Relationships
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            Repayments update existing balances — never double-counted as
            income.
          </p>
          <div className="mt-4 space-y-3">
            {state.exchanges.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">
                    {item.direction === "lent"
                      ? `Lent to ${item.person}`
                      : `Borrowed from ${item.person}`}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                      item.status === "repaid" ? "repaid" : "pending"
                    )}`}
                  >
                    {item.status === "repaid"
                      ? "Repaid"
                      : item.status === "partially_repaid"
                        ? "Partially Repaid"
                        : "Pending"}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
                  Original:{" "}
                  <span className="tabular-currency font-medium">
                    {formatINR(item.originalAmount)}
                  </span>{" "}
                  · Repaid:{" "}
                  <span className="tabular-currency font-medium">
                    {formatINR(item.amountRepaid)}
                  </span>{" "}
                  · Remaining:{" "}
                  <span className="tabular-currency font-semibold text-[var(--ink-primary)]">
                    {formatINR(item.remainingAmount)}
                  </span>
                </p>
                {item.repayments.length > 0 && (
                  <p className="mt-1 text-[11px] text-[var(--accent-forest)]">
                    {item.repayments.length} linked repayment
                    {item.repayments.length > 1 ? "s" : ""} recorded
                  </p>
                )}
              </div>
            ))}
          </div>
        </article>

        {/* Bill & Payment Links */}
        <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Commitment &amp; Bill Lifecycle
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            Upcoming bills stay separate from completed expenses until marked
            paid.
          </p>
          <div className="mt-4 space-y-3">
            {state.commitments.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {c.status === "paid" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-forest)]" />
                    ) : c.status === "overdue" ? (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--status-overdue-ink)]" />
                    ) : (
                      <Clock3 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-teal)]" />
                    )}
                    <span className="truncate text-sm font-medium text-[var(--ink-primary)]">
                      {c.payee}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    {c.dueLabel}
                    {c.linkedExpenseId ? " · Linked settlement" : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="tabular-currency text-sm font-semibold text-[var(--ink-primary)]">
                    {formatINR(c.amount)}
                  </p>
                  <span
                    className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                      c.status === "paid"
                        ? "paid"
                        : c.status === "overdue"
                          ? "overdue"
                          : c.status === "due_soon"
                            ? "due_soon"
                            : "upcoming"
                    )}`}
                  >
                    {c.status === "paid"
                      ? "Paid"
                      : c.status === "cancelled"
                        ? "Cancelled"
                        : c.status === "overdue"
                          ? "Overdue"
                          : c.status === "due_soon"
                            ? "Due soon"
                            : "Upcoming"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </article>

        {/* Savings Goal Links */}
        <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Savings Intentions &amp; Contributions
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            Every contribution updates goal progress without distorting cash
            flow.
          </p>
          <div className="mt-4 space-y-3">
            {state.savingsGoals.map((goal) => {
              const pct = Math.min(
                100,
                Math.round((goal.currentAmount / goal.targetAmount) * 100)
              );
              return (
                <div
                  key={goal.id}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[var(--ink-primary)]">
                      {goal.name}
                    </span>
                    <span className="text-xs font-semibold text-[var(--accent-forest)]">
                      {pct}%
                    </span>
                  </div>
                  <p className="tabular-currency mt-1 text-xs text-[var(--ink-secondary)]">
                    {formatINR(goal.currentAmount)} saved of{" "}
                    {formatINR(goal.targetAmount)}
                  </p>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent-forest)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
                    {goal.contributions.length} linked contributions recorded
                  </p>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      {/* Level 0 5-Pillar Companion Architecture */}
      <CompanionIdentityPreview />
    </div>
  );
}
