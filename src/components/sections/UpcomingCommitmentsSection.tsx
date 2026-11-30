"use client";

import React, { useState } from "react";
import {
  CalendarClock,
  AlertCircle,
  CheckCircle2,
  Clock3,
  Mic,
  Plus,
} from "lucide-react";
import { CommitmentRecord, NavSectionId } from "@/types/financial";
import { useFinancialMemory } from "@/context/FinancialMemoryContext";
import { formatINR, getStatusBadgeClasses } from "@/lib/format";

interface UpcomingCommitmentsSectionProps {
  onNavigate: (section: NavSectionId) => void;
}

export function UpcomingCommitmentsSection({
  onNavigate,
}: UpcomingCommitmentsSectionProps) {
  const {
    state,
    summary,
    addCommitment,
    settleCommitment,
    dismissCommitment,
  } = useFinancialMemory();

  const [showAddForm, setShowAddForm] = useState(false);
  const [payee, setPayee] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("2026-12-06");
  const [recurrence, setRecurrence] =
    useState<CommitmentRecord["recurrence"]>("Monthly");
  const [scheduleNext, setScheduleNext] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const openItems = state.commitments.filter(
    (c) => c.status === "upcoming" || c.status === "due_soon" || c.status === "overdue"
  );
  const settledItems = state.commitments.filter(
    (c) => c.status === "paid" || c.status === "cancelled"
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addCommitment({
      payee,
      amount: Number(amount),
      dueDate,
      recurrence,
    });
    if (res.ok) {
      setFeedback({ type: "success", text: res.message });
      setPayee("");
      setAmount("");
      setShowAddForm(false);
    } else {
      setFeedback({ type: "error", text: res.message });
    }
  };

  const handleMarkPaid = (c: CommitmentRecord) => {
    const res = settleCommitment({
      commitmentId: c.id,
      paidDate: state.referenceDate,
      scheduleNextOccurrence:
        scheduleNext && c.recurrence && c.recurrence !== "One-time",
    });
    setFeedback({ type: res.ok ? "success" : "error", text: res.message });
  };

  const handleCancel = (c: CommitmentRecord) => {
    const res = dismissCommitment(c.id);
    setFeedback({ type: res.ok ? "success" : "error", text: res.message });
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
              Upcoming Commitments
            </h1>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              Bills, rent, and recurring obligations — kept distinct from
              completed spending until settled.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setShowAddForm((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[#C8DDD4] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add commitment</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("talk")}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[var(--accent-forest)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>Speak a bill</span>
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

        {showAddForm && (
          <form
            onSubmit={handleAdd}
            className="mt-4 grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 sm:grid-cols-4"
          >
            <input
              type="text"
              required
              value={payee}
              onChange={(e) => setPayee(e.target.value)}
              placeholder="Payee (e.g. Broadband)"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <input
              type="number"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount (₹)"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <div className="flex gap-2">
              <select
                value={recurrence}
                onChange={(e) =>
                  setRecurrence(e.target.value as CommitmentRecord["recurrence"])
                }
                className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs focus:border-[var(--accent-forest)] focus:outline-none"
              >
                <option value="Monthly">Monthly</option>
                <option value="Weekly">Weekly</option>
                <option value="One-time">One-time</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C5DCE2] bg-[var(--status-upcoming-bg)] p-4">
          <div className="flex items-center gap-3">
            <CalendarClock className="h-5 w-5 text-[var(--status-upcoming-ink)]" />
            <div>
              <p className="text-xs font-medium text-[var(--status-upcoming-ink)]">
                Total Future &amp; Due Commitments
              </p>
              <p className="tabular-currency text-xl font-semibold text-[var(--ink-primary)]">
                {formatINR(summary.upcomingCommitmentsTotal)}
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--status-upcoming-ink)] cursor-pointer">
            <input
              type="checkbox"
              checked={scheduleNext}
              onChange={(e) => setScheduleNext(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#114B3A]"
            />
            <span>Auto-schedule next recurring cycle on payment</span>
          </label>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Open Commitments */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            Due &amp; Upcoming
          </h2>
          <div className="mt-4 space-y-3">
            {openItems.length === 0 ? (
              <p className="py-6 text-sm text-[var(--ink-muted)]">
                No open commitments right now.
              </p>
            ) : (
              openItems.map((c) => {
                const statusLabel =
                  c.status === "overdue"
                    ? "Overdue"
                    : c.status === "due_soon"
                      ? "Due soon"
                      : "Upcoming";

                return (
                  <div
                    key={c.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          {c.status === "overdue" ? (
                            <AlertCircle className="h-4 w-4 shrink-0 text-[var(--status-overdue-ink)]" />
                          ) : (
                            <Clock3 className="h-4 w-4 shrink-0 text-[var(--accent-teal)]" />
                          )}
                          <p className="text-sm font-semibold text-[var(--ink-primary)]">
                            {c.payee}
                          </p>
                        </div>
                        <p className="text-xs text-[var(--ink-secondary)]">
                          Due: {c.dueLabel}
                          {c.recurrence ? ` · ${c.recurrence}` : ""}
                        </p>
                        {c.notes && (
                          <p className="text-xs text-[var(--ink-muted)]">
                            {c.notes}
                          </p>
                        )}
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="tabular-currency text-base font-semibold text-[var(--ink-primary)]">
                          {formatINR(c.amount)}
                        </p>
                        <span
                          className={`mt-1 inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                            c.status === "overdue"
                              ? "overdue"
                              : c.status === "due_soon"
                                ? "due_soon"
                                : "upcoming"
                          )}`}
                        >
                          {statusLabel}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-[var(--border-hairline)] pt-3">
                      <button
                        type="button"
                        onClick={() => handleCancel(c)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkPaid(c)}
                        className="rounded-lg bg-[var(--accent-forest)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
                      >
                        Mark as Paid
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Settled / Paid Commitments */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            Settled &amp; Closed Commitments
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            Protected against double-payment and double-counting
          </p>
          <div className="mt-4 space-y-3">
            {settledItems.map((c) => (
              <div
                key={c.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-forest)]" />
                    <p className="text-sm font-medium text-[var(--ink-primary)]">
                      {c.payee}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    {c.notes ?? c.dueLabel}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="tabular-currency text-sm font-semibold text-[var(--ink-primary)]">
                    {formatINR(c.amount)}
                  </p>
                  <span
                    className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                      c.status === "paid" ? "paid" : "pending"
                    )}`}
                  >
                    {c.status === "paid" ? "Paid" : "Cancelled"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
