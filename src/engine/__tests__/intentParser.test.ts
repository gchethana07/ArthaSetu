import test from "node:test";
import assert from "node:assert/strict";
import { createInitialMemoryState } from "../../data/sampleMemory";
import { parseFinancialUtterance } from "../intentParser";
import {
  addSavingsContribution,
  createCommitment,
  createSavingsGoal,
  payCommitment,
  recordExchange,
  recordExpense,
  recordIncome,
  recordRepayment,
} from "../memoryEngine";

test("Parses all 5 required example utterances accurately and executes via Level 2 engine", () => {
  let state = createInitialMemoryState();

  // 1. "I lent ₹2,000 to Ravi yesterday."
  const p1 = parseFinancialUtterance("I lent ₹2,000 to Ravi yesterday.", state);
  assert.equal(p1.kind, "ready");
  if (p1.kind !== "ready") return;
  assert.equal(p1.draft.intent, "lent");
  assert.equal(p1.draft.person, "Ravi");
  assert.equal(p1.draft.amount, 2000);
  assert.equal(p1.draft.date, "2026-11-28");

  // 2. "Ravi returned ₹500 today." (links to existing Ravi loan exc-1)
  const p2 = parseFinancialUtterance("Ravi returned ₹500 today.", state);
  assert.equal(p2.kind, "ready");
  if (p2.kind !== "ready") return;
  assert.equal(p2.draft.intent, "repayment");
  assert.equal(p2.draft.amount, 500);
  assert.equal(p2.draft.matchedExchange?.id, "exc-1");

  const repRes = recordRepayment(state, {
    exchangeId: p2.draft.matchedExchange!.id,
    amount: p2.draft.amount!,
    date: p2.draft.date,
  });
  assert.equal(repRes.ok, true);
  if (!repRes.ok) return;
  state = repRes.state;
  const updatedRavi = state.exchanges.find((e) => e.id === "exc-1");
  assert.equal(updatedRavi?.remainingAmount, 1500);

  // 3. "My electricity bill of ₹1,500 is due next Friday." (new commitment on fresh state)
  const emptyCommitState = { ...state, commitments: [] };
  const p3 = parseFinancialUtterance(
    "My electricity bill of ₹1,500 is due next Friday.",
    emptyCommitState
  );
  assert.equal(p3.kind, "ready");
  if (p3.kind !== "ready") return;
  assert.equal(p3.draft.intent, "commitment_create");
  assert.equal(p3.draft.amount, 1500);
  assert.equal(p3.draft.date, "2026-12-04");
  assert.equal(p3.draft.payee, "Electricity Bill");

  const comRes = createCommitment(emptyCommitState, {
    amount: p3.draft.amount!,
    payee: p3.draft.payee!,
    dueDate: p3.draft.date,
    dueLabel: p3.draft.dateLabel,
    recurrence: p3.draft.recurrence,
  });
  assert.equal(comRes.ok, true);
  if (!comRes.ok) return;

  // 4. "I paid my electricity bill." -> matches open Electricity commitment
  const p4 = parseFinancialUtterance("I paid my electricity bill.", comRes.state);
  assert.equal(p4.kind, "ready");
  if (p4.kind !== "ready") return;
  assert.equal(p4.draft.intent, "commitment_pay");
  assert.equal(p4.draft.matchedCommitment?.payee, "Electricity Bill");
  assert.equal(p4.draft.amount, 1500);

  const payRes = payCommitment(comRes.state, {
    commitmentId: p4.draft.matchedCommitment!.id,
    paidDate: p4.draft.date,
  });
  assert.equal(payRes.ok, true);

  // 5. "I want to save ₹20,000 for a laptop."
  // On state without Laptop goal -> ready savings_goal
  const noGoalState = { ...state, savingsGoals: [] };
  const p5 = parseFinancialUtterance(
    "I want to save ₹20,000 for a laptop.",
    noGoalState
  );
  assert.equal(p5.kind, "ready");
  if (p5.kind !== "ready") return;
  assert.equal(p5.draft.intent, "savings_goal");
  assert.equal(p5.draft.amount, 20000);
  assert.equal(p5.draft.goalName, "Laptop");

  const goalRes = createSavingsGoal(noGoalState, {
    name: p5.draft.goalName!,
    targetAmount: p5.draft.amount!,
    targetDate: p5.draft.targetDate!,
  });
  assert.equal(goalRes.ok, true);

  // On initial demo state where Laptop already exists -> asks clarification instead of duplicating!
  const p5Existing = parseFinancialUtterance(
    "I want to save ₹20,000 for a laptop.",
    state
  );
  assert.equal(p5Existing.kind, "clarification");
  if (p5Existing.kind === "clarification") {
    assert.equal(p5Existing.reason, "existing_savings_goal");
  }
});

test("Parses expense, income, borrowed, and savings contribution intents cleanly", () => {
  const state = createInitialMemoryState();

  const exp = parseFinancialUtterance("I spent ₹300 on groceries today.", state);
  assert.equal(exp.kind, "ready");
  if (exp.kind === "ready") {
    assert.equal(exp.draft.intent, "expense");
    assert.equal(exp.draft.amount, 300);
    assert.equal(exp.draft.category, "Groceries");
    const r = recordExpense(
      state,
      {
        amount: exp.draft.amount!,
        category: exp.draft.category!,
        date: exp.draft.date,
        description: exp.draft.description!,
      },
      { allowDuplicate: true }
    );
    assert.equal(r.ok, true);
  }

  const inc = parseFinancialUtterance(
    "I received ₹5,000 from my part-time work.",
    state
  );
  assert.equal(inc.kind, "ready");
  if (inc.kind === "ready") {
    assert.equal(inc.draft.intent, "income");
    assert.equal(inc.draft.amount, 5000);
    const r = recordIncome(
      state,
      {
        amount: inc.draft.amount!,
        source: inc.draft.source!,
        date: inc.draft.date,
        description: inc.draft.description!,
      },
      { allowDuplicate: true }
    );
    assert.equal(r.ok, true);
  }

  const bor = parseFinancialUtterance("I borrowed ₹3,000 from Priya.", state);
  assert.equal(bor.kind, "ready");
  if (bor.kind === "ready") {
    assert.equal(bor.draft.intent, "borrowed");
    assert.equal(bor.draft.person, "Priya");
    assert.equal(bor.draft.amount, 3000);
  }

  const contrib = parseFinancialUtterance(
    "Add ₹2,000 to my laptop savings.",
    state
  );
  assert.equal(contrib.kind, "ready");
  if (contrib.kind === "ready") {
    assert.equal(contrib.draft.intent, "savings_contribution");
    assert.equal(contrib.draft.matchedGoal?.id, "sav-1");
    const r = addSavingsContribution(state, {
      goalId: contrib.draft.matchedGoal!.id,
      amount: contrib.draft.amount!,
      date: contrib.draft.date,
    });
    assert.equal(r.ok, true);
  }
});

test("Handles ambiguous amounts, missing person, ambiguous repayments, empty text, and Level 4 Q&A deferral", () => {
  let state = createInitialMemoryState();

  const ambigAmount = parseFinancialUtterance(
    "I spent ₹300 or ₹3,000 on groceries today",
    state
  );
  assert.equal(ambigAmount.kind, "clarification");
  if (ambigAmount.kind === "clarification") {
    assert.equal(ambigAmount.reason, "ambiguous_amount");
    assert.deepEqual(ambigAmount.amountChoices, [300, 3000]);
  }

  const missingPerson = parseFinancialUtterance(
    "I lent ₹1,000 yesterday",
    state
  );
  assert.equal(missingPerson.kind, "clarification");
  if (missingPerson.kind === "clarification") {
    assert.equal(missingPerson.reason, "missing_person");
  }

  // Add second open loan to Ravi -> test ambiguous repayment detection
  const extraLoan = recordExchange(state, {
    direction: "lent",
    person: "Ravi",
    amount: 1000,
    date: "2026-11-29",
  });
  assert.equal(extraLoan.ok, true);
  if (!extraLoan.ok) return;
  state = extraLoan.state;

  const ambigRepay = parseFinancialUtterance("Ravi returned ₹500 today", state);
  assert.equal(ambigRepay.kind, "clarification");
  if (ambigRepay.kind === "clarification") {
    assert.equal(ambigRepay.reason, "ambiguous_repayment");
    assert.equal(ambigRepay.exchangeChoices?.length, 2);
  }

  const empty = parseFinancialUtterance("   ", state);
  assert.equal(empty.kind, "clarification");

  const q = parseFinancialUtterance("How much money do people owe me?", state);
  assert.equal(q.kind, "question");
  if (q.kind === "question") {
    assert.equal(q.qaResult.kind, "answer");
    assert.ok(q.qaResult.answer.includes("₹2,000"));
  }
});
