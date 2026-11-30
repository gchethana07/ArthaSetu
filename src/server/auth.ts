import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  createDefaultUserPreferences,
  createEmptyMemoryState,
  getSessionSecret,
  readStore,
  sanitizeUser,
  StoredUser,
  withStoreTransaction,
} from "@/server/storage";
import {
  FinancialMemoryState,
  PublicUser,
  UserPreferences,
} from "@/types/financial";
import { validateMemoryStateSnapshot } from "@/server/memoryService";

export const SESSION_COOKIE_NAME = "arthasetu_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

interface SessionTokenPayload {
  uid: string;
  iat: number;
  exp: number;
  jti: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function hashPassword(password: string, saltHex?: string): {
  salt: string;
  hash: string;
} {
  const salt = saltHex ?? crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash: derived };
}

export function verifyPassword(
  password: string,
  salt: string,
  expectedHashHex: string
): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export async function signSessionToken(userId: string): Promise<string> {
  const secret = await getSessionSecret();
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionTokenPayload = {
    uid: userId,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    jti: crypto.randomBytes(12).toString("hex"),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
  return `${payloadB64}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionTokenPayload | null> {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const secret = await getSessionSecret();
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as SessionTokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!parsed.uid || typeof parsed.exp !== "number" || parsed.exp <= now) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isHttpsRequest(req: NextRequest): boolean {
  const proto = req.headers.get("x-forwarded-proto") ?? "";
  return (
    proto.split(",")[0]?.trim().toLowerCase() === "https" ||
    req.nextUrl.protocol === "https:"
  );
}

export function verifySameOriginRequest(
  req: NextRequest
): { ok: true } | { ok: false; message: string } {
  const secFetchSite = req.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return {
      ok: false,
      message: "Cross-site state-changing request blocked by CSRF protection.",
    };
  }

  const expectedHost = (
    req.headers.get("x-forwarded-host")?.split(",")[0] ??
    req.headers.get("host") ??
    req.nextUrl.host
  )
    .trim()
    .toLowerCase();

  const origin = req.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (!expectedHost || originHost !== expectedHost) {
        return {
          ok: false,
          message: "Request Origin mismatch blocked by CSRF protection.",
        };
      }
      return { ok: true };
    } catch {
      return {
        ok: false,
        message: "Malformed Origin header blocked by CSRF protection.",
      };
    }
  }

  const referer = req.headers.get("referer");
  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      if (!expectedHost || refererHost !== expectedHost) {
        return {
          ok: false,
          message: "Request Referer mismatch blocked by CSRF protection.",
        };
      }
    } catch {
      return {
        ok: false,
        message: "Malformed Referer header blocked by CSRF protection.",
      };
    }
  }

  return { ok: true };
}

export function attachSessionCookie(
  res: NextResponse,
  token: string,
  req: NextRequest
): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isHttpsRequest(req),
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse, req?: NextRequest): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: req ? isHttpsRequest(req) : false,
    maxAge: 0,
  });
}

export async function getAuthenticatedUser(
  req: NextRequest
): Promise<PublicUser | null> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const verified = await verifySessionToken(token);
  if (!verified) return null;

  const db = await readStore();
  const user = db.users[verified.uid];
  if (!user) return null;
  return sanitizeUser(user);
}

export type AuthActionResult =
  | { ok: true; user: PublicUser; memory: FinancialMemoryState }
  | { ok: false; status: number; message: string };

export async function registerUserAccount(params: {
  email: string;
  password: string;
  displayName: string;
  initialDemoState?: FinancialMemoryState;
}): Promise<AuthActionResult> {
  const email = normalizeEmail(params.email ?? "");
  const displayName = (params.displayName ?? "").trim();
  const password = params.password ?? "";

  if (!isValidEmail(email)) {
    return {
      ok: false,
      status: 400,
      message: "Please enter a valid email address.",
    };
  }
  if (displayName.length < 2 || displayName.length > 60) {
    return {
      ok: false,
      status: 400,
      message: "Display name must be between 2 and 60 characters.",
    };
  }
  if (password.length < 8 || password.length > 128) {
    return {
      ok: false,
      status: 400,
      message: "Password must be at least 8 characters.",
    };
  }

  let migratedState: FinancialMemoryState | null = null;
  if (params.initialDemoState) {
    const validation = validateMemoryStateSnapshot(params.initialDemoState);
    if (!validation.ok) {
      return {
        ok: false,
        status: 400,
        message: validation.message,
      };
    }
    migratedState = validation.state;
  }

  const { salt, hash } = hashPassword(password);
  const userId = `usr_${crypto.randomUUID()}`;
  const nowIso = new Date().toISOString();

  return withStoreTransaction((db) => {
    if (db.emailIndex[email]) {
      return {
        ok: false as const,
        status: 409,
        message: "An account with this email already exists.",
      };
    }

    const newUser: StoredUser = {
      id: userId,
      email,
      displayName,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: nowIso,
      preferences: createDefaultUserPreferences(displayName),
    };

    const memory = migratedState ?? createEmptyMemoryState();
    db.users[userId] = newUser;
    db.emailIndex[email] = userId;
    db.memories[userId] = memory;

    return {
      ok: true as const,
      user: sanitizeUser(newUser),
      memory,
    };
  });
}

export async function loginUserAccount(params: {
  email: string;
  password: string;
}): Promise<AuthActionResult> {
  const email = normalizeEmail(params.email ?? "");
  const password = params.password ?? "";

  if (!isValidEmail(email) || !password) {
    return {
      ok: false,
      status: 400,
      message: "Email and password are required.",
    };
  }

  const db = await readStore();
  const userId = db.emailIndex[email];
  if (!userId) {
    // Run a dummy scrypt check to equalize timing
    verifyPassword(password, "00000000000000000000000000000000", "00".repeat(64));
    return {
      ok: false,
      status: 401,
      message: "Invalid email or password.",
    };
  }

  const user = db.users[userId];
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    return {
      ok: false,
      status: 401,
      message: "Invalid email or password.",
    };
  }

  const memory = db.memories[userId] ?? createEmptyMemoryState();
  return {
    ok: true,
    user: sanitizeUser(user),
    memory,
  };
}

export async function updateAuthenticatedUserPreferences(
  userId: string,
  nextPrefs: Partial<UserPreferences>
): Promise<PublicUser | null> {
  const allowedLanguages: UserPreferences["preferredLanguage"][] = [
    "English",
    "Hindi / Hinglish",
    "Telugu / Telugu-English",
    "Tamil",
    "Kannada",
  ];

  return withStoreTransaction((db) => {
    const user = db.users[userId];
    if (!user) return null;

    const updated: UserPreferences = {
      ...user.preferences,
      displayName:
        typeof nextPrefs.displayName === "string" &&
        nextPrefs.displayName.trim().length >= 2 &&
        nextPrefs.displayName.trim().length <= 60
          ? nextPrefs.displayName.trim()
          : user.preferences.displayName,
      preferredLanguage:
        nextPrefs.preferredLanguage &&
        allowedLanguages.includes(nextPrefs.preferredLanguage)
          ? nextPrefs.preferredLanguage
          : user.preferences.preferredLanguage,
      alwaysConfirmBeforeSaving:
        typeof nextPrefs.alwaysConfirmBeforeSaving === "boolean"
          ? nextPrefs.alwaysConfirmBeforeSaving
          : user.preferences.alwaysConfirmBeforeSaving,
      voicePromptSuggestions:
        typeof nextPrefs.voicePromptSuggestions === "boolean"
          ? nextPrefs.voicePromptSuggestions
          : user.preferences.voicePromptSuggestions,
      mode: "personal",
    };

    user.preferences = updated;
    user.displayName = updated.displayName;
    return sanitizeUser(user);
  });
}
