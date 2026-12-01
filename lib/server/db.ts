import { PrismaClient } from "@prisma/client";
import { dayKey, defaultZone } from "@/lib/clinic";

const globalDb = globalThis as unknown as { prisma?: PrismaClient };
export const db = globalDb.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalDb.prisma = db;

export const zone = process.env.CLINIC_TIME_ZONE || defaultZone;

export function clinicClock() {
  const now = Date.now();
  return { now, today: dayKey(now, zone) };
}

export class HttpError extends Error {
  constructor(public status: number, message: string, public retryAfter?: number) {
    super(message);
  }
}
