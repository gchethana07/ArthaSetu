import test from "node:test";
import assert from "node:assert/strict";
import { createInitialMemoryState } from "../../data/sampleMemory";
import {
  buildFinancialTimeline,
  filterFinancialTimeline,
  groupTimelineByRelationship,
} from "../timelineEngine";
import {
  addSavingsContribution,
  payCommitment,
  recordExpense,
  recordRepayment,
} from "../memoryEngine";

test("Derives chronological timeline directly from canonical records in newest and oldest order", () => {
  const state = createInitialMemoryState();
  const newest = buildFinancialTimeline(state);

  // Verify chronological descending order
  for (let i = 1; i < newest.length; i += 1) {
    assert.ok(newest[i - 1].date >= newest[i].date);
  }

  const oldest = filterFinancialTimeline(
    newest,
    { sortOrder: "oldest" },
    state.referenceDate
  );
  for (let i = 1; i < oldest.length; i += 1) {
    assert.ok(oldest[i - 1].date <= oldest[i].date);
  }
  assert.equal(oldest[0].date, "2026-10-12");
});

test("Links loans with repayments, recurring bills with settlements, and savings goals with contributions without duplicate entries", () => {
  let state = createInitialMemoryState();

  // 1. Ravi repays ₹500 on loan exc-1
  const repRes = recordRepayment(state, {
    person: "Ravi",
    amount: 500,
    date: "2026-11-29",
  });
  assert.equal(repRes.ok, true);
  if (!repRes.ok) return;
  state = repRes.state;

  // 2. Pay Electricity commitment (com-1) and schedule next recurring occurrence
  const payRes = payCommitment(state, {
    commitmentId: "com-1",
    paidDate: "2026-11-29",
    scheduleNextOccurrence: true,
  });
  assert.equal(payRes.ok, true);
  if (!payRes.ok) return;
  state = payRes.state;

  // 3. Contribute ₹2,500 to Laptop savings goal
  const savRes = addSavingsContribution(state, {
    goalId: "sav-1",
    amount: 2500,
    date: "2026-11-29",
  });
  assert.equal(savRes.ok, true);
  if (!savRes.ok) return;
  state = savRes.state;

  const timeline = buildFinancialTimeline(state);

  // Paid commitment should NOT produce a duplicate Expense timeline entry for linkedCommitmentId
  const electricityItems = timeline.filter((t) =>
    t.title.includes("Electricity Board")
  );
  // Expect 2 items: Paid Nov 29 settlement + Upcoming Jan 4 recurring occurrence
  assert.equal(electricityItems.length, 2);
  assert.ok(electricityItems.some((i) => i.statusLabel === "Paid"));
  assert.ok(electricityItems.some((i) => i.statusLabel === "Upcoming"));

  // Check relationship groups
  const groups = groupTimelineByRelationship(timeline, state);

  const raviGroup = groups.find((g) => g.groupId === "exchange:exc-1");
  assert.ok(raviGroup);
  assert.equal(raviGroup?.items.length, 2); // Lent ₹2,000 -> Repaid ₹500
  assert.ok(raviGroup?.summary.includes("₹1,500 remaining"));

  const elecGroup = groups.find(
    (g) => g.groupId === "commitment:rec-electricity"
  );
  assert.ok(elecGroup);
  assert.equal(elecGroup?.items.length, 2);
  assert.ok(elecGroup?.summary.includes("settled cycle"));

  const laptopGroup = groups.find((g) => g.groupId === "savings:sav-1");
  assert.ok(laptopGroup);
  assert.equal(laptopGroup?.items.length, 3); // 3,000 + 2,000 + 2,500
  assert.ok(laptopGroup?.summary.includes("₹7,500"));
});

test("Filters by date period, custom range, category, status, and search query, and updates live on new record", () => {
  let state = createInitialMemoryState();
  const expRes = recordExpense(state, {
    amount: 190,
    category: "Pharmacy",
    date: "2026-11-29",
    description: "Vitamin tablets",
  });
  assert.equal(expRes.ok, true);
  if (!expRes.ok) return;
  state = expRes.state;

  const timeline = buildFinancialTimeline(state);

  const searchRes = filterFinancialTimeline(
    timeline,
    { searchQuery: "vitamin" },
    state.referenceDate
  );
  assert.equal(searchRes.length, 1);
  assert.equal(searchRes[0].amount, 190);

  const overdueOnly = filterFinancialTimeline(
    timeline,
    { statusFilter: "overdue" },
    state.referenceDate
  );
  assert.equal(overdueOnly.length, 1);
  assert.ok(overdueOnly[0].title.includes("Community Water Maintenance"));

  const lastMonthOnly = filterFinancialTimeline(
    timeline,
    { dateFilter: "last_month" },
    state.referenceDate
  );
  assert.ok(lastMonthOnly.length >= 3);
  assert.ok(lastMonthOnly.every((item) => item.date.startsWith("2026-10")));

  const customRange = filterFinancialTimeline(
    timeline,
    {
      dateFilter: "custom",
      customStartDate: "2026-12-01",
      customEndDate: "2026-12-31",
    },
    state.referenceDate
  );
  assert.equal(customRange.length, 2); // Dec 4 Electricity + Dec 5 Rent
});

test("Handles empty financial memory state cleanly", () => {
  const emptyState = {
    referenceDate: "2026-11-29",
    expenses: [],
    income: [],
    commitments: [],
    exchanges: [],
    savingsGoals: [],
    timeline: [],
  };

  const items = buildFinancialTimeline(emptyState);
  assert.equal(items.length, 0);
  const groups = groupTimelineByRelationship(items, emptyState);
  assert.equal(groups.length, 0);
});
