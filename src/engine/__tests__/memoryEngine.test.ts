import test from "node:test";
import assert from "node:assert/strict";
import { createInitialMemoryState } from "../../data/sampleMemory";
import {
  addSavingsContribution,
  calculateFinancialSummary,
  cancelCommitment,
  createCommitment,
  createSavingsGoal,
  payCommitment,
  recordExchange,
  recordExpense,
  recordIncome,
  recordRepayment,
  verifyMemoryIntegrity,
} from "../memoryEngine";

test("Initial financial summary separates cash flow, commitments, exchanges, and savings", () => {
  const state = createInitialMemoryState();
  const summary = calculateFinancialSummary(state, "this_month");

  assert.equal(summary.periodExpensesTotal, 700);
  assert.equal(summary.periodIncomeTotal, 5000);
  assert.equal(summary.upcomingCommitmentsTotal, 9950); // 1500 + 8000 + 450 (excludes 299 paid)
  assert.equal(summary.overdueCommitmentsTotal, 450);
  assert.equal(summary.outstandingLentTotal, 2000);
  assert.equal(summary.totalRecoveredFromLent, 800);
  assert.equal(summary.outstandingBorrowedTotal, 3000);
  assert.equal(summary.totalSavingsSaved, 5000);
  assert.equal(summary.totalSavingsTarget, 20000);
  assert.equal(summary.savingsProgressPercent, 25);

  const integrity = verifyMemoryIntegrity(state);
  assert.equal(integrity.valid, true, integrity.issues.join(", "));
});

test("Recording expense updates completed spending and blocks exact duplicates", () => {
  const state = createInitialMemoryState();
  const res1 = recordExpense(state, {
    amount: 120,
    category: "Pharmacy",
    date: "2026-11-29",
    description: "Bandages and paracetamol",
  });
  assert.equal(res1.ok, true);
  if (!res1.ok) return;

  const summary = calculateFinancialSummary(res1.state, "this_month");
  assert.equal(summary.periodExpensesTotal, 820);

  const dup = recordExpense(res1.state, {
    amount: 120,
    category: "Pharmacy",
    date: "2026-11-29",
    description: "Bandages and paracetamol",
  });
  assert.equal(dup.ok, false);
  if (!dup.ok) {
    assert.equal(dup.code, "DUPLICATE_RECORD");
  }
});

test("Recording expense matching an open bill warns instead of creating an unrelated expense", () => {
  const state = createInitialMemoryState();
  const res = recordExpense(state, {
    amount: 1500,
    category: "Utilities",
    date: "2026-11-29",
    description: "Paid electricity bill",
  });

  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.code, "MATCHING_COMMITMENT");
    assert.equal(res.matchingCommitments?.[0].id, "com-1");
  }
});

test("Paying an upcoming commitment settles it once, links one expense, schedules next recurring, and blocks double-payment", () => {
  const state = createInitialMemoryState();
  const paidRes = payCommitment(state, {
    commitmentId: "com-1", // Electricity ₹1,500 due Dec 4
    paidDate: "2026-11-29",
    scheduleNextOccurrence: true,
  });

  assert.equal(paidRes.ok, true);
  if (!paidRes.ok) return;

  const paidCom = paidRes.state.commitments.find((c) => c.id === "com-1");
  assert.equal(paidCom?.status, "paid");
  assert.ok(paidCom?.linkedExpenseId);

  // Next monthly occurrence scheduled for Jan 4, 2027 (₹1,500)
  const nextOccurrence = paidRes.state.commitments.find(
    (c) => c.recurrenceGroupId === "rec-electricity" && c.id !== "com-1"
  );
  assert.ok(nextOccurrence);
  assert.equal(nextOccurrence?.dueDate, "2027-01-04");
  assert.equal(nextOccurrence?.status, "upcoming");

  // Summary: expenses increased by 1500 once (700 -> 2200)
  const summary = calculateFinancialSummary(paidRes.state, "this_month");
  assert.equal(summary.periodExpensesTotal, 2200);

  // Attempt to pay com-1 a second time MUST fail
  const doublePay = payCommitment(paidRes.state, {
    commitmentId: "com-1",
    paidDate: "2026-11-29",
  });
  assert.equal(doublePay.ok, false);
  if (!doublePay.ok) {
    assert.equal(doublePay.code, "ALREADY_PAID");
  }

  const integrity = verifyMemoryIntegrity(paidRes.state);
  assert.equal(integrity.valid, true, integrity.issues.join(", "));
});

test("Repayment updates existing loan balance without creating income, and resolves ambiguity when multiple loans exist", () => {
  const state = createInitialMemoryState();
  const incomeBefore = calculateFinancialSummary(state, "this_month").periodIncomeTotal;

  // Step 1: Ravi returns ₹500 on existing ₹2,000 loan
  const rep1 = recordRepayment(state, {
    person: "Ravi",
    amount: 500,
    date: "2026-11-29",
  });
  assert.equal(rep1.ok, true);
  if (!rep1.ok) return;

  const raviLoan = rep1.state.exchanges.find((e) => e.id === "exc-1");
  assert.equal(raviLoan?.amountRepaid, 500);
  assert.equal(raviLoan?.remainingAmount, 1500);
  assert.equal(raviLoan?.status, "partially_repaid");

  const summary1 = calculateFinancialSummary(rep1.state, "this_month");
  assert.equal(summary1.periodIncomeTotal, incomeBefore); // Never counted as income
  assert.equal(summary1.outstandingLentTotal, 1500);

  // Overpayment check (> 1500)
  const overpay = recordRepayment(rep1.state, {
    person: "Ravi",
    amount: 1600,
    date: "2026-11-29",
  });
  assert.equal(overpay.ok, false);
  if (!overpay.ok) {
    assert.equal(overpay.code, "EXCEEDS_REMAINING");
  }

  // Add a second loan to Ravi to verify ambiguity detection
  const secondLoan = recordExchange(rep1.state, {
    direction: "lent",
    person: "Ravi",
    amount: 1000,
    date: "2026-11-29",
    note: "Bus ticket",
  });
  assert.equal(secondLoan.ok, true);
  if (!secondLoan.ok) return;

  const ambiguous = recordRepayment(secondLoan.state, {
    person: "Ravi",
    amount: 500,
    date: "2026-11-29",
  });
  assert.equal(ambiguous.ok, false);
  if (!ambiguous.ok) {
    assert.equal(ambiguous.code, "AMBIGUOUS_RECORD");
    assert.equal(ambiguous.candidates?.length, 2);
  }

  // Disambiguate by passing exact exchangeId
  const resolved = recordRepayment(secondLoan.state, {
    exchangeId: secondLoan.createdRecordId,
    amount: 1000,
    date: "2026-11-29",
  });
  assert.equal(resolved.ok, true);
  if (!resolved.ok) return;

  const settledSecond = resolved.state.exchanges.find(
    (e) => e.id === secondLoan.createdRecordId
  );
  assert.equal(settledSecond?.status, "repaid");
  assert.equal(settledSecond?.remainingAmount, 0);

  const integrity = verifyMemoryIntegrity(resolved.state);
  assert.equal(integrity.valid, true, integrity.issues.join(", "));
});

test("Borrowed money does not count as income and commitment cancellation removes obligation", () => {
  const state = createInitialMemoryState();
  const borrowedRes = recordExchange(state, {
    direction: "borrowed",
    person: "Sita",
    amount: 2500,
    date: "2026-11-29",
  });
  assert.equal(borrowedRes.ok, true);
  if (!borrowedRes.ok) return;

  const summary = calculateFinancialSummary(borrowedRes.state, "this_month");
  assert.equal(summary.periodIncomeTotal, 5000);
  assert.equal(summary.outstandingBorrowedTotal, 5500);

  const cancelRes = cancelCommitment(borrowedRes.state, "com-3");
  assert.equal(cancelRes.ok, true);
  if (!cancelRes.ok) return;
  const summaryAfterCancel = calculateFinancialSummary(cancelRes.state, "this_month");
  assert.equal(summaryAfterCancel.overdueCommitmentsCount, 0);
  assert.equal(summaryAfterCancel.upcomingCommitmentsTotal, 9500);
});

test("Savings goals prevent duplicates and update progress on contributions", () => {
  const state = createInitialMemoryState();
  const dupGoal = createSavingsGoal(state, {
    name: "laptop",
    targetAmount: 25000,
    targetDate: "2027-05-01",
  });
  assert.equal(dupGoal.ok, false);
  if (!dupGoal.ok) {
    assert.equal(dupGoal.code, "DUPLICATE_RECORD");
  }

  const contrib = addSavingsContribution(state, {
    goalId: "sav-1",
    amount: 5000,
    date: "2026-11-29",
    note: "Bonus contribution",
  });
  assert.equal(contrib.ok, true);
  if (!contrib.ok) return;

  const summary = calculateFinancialSummary(contrib.state, "this_month");
  assert.equal(summary.totalSavingsSaved, 10000);
  assert.equal(summary.savingsProgressPercent, 50);

  const integrity = verifyMemoryIntegrity(contrib.state);
  assert.equal(integrity.valid, true, integrity.issues.join(", "));
});

test("Creating commitment auto-detects status relative to referenceDate and records income cleanly", () => {
  const state = createInitialMemoryState();
  const newCom = createCommitment(state, {
    amount: 900,
    payee: "Broadband Fiber",
    dueDate: "2026-12-02", // 3 days after 2026-11-29 -> due_soon
    recurrence: "Monthly",
  });
  assert.equal(newCom.ok, true);
  if (!newCom.ok) return;

  const created = newCom.state.commitments.find(
    (c) => c.id === newCom.createdRecordId
  );
  assert.equal(created?.status, "due_soon");

  const incRes = recordIncome(newCom.state, {
    amount: 1200,
    source: "Freelance",
    date: "2026-11-29",
    description: "Weekend workshop",
  });
  assert.equal(incRes.ok, true);
  if (!incRes.ok) return;
  assert.equal(
    calculateFinancialSummary(incRes.state, "this_month").periodIncomeTotal,
    6200
  );
});
