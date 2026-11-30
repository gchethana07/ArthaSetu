import path from "node:path";

export interface ServerConfig {
  dataDir: string;
  hasExplicitSessionSecret: boolean;
  optionalAiEnabled: boolean;
  nodeEnv: string;
}

export function getServerConfig(): ServerConfig {
  const dataDir = process.env.ARTHASETU_DATA_DIR
    ? path.resolve(process.env.ARTHASETU_DATA_DIR)
    : path.resolve(process.cwd(), "data");

  const sessionSecret = process.env.ARTHASETU_SESSION_SECRET?.trim() ?? "";
  const optionalAiKey = process.env.OPENAI_API_KEY?.trim() ?? "";

  return {
    dataDir,
    hasExplicitSessionSecret: sessionSecret.length >= 32,
    optionalAiEnabled: optionalAiKey.length > 0,
    nodeEnv: process.env.NODE_ENV ?? "development",
  };
}
