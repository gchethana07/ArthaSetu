import { NextRequest, NextResponse } from "next/server";
import {
  attachSessionCookie,
  registerUserAccount,
  signSessionToken,
  verifySameOriginRequest,
} from "@/server/auth";
import { FinancialMemoryState } from "@/types/financial";

export async function POST(req: NextRequest) {
  try {
    const csrf = verifySameOriginRequest(req);
    if (!csrf.ok) {
      return NextResponse.json({ error: csrf.message }, { status: 403 });
    }

    const body = (await req.json()) as {
      email?: string;
      password?: string;
      displayName?: string;
      initialDemoState?: FinancialMemoryState;
    };

    const res = await registerUserAccount({
      email: body?.email ?? "",
      password: body?.password ?? "",
      displayName: body?.displayName ?? "",
      initialDemoState: body?.initialDemoState,
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.message }, { status: res.status });
    }

    const token = await signSessionToken(res.user.id);
    const response = NextResponse.json(
      {
        authenticated: true,
        user: res.user,
        memory: res.memory,
      },
      { status: 201 }
    );
    attachSessionCookie(response, token, req);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Invalid registration request." },
      { status: 400 }
    );
  }
}
