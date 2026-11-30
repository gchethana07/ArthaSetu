import test from "node:test";
import assert from "node:assert/strict";
import { createInitialMemoryState } from "../../data/sampleMemory";
import { answerFinancialQuestion } from "../financialQA";
import {
  addSavingsContribution,
  payCommitment,
  recordExchange,
  recordExpense,
  recordRepayment,
} from "../memoryEngine";

test("Spending questions compute totals, category spending, and biggest expenses from actual stored records", () => {
  let state = createInitialMemoryState();

  const monthly = answerFinancialQuestion(
    "How much have I spent this month?",
    state
  );
  assert.equal(monthly.kind, "answer");
  assert.ok(monthly.headline.includes("₹700"));
  assert.equal(monthly.records.length, 3);

  const food = answerFinancialQuestion("How much did I spend on food?", state);
  assert.equal(food.kind, "answer");
  assert.ok(food.headline.includes("₹250"));

  const biggest = answerFinancialQuestion(
    "What are my biggest expenses?",
    state
  );
  assert.equal(biggest.kind, "answer");
  assert.ok(biggest.headline.includes("₹1,200"));

  // Add a new food expense and verify Q&A recalculates dynamically
  const addFood = recordExpense(state, {
    amount: 400,
    category: "Food",
    date: "2026-11-29",
    description: "Dinner",
  });
  assert.equal(addFood.ok, true);
  if (!addFood.ok) return;
  state = addFood.state;

  const updatedFood = answerFinancialQuestion(
    "How much did I spend on food?",
    state
  );
  assert.ok(updatedFood.headline.includes("₹650"));

  // Missing category reports clearly
  const travel = answerFinancialQuestion(
    "How much did I spend on travel?",
    state
  );
  assert.equal(travel.kind, "answer");
  assert.ok(travel.answer.toLowerCase().includes("not recorded"));
  assert.equal(travel.records.length, 0);
});

test("Upcoming commitment questions distinguish upcoming, overdue, and coming-week obligations without counting them as spent", () => {
  let state = createInitialMemoryState();

  const comingUp = answerFinancialQuestion(
    "Which payments are coming up?",
    state
  );
  assert.equal(comingUp.kind, "answer");
  assert.ok(comingUp.headline.includes("₹9,950"));
  assert.equal(comingUp.records.length, 3);

  const overdue = answerFinancialQuestion("What bills are overdue?", state);
  assert.equal(overdue.kind, "answer");
  assert.ok(overdue.headline.includes("₹450"));
  assert.equal(overdue.records[0].label, "Community Water Maintenance");

  const comingWeek = answerFinancialQuestion(
    "How much money is already committed for the coming week?",
    state
  );
  assert.equal(comingWeek.kind, "answer");
  // Dec 4 Electricity (1500) + Dec 5 Rent (8000) = 9500 in coming 7 days, plus 450 overdue
  assert.ok(comingWeek.headline.includes("₹9,500"));
  assert.ok(comingWeek.headline.includes("₹450"));

  // Pay Electricity bill -> upcoming drops by 1,500, overdue remains 450
  const paidElec = payCommitment(state, {
    commitmentId: "com-1",
    paidDate: "2026-11-29",
  });
  assert.equal(paidElec.ok, true);
  if (!paidElec.ok) return;
  state = paidElec.state;

  const afterPay = answerFinancialQuestion(
    "How much do I need to pay this week?",
    state
  );
  assert.ok(afterPay.headline.includes("₹8,000"));
});

test("Lending and borrowing questions reflect linked repayments and missing people accurately", () => {
  let state = createInitialMemoryState();

  const whoOwes = answerFinancialQuestion("Who still owes me money?", state);
  assert.equal(whoOwes.kind, "answer");
  assert.ok(whoOwes.headline.includes("₹2,000"));
  assert.equal(whoOwes.records.length, 1);

  const raviBefore = answerFinancialQuestion(
    "How much does Ravi owe me?",
    state
  );
  assert.ok(raviBefore.headline.includes("₹2,000"));

  const iOwe = answerFinancialQuestion(
    "How much money do I still owe others?",
    state
  );
  assert.ok(iOwe.headline.includes("₹3,000"));
  assert.ok(iOwe.answer.includes("Priya"));

  const recoveredBefore = answerFinancialQuestion(
    "How much have I recovered from the money I lent?",
    state
  );
  assert.ok(recoveredBefore.headline.includes("₹800 recovered"));

  // Ravi repays ₹500
  const rep = recordRepayment(state, {
    person: "Ravi",
    amount: 500,
    date: "2026-11-29",
  });
  assert.equal(rep.ok, true);
  if (!rep.ok) return;
  state = rep.state;

  const raviAfter = answerFinancialQuestion(
    "How much does Ravi owe me?",
    state
  );
  assert.ok(raviAfter.headline.includes("₹1,500"));

  const recoveredAfter = answerFinancialQuestion(
    "How much have I recovered from the money I lent?",
    state
  );
  assert.ok(recoveredAfter.headline.includes("₹1,300 recovered"));

  // Unknown person reports not recorded
  const unknown = answerFinancialQuestion(
    "How much does Arjun owe me?",
    state
  );
  assert.equal(unknown.kind, "answer");
  assert.ok(unknown.answer.includes("Arjun"));
  assert.ok(unknown.answer.toLowerCase().includes("no lending or borrowing"));
});

test("Connected financial summary separates cash flow, commitments, receivables, payables, and savings", () => {
  let state = createInitialMemoryState();

  // Mutate state: Ravi repays ₹500, add ₹2,500 to Laptop savings
  const r1 = recordRepayment(state, {
    person: "Ravi",
    amount: 500,
    date: "2026-11-29",
  });
  assert.equal(r1.ok, true);
  if (!r1.ok) return;
  state = r1.state;

  const s1 = addSavingsContribution(state, {
    goalId: "sav-1",
    amount: 2500,
    date: "2026-11-29",
  });
  assert.equal(s1.ok, true);
  if (!s1.ok) return;
  state = s1.state;

  const summaryRes = answerFinancialQuestion(
    "Give me a summary of my financial situation.",
    state
  );
  assert.equal(summaryRes.kind, "answer");
  assert.ok(summaryRes.summaryBreakdown);
  assert.equal(summaryRes.summaryBreakdown?.moneyReceived, 5000);
  assert.equal(summaryRes.summaryBreakdown?.moneySpent, 700);
  assert.equal(summaryRes.summaryBreakdown?.moneyToBePaid, 9950);
  assert.equal(summaryRes.summaryBreakdown?.overdueAmount, 450);
  assert.equal(summaryRes.summaryBreakdown?.moneyOwedToUser, 1500);
  assert.equal(summaryRes.summaryBreakdown?.moneyUserOwesOthers, 3000);
  assert.equal(summaryRes.summaryBreakdown?.savingsSaved, 7500);
  assert.equal(summaryRes.summaryBreakdown?.savingsTarget, 20000);

  const bothExchanges = answerFinancialQuestion(
    "What is my outstanding money lent and borrowed?",
    state
  );
  assert.ok(bothExchanges.headline.includes("₹1,500 owed to you"));
  assert.ok(bothExchanges.headline.includes("₹3,000 you owe"));
});

test("Handles ambiguous questions and empty dataset states cleanly", () => {
  let state = createInitialMemoryState();

  // Unspecified period spending asks for clarification while still showing context
  const vagueSpend = answerFinancialQuestion("How much did I spend?", state);
  assert.equal(vagueSpend.kind, "clarification");
  assert.ok((vagueSpend.clarificationChips?.length ?? 0) >= 2);

  // Broad query asks for clarification
  const broad = answerFinancialQuestion("How much?", state);
  assert.equal(broad.kind, "clarification");

  // Person with both lent and borrowed triggers direction clarification on ambiguous query
  const borrowRavi = recordExchange(state, {
    direction: "borrowed",
    person: "Ravi",
    amount: 600,
    date: "2026-11-29",
  });
  assert.equal(borrowRavi.ok, true);
  if (!borrowRavi.ok) return;
  state = borrowRavi.state;

  const ambigPerson = answerFinancialQuestion("Tell me about Ravi", state);
  assert.equal(ambigPerson.kind, "clarification");
  assert.ok(
    ambigPerson.clarificationChips?.some((c) => c.includes("owe me"))
  );

  // Completely empty state handles every question gracefully without inventing numbers
  const emptyState = {
    referenceDate: "2026-11-29",
    expenses: [],
    income: [],
    commitments: [],
    exchanges: [],
    savingsGoals: [],
    timeline: [],
  };

  assert.ok(
    answerFinancialQuestion("What bills are overdue?", emptyState).answer
      .toLowerCase()
      .includes("no overdue")
  );
  assert.ok(
    answerFinancialQuestion("Who still owes me money?", emptyState).answer
      .toLowerCase()
      .includes("no outstanding")
  );
  assert.ok(
    answerFinancialQuestion("How much have I spent this month?", emptyState)
      .headline.includes("₹0")
  );
});
