import { NextRequest, NextResponse } from "next/server";
import {
  buildFinancialTimeline,
  filterFinancialTimeline,
  groupTimelineByRelationship,
  TimelineDateFilter,
  TimelineEventCategory,
  TimelineStatusFilter,
} from "@/engine/timelineEngine";
import { getAuthenticatedUser } from "@/server/auth";
import { getUserMemoryState } from "@/server/memoryService";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const memory = await getUserMemoryState(user.id);
    if (!memory) {
      return NextResponse.json(
        { error: "Financial memory store not found for user." },
        { status: 404 }
      );
    }

    const params = req.nextUrl.searchParams;
    const rawItems = buildFinancialTimeline(memory);
    const filtered = filterFinancialTimeline(
      rawItems,
      {
        dateFilter: (params.get("dateFilter") as TimelineDateFilter) ?? "all",
        eventType:
          (params.get("eventType") as TimelineEventCategory | "All") ?? "All",
        statusFilter:
          (params.get("statusFilter") as TimelineStatusFilter) ?? "all",
        searchQuery: params.get("q") ?? "",
        sortOrder: params.get("sort") === "oldest" ? "oldest" : "newest",
        customStartDate: params.get("startDate") ?? undefined,
        customEndDate: params.get("endDate") ?? undefined,
      },
      memory.referenceDate
    );

    const groups = groupTimelineByRelationship(filtered, memory);

    return NextResponse.json({
      ok: true,
      count: filtered.length,
      items: filtered,
      relationshipGroups: groups,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to build financial timeline." },
      { status: 500 }
    );
  }
}
