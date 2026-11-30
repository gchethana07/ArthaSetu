import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { createInitialMemoryState } from "../../data/sampleMemory";
import {
  isHttpsRequest,
  loginUserAccount,
  registerUserAccount,
  signSessionToken,
  updateAuthenticatedUserPreferences,
  verifySameOriginRequest,
  verifySessionToken,
} from "../auth";
import {
  executeUserMemoryMutation,
  getUserMemoryState,
  validateMemoryStateSnapshot,
} from "../memoryService";
import {
  getSessionSecret,
  readStore,
  resetSecretCacheForTests,
} from "../storage";

async function withTempDataDir(fn: (dir: string) => Promise<void>) {
  const prevDir = process.env.ARTHASETU_DATA_DIR;
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "arthasetu-l7-"));
  process.env.ARTHASETU_DATA_DIR = dir;
  resetSecretCacheForTests();
  try {
    await fn(dir);
  } finally {
    resetSecretCacheForTests();
    if (prevDir === undefined) {
      delete process.env.ARTHASETU_DATA_DIR;
    } else {
      process.env.ARTHASETU_DATA_DIR = prevDir;
    }
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test("Registers users with salted scrypt hashes, prevents duplicate emails, and verifies HMAC session tokens", async () => {
  await withTempDataDir(async () => {
    const reg = await registerUserAccount({
      email: "Aarav@Example.com ",
      password: "secure-password-123",
      displayName: "Aarav",
    });
    assert.equal(reg.ok, true);
    if (!reg.ok) return;

    assert.equal(reg.user.email, "aarav@example.com");
    assert.equal("passwordHash" in reg.user, false);
    assert.equal("passwordSalt" in reg.user, false);

    // Duplicate email rejected
    const dup = await registerUserAccount({
      email: "aarav@example.com",
      password: "another-password-123",
      displayName: "Aarav Clone",
    });
    assert.equal(dup.ok, false);
    if (!dup.ok) assert.equal(dup.status, 409);

    // Wrong password rejected, valid password accepted
    const badLogin = await loginUserAccount({
      email: "aarav@example.com",
      password: "wrong-password",
    });
    assert.equal(badLogin.ok, false);
    if (!badLogin.ok) assert.equal(badLogin.status, 401);

    const goodLogin = await loginUserAccount({
      email: "aarav@example.com",
      password: "secure-password-123",
    });
    assert.equal(goodLogin.ok, true);

    // Token signing & tamper rejection
    const token = await signSessionToken(reg.user.id);
    const verified = await verifySessionToken(token);
    assert.equal(verified?.uid, reg.user.id);

    const [payloadPart, sigPart] = token.split(".");
    const tampered = `${payloadPart}.${sigPart.slice(0, -2)}xx`;
    assert.equal(await verifySessionToken(tampered), null);
  });
});

test("Isolates financial memory strictly per user and persists across store reloads", async () => {
  await withTempDataDir(async () => {
    const userA = await registerUserAccount({
      email: "usera@example.com",
      password: "password-a-123",
      displayName: "User A",
    });
    const userB = await registerUserAccount({
      email: "userb@example.com",
      password: "password-b-123",
      displayName: "User B",
    });
    assert.equal(userA.ok, true);
    assert.equal(userB.ok, true);
    if (!userA.ok || !userB.ok) return;

    // User A records expense & loan
    const m1 = await executeUserMemoryMutation(userA.user.id, {
      op: "recordExpense",
      input: {
        amount: 450,
        category: "Groceries",
        date: "2026-11-29",
        description: "Vegetables",
      },
    });
    assert.equal(m1.ok, true);

    const m2 = await executeUserMemoryMutation(userA.user.id, {
      op: "recordExchange",
      input: {
        direction: "lent",
        person: "Ravi",
        amount: 2000,
        date: "2026-11-29",
      },
    });
    assert.equal(m2.ok, true);

    // User B records independent expense
    const m3 = await executeUserMemoryMutation(userB.user.id, {
      op: "recordExpense",
      input: {
        amount: 120,
        category: "Transport",
        date: "2026-11-29",
        description: "Auto ride",
      },
    });
    assert.equal(m3.ok, true);

    // Simulate process restart by resetting secret cache and reading fresh from disk
    resetSecretCacheForTests();
    const store = await readStore();
    assert.ok(store.users[userA.user.id]);
    assert.ok(store.users[userB.user.id]);

    const memA = await getUserMemoryState(userA.user.id);
    const memB = await getUserMemoryState(userB.user.id);

    assert.equal(memA?.expenses.length, 1);
    assert.equal(memA?.expenses[0].amount, 450);
    assert.equal(memA?.exchanges.length, 1);
    assert.equal(memA?.exchanges[0].person, "Ravi");

    assert.equal(memB?.expenses.length, 1);
    assert.equal(memB?.expenses[0].amount, 120);
    assert.equal(memB?.exchanges.length, 0);
  });
});

test("Enforces server-side validation, blocks invalid/unauthorized mutations, and safely migrates valid demo snapshots", async () => {
  await withTempDataDir(async () => {
    // Unauthorized user mutation rejected
    const unauth = await executeUserMemoryMutation("usr_missing", {
      op: "recordExpense",
      input: {
        amount: 100,
        category: "Food",
        date: "2026-11-29",
        description: "Tea",
      },
    });
    assert.equal(unauth.ok, false);
    if (!unauth.ok) assert.equal(unauth.status, 401);

    // Demo migration during signup validates integrity
    const demoState = createInitialMemoryState();
    const reg = await registerUserAccount({
      email: "migrated@example.com",
      password: "password-migrate-123",
      displayName: "Migrated User",
      initialDemoState: demoState,
    });
    assert.equal(reg.ok, true);
    if (!reg.ok) return;
    assert.equal(reg.memory.expenses.length, demoState.expenses.length);

    // Invalid amount rejected (400)
    const badAmount = await executeUserMemoryMutation(reg.user.id, {
      op: "recordExpense",
      input: {
        amount: -50,
        category: "Food",
        date: "2026-11-29",
        description: "Invalid",
      },
    });
    assert.equal(badAmount.ok, false);
    if (!badAmount.ok) assert.equal(badAmount.status, 400);

    // Duplicate expense blocked (409)
    const dupExp = await executeUserMemoryMutation(reg.user.id, {
      op: "recordExpense",
      input: {
        amount: 300,
        category: "Groceries",
        date: "2026-11-29",
        description: "Fresh vegetables and daily groceries",
      },
    });
    assert.equal(dupExp.ok, false);
    if (!dupExp.ok) assert.equal(dupExp.status, 409);

    // Preferences update persists cleanly
    const updatedUser = await updateAuthenticatedUserPreferences(reg.user.id, {
      preferredLanguage: "Hindi / Hinglish",
      alwaysConfirmBeforeSaving: true,
    });
    assert.equal(updatedUser?.preferences.preferredLanguage, "Hindi / Hinglish");
    assert.equal(updatedUser?.preferences.mode, "personal");

    // Corrupted snapshot rejected
    const badSnap = validateMemoryStateSnapshot({
      referenceDate: "not-a-date",
      expenses: [],
    });
    assert.equal(badSnap.ok, false);
  });
});

test("Enforces CSRF/Origin protection, HTTPS forwarded-proto detection, and durable session secrets", async () => {
  await withTempDataDir(async () => {
    const sameOriginReq = new NextRequest("http://localhost:3000/api/memory/mutate", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
      },
    });
    assert.equal(verifySameOriginRequest(sameOriginReq).ok, true);

    const proxiedPreviewReq = new NextRequest("http://127.0.0.1:3000/api/memory/mutate", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3000",
        "x-forwarded-host": "3000-sandbox.e2b.app",
        "x-forwarded-proto": "https",
        origin: "https://3000-sandbox.e2b.app",
        "sec-fetch-site": "same-origin",
      },
    });
    assert.equal(verifySameOriginRequest(proxiedPreviewReq).ok, true);
    assert.equal(isHttpsRequest(proxiedPreviewReq), true);

    const crossSiteReq = new NextRequest("http://localhost:3000/api/memory/mutate", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://evil.example.com",
        "sec-fetch-site": "cross-site",
      },
    });
    assert.equal(verifySameOriginRequest(crossSiteReq).ok, false);

    const originMismatchReq = new NextRequest("http://localhost:3000/api/memory/mutate", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://attacker.example.com",
      },
    });
    assert.equal(verifySameOriginRequest(originMismatchReq).ok, false);

    // Durable auto-generated secret >= 64 hex chars persists across cache reset
    const s1 = await getSessionSecret();
    assert.ok(s1.length >= 64);
    resetSecretCacheForTests();
    const s2 = await getSessionSecret();
    assert.equal(s1, s2);
  });
});

