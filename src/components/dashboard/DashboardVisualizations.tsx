"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock3,
  PiggyBank,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { PERIOD_LABELS } from "@/data/sampleMemory";
import { DashboardAnalyticsSnapshot } from "@/engine/dashboardAnalytics";
import { formatINR, formatShortDate } from "@/lib/format";
import { NavSectionId } from "@/types/financial";

interface DashboardVisualizationsProps {
  snapshot: DashboardAnalyticsSnapshot;
  onNavigate: (section: NavSectionId) => void;
}

export function DashboardVisualizations({
  snapshot,
  onNavigate,
}: DashboardVisualizationsProps) {
  const [activeBucketIndex, setActiveBucketIndex] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const periodTitle = PERIOD_LABELS[snapshot.period];

  // Donut SVG geometry
  const donutRadius = 54;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let runningOffset = 0;

  // Cash flow bar chart scaling
  const maxCashValue = Math.max(
    1,
    ...snapshot.cashFlowBuckets.flatMap((b) => [b.income, b.expenses])
  );
  const hasCashActivity =
    snapshot.completedIncomeTotal > 0 || snapshot.completedExpensesTotal > 0;

  const { overdue, dueSoon, upcoming, paid, unpaidTotal, unpaidCount } =
    snapshot.commitmentStatus;
  const { lent, borrowed } = snapshot.exchanges;

  return (
    <div className="space-y-6">
      {/* Row 1: Category Breakdown (Completed Only) + Separate Income vs Expense Flow */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Spending Breakdown — Completed Expenses Only */}
        <section
          aria-label="Spending breakdown by category"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Spending Breakdown
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                {periodTitle} · Completed expenses only (unpaid bills excluded)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("spent")}
              className="shrink-0 text-xs font-semibold text-[var(--accent-forest)] hover:underline cursor-pointer"
            >
              Details
            </button>
          </div>

          {snapshot.categoryBreakdown.length === 0 ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-10 text-center">
              <Wallet
                className="h-7 w-7 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <p className="mt-2.5 text-sm font-medium text-[var(--ink-primary)]">
                No completed expenses in {periodTitle.toLowerCase()}
              </p>
              <p className="mt-1 max-w-xs text-xs text-[var(--ink-muted)]">
                Upcoming or overdue commitments are tracked separately and will
                appear here only once settled.
              </p>
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
              {/* SVG Donut */}
              <div className="relative h-36 w-36 shrink-0">
                <svg
                  viewBox="0 0 140 140"
                  className="h-full w-full -rotate-90"
                  role="img"
                  aria-label={`Completed spending breakdown totaling ${formatINR(
                    snapshot.completedExpensesTotal
                  )}`}
                >
                  <circle
                    cx="70"
                    cy="70"
                    r={donutRadius}
                    fill="none"
                    stroke="var(--bg-surface-muted)"
                    strokeWidth="18"
                  />
                  {snapshot.categoryBreakdown.map((slice) => {
                    const fraction =
                      snapshot.completedExpensesTotal > 0
                        ? slice.amount / snapshot.completedExpensesTotal
                        : 0;
                    const dashLength = fraction * donutCircumference;
                    const dashOffset = -runningOffset;
                    runningOffset += dashLength;
                    const isActive =
                      activeCategory === null ||
                      activeCategory === slice.category;

                    return (
                      <circle
                        key={slice.category}
                        cx="70"
                        cy="70"
                        r={donutRadius}
                        fill="none"
                        stroke={slice.color}
                        strokeWidth={activeCategory === slice.category ? 20 : 18}
                        strokeDasharray={`${dashLength} ${donutCircumference}`}
                        strokeDashoffset={dashOffset}
                        opacity={isActive ? 1 : 0.35}
                        className="transition-all duration-200 cursor-pointer"
                        onMouseEnter={() => setActiveCategory(slice.category)}
                        onMouseLeave={() => setActiveCategory(null)}
                        onClick={() =>
                          setActiveCategory((prev) =>
                            prev === slice.category ? null : slice.category
                          )
                        }
                      />
                    );
                  })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-medium uppercase tracking-wide text-[var(--ink-muted)]">
                    Spent
                  </span>
                  <span className="tabular-currency text-sm font-semibold text-[var(--ink-primary)]">
                    {formatINR(snapshot.completedExpensesTotal)}
                  </span>
                </div>
              </div>

              {/* Category Legend & Proportional Bars */}
              <div className="w-full min-w-0 flex-1 space-y-2.5">
                {snapshot.categoryBreakdown.map((slice) => {
                  const selected = activeCategory === slice.category;
                  return (
                    <button
                      key={slice.category}
                      type="button"
                      onMouseEnter={() => setActiveCategory(slice.category)}
                      onMouseLeave={() => setActiveCategory(null)}
                      onClick={() =>
                        setActiveCategory((prev) =>
                          prev === slice.category ? null : slice.category
                        )
                      }
                      className={`w-full rounded-lg px-2 py-1 text-left transition-colors cursor-pointer ${
                        selected
                          ? "bg-[var(--bg-surface-subtle)]"
                          : "hover:bg-[var(--bg-surface-subtle)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--ink-primary)]">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: slice.color }}
                          />
                          <span className="truncate">{slice.category}</span>
                          <span className="text-[11px] font-normal text-[var(--ink-muted)]">
                            ({slice.count})
                          </span>
                        </span>
                        <span className="tabular-currency shrink-0 font-semibold text-[var(--ink-primary)]">
                          {formatINR(slice.amount)}{" "}
                          <span className="font-normal text-[var(--ink-muted)]">
                            {slice.percentage}%
                          </span>
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.max(slice.percentage, 3)}%`,
                            backgroundColor: slice.color,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Income vs Expenses — Strictly Separate Flows */}
        <section
          aria-label="Income versus completed expenses"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Income vs. Completed Expenses
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                {periodTitle} · Kept separate from borrowed money, repayments,
                and unpaid bills
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-secondary)]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent-forest)]" />
                Income ({formatINR(snapshot.completedIncomeTotal)})
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-secondary)]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#4C6E81]" />
                Spent ({formatINR(snapshot.completedExpensesTotal)})
              </span>
            </div>
          </div>

          {!hasCashActivity ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-10 text-center">
              <TrendingUp
                className="h-7 w-7 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <p className="mt-2.5 text-sm font-medium text-[var(--ink-primary)]">
                No completed income or expenses in {periodTitle.toLowerCase()}
              </p>
              <p className="mt-1 max-w-sm text-xs text-[var(--ink-muted)]">
                Record an expense or income with ArthaSetu to populate this
                period&apos;s cash flow comparison.
              </p>
            </div>
          ) : (
            <div className="mt-5">
              {/* Interactive detail readout */}
              <div className="mb-3 flex min-h-[28px] items-center justify-between rounded-lg bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-xs">
                {activeBucketIndex !== null &&
                snapshot.cashFlowBuckets[activeBucketIndex] ? (
                  <>
                    <span className="font-medium text-[var(--ink-primary)]">
                      {snapshot.cashFlowBuckets[activeBucketIndex].label}
                    </span>
                    <span className="tabular-currency text-[var(--ink-secondary)]">
                      Income:{" "}
                      <strong className="text-[var(--accent-forest)]">
                        {formatINR(
                          snapshot.cashFlowBuckets[activeBucketIndex].income
                        )}
                      </strong>{" "}
                      · Spent:{" "}
                      <strong className="text-[var(--ink-primary)]">
                        {formatINR(
                          snapshot.cashFlowBuckets[activeBucketIndex].expenses
                        )}
                      </strong>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[var(--ink-muted)]">
                      Hover or tap a period bar to inspect bucket totals
                    </span>
                    <span className="tabular-currency text-[var(--ink-secondary)]">
                      Received{" "}
                      <strong className="text-[var(--accent-forest)]">
                        {formatINR(snapshot.completedIncomeTotal)}
                      </strong>{" "}
                      · Spent{" "}
                      <strong className="text-[var(--ink-primary)]">
                        {formatINR(snapshot.completedExpensesTotal)}
                      </strong>
                    </span>
                  </>
                )}
              </div>

              {/* Clean Responsive Grouped SVG Bar Chart */}
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 560 190"
                  className="h-44 w-full min-w-[320px]"
                  role="img"
                  aria-label="Grouped bar chart comparing income and completed expenses"
                >
                  {/* Subtle horizontal gridlines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = 150 - ratio * 124;
                    const tickVal = Math.round(maxCashValue * ratio);
                    return (
                      <g key={ratio}>
                        <line
                          x1="48"
                          y1={y}
                          x2="544"
                          y2={y}
                          stroke="var(--border-hairline)"
                          strokeDasharray={ratio === 0 ? undefined : "3 3"}
                        />
                        <text
                          x="42"
                          y={y + 3}
                          textAnchor="end"
                          className="fill-[var(--ink-muted)] text-[10px]"
                        >
                          {tickVal >= 1000
                            ? `₹${(tickVal / 1000).toFixed(
                                tickVal % 1000 === 0 ? 0 : 1
                              )}k`
                            : `₹${tickVal}`}
                        </text>
                      </g>
                    );
                  })}

                  {/* Bars */}
                  {snapshot.cashFlowBuckets.map((bucket, idx) => {
                    const count = snapshot.cashFlowBuckets.length;
                    const chartWidth = 490;
                    const slotWidth = chartWidth / count;
                    const centerX = 52 + slotWidth * idx + slotWidth / 2;
                    const barWidth = Math.min(22, slotWidth * 0.28);
                    const gap = 4;

                    const incHeight =
                      bucket.income > 0
                        ? Math.max(4, (bucket.income / maxCashValue) * 124)
                        : 0;
                    const expHeight =
                      bucket.expenses > 0
                        ? Math.max(4, (bucket.expenses / maxCashValue) * 124)
                        : 0;

                    const isHighlighted = activeBucketIndex === idx;

                    return (
                      <g
                        key={bucket.label}
                        className="cursor-pointer"
                        onMouseEnter={() => setActiveBucketIndex(idx)}
                        onMouseLeave={() => setActiveBucketIndex(null)}
                        onClick={() =>
                          setActiveBucketIndex((prev) =>
                            prev === idx ? null : idx
                          )
                        }
                      >
                        {isHighlighted && (
                          <rect
                            x={centerX - slotWidth * 0.42}
                            y={18}
                            width={slotWidth * 0.84}
                            height={138}
                            rx={8}
                            fill="var(--bg-surface-subtle)"
                          />
                        )}
                        {/* Income bar */}
                        <rect
                          x={centerX - barWidth - gap / 2}
                          y={150 - incHeight}
                          width={barWidth}
                          height={incHeight}
                          rx={4}
                          fill="var(--accent-forest)"
                        />
                        {/* Expense bar */}
                        <rect
                          x={centerX + gap / 2}
                          y={150 - expHeight}
                          width={barWidth}
                          height={expHeight}
                          rx={4}
                          fill="#4C6E81"
                        />
                        <text
                          x={centerX}
                          y={172}
                          textAnchor="middle"
                          className="fill-[var(--ink-secondary)] text-[10px] font-medium"
                        >
                          {bucket.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Commitments Status (Overdue vs Upcoming) + Money Lent vs Borrowed + Savings Progress */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Commitments Status */}
        <section
          aria-label="Commitments status breakdown"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Commitments Status
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                Overdue vs. upcoming obligations
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("commitments")}
              className="shrink-0 text-xs font-semibold text-[var(--accent-forest)] hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>

          {unpaidCount === 0 && paid.count === 0 ? (
            <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-8 text-center">
              <CalendarClock
                className="h-6 w-6 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-medium text-[var(--ink-primary)]">
                No commitments recorded
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3.5">
              {/* Unpaid segmented meter */}
              {unpaidTotal > 0 ? (
                <div>
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-medium text-[var(--ink-secondary)]">
                      Open obligations ({unpaidCount})
                    </span>
                    <span className="tabular-currency font-semibold text-[var(--ink-primary)]">
                      {formatINR(unpaidTotal)}
                    </span>
                  </div>
                  <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                    {overdue.amount > 0 && (
                      <div
                        style={{
                          width: `${(overdue.amount / unpaidTotal) * 100}%`,
                        }}
                        className="bg-[var(--status-overdue-ink)]"
                        title={`Overdue: ${formatINR(overdue.amount)}`}
                      />
                    )}
                    {dueSoon.amount > 0 && (
                      <div
                        style={{
                          width: `${(dueSoon.amount / unpaidTotal) * 100}%`,
                        }}
                        className="bg-[#C07D2B]"
                        title={`Due soon: ${formatINR(dueSoon.amount)}`}
                      />
                    )}
                    {upcoming.amount > 0 && (
                      <div
                        style={{
                          width: `${(upcoming.amount / unpaidTotal) * 100}%`,
                        }}
                        className="bg-[#4C6E81]"
                        title={`Upcoming: ${formatINR(upcoming.amount)}`}
                      />
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-3 py-2.5 text-xs font-medium text-[var(--accent-forest)]">
                  All commitments are settled — ₹0 unpaid.
                </div>
              )}

              {/* Individual Status Rows */}
              <div className="space-y-2">
                <div className="flex items-center justify-between rounded-xl border border-[#F2D0CB] bg-[var(--status-overdue-bg)] px-3 py-2.5 text-xs">
                  <span className="flex items-center gap-2 font-medium text-[var(--status-overdue-ink)]">
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Overdue ({overdue.count})
                  </span>
                  <span className="tabular-currency font-semibold text-[var(--status-overdue-ink)]">
                    {formatINR(overdue.amount)}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#E9D7B2] bg-[var(--status-pending-bg)] px-3 py-2.5 text-xs">
                  <span className="flex items-center gap-2 font-medium text-[var(--status-pending-ink)]">
                    <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Due soon ({dueSoon.count})
                  </span>
                  <span className="tabular-currency font-semibold text-[var(--status-pending-ink)]">
                    {formatINR(dueSoon.amount)}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#C5DCE2] bg-[var(--status-upcoming-bg)] px-3 py-2.5 text-xs">
                  <span className="flex items-center gap-2 font-medium text-[var(--status-upcoming-ink)]">
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                    Upcoming ({upcoming.count})
                  </span>
                  <span className="tabular-currency font-semibold text-[var(--status-upcoming-ink)]">
                    {formatINR(upcoming.amount)}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
                  <span className="flex items-center gap-2 font-medium">
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-[var(--accent-forest)]"
                      aria-hidden="true"
                    />
                    Settled separately ({paid.count})
                  </span>
                  <span className="tabular-currency font-semibold text-[var(--ink-primary)]">
                    {formatINR(paid.amount)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Money Lent vs Money Borrowed (Never Combined) */}
        <section
          aria-label="Money lent and money borrowed separately"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Lent vs. Borrowed
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                Receivables and payables kept strictly separate
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("exchanged")}
              className="shrink-0 text-xs font-semibold text-[var(--accent-forest)] hover:underline cursor-pointer"
            >
              Ledger
            </button>
          </div>

          {lent.records.length === 0 && borrowed.records.length === 0 ? (
            <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-8 text-center">
              <ArrowUpRight
                className="h-6 w-6 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-medium text-[var(--ink-primary)]">
                No money exchanges recorded
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Money Lent Card */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-[var(--accent-forest)]"
                      aria-hidden="true"
                    />
                    Money Lent (Owed to you)
                  </span>
                  <span className="tabular-currency text-sm font-semibold text-[var(--ink-primary)]">
                    {formatINR(lent.outstandingTotal)}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent-forest)] transition-all"
                    style={{
                      width: `${
                        lent.originalTotal > 0
                          ? Math.round(
                              (lent.settledPortion / lent.originalTotal) * 100
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-1 text-[11px] text-[var(--ink-muted)]">
                  <span>Recovered: {formatINR(lent.settledPortion)}</span>
                  <span>
                    Total lent: {formatINR(lent.originalTotal)} (
                    {lent.activeCount} open)
                  </span>
                </div>
              </div>

              {/* Money Borrowed Card */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                    <ArrowDownLeft
                      className="h-3.5 w-3.5 text-[var(--status-pending-ink)]"
                      aria-hidden="true"
                    />
                    Money Borrowed (You owe)
                  </span>
                  <span className="tabular-currency text-sm font-semibold text-[var(--ink-primary)]">
                    {formatINR(borrowed.outstandingTotal)}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                  <div
                    className="h-full rounded-full bg-[#C07D2B] transition-all"
                    style={{
                      width: `${
                        borrowed.originalTotal > 0
                          ? Math.round(
                              (borrowed.settledPortion /
                                borrowed.originalTotal) *
                                100
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-1 text-[11px] text-[var(--ink-muted)]">
                  <span>Repaid: {formatINR(borrowed.settledPortion)}</span>
                  <span>
                    Total borrowed: {formatINR(borrowed.originalTotal)} (
                    {borrowed.activeCount} open)
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-[var(--ink-muted)]">
                Receivables and payables are never netted into one balance so
                who owes whom stays unmistakable.
              </p>
            </div>
          )}
        </section>

        {/* Savings Goals Progress (Actual Contributions) */}
        <section
          aria-label="Savings goals progress"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Savings Progress
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                Calculated from actual recorded contributions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("savings")}
              className="shrink-0 text-xs font-semibold text-[var(--accent-forest)] hover:underline cursor-pointer"
            >
              Goals
            </button>
          </div>

          {snapshot.savings.goals.length === 0 ? (
            <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-8 text-center">
              <PiggyBank
                className="h-6 w-6 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-medium text-[var(--ink-primary)]">
                No savings goals set
              </p>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Say &ldquo;I want to save ₹20,000 for a laptop&rdquo; in Talk to
                ArthaSetu.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3.5">
              {snapshot.savings.goals.map((goal) => (
                <div
                  key={goal.id}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                      {goal.name}
                    </span>
                    <span className="tabular-currency shrink-0 rounded-full border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-forest)]">
                      {goal.progressPercent}%
                    </span>
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
                    <span className="tabular-currency font-semibold text-[var(--ink-primary)]">
                      {formatINR(goal.actualContributedAmount)} saved
                    </span>
                    <span className="tabular-currency text-[var(--ink-muted)]">
                      Target {formatINR(goal.targetAmount)}
                    </span>
                  </div>

                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent-forest)] transition-all"
                      style={{ width: `${goal.progressPercent}%` }}
                    />
                  </div>

                  <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
                    {goal.contributionCount}{" "}
                    {goal.contributionCount === 1
                      ? "contribution"
                      : "contributions"}
                    {goal.lastContributionDate &&
                    goal.lastContributionAmount !== null
                      ? ` · Latest ${formatINR(
                          goal.lastContributionAmount
                        )} on ${formatShortDate(goal.lastContributionDate)}`
                      : " · No contributions yet"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
