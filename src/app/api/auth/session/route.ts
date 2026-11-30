import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/server/auth";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({
        authenticated: false,
        mode: "demo",
        user: null,
      });
    }
    return NextResponse.json({
      authenticated: true,
      mode: "authenticated",
      user,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to read session status." },
      { status: 500 }
    );
  }
}
