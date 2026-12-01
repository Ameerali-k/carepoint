import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import twilio from "twilio";
import type { Role } from "@prisma/client";
import type { PhoneInput } from "@/lib/schemas";
import { db, HttpError } from "./db";

const sessionCookie = "carepoint_session";
const lifetime = 60 * 60 * 24 * 7;
const otpLifetime = 10 * 60;
export const resendSeconds = 45;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export function localDemo(host: string | null) {
  return process.env.NODE_ENV === "development" && process.env.LOCAL_DEMO === "true" &&
    !!host && /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
}

function normalized(input: PhoneInput) {
  const number = parsePhoneNumberFromString(input.phone, { defaultCountry: input.country, extract: false });
  if (!number?.isValid() || number.ext) throw new HttpError(400, "Enter a valid mobile phone number.");
  return number.number;
}

function provider() {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_VERIFY_SERVICE_SID) {
    throw new HttpError(503, "SMS verification is currently unavailable.");
  }
  return twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN).verify.v2.services(TWILIO_VERIFY_SERVICE_SID);
}

async function limit(key: string, max: number, seconds: number, message: string) {
  const result = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetsAt")
    VALUES (${key}, 1, (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') + ${seconds} * interval '1 second')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetsAt" <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetsAt" = CASE WHEN "RateLimit"."resetsAt" <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') THEN EXCLUDED."resetsAt" ELSE "RateLimit"."resetsAt" END
    WHERE "RateLimit"."resetsAt" <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') OR "RateLimit"."count" < ${max}
    RETURNING "count"`;
  if (!result.length) {
    const bucket = await db.rateLimit.findUnique({ where: { key } });
    const remaining = bucket ? Math.ceil((bucket.resetsAt.getTime() - Date.now()) / 1000) : seconds;
    throw new HttpError(429, message, Math.max(1, remaining));
  }
}

async function otpLimits(request: Request, phone: string, action: "send" | "check") {
  const key = digest(phone);
  const message = "Too many attempts. Please wait before trying again.";
  const header = process.env.OTP_CLIENT_IP_HEADER;
  const ip = header && request.headers.get(header);
  if (ip) await limit(`${action}:ip:${digest(ip)}`, action === "send" ? 20 : 60, 600, message);
  if (action === "send") {
    await limit(`send:cooldown:${key}`, 1, resendSeconds, "Wait before requesting another code.");
  }
  await limit(`${action}:phone:${key}`, action === "send" ? 5 : 8, 600, message);
  await limit(`${action}:global`, action === "send" ? 180 : 600, 60, message);
}

function demoPhone(request: Request, phone: string) {
  const demo = localDemo(request.headers.get("host")) && localDemo(new URL(request.url).host);
  if (demo && !/^\+120255501\d\d$/.test(phone)) {
    throw new HttpError(400, "Use a fictional +1 202 555 01xx phone number in the local demo.");
  }
  return demo;
}

export async function sendOtp(request: Request, input: PhoneInput) {
  const phone = normalized(input);
  const demo = demoPhone(request, phone);
  await otpLimits(request, phone, "send");
  if (!demo) {
    const verify = provider();
    try {
      await verify.verifications.create({ to: phone, channel: "sms" });
    } catch {
      throw new HttpError(503, "We couldn’t send the code. Try again shortly.");
    }
  }
  const expiresAt = new Date(Date.now() + otpLifetime * 1000);
  await db.otpChallenge.upsert({
    where: { phone },
    create: { phone, expiresAt },
    update: { expiresAt, consumedAt: null },
  });
  return { phone, resendAfter: resendSeconds };
}

export async function verifyOtp(request: Request, input: PhoneInput & { code: string }) {
  const phone = normalized(input);
  const demo = demoPhone(request, phone);
  await otpLimits(request, phone, "check");
  const challenge = await db.otpChallenge.findUnique({ where: { phone } });
  const expired = new HttpError(400, "This code has expired or was already used. Request a new code.");
  if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date()) throw expired;

  let approved = demo && input.code === "123456";
  if (!demo) {
    const verify = provider();
    try {
      const checked = await verify.verificationChecks.create({ to: phone, code: input.code });
      approved = checked.status === "approved";
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (status === 404) throw expired;
      if (status === 429) throw new HttpError(429, "Too many attempts. Request a new code later.");
      throw new HttpError(503, "We couldn’t verify the code. Try again shortly.");
    }
  }
  if (!approved) throw new HttpError(400, "That code is incorrect. Try again.");

  const jar = await cookies();
  const oldToken = jar.get(sessionCookie)?.value;
  const token = randomBytes(32).toString("base64url");
  const account = await db.$transaction(async (tx) => {
    const consumed = await tx.otpChallenge.updateMany({
      where: { phone, expiresAt: { equals: challenge.expiresAt, gt: new Date() }, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (consumed.count !== 1) throw expired;
    const account = await tx.account.upsert({
      where: { phone },
      update: {},
      create: { phone, patients: { create: { name: "Me", relationship: "SELF" } } },
    });
    if (oldToken) await tx.session.deleteMany({ where: { tokenHash: digest(oldToken) } });
    await tx.session.create({
      data: { tokenHash: digest(token), accountId: account.id, expiresAt: new Date(Date.now() + lifetime * 1000) },
    });
    return account;
  });
  jar.set(sessionCookie, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    maxAge: lifetime, path: "/",
  });
  return { role: account.role };
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(sessionCookie)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: digest(token) } });
  jar.delete(sessionCookie);
}

export async function sessionAccount() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: digest(token) },
    include: { account: { include: { doctor: true } } },
  });
  return session && session.expiresAt > new Date() ? session.account : null;
}

export async function requireRole(role: Role) {
  const account = await sessionAccount();
  if (!account) throw new HttpError(401, "Sign in to continue.");
  if (account.role !== role || (role === "CLINICIAN" && !account.doctor)) {
    throw new HttpError(403, "You don’t have access to this workspace.");
  }
  return account;
}
