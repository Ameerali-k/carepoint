import "dotenv/config";
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { expect, type APIRequestContext } from "@playwright/test";

const url = new URL(process.env.DATABASE_URL || "postgresql://invalid");
if (process.env.LOCAL_DEMO !== "true" || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
  throw new Error("Run browser tests against a dedicated loopback demo database.");
}
export const db = new PrismaClient();
export const phoneInput = (phone: string) => ({ country: "US", phone });
export const e164 = (phone: string) => `+${phone}`;

export async function resetOtp(phone: string) {
  const number = e164(phone);
  const key = createHash("sha256").update(number).digest("hex");
  await db.$transaction([
    db.otpChallenge.deleteMany({ where: { phone: number } }),
    db.rateLimit.deleteMany({ where: { key: { endsWith: `:${key}` } } }),
  ]);
}

export async function signInApi(request: APIRequestContext, phone: string) {
  await resetOtp(phone);
  const input = phoneInput(phone);
  expect((await request.post("/api/auth/send", { data: input })).status()).toBe(200);
  expect((await request.post("/api/auth/verify", { data: { ...input, code: "123456" } })).status()).toBe(200);
}
