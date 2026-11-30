import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, verifySameOriginRequest } from "@/server/auth";

export async function POST(req: NextRequest) {
  const csrf = verifySameOriginRequest(req);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.message }, { status: 403 });
  }

  const response = NextResponse.json({
    authenticated: false,
    mode: "demo",
  });
  clearSessionCookie(response, req);
  return response;
}
