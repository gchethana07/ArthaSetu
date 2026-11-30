import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { getServerConfig } from "@/server/env";

export async function GET() {
  const cfg = getServerConfig();
  let storageReady = false;
  try {
    await fs.mkdir(cfg.dataDir, { recursive: true });
    await fs.access(cfg.dataDir);
    storageReady = true;
  } catch {
    storageReady = false;
  }

  return NextResponse.json(
    {
      status: storageReady ? "ok" : "degraded",
      service: "arthasetu",
      engine: "canonical-financial-memory-v1",
      storageReady,
      sessionSecretConfigured: cfg.hasExplicitSessionSecret,
      deterministicMode: true,
      timestamp: new Date().toISOString(),
    },
    { status: storageReady ? 200 : 503 }
  );
}
