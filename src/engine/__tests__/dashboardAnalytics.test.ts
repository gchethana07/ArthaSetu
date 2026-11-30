import test from "node:test";
import assert from "node:assert/strict";
import { createInitialMemoryState } from "../../data/sampleMemory";
import { buildDashboardSnapshot } from "../dashboardAnalytics";
import {
  addSavingsContribution,
  payCommitment,
  recordExpense,
  recordIncome,
  recordRepayment,
} from "../memoryEngine";

test("Spending breakdown uses completed expenses only and respects period filters", () => {
  const state = createInitialMemoryState();

  const thisMonth = buildDashboardSnapshot(state, "this_month");
  // Initial November expenses: 300 (Groceries) + 250 (Food) + 150 (Transport) = 700
  // Unpaid commitments (1500 Electricity, 8000 Rent, 450 Water) MUST NOT appear
  assert.equal(thisMonth.completedExpensesTotal, 700);
  assert.equal(thisMonth.categoryBreakdown.length, 3);
  assert.equal(thisMonth.categoryBreakdown[0].category, "Groceries");
  assert.equal(thisMonth.categoryBreakdown[0].amount, 300);

  const lastMonth = buildDashboardSnapshot(state, "last_month");
  // Initial October expenses: 1200 (Groceries) + 450 (Utilities) = 1650
  assert.equal(lastMonth.completedExpensesTotal, 1650);
  assert.equal(lastMonth.categoryBreakdown.length, 2);
  assert.equal(lastMonth.categoryBreakdown[0].amount, 1200);
});

test("Income and expenses remain separate, commitments distinguish overdue vs upcoming, and lent vs borrowed are never combined", () => {
  const state = createInitialMemoryState();
  const snapshot = buildDashboardSnapshot(state, "this_month");

  // Income = 5000 (Nov), Expenses = 700 (Nov). Borrowed 3000 from Priya & Kiran 800 repayment NOT in income.
  assert.equal(snapshot.completedIncomeTotal, 5000);
  assert.equal(snapshot.completedExpensesTotal, 700);
  const sumBucketIncome = snapshot.cashFlowBuckets.reduce((s, b) => s + b.income, 0);
  const sumBucketExpenses = snapshot.cashFlowBuckets.reduce((s, b) => s + b.expenses, 0);
  assert.equal(sumBucketIncome, 5000);
  assert.equal(sumBucketExpenses, 700);

  // Commitment breakdown distinguishes overdue vs due soon vs upcoming vs paid
  assert.equal(snapshot.commitmentStatus.overdue.count, 1);
  assert.equal(snapshot.commitmentStatus.overdue.amount, 450);
  assert.equal(snapshot.commitmentStatus.dueSoon.count, 1);
  assert.equal(snapshot.commitmentStatus.dueSoon.amount, 1500);
  assert.equal(snapshot.commitmentStatus.upcoming.count, 1);
  assert.equal(snapshot.commitmentStatus.upcoming.amount, 8000);
  assert.equal(snapshot.commitmentStatus.paid.count, 1);
  assert.equal(snapshot.commitmentStatus.paid.amount, 299);
  assert.equal(snapshot.commitmentStatus.unpaidTotal, 9950);

  // Lent vs Borrowed remain strictly separate
  assert.equal(snapshot.exchanges.lent.originalTotal, 2800);
  assert.equal(snapshot.exchanges.lent.settledPortion, 800);
  assert.equal(snapshot.exchanges.lent.outstandingTotal, 2000);

  assert.equal(snapshot.exchanges.borrowed.originalTotal, 3000);
  assert.equal(snapshot.exchanges.borrowed.settledPortion, 0);
  assert.equal(snapshot.exchanges.borrowed.outstandingTotal, 3000);

  // Savings reflects actual contributions (3000 + 2000 = 5000 of 20000 = 25%)
  assert.equal(snapshot.savings.goals.length, 1);
  assert.equal(snapshot.savings.goals[0].actualContributedAmount, 5000);
  assert.equal(snapshot.savings.goals[0].contributionCount, 2);
  assert.equal(snapshot.savings.goals[0].progressPercent, 25);
});

test("Dashboard charts and metrics update dynamically after mutations across expenses, income, commitments, exchanges, and savings", () => {
  let state = createInitialMemoryState();

  const expRes = recordExpense(state, {
    amount: 200,
    category: "Groceries",
    date: "2026-11-29",
    description: "Milk & fruits",
  });
  assert.equal(expRes.ok, true);
  if (!expRes.ok) return;
  state = expRes.state;

  const incRes = recordIncome(state, {
    amount: 1000,
    source: "Freelance",
    date: "2026-11-28",
    description: "UI design milestone",
  });
  assert.equal(incRes.ok, true);
  if (!incRes.ok) return;
  state = incRes.state;

  const payRes = payCommitment(state, {
    commitmentId: "com-3", // Water Maintenance 450 (overdue)
    paidDate: "2026-11-29",
    scheduleNextOccurrence: false,
  });
  assert.equal(payRes.ok, true);
  if (!payRes.ok) return;
  state = payRes.state;

  const repRes = recordRepayment(state, {
    person: "Ravi",
    amount: 500,
    date: "2026-11-29",
  });
  assert.equal(repRes.ok, true);
  if (!repRes.ok) return;
  state = repRes.state;

  const savRes = addSavingsContribution(state, {
    goalId: "sav-1",
    amount: 3000,
    date: "2026-11-29",
  });
  assert.equal(savRes.ok, true);
  if (!savRes.ok) return;
  state = savRes.state;

  const updated = buildDashboardSnapshot(state, "this_month");

  // Spending: 700 + 200 (Milk & fruits) + 450 (Settled Water Maintenance) = 1350
  assert.equal(updated.completedExpensesTotal, 1350);
  // Income: 5000 + 1000 = 6000 (Ravi's 500 repayment NOT added to income)
  assert.equal(updated.completedIncomeTotal, 6000);
  // Overdue commitments dropped to 0
  assert.equal(updated.commitmentStatus.overdue.count, 0);
  assert.equal(updated.commitmentStatus.overdue.amount, 0);
  // Ravi outstanding lent dropped from 2000 -> 1500
  assert.equal(updated.exchanges.lent.outstandingTotal, 1500);
  assert.equal(updated.exchanges.lent.settledPortion, 1300);
  // Laptop savings updated from 5000 -> 8000 (40%)
  assert.equal(updated.savings.goals[0].actualContributedAmount, 8000);
  assert.equal(updated.savings.goals[0].contributionCount, 3);
  assert.equal(updated.savings.goals[0].progressPercent, 40);
});

test("Handles completely empty financial memory state without NaN or errors", () => {
  const emptyState = {
    referenceDate: "2026-11-29",
    expenses: [],
    income: [],
    commitments: [],
    exchanges: [],
    savingsGoals: [],
    timeline: [],
  };

  const weekSnap = buildDashboardSnapshot(emptyState, "this_week");
  assert.equal(weekSnap.completedExpensesTotal, 0);
  assert.equal(weekSnap.completedIncomeTotal, 0);
  assert.equal(weekSnap.categoryBreakdown.length, 0);
  assert.equal(weekSnap.cashFlowBuckets.length, 7);
  assert.equal(weekSnap.commitmentStatus.unpaidTotal, 0);
  assert.equal(weekSnap.exchanges.lent.outstandingTotal, 0);
  assert.equal(weekSnap.exchanges.borrowed.outstandingTotal, 0);
  assert.equal(weekSnap.savings.overallPercent, 0);
  assert.equal(weekSnap.recentEvents.length, 0);
});
