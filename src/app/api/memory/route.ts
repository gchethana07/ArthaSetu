import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/server/auth";
import { getUserMemoryState } from "@/server/memoryService";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to read private financial memory." },
        { status: 401 }
      );
    }

    const requestedUserId = req.nextUrl.searchParams.get("userId");
    if (requestedUserId && requestedUserId !== user.id) {
      return NextResponse.json(
        { error: "Forbidden: cannot access another user's financial memory." },
        { status: 403 }
      );
    }

    const memory = await getUserMemoryState(user.id);
    if (!memory) {
      return NextResponse.json(
        { error: "Financial memory store not found for user." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      userId: user.id,
      memory,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load financial memory." },
      { status: 500 }
    );
  }
}
