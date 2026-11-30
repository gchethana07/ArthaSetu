import { NextRequest, NextResponse } from "next/server";
import {
  attachSessionCookie,
  loginUserAccount,
  signSessionToken,
  verifySameOriginRequest,
} from "@/server/auth";

export async function POST(req: NextRequest) {
  try {
    const csrf = verifySameOriginRequest(req);
    if (!csrf.ok) {
      return NextResponse.json({ error: csrf.message }, { status: 403 });
    }

    const body = (await req.json()) as {
      email?: string;
      password?: string;
    };

    const res = await loginUserAccount({
      email: body?.email ?? "",
      password: body?.password ?? "",
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.message }, { status: res.status });
    }

    const token = await signSessionToken(res.user.id);
    const response = NextResponse.json({
      authenticated: true,
      user: res.user,
      memory: res.memory,
    });
    attachSessionCookie(response, token, req);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Invalid login request." },
      { status: 400 }
    );
  }
}
