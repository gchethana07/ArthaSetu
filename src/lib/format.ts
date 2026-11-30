export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
  });
}

export function formatLongDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export type BadgeTone =
  | "completed"
  | "repaid"
  | "paid"
  | "upcoming"
  | "pending"
  | "due_soon"
  | "overdue";

export function getStatusBadgeClasses(tone: BadgeTone): string {
  switch (tone) {
    case "completed":
    case "repaid":
    case "paid":
      return "bg-[var(--status-settled-bg)] text-[var(--status-settled-ink)] border-[#C8DDD4]";
    case "upcoming":
      return "bg-[var(--status-upcoming-bg)] text-[var(--status-upcoming-ink)] border-[#C5DCE2]";
    case "pending":
    case "due_soon":
      return "bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)] border-[#E9D7B2]";
    case "overdue":
      return "bg-[var(--status-overdue-bg)] text-[var(--status-overdue-ink)] border-[#E9C5C2]";
    default:
      return "bg-[var(--bg-surface-muted)] text-[var(--ink-secondary)] border-[var(--border-subtle)]";
  }
}
