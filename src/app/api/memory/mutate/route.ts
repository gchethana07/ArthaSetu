import { NextRequest, NextResponse } from "next/server";
import {
  getAuthenticatedUser,
  verifySameOriginRequest,
} from "@/server/auth";
import { executeUserMemoryMutation } from "@/server/memoryService";
import { MemoryMutationPayload } from "@/types/financial";

export async function POST(req: NextRequest) {
  try {
    const csrf = verifySameOriginRequest(req);
    if (!csrf.ok) {
      return NextResponse.json(
        { ok: false, code: "CSRF_BLOCKED", error: csrf.message },
        { status: 403 }
      );
    }

    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to modify private financial memory." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as MemoryMutationPayload & {
      userId?: string;
    };

    if (body && typeof body.userId === "string" && body.userId !== user.id) {
      return NextResponse.json(
        { error: "Forbidden: cannot modify another user's financial memory." },
        { status: 403 }
      );
    }

    const result = await executeUserMemoryMutation(user.id, body);
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          code: result.code,
          error: result.message,
        },
        { status: result.status }
      );
    }

    return NextResponse.json({
      ok: true,
      message: result.message,
      memory: result.state,
    });
  } catch {
    return NextResponse.json(
      { ok: false, code: "BAD_REQUEST", error: "Malformed mutation request." },
      { status: 400 }
    );
  }
}
