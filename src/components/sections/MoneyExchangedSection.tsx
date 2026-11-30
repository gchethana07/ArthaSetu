"use client";

import React, { useState } from "react";
import {
  ArrowUpRight,
  ArrowDownLeft,
  Mic,
  Plus,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { ExchangeRecord, NavSectionId } from "@/types/financial";
import { useFinancialMemory } from "@/context/FinancialMemoryContext";
import {
  formatINR,
  formatShortDate,
  getStatusBadgeClasses,
} from "@/lib/format";

interface MoneyExchangedSectionProps {
  onNavigate: (section: NavSectionId) => void;
}

export function MoneyExchangedSection({
  onNavigate,
}: MoneyExchangedSectionProps) {
  const { state, summary, addExchange, applyRepayment } = useFinancialMemory();

  const [showForm, setShowForm] = useState<"exchange" | "repayment" | null>(
    null
  );
  const [direction, setDirection] = useState<"lent" | "borrowed">("lent");
  const [person, setPerson] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(state.referenceDate);
  const [note, setNote] = useState("");

  const [repayPerson, setRepayPerson] = useState("");
  const [repayAmount, setRepayAmount] = useState("");
  const [repayDate, setRepayDate] = useState(state.referenceDate);
  const [ambiguousCandidates, setAmbiguousCandidates] = useState<
    ExchangeRecord[] | null
  >(null);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const lentRecords = state.exchanges.filter((e) => e.direction === "lent");
  const borrowedRecords = state.exchanges.filter(
    (e) => e.direction === "borrowed"
  );

  const handleCreateExchange = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addExchange({
      direction,
      person,
      amount: Number(amount),
      date,
      note,
    });
    if (res.ok) {
      setFeedback({ type: "success", text: res.message });
      setPerson("");
      setAmount("");
      setNote("");
      setShowForm(null);
    } else {
      setFeedback({ type: "error", text: res.message });
    }
  };

  const handleRecordRepayment = (e: React.FormEvent) => {
    e.preventDefault();
    setAmbiguousCandidates(null);
    const res = applyRepayment({
      person: repayPerson,
      amount: Number(repayAmount),
      date: repayDate,
    });
    if (res.ok) {
      setFeedback({ type: "success", text: res.message });
      setRepayPerson("");
      setRepayAmount("");
      setShowForm(null);
    } else {
      setFeedback({ type: "error", text: res.message });
      if (res.code === "AMBIGUOUS_RECORD" && res.candidates) {
        setAmbiguousCandidates(res.candidates);
      }
    }
  };

  const handleDisambiguate = (exchangeId: string) => {
    const res = applyRepayment({
      exchangeId,
      amount: Number(repayAmount),
      date: repayDate,
    });
    if (res.ok) {
      setFeedback({ type: "success", text: res.message });
      setAmbiguousCandidates(null);
      setRepayPerson("");
      setRepayAmount("");
      setShowForm(null);
    } else {
      setFeedback({ type: "error", text: res.message });
    }
  };

  const renderExchangeCard = (record: ExchangeRecord) => {
    const isRepaid = record.status === "repaid";
    const statusLabel = isRepaid
      ? "Repaid"
      : record.status === "partially_repaid"
        ? "Partially Repaid"
        : "Pending";

    return (
      <div
        key={record.id}
        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              {record.person}
            </p>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              {record.direction === "lent" ? "Lent on" : "Borrowed on"}{" "}
              {formatShortDate(record.date)}
              {record.note ? ` · ${record.note}` : ""}
            </p>
          </div>

          <span
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
              isRepaid ? "repaid" : "pending"
            )}`}
          >
            {statusLabel}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-xs">
          <div>
            <span className="text-[11px] text-[var(--ink-muted)]">Original</span>
            <p className="tabular-currency font-semibold text-[var(--ink-primary)]">
              {formatINR(record.originalAmount)}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-[var(--ink-muted)]">Repaid</span>
            <p className="tabular-currency font-semibold text-[var(--accent-forest)]">
              {formatINR(record.amountRepaid)}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-[var(--ink-muted)]">
              Remaining
            </span>
            <p className="tabular-currency font-semibold text-[var(--ink-primary)]">
              {formatINR(record.remainingAmount)}
            </p>
          </div>
        </div>

        {record.repayments.length > 0 && (
          <div className="mt-2.5 space-y-1 border-t border-[var(--border-hairline)] pt-2">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              Repayment history:
            </p>
            {record.repayments.map((rep) => (
              <p key={rep.id} className="text-xs text-[var(--ink-secondary)]">
                {formatShortDate(rep.date)} —{" "}
                <span className="tabular-currency font-semibold text-[var(--accent-forest)]">
                  {formatINR(rep.amount)}
                </span>
                {rep.note ? ` (${rep.note})` : ""}
              </p>
            ))}
          </div>
        )}

        {!isRepaid && (
          <div className="mt-3 flex justify-end border-t border-[var(--border-hairline)] pt-2.5">
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setAmbiguousCandidates(null);
                setRepayPerson(record.person);
                setRepayAmount(String(Math.min(500, record.remainingAmount)));
                setShowForm("repayment");
              }}
              className="rounded-lg border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-forest)] hover:bg-[#DCECE5] cursor-pointer"
            >
              Record repayment
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
              Money Lent &amp; Borrowed
            </h1>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              Track informal loans, repayments, and exact remaining balances
              without mixing them into income or expenses.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setShowForm((prev) => (prev === "exchange" ? null : "exchange"));
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[#C8DDD4] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Lent / Borrowed</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setAmbiguousCandidates(null);
                setShowForm((prev) =>
                  prev === "repayment" ? null : "repayment"
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent-forest)] cursor-pointer"
            >
              <span>Repayment</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("talk")}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[var(--accent-forest)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>Speak</span>
            </button>
          </div>
        </div>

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
                {ambiguousCandidates && ambiguousCandidates.length > 1 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {ambiguousCandidates.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleDisambiguate(c.id)}
                        className="rounded-lg border border-[var(--accent-forest)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--accent-forest)] hover:bg-[var(--accent-tint)] cursor-pointer"
                      >
                        {c.direction === "lent" ? "Lent" : "Borrowed"}{" "}
                        {formatINR(c.originalAmount)} ({formatShortDate(c.date)}
                        {" · "}
                        {formatINR(c.remainingAmount)} left)
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {showForm === "exchange" && (
          <form
            onSubmit={handleCreateExchange}
            className="mt-4 grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 sm:grid-cols-5"
          >
            <select
              value={direction}
              onChange={(e) =>
                setDirection(e.target.value as "lent" | "borrowed")
              }
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs font-medium focus:border-[var(--accent-forest)] focus:outline-none"
            >
              <option value="lent">I lent money</option>
              <option value="borrowed">I borrowed money</option>
            </select>
            <input
              type="text"
              required
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              placeholder="Person name"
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
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-2 text-xs focus:border-[var(--accent-forest)] focus:outline-none"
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

        {showForm === "repayment" && (
          <form
            onSubmit={handleRecordRepayment}
            className="mt-4 grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 sm:grid-cols-4"
          >
            <input
              type="text"
              required
              value={repayPerson}
              onChange={(e) => setRepayPerson(e.target.value)}
              placeholder="Person (e.g. Ravi)"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <input
              type="number"
              min="1"
              required
              value={repayAmount}
              onChange={(e) => setRepayAmount(e.target.value)}
              placeholder="Repayment amount (₹)"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <input
              type="date"
              required
              value={repayDate}
              onChange={(e) => setRepayDate(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs focus:border-[var(--accent-forest)] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
            >
              Update balance
            </button>
          </form>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Money Lent */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E9D7B2] bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)]">
                <ArrowUpRight className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                  Money Lent (Owed to You)
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Outstanding receivable:{" "}
                  <span className="tabular-currency font-semibold text-[var(--ink-primary)]">
                    {formatINR(summary.outstandingLentTotal)}
                  </span>{" "}
                  · Recovered:{" "}
                  <span className="tabular-currency font-semibold text-[var(--accent-forest)]">
                    {formatINR(summary.totalRecoveredFromLent)}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {lentRecords.map(renderExchangeCard)}
          </div>
        </section>

        {/* Money Borrowed */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E9D7B2] bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)]">
                <ArrowDownLeft className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                  Money Borrowed (You Owe)
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Outstanding payable:{" "}
                  <span className="tabular-currency font-semibold text-[var(--ink-primary)]">
                    {formatINR(summary.outstandingBorrowedTotal)}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {borrowedRecords.map(renderExchangeCard)}
          </div>
        </section>
      </div>
    </div>
  );
}
