"use client";

import React, { useState } from "react";
import { PiggyBank, Mic, Plus, CheckCircle2, AlertCircle } from "lucide-react";
import { NavSectionId } from "@/types/financial";
import { useFinancialMemory } from "@/context/FinancialMemoryContext";
import {
  formatINR,
  formatLongDate,
  formatShortDate,
  getStatusBadgeClasses,
} from "@/lib/format";

interface SavingsGoalsSectionProps {
  onNavigate: (section: NavSectionId) => void;
}

export function SavingsGoalsSection({ onNavigate }: SavingsGoalsSectionProps) {
  const { state, addSavingsGoal, contributeToGoal } = useFinancialMemory();

  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalName, setGoalName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [initialAmount, setInitialAmount] = useState("");
  const [targetDate, setTargetDate] = useState("2027-06-30");

  const [activeGoalIdForContrib, setActiveGoalIdForContrib] = useState<
    string | null
  >(null);
  const [contribAmount, setContribAmount] = useState("");
  const [contribNote, setContribNote] = useState("");

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addSavingsGoal({
      name: goalName,
      targetAmount: Number(targetAmount),
      initialAmount: initialAmount ? Number(initialAmount) : 0,
      targetDate,
    });
    if (res.ok) {
      setFeedback({ type: "success", text: res.message });
      setGoalName("");
      setTargetAmount("");
      setInitialAmount("");
      setShowGoalForm(false);
    } else {
      setFeedback({ type: "error", text: res.message });
    }
  };

  const handleContribute = (e: React.FormEvent, goalId: string) => {
    e.preventDefault();
    const res = contributeToGoal({
      goalId,
      amount: Number(contribAmount),
      date: state.referenceDate,
      note: contribNote,
    });
    if (res.ok) {
      setFeedback({ type: "success", text: res.message });
      setContribAmount("");
      setContribNote("");
      setActiveGoalIdForContrib(null);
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
              Savings Goals
            </h1>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              Remember what you are setting money aside for, with steady
              progress and linked contributions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setShowGoalForm((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[#C8DDD4] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New goal</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("talk")}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[var(--accent-forest)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>Speak a goal</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl border p-3 text-xs font-medium ${
              feedback.type === "success"
                ? "border-[#C8DDD4] bg-[var(--status-settled-bg)] text-[var(--status-settled-ink)]"
                : "border-[#E9C5C2] bg-[var(--status-overdue-bg)] text-[var(--status-overdue-ink)]"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {showGoalForm && (
          <form
            onSubmit={handleCreateGoal}
            className="mt-4 grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 sm:grid-cols-4"
          >
            <input
              type="text"
              required
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="Goal name (e.g. Emergency fund)"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <input
              type="number"
              min="1"
              required
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              placeholder="Target amount (₹)"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <input
              type="number"
              min="0"
              value={initialAmount}
              onChange={(e) => setInitialAmount(e.target.value)}
              placeholder="Already saved (₹, optional)"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs focus:border-[var(--accent-forest)] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
              >
                Create
              </button>
            </div>
          </form>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {state.savingsGoals.map((goal) => {
          const pct = Math.min(
            100,
            Math.round((goal.currentAmount / goal.targetAmount) * 100)
          );
          const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
          const addingToThis = activeGoalIdForContrib === goal.id;

          return (
            <article
              key={goal.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] text-[var(--accent-forest)]">
                    <PiggyBank className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                      {goal.name}
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Target date: {formatLongDate(goal.targetDate)}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                    "completed"
                  )}`}
                >
                  {pct}% Complete
                </span>
              </div>

              <div className="mt-5">
                <div className="flex items-baseline justify-between">
                  <p className="tabular-currency text-2xl font-semibold text-[var(--ink-primary)]">
                    {formatINR(goal.currentAmount)}
                  </p>
                  <p className="tabular-currency text-sm text-[var(--ink-muted)]">
                    Target {formatINR(goal.targetAmount)}
                  </p>
                </div>

                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent-forest)] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                  {remaining === 0 ? (
                    <span className="font-semibold text-[var(--accent-forest)]">
                      Target reached!
                    </span>
                  ) : (
                    <>
                      <span className="tabular-currency font-semibold text-[var(--ink-primary)]">
                        {formatINR(remaining)}
                      </span>{" "}
                      more to reach your {goal.name.toLowerCase()} goal.
                    </>
                  )}
                </p>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    setActiveGoalIdForContrib((prev) =>
                      prev === goal.id ? null : goal.id
                    )
                  }
                  className="rounded-lg border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-forest)] hover:bg-[#DCECE5] cursor-pointer"
                >
                  {addingToThis ? "Cancel" : "+ Add contribution"}
                </button>
              </div>

              {addingToThis && (
                <form
                  onSubmit={(e) => handleContribute(e, goal.id)}
                  className="mt-3 flex flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 sm:flex-row"
                >
                  <input
                    type="number"
                    min="1"
                    required
                    value={contribAmount}
                    onChange={(e) => setContribAmount(e.target.value)}
                    placeholder="Amount (₹)"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm sm:w-32 focus:border-[var(--accent-forest)] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={contribNote}
                    onChange={(e) => setContribNote(e.target.value)}
                    placeholder="Note (optional)"
                    className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--accent-forest)] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    Save
                  </button>
                </form>
              )}

              <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
                <h3 className="text-xs font-semibold text-[var(--ink-muted)] uppercase">
                  Contributions
                </h3>
                <div className="mt-2.5 space-y-2">
                  {goal.contributions.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)]">
                      No contributions yet.
                    </p>
                  ) : (
                    goal.contributions.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-[var(--ink-secondary)]">
                          {formatShortDate(c.date)}
                          {c.note ? ` · ${c.note}` : ""}
                        </span>
                        <span className="tabular-currency font-semibold text-[var(--accent-forest)]">
                          +{formatINR(c.amount)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
