import { NextRequest, NextResponse } from "next/server";
import { buildDashboardSnapshot } from "@/engine/dashboardAnalytics";
import {
  calculateFinancialSummary,
  verifyMemoryIntegrity,
} from "@/engine/memoryEngine";
import { getAuthenticatedUser } from "@/server/auth";
import { getUserMemoryState } from "@/server/memoryService";
import { TimePeriod } from "@/types/financial";

const ALLOWED_PERIODS: TimePeriod[] = ["this_week", "this_month", "last_month"];

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const periodParam = req.nextUrl.searchParams.get("period") ?? "this_month";
    const period: TimePeriod = ALLOWED_PERIODS.includes(
      periodParam as TimePeriod
    )
      ? (periodParam as TimePeriod)
      : "this_month";

    const memory = await getUserMemoryState(user.id);
    if (!memory) {
      return NextResponse.json(
        { error: "Financial memory store not found for user." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      period,
      summary: calculateFinancialSummary(memory, period),
      dashboard: buildDashboardSnapshot(memory, period),
      integrity: verifyMemoryIntegrity(memory),
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to compute financial summary." },
      { status: 500 }
    );
  }
}
