import { filterByPeriod, getPeriodBounds } from "@/data/sampleMemory";
import {
  buildFinancialTimeline,
  DerivedTimelineItem,
} from "@/engine/timelineEngine";
import {
  CommitmentRecord,
  ExchangeRecord,
  FinancialMemoryState,
  TimePeriod,
} from "@/types/financial";

export interface CategorySpendSlice {
  category: string;
  amount: number;
  count: number;
  percentage: number;
  color: string;
}

export interface CashFlowBucket {
  label: string;
  startDate: string;
  endDate: string;
  income: number;
  expenses: number;
}

export interface CommitmentStatusBucket {
  status: CommitmentRecord["status"];
  label: string;
  count: number;
  amount: number;
  items: CommitmentRecord[];
}

export interface ExchangeSideSummary {
  direction: "lent" | "borrowed";
  originalTotal: number;
  settledPortion: number;
  outstandingTotal: number;
  activeCount: number;
  settledCount: number;
  records: ExchangeRecord[];
}

export interface SavingsGoalAnalytics {
  id: string;
  name: string;
  targetAmount: number;
  actualContributedAmount: number;
  remainingAmount: number;
  progressPercent: number;
  contributionCount: number;
  lastContributionDate: string | null;
  lastContributionAmount: number | null;
  status: "active" | "completed";
}

export interface DashboardAnalyticsSnapshot {
  period: TimePeriod;
  periodLabelRange: string;
  completedExpensesTotal: number;
  completedIncomeTotal: number;
  categoryBreakdown: CategorySpendSlice[];
  cashFlowBuckets: CashFlowBucket[];
  commitmentStatus: {
    overdue: CommitmentStatusBucket;
    dueSoon: CommitmentStatusBucket;
    upcoming: CommitmentStatusBucket;
    paid: CommitmentStatusBucket;
    unpaidTotal: number;
    unpaidCount: number;
  };
  exchanges: {
    lent: ExchangeSideSummary;
    borrowed: ExchangeSideSummary;
  };
  savings: {
    goals: SavingsGoalAnalytics[];
    totalContributed: number;
    totalTarget: number;
    overallPercent: number;
  };
  recentEvents: DerivedTimelineItem[];
}

const CATEGORY_PALETTE = [
  "#1B5E4A", // forest green
  "#2B6E75", // muted teal
  "#5D7E72", // sage
  "#C07D2B", // warm amber
  "#4C6E81", // slate blue
  "#7C6B8A", // muted plum
];

export function buildSpendingCategoryBreakdown(
  state: FinancialMemoryState,
  period: TimePeriod
): CategorySpendSlice[] {
  // Strictly completed expenses only; unpaid commitments never enter here
  const completedInPeriod = filterByPeriod(
    state.expenses.filter((e) => e.status === "completed"),
    period,
    state.referenceDate
  );

  const total = completedInPeriod.reduce((sum, e) => sum + e.amount, 0);
  if (completedInPeriod.length === 0 || total <= 0) {
    return [];
  }

  const byCat = new Map<string, { category: string; amount: number; count: number }>();
  for (const exp of completedInPeriod) {
    const key = exp.category.trim().toLowerCase() || "other";
    const existing = byCat.get(key);
    if (existing) {
      existing.amount += exp.amount;
      existing.count += 1;
    } else {
      byCat.set(key, {
        category: exp.category.trim() || "Other",
        amount: exp.amount,
        count: 1,
      });
    }
  }

  return Array.from(byCat.values())
    .sort((a, b) => b.amount - a.amount)
    .map((entry, idx) => ({
      category: entry.category,
      amount: entry.amount,
      count: entry.count,
      percentage: Math.round((entry.amount / total) * 100),
      color: CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length],
    }));
}

export function buildIncomeVsExpenseFlow(
  state: FinancialMemoryState,
  period: TimePeriod
): CashFlowBucket[] {
  const bounds = getPeriodBounds(period, state.referenceDate);
  const completedExpenses = filterByPeriod(
    state.expenses.filter((e) => e.status === "completed"),
    period,
    state.referenceDate
  );
  const completedIncome = filterByPeriod(
    state.income.filter((i) => i.status === "completed"),
    period,
    state.referenceDate
  );

  if (period === "this_week") {
    const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const start = new Date(`${bounds.start}T00:00:00Z`);
    const buckets: CashFlowBucket[] = dayLabels.map((label, idx) => {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + idx);
      const iso = d.toISOString().slice(0, 10);
      return {
        label,
        startDate: iso,
        endDate: iso,
        income: 0,
        expenses: 0,
      };
    });

    for (const exp of completedExpenses) {
      const match = buckets.find((b) => b.startDate === exp.date);
      if (match) match.expenses += exp.amount;
    }
    for (const inc of completedIncome) {
      const match = buckets.find((b) => b.startDate === inc.date);
      if (match) match.income += inc.amount;
    }
    return buckets;
  }

  // Month periods: split into 4 clear weekly windows (1–7, 8–14, 15–21, 22–31)
  const prefix = bounds.monthPrefix ?? bounds.start.slice(0, 7);
  const windows: Array<{ label: string; startDay: string; endDay: string }> = [
    { label: "Days 1–7", startDay: "01", endDay: "07" },
    { label: "Days 8–14", startDay: "08", endDay: "14" },
    { label: "Days 15–21", startDay: "15", endDay: "21" },
    { label: "Days 22–31", startDay: "22", endDay: "31" },
  ];

  const buckets: CashFlowBucket[] = windows.map((w) => ({
    label: w.label,
    startDate: `${prefix}-${w.startDay}`,
    endDate: `${prefix}-${w.endDay}`,
    income: 0,
    expenses: 0,
  }));

  for (const exp of completedExpenses) {
    const match = buckets.find(
      (b) => exp.date >= b.startDate && exp.date <= b.endDate
    );
    if (match) match.expenses += exp.amount;
  }
  for (const inc of completedIncome) {
    const match = buckets.find(
      (b) => inc.date >= b.startDate && inc.date <= b.endDate
    );
    if (match) match.income += inc.amount;
  }

  return buckets;
}

export function buildCommitmentStatusBreakdown(state: FinancialMemoryState) {
  const overdueItems = state.commitments.filter((c) => c.status === "overdue");
  const dueSoonItems = state.commitments.filter((c) => c.status === "due_soon");
  const upcomingItems = state.commitments.filter((c) => c.status === "upcoming");
  const paidItems = state.commitments.filter((c) => c.status === "paid");

  const sumAmount = (list: CommitmentRecord[]) =>
    list.reduce((sum, item) => sum + item.amount, 0);

  const overdueAmount = sumAmount(overdueItems);
  const dueSoonAmount = sumAmount(dueSoonItems);
  const upcomingAmount = sumAmount(upcomingItems);

  return {
    overdue: {
      status: "overdue" as const,
      label: "Overdue",
      count: overdueItems.length,
      amount: overdueAmount,
      items: overdueItems,
    },
    dueSoon: {
      status: "due_soon" as const,
      label: "Due soon",
      count: dueSoonItems.length,
      amount: dueSoonAmount,
      items: dueSoonItems,
    },
    upcoming: {
      status: "upcoming" as const,
      label: "Upcoming",
      count: upcomingItems.length,
      amount: upcomingAmount,
      items: upcomingItems,
    },
    paid: {
      status: "paid" as const,
      label: "Paid / Settled",
      count: paidItems.length,
      amount: sumAmount(paidItems),
      items: paidItems,
    },
    unpaidTotal: overdueAmount + dueSoonAmount + upcomingAmount,
    unpaidCount:
      overdueItems.length + dueSoonItems.length + upcomingItems.length,
  };
}

export function buildExchangeSeparationSummary(state: FinancialMemoryState): {
  lent: ExchangeSideSummary;
  borrowed: ExchangeSideSummary;
} {
  const summarize = (direction: "lent" | "borrowed"): ExchangeSideSummary => {
    const records = state.exchanges.filter((e) => e.direction === direction);
    return {
      direction,
      originalTotal: records.reduce((s, r) => s + r.originalAmount, 0),
      settledPortion: records.reduce((s, r) => s + r.amountRepaid, 0),
      outstandingTotal: records.reduce((s, r) => s + r.remainingAmount, 0),
      activeCount: records.filter((r) => r.remainingAmount > 0).length,
      settledCount: records.filter((r) => r.remainingAmount === 0).length,
      records,
    };
  };

  return {
    lent: summarize("lent"),
    borrowed: summarize("borrowed"),
  };
}

export function buildSavingsAnalytics(state: FinancialMemoryState) {
  const goals: SavingsGoalAnalytics[] = state.savingsGoals.map((goal) => {
    // Reflect actual recorded contributions directly (fall back to currentAmount only if contributions array is absent, never exceed real records)
    const contributedFromRecords = goal.contributions.reduce(
      (sum, c) => sum + c.amount,
      0
    );
    const actualContributedAmount =
      goal.contributions.length > 0 ? contributedFromRecords : goal.currentAmount;

    const sortedContribs = [...goal.contributions].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    const latest = sortedContribs[0] ?? null;

    const progressPercent =
      goal.targetAmount > 0
        ? Math.min(
            100,
            Math.round((actualContributedAmount / goal.targetAmount) * 100)
          )
        : 0;

    return {
      id: goal.id,
      name: goal.name,
      targetAmount: goal.targetAmount,
      actualContributedAmount,
      remainingAmount: Math.max(0, goal.targetAmount - actualContributedAmount),
      progressPercent,
      contributionCount: goal.contributions.length,
      lastContributionDate: latest?.date ?? null,
      lastContributionAmount: latest?.amount ?? null,
      status: goal.status,
    };
  });

  const totalContributed = goals.reduce(
    (sum, g) => sum + g.actualContributedAmount,
    0
  );
  const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);
  const overallPercent =
    totalTarget > 0
      ? Math.min(100, Math.round((totalContributed / totalTarget) * 100))
      : 0;

  return {
    goals,
    totalContributed,
    totalTarget,
    overallPercent,
  };
}

export function buildDashboardSnapshot(
  state: FinancialMemoryState,
  period: TimePeriod
): DashboardAnalyticsSnapshot {
  const bounds = getPeriodBounds(period, state.referenceDate);
  const completedExpenses = filterByPeriod(
    state.expenses.filter((e) => e.status === "completed"),
    period,
    state.referenceDate
  );
  const completedIncome = filterByPeriod(
    state.income.filter((i) => i.status === "completed"),
    period,
    state.referenceDate
  );

  const recentEvents = buildFinancialTimeline(state)
    .filter(
      (item) =>
        item.date <= state.referenceDate || item.statusTone === "overdue"
    )
    .slice(0, 6);

  return {
    period,
    periodLabelRange: `${bounds.start} to ${bounds.end}`,
    completedExpensesTotal: completedExpenses.reduce(
      (sum, e) => sum + e.amount,
      0
    ),
    completedIncomeTotal: completedIncome.reduce((sum, i) => sum + i.amount, 0),
    categoryBreakdown: buildSpendingCategoryBreakdown(state, period),
    cashFlowBuckets: buildIncomeVsExpenseFlow(state, period),
    commitmentStatus: buildCommitmentStatusBreakdown(state),
    exchanges: buildExchangeSeparationSummary(state),
    savings: buildSavingsAnalytics(state),
    recentEvents,
  };
}
