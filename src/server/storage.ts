import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { DEMO_PREFERENCES } from "@/data/sampleMemory";
import {
  FinancialMemoryState,
  PublicUser,
  UserPreferences,
} from "@/types/financial";

export interface StoredUser {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
  preferences: UserPreferences;
}

export interface PersistentDatabase {
  version: 1;
  users: Record<string, StoredUser>; // keyed by userId
  emailIndex: Record<string, string>; // normalizedEmail -> userId
  memories: Record<string, FinancialMemoryState>; // keyed strictly by userId
}

export function getDataDir(): string {
  return process.env.ARTHASETU_DATA_DIR
    ? path.resolve(process.env.ARTHASETU_DATA_DIR)
    : path.resolve(process.cwd(), "data");
}

function getStoreFilePath(): string {
  return path.join(getDataDir(), "arthasetu-store.json");
}

function getSecretFilePath(): string {
  return path.join(getDataDir(), ".session-secret");
}

export function createEmptyMemoryState(referenceDate?: string): FinancialMemoryState {
  const ref =
    referenceDate && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)
      ? referenceDate
      : new Date().toISOString().slice(0, 10);
  return {
    referenceDate: ref,
    expenses: [],
    income: [],
    commitments: [],
    exchanges: [],
    savingsGoals: [],
    timeline: [],
  };
}

export function createDefaultUserPreferences(
  displayName: string
): UserPreferences {
  return {
    ...DEMO_PREFERENCES,
    displayName,
    mode: "personal",
  };
}

export function sanitizeUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    createdAt: user.createdAt,
    preferences: user.preferences,
  };
}

let writeQueue: Promise<unknown> = Promise.resolve();
let cachedSecret: string | null = null;
let warnedMissingSecret = false;

export async function getSessionSecret(): Promise<string> {
  const envSecret = process.env.ARTHASETU_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  if (envSecret && envSecret.length > 0 && !warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[ArthaSetu] ARTHASETU_SESSION_SECRET is shorter than 32 characters; ignoring weak secret and using persisted 256-bit runtime secret."
    );
  }
  if (cachedSecret) {
    return cachedSecret;
  }
  const dataDir = getDataDir();
  await fs.mkdir(dataDir, { recursive: true });
  const secretPath = getSecretFilePath();
  try {
    const existing = (await fs.readFile(secretPath, "utf8")).trim();
    if (existing.length >= 32) {
      cachedSecret = existing;
      return existing;
    }
  } catch {
    // Generate a durable random secret for local / single-instance restarts
  }
  if (process.env.NODE_ENV === "production" && !warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[ArthaSetu] ARTHASETU_SESSION_SECRET is not set. Generated and persisted a 256-bit secret in ARTHASETU_DATA_DIR/.session-secret."
    );
  }
  const generated = crypto.randomBytes(32).toString("hex");
  await fs.writeFile(secretPath, generated, { mode: 0o600 });
  cachedSecret = generated;
  return generated;
}

export function resetSecretCacheForTests(): void {
  cachedSecret = null;
}

async function readStoreUnsafe(): Promise<PersistentDatabase> {
  const storePath = getStoreFilePath();
  try {
    const raw = await fs.readFile(storePath, "utf8");
    const parsed = JSON.parse(raw) as PersistentDatabase;
    if (
      parsed &&
      parsed.version === 1 &&
      typeof parsed.users === "object" &&
      typeof parsed.emailIndex === "object" &&
      typeof parsed.memories === "object"
    ) {
      return parsed;
    }
  } catch {
    // Fall through to empty initialized DB
  }
  return {
    version: 1,
    users: {},
    emailIndex: {},
    memories: {},
  };
}

async function writeStoreUnsafe(db: PersistentDatabase): Promise<void> {
  const dataDir = getDataDir();
  await fs.mkdir(dataDir, { recursive: true });
  const storePath = getStoreFilePath();
  const tmpPath = `${storePath}.${process.pid}.${crypto
    .randomBytes(6)
    .toString("hex")}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), { mode: 0o600 });
  await fs.rename(tmpPath, storePath);
}

export async function readStore(): Promise<PersistentDatabase> {
  // Wait for any in-flight write before reading
  await writeQueue;
  return readStoreUnsafe();
}

export async function withStoreTransaction<T>(
  mutator: (db: PersistentDatabase) => Promise<T> | T
): Promise<T> {
  const next = writeQueue.then(async () => {
    const db = await readStoreUnsafe();
    const result = await mutator(db);
    await writeStoreUnsafe(db);
    return result;
  });
  // Keep queue alive even if a transaction throws
  writeQueue = next.catch(() => undefined);
  return next;
}
