import test from "node:test";
import assert from "node:assert/strict";
import { createInitialMemoryState } from "../../data/sampleMemory";
import { parseFinancialUtterance } from "../intentParser";
import {
  calculateFinancialSummary,
  createCommitment,
  createSavingsGoal,
  payCommitment,
  recordExchange,
  recordRepayment,
  verifyMemoryIntegrity,
} from "../memoryEngine";

test("End-to-end voice flow: confirm, edit, cancel, ambiguous repayment, and cross-section summary updates", () => {
  let state = createInitialMemoryState();

  // A. Cancel flow: parse "I lent ₹1,000 to Suresh yesterday" -> cancel -> state unchanged
  const cancelCandidate = parseFinancialUtterance(
    "I lent ₹1,000 to Suresh yesterday.",
    state
  );
  assert.equal(cancelCandidate.kind, "ready");
  // Simulate user clicking Cancel -> no engine mutation
  assert.equal(
    state.exchanges.some((e) => e.person === "Suresh"),
    false
  );

  // B. Edit flow: parse "I lent ₹2,000 to Ravi yesterday." -> edit amount to ₹1,000 -> Confirm and Save
  const lentDraft = parseFinancialUtterance(
    "I lent ₹2,000 to Ravi yesterday.",
    state
  );
  assert.equal(lentDraft.kind, "ready");
  if (lentDraft.kind !== "ready") return;
  const editedAmount = 1000;
  const lentRes = recordExchange(state, {
    direction: "lent",
    person: lentDraft.draft.person!,
    amount: editedAmount,
    date: lentDraft.draft.date,
  });
  assert.equal(lentRes.ok, true);
  if (!lentRes.ok) return;
  state = lentRes.state;

  // Now Ravi has 2 open loans (₹2,000 + ₹1,000 = ₹3,000)
  assert.equal(
    calculateFinancialSummary(state, "this_month").outstandingLentTotal,
    3000
  );

  // C. Ambiguous repayment: "Ravi returned ₹500 today." -> must ask which loan!
  const ambigRepay = parseFinancialUtterance("Ravi returned ₹500 today.", state);
  assert.equal(ambigRepay.kind, "clarification");
  if (ambigRepay.kind !== "clarification") return;
  assert.equal(ambigRepay.reason, "ambiguous_repayment");
  assert.equal(ambigRepay.exchangeChoices?.length, 2);

  // User picks the original ₹2,000 loan (exc-1) and confirms
  const repayRes = recordRepayment(state, {
    exchangeId: "exc-1",
    amount: 500,
    date: "2026-11-29",
  });
  assert.equal(repayRes.ok, true);
  if (!repayRes.ok) return;
  state = repayRes.state;

  assert.equal(
    calculateFinancialSummary(state, "this_month").outstandingLentTotal,
    2500
  );
  // Timeline & History updated
  assert.ok(
    state.timeline.some((t) => t.title.includes("Ravi repaid ₹500"))
  );

  // D. Commitment creation + payment via voice
  const comParse = parseFinancialUtterance(
    "My broadband bill of ₹900 is due next Friday.",
    state
  );
  assert.equal(comParse.kind, "ready");
  if (comParse.kind !== "ready") return;
  const comCreate = createCommitment(state, {
    amount: comParse.draft.amount!,
    payee: comParse.draft.payee!,
    dueDate: comParse.draft.date,
    dueLabel: comParse.draft.dateLabel,
    recurrence: comParse.draft.recurrence,
  });
  assert.equal(comCreate.ok, true);
  if (!comCreate.ok) return;
  state = comCreate.state;

  // Before paying, broadband ₹900 is NOT in expenses
  assert.equal(
    calculateFinancialSummary(state, "this_month").periodExpensesTotal,
    700
  );

  // Now pay electricity bill via voice -> matches com-1 (₹1,500)
  const payElecParse = parseFinancialUtterance(
    "I paid my electricity bill.",
    state
  );
  assert.equal(payElecParse.kind, "ready");
  if (payElecParse.kind !== "ready") return;
  assert.equal(payElecParse.draft.intent, "commitment_pay");
  assert.equal(payElecParse.draft.matchedCommitment?.id, "com-1");

  const payElecRes = payCommitment(state, {
    commitmentId: payElecParse.draft.matchedCommitment!.id,
    paidDate: payElecParse.draft.date,
    scheduleNextOccurrence: true,
  });
  assert.equal(payElecRes.ok, true);
  if (!payElecRes.ok) return;
  state = payElecRes.state;

  // Expenses increased by 1,500 once (700 -> 2200)
  assert.equal(
    calculateFinancialSummary(state, "this_month").periodExpensesTotal,
    2200
  );

  // E. New savings goal via voice
  const goalParse = parseFinancialUtterance(
    "I want to save ₹15,000 for an emergency fund.",
    state
  );
  assert.equal(goalParse.kind, "ready");
  if (goalParse.kind !== "ready") return;
  const goalRes = createSavingsGoal(state, {
    name: goalParse.draft.goalName!,
    targetAmount: goalParse.draft.amount!,
    targetDate: goalParse.draft.targetDate!,
  });
  assert.equal(goalRes.ok, true);
  if (!goalRes.ok) return;
  state = goalRes.state;

  assert.equal(
    calculateFinancialSummary(state, "this_month").totalSavingsTarget,
    35000
  );

  // Final integrity invariant check across all voice-mutated state
  const integrity = verifyMemoryIntegrity(state);
  assert.equal(integrity.valid, true, integrity.issues.join(", "));
});
