"use client";

import React, { useState } from "react";
import { Wallet, TrendingUp, Mic, Plus, AlertCircle, CheckCircle2 } from "lucide-react";
import { CommitmentRecord, NavSectionId, TimePeriod } from "@/types/financial";
import { filterByPeriod, PERIOD_LABELS } from "@/data/sampleMemory";
import { useFinancialMemory } from "@/context/FinancialMemoryContext";
import {
  formatINR,
  formatShortDate,
  getStatusBadgeClasses,
} from "@/lib/format";

interface MoneySpentSectionProps {
  onNavigate: (section: NavSectionId) => void;
}

export function MoneySpentSection({ onNavigate }: MoneySpentSectionProps) {
  const {
    state,
    period,
    setPeriod,
    summary,
    addExpense,
    addIncome,
    settleCommitment,
  } = useFinancialMemory();

  const [activeForm, setActiveForm] = useState<"expense" | "income" | null>(null);
  const [expAmount, setExpAmount] = useState("");
  const [expCategory, setExpCategory] = useState("Groceries");
  const [expDesc, setExpDesc] = useState("");
  const [expDate, setExpDate] = useState(state.referenceDate);

  const [incAmount, setIncAmount] = useState("");
  const [incSource, setIncSource] = useState("Part-time work");
  const [incDesc, setIncDesc] = useState("");
  const [incDate, setIncDate] = useState(state.referenceDate);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
    matchingCommitments?: CommitmentRecord[];
  } | null>(null);

  const periodExpenses = filterByPeriod(state.expenses, period);
  const periodIncome = filterByPeriod(state.income, period);

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addExpense({
      amount: Number(expAmount),
      category: expCategory,
      date: expDate,
      description: expDesc || expCategory,
    });
    if (res.ok) {
      setFeedback({ type: "success", text: res.message });
      setExpAmount("");
      setExpDesc("");
      setActiveForm(null);
    } else {
      setFeedback({
        type: "error",
        text: res.message,
        matchingCommitments: res.matchingCommitments,
      });
    }
  };

  const handleIncomeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addIncome({
      amount: Number(incAmount),
      source: incSource,
      date: incDate,
      description: incDesc || incSource,
    });
    if (res.ok) {
      setFeedback({ type: "success", text: res.message });
      setIncAmount("");
      setIncDesc("");
      setActiveForm(null);
    } else {
      setFeedback({ type: "error", text: res.message });
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
              Money Spent &amp; Received
            </h1>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              Completed expenses and recorded income only — upcoming bills stay
              separate until paid.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Filter cash flow period"
              className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-1"
            >
              {(Object.keys(PERIOD_LABELS) as TimePeriod[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriod(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    period === key
                      ? "bg-[var(--bg-surface)] text-[var(--accent-forest)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {PERIOD_LABELS[key]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setActiveForm((prev) => (prev === "expense" ? null : "expense"));
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[#C8DDD4] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Expense</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setActiveForm((prev) => (prev === "income" ? null : "income"));
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[#C8DDD4] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Income</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("talk")}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>Speak</span>
            </button>
          </div>
        </div>

        {/* Feedback Banner (including Relationship Match prompt) */}
        {feedback && (
          <div
            className={`mt-4 rounded-xl border p-3.5 text-xs ${
              feedback.type === "success"
                ? "border-[#C8DDD4] bg-[var(--status-settled-bg)] text-[var(--status-settled-ink)]"
                : "border-[#E9D7B2] bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)]"
            }`}
          >
            <div className="flex items-start gap-2">
              {feedback.type === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div className="flex-1">
                <p className="font-medium">{feedback.text}</p>
                {feedback.matchingCommitments &&
                  feedback.matchingCommitments.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const target = feedback.matchingCommitments![0];
                          const res = settleCommitment({
                            commitmentId: target.id,
                            paidDate: expDate,
                            paidAmount: Number(expAmount) || target.amount,
                          });
                          if (res.ok) {
                            setFeedback({ type: "success", text: res.message });
                            setExpAmount("");
                            setExpDesc("");
                            setActiveForm(null);
                          }
                        }}
                        className="rounded-lg bg-[var(--accent-forest)] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Settle “{feedback.matchingCommitments[0].payee}” as Paid
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const res = addExpense(
                            {
                              amount: Number(expAmount),
                              category: expCategory,
                              date: expDate,
                              description: expDesc || expCategory,
                            },
                            { skipCommitmentCheck: true }
                          );
                          if (res.ok) {
                            setFeedback({ type: "success", text: res.message });
                            setExpAmount("");
                            setExpDesc("");
                            setActiveForm(null);
                          }
                        }}
                        className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] cursor-pointer"
                      >
                        Save as separate expense anyway
                      </button>
                    </div>
                  )}
              </div>
            </div>
          </div>
        )}

        {/* Inline Expense Form */}
        {activeForm === "expense" && (
          <form
            onSubmit={handleExpenseSubmit}
            className="mt-4 grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 sm:grid-cols-4"
          >
            <input
              type="number"
              min="1"
              required
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="Amount (₹)"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <input
              type="text"
              required
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              placeholder="Category (e.g. Groceries)"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <input
              type="text"
              required
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Description"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs focus:border-[var(--accent-forest)] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        )}

        {/* Inline Income Form */}
        {activeForm === "income" && (
          <form
            onSubmit={handleIncomeSubmit}
            className="mt-4 grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 sm:grid-cols-4"
          >
            <input
              type="number"
              min="1"
              required
              value={incAmount}
              onChange={(e) => setIncAmount(e.target.value)}
              placeholder="Amount (₹)"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <input
              type="text"
              required
              value={incSource}
              onChange={(e) => setIncSource(e.target.value)}
              placeholder="Source (e.g. Salary)"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <input
              type="text"
              required
              value={incDesc}
              onChange={(e) => setIncDesc(e.target.value)}
              placeholder="Description"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="date"
                required
                value={incDate}
                onChange={(e) => setIncDate(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs focus:border-[var(--accent-forest)] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
                <Wallet className="h-3.5 w-3.5 text-[var(--accent-forest)]" />
                Completed Expenses ({PERIOD_LABELS[period]})
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                  "completed"
                )}`}
              >
                Completed
              </span>
            </div>
            <p className="tabular-currency mt-2 text-2xl font-semibold text-[var(--ink-primary)]">
              {formatINR(summary.periodExpensesTotal)}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
                <TrendingUp className="h-3.5 w-3.5 text-[var(--accent-forest)]" />
                Income Recorded ({PERIOD_LABELS[period]})
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                  "completed"
                )}`}
              >
                Received
              </span>
            </div>
            <p className="tabular-currency mt-2 text-2xl font-semibold text-[var(--accent-forest)]">
              {formatINR(summary.periodIncomeTotal)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Expenses List */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            Completed Expenses
          </h2>
          <div className="mt-4 divide-y divide-[var(--border-hairline)]">
            {periodExpenses.length === 0 ? (
              <p className="py-6 text-sm text-[var(--ink-muted)]">
                No expenses recorded for {PERIOD_LABELS[period].toLowerCase()}.
              </p>
            ) : (
              periodExpenses.map((expense) => (
                <div
                  key={expense.id}
                  className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-[var(--ink-primary)]">
                        {expense.category}
                      </p>
                      {expense.linkedCommitmentId && (
                        <span className="rounded-md bg-[var(--accent-tint)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-forest)]">
                          Linked Bill Settlement
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-[var(--ink-muted)]">
                      {formatShortDate(expense.date)} · {expense.description}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular-currency text-sm font-semibold text-[var(--ink-primary)]">
                      {formatINR(expense.amount)}
                    </p>
                    <span
                      className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                        "completed"
                      )}`}
                    >
                      Completed
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Income List */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            Recorded Income
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            Excludes money borrowed or repayments of loans you gave
          </p>
          <div className="mt-4 divide-y divide-[var(--border-hairline)]">
            {periodIncome.length === 0 ? (
              <p className="py-6 text-sm text-[var(--ink-muted)]">
                No income recorded for {PERIOD_LABELS[period].toLowerCase()}.
              </p>
            ) : (
              periodIncome.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--ink-primary)]">
                      {entry.source}
                    </p>
                    <p className="truncate text-xs text-[var(--ink-muted)]">
                      {formatShortDate(entry.date)} · {entry.description}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular-currency text-sm font-semibold text-[var(--accent-forest)]">
                      +{formatINR(entry.amount)}
                    </p>
                    <span
                      className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                        "completed"
                      )}`}
                    >
                      Completed
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
