import { NavSectionId } from "@/types/financial";

export interface DemoJourneyStep {
  id: string;
  stepNumber: number;
  title: string;
  subtitle: string;
  utterance?: string;
  targetSection: NavSectionId;
  actionLabel: string;
  whatToWatch: string;
}

export const REALISTIC_DEMO_JOURNEY: DemoJourneyStep[] = [
  {
    id: "step-expense",
    stepNumber: 1,
    title: "Log an everyday cash/UPI expense",
    subtitle: "Capture a commute expense with mandatory preview & confirmation",
    utterance: "I spent ₹180 on auto and metro today.",
    targetSection: "talk",
    actionLabel: "Try in Talk to ArthaSetu",
    whatToWatch:
      "Updates completed spending & Transport category breakdown without touching unpaid bills.",
  },
  {
    id: "step-repayment",
    stepNumber: 2,
    title: "Record a partial loan repayment from Ravi",
    subtitle: "Link ₹500 returned to Ravi's original ₹2,000 loan",
    utterance: "Ravi returned ₹500 today.",
    targetSection: "talk",
    actionLabel: "Try in Talk to ArthaSetu",
    whatToWatch:
      "Reduces Ravi's outstanding balance to ₹1,500 and keeps income strictly untouched.",
  },
  {
    id: "step-bill",
    stepNumber: 3,
    title: "Settle an upcoming electricity bill",
    subtitle: "Mark TSSPDCL bill paid without creating a duplicate expense",
    utterance: "I paid my electricity bill.",
    targetSection: "talk",
    actionLabel: "Try in Talk to ArthaSetu",
    whatToWatch:
      "Settles ₹1,500 once, adds one linked expense, and schedules the next monthly cycle.",
  },
  {
    id: "step-savings",
    stepNumber: 4,
    title: "Contribute towards your Laptop savings goal",
    subtitle: "Add ₹1,500 from recent earnings into your goal",
    utterance: "Add ₹1,500 to my Laptop savings goal today.",
    targetSection: "talk",
    actionLabel: "Try in Talk to ArthaSetu",
    whatToWatch:
      "Updates Laptop savings progress strictly from actual recorded contributions.",
  },
  {
    id: "step-qa",
    stepNumber: 5,
    title: "Ask ArthaSetu for your connected financial picture",
    subtitle: "Query real stored records across spending, dues, loans & savings",
    utterance: "Give me a summary of my financial situation.",
    targetSection: "talk",
    actionLabel: "Ask ArthaSetu",
    whatToWatch:
      "Produces a 6-part connected answer calculated live from your updated records.",
  },
  {
    id: "step-timeline",
    stepNumber: 6,
    title: "Inspect Relationship Chains & Live Dashboard",
    subtitle: "Verify linked loans, recurring bills, and charts stay in sync",
    targetSection: "activity",
    actionLabel: "Open Financial Timeline",
    whatToWatch:
      "Ravi's loan→repayment chain and Electricity Board's paid→next cycle chain appear automatically.",
  },
];
