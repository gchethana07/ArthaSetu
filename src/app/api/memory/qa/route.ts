import { NextRequest, NextResponse } from "next/server";
import { answerFinancialQuestion } from "@/engine/financialQA";
import {
  getAuthenticatedUser,
  verifySameOriginRequest,
} from "@/server/auth";
import { getUserMemoryState } from "@/server/memoryService";

export async function POST(req: NextRequest) {
  try {
    const csrf = verifySameOriginRequest(req);
    if (!csrf.ok) {
      return NextResponse.json({ error: csrf.message }, { status: 403 });
    }

    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required for private financial Q&A." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as { question?: string };
    const question = typeof body?.question === "string" ? body.question.trim() : "";
    if (!question || question.length > 400) {
      return NextResponse.json(
        { error: "Please provide a valid question (1–400 characters)." },
        { status: 400 }
      );
    }

    const memory = await getUserMemoryState(user.id);
    if (!memory) {
      return NextResponse.json(
        { error: "Financial memory store not found for user." },
        { status: 404 }
      );
    }

    const result = answerFinancialQuestion(question, memory);
    return NextResponse.json({
      ok: true,
      result,
    });
  } catch {
    return NextResponse.json(
      { error: "Malformed Q&A request." },
      { status: 400 }
    );
  }
}
