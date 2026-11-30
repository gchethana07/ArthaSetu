import test from "node:test";
import assert from "node:assert/strict";
import { REALISTIC_DEMO_JOURNEY } from "../../data/demoJourney";
import { createInitialMemoryState } from "../../data/sampleMemory";
import { buildDashboardSnapshot } from "../dashboardAnalytics";
import { answerFinancialQuestion } from "../financialQA";
import { parseFinancialUtterance } from "../intentParser";
import {
  addSavingsContribution,
  calculateFinancialSummary,
  payCommitment,
  recordExpense,
  recordRepayment,
  verifyMemoryIntegrity,
} from "../memoryEngine";
import {
  buildFinancialTimeline,
  groupTimelineByRelationship,
} from "../timelineEngine";

test("Full realistic Indian financial demo journey runs end-to-end on canonical engines without hardcoded answers", () => {
  let state = createInitialMemoryState();

  // Baseline checks
  const initialSummary = calculateFinancialSummary(state, "this_month");
  assert.equal(initialSummary.periodExpensesTotal, 700);
  assert.equal(initialSummary.periodIncomeTotal, 5000);
  assert.equal(initialSummary.outstandingLentTotal, 2000);
  assert.equal(initialSummary.outstandingBorrowedTotal, 3000);
  assert.equal(initialSummary.upcomingCommitmentsTotal, 9950); // 1500 + 8000 + 450
  assert.equal(initialSummary.totalSavingsSaved, 5000);

  // Step 1: Everyday commute expense via Talk to ArthaSetu utterance
  const step1 = REALISTIC_DEMO_JOURNEY[0];
  assert.ok(step1.utterance);
  const parsed1 = parseFinancialUtterance(step1.utterance!, state);
  assert.equal(parsed1.kind, "ready");
  if (parsed1.kind !== "ready") return;
  assert.equal(parsed1.draft.intent, "expense");
  assert.equal(parsed1.draft.amount, 180);
  assert.equal(parsed1.draft.category, "Transport");

  const res1 = recordExpense(state, {
    amount: parsed1.draft.amount,
    category: parsed1.draft.category ?? "Transport",
    date: parsed1.draft.date,
    description: parsed1.draft.description ?? parsed1.draft.rawText,
  });
  assert.equal(res1.ok, true);
  if (!res1.ok) return;
  state = res1.state;

  // Step 2: Partial loan repayment from Ravi
  const step2 = REALISTIC_DEMO_JOURNEY[1];
  const parsed2 = parseFinancialUtterance(step2.utterance!, state);
  assert.equal(parsed2.kind, "ready");
  if (parsed2.kind !== "ready") return;
  assert.equal(parsed2.draft.intent, "repayment");
  assert.equal(parsed2.draft.matchedExchange?.id, "exc-1");
  assert.ok(parsed2.draft.amount);

  const res2 = recordRepayment(state, {
    exchangeId: parsed2.draft.matchedExchange?.id,
    person: parsed2.draft.person ?? "Ravi",
    amount: parsed2.draft.amount!,
    date: parsed2.draft.date,
  });
  assert.equal(res2.ok, true);
  if (!res2.ok) return;
  state = res2.state;

  // Step 3: Settle Electricity bill commitment
  const step3 = REALISTIC_DEMO_JOURNEY[2];
  const parsed3 = parseFinancialUtterance(step3.utterance!, state);
  assert.equal(parsed3.kind, "ready");
  if (parsed3.kind !== "ready") return;
  assert.equal(parsed3.draft.intent, "commitment_pay");
  assert.equal(parsed3.draft.matchedCommitment?.id, "com-1");

  const res3 = payCommitment(state, {
    commitmentId: parsed3.draft.matchedCommitment!.id,
    paidDate: parsed3.draft.date,
    scheduleNextOccurrence: true,
  });
  assert.equal(res3.ok, true);
  if (!res3.ok) return;
  state = res3.state;

  // Step 4: Contribute ₹1,500 to Laptop savings goal
  const step4 = REALISTIC_DEMO_JOURNEY[3];
  const parsed4 = parseFinancialUtterance(step4.utterance!, state);
  assert.equal(parsed4.kind, "ready");
  if (parsed4.kind !== "ready") return;
  assert.equal(parsed4.draft.intent, "savings_contribution");
  assert.equal(parsed4.draft.matchedGoal?.id, "sav-1");
  assert.ok(parsed4.draft.amount);

  const res4 = addSavingsContribution(state, {
    goalId: parsed4.draft.matchedGoal!.id,
    amount: parsed4.draft.amount!,
    date: parsed4.draft.date,
  });
  assert.equal(res4.ok, true);
  if (!res4.ok) return;
  state = res4.state;

  // Step 5: Connected Financial Q&A strictly from mutated canonical state
  const step5 = REALISTIC_DEMO_JOURNEY[4];
  const parsed5 = parseFinancialUtterance(step5.utterance!, state);
  assert.equal(parsed5.kind, "question");
  if (parsed5.kind !== "question") return;

  assert.ok(parsed5.qaResult.answer.includes("₹2,380")); // 700 + 180 + 1500
  assert.ok(parsed5.qaResult.answer.includes("₹5,000")); // Income unchanged by Ravi's repayment
  assert.ok(parsed5.qaResult.answer.includes("₹1,500")); // Ravi remaining lent

  const raviQA = answerFinancialQuestion("How much does Ravi owe me?", state);
  assert.ok(raviQA.answer.includes("₹1,500"));
  assert.ok(raviQA.answer.includes("₹500"));

  // Step 6: Timeline relationship chains + Dashboard snapshot consistency
  const timeline = buildFinancialTimeline(state);
  const groups = groupTimelineByRelationship(timeline, state);
  const raviChain = groups.find((g) => g.groupId === "exchange:exc-1");
  assert.ok(raviChain);
  assert.equal(raviChain?.items.length, 2);
  assert.ok(raviChain?.summary.includes("₹1,500 remaining"));

  const elecChain = groups.find(
    (g) => g.groupId === "commitment:rec-electricity"
  );
  assert.ok(elecChain);
  assert.equal(elecChain?.items.length, 2); // Paid cycle + next Jan 4 cycle

  const dashboard = buildDashboardSnapshot(state, "this_month");
  // Completed expenses: 700 + 180 + 1500 (settled electricity) = 2380
  assert.equal(dashboard.completedExpensesTotal, 2380);
  // Income stays 5000
  assert.equal(dashboard.completedIncomeTotal, 5000);
  // Lent: 2000 - 500 = 1500 outstanding; Borrowed: 3000 untouched
  assert.equal(dashboard.exchanges.lent.outstandingTotal, 1500);
  assert.equal(dashboard.exchanges.borrowed.outstandingTotal, 3000);
  // Laptop savings: 5000 + 1500 = 6500 (33%)
  assert.equal(dashboard.savings.goals[0].actualContributedAmount, 6500);
  assert.equal(dashboard.savings.goals[0].progressPercent, 33);

  const integrity = verifyMemoryIntegrity(state);
  assert.equal(integrity.valid, true, integrity.issues.join("; "));
});
