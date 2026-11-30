import { NextRequest, NextResponse } from "next/server";
import {
  getAuthenticatedUser,
  updateAuthenticatedUserPreferences,
  verifySameOriginRequest,
} from "@/server/auth";
import { UserPreferences } from "@/types/financial";

export async function PATCH(req: NextRequest) {
  try {
    const csrf = verifySameOriginRequest(req);
    if (!csrf.ok) {
      return NextResponse.json({ error: csrf.message }, { status: 403 });
    }

    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as Partial<UserPreferences>;
    const updated = await updateAuthenticatedUserPreferences(user.id, body);
    if (!updated) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json(
      { error: "Invalid preferences payload." },
      { status: 400 }
    );
  }
}
