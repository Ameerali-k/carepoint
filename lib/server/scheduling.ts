import { Prisma } from "@prisma/client";
import { z } from "zod";
import { dayKey, onDay, shiftDay, slotMinutes, visitTime } from "@/lib/clinic";
import type { Slot } from "@/lib/types";
import { db, HttpError, zone } from "./db";

export const doctorFields = {
  id: true, name: true, specialty: true, location: true, departmentId: true, image: true,
} as const;
export const profileFields = { id: true, name: true, relationship: true, birthDate: true } as const;
export const visitInclude = {
  doctor: { select: doctorFields },
  patient: { select: profileFields },
  prescription: { select: { id: true, issuedAt: true } },
} as const;

const windowSchema = z.array(z.object({
  startMinute: z.number().int().min(0).max(1410).multipleOf(slotMinutes),
  endMinute: z.number().int().min(30).max(1440).multipleOf(slotMinutes),
}).refine((window) => window.endMinute > window.startMinute));
type Schedule = {
  schedule: { weekday: number; startMinute: number; endMinute: number }[];
  exceptions: { date: Date; windows: Prisma.JsonValue }[];
};
const isoDate = (day: string) => new Date(`${day}T00:00:00.000Z`);
const bookAheadDays = 60;
const conflict = () => new HttpError(409, "This time is no longer available. Choose another time.");

function slotsFor(day: string, doctor: Schedule, occupied: Set<number>, now: number): Slot[] {
  const weekday = onDay(day, 720, zone).getDay();
  const exception = doctor.exceptions.find((item) => item.date.toISOString().slice(0, 10) === day);
  const windows = exception ? windowSchema.parse(exception.windows) : doctor.schedule.filter((item) => item.weekday === weekday);
  const results = new Map<number, Slot>();
  for (const { startMinute, endMinute } of windows) {
    for (let minute = startMinute; minute + slotMinutes <= endMinute; minute += slotMinutes) {
      const start = onDay(day, minute, zone);
      const stamp = start.getTime();
      const label = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
      if (visitTime(start, zone, "HH:mm") !== label || occupied.has(stamp) || stamp <= now) continue;
      results.set(stamp, {
        startAt: new Date(stamp).toISOString(),
        endAt: new Date(stamp + slotMinutes * 60_000).toISOString(),
        minute,
      });
    }
  }
  return [...results.values()].sort((a, b) => a.minute - b.minute);
}

export async function availableSlots(client: Prisma.TransactionClient, doctorId: string, day: string, now = Date.now()) {
  const today = dayKey(now, zone);
  if (day < today || day > shiftDay(today, bookAheadDays, zone)) return [];
  const doctor = await client.doctor.findUnique({
    where: { id: doctorId },
    include: {
      schedule: true,
      exceptions: { where: { date: isoDate(day) } },
      visits: {
        where: {
          status: { in: ["CONFIRMED", "COMPLETED"] },
          startAt: { gte: onDay(day, 0, zone), lt: onDay(shiftDay(day, 1, zone), 0, zone) },
        },
        select: { startAt: true },
      },
    },
  });
  if (!doctor) throw new HttpError(404, "Doctor not found.");
  return slotsFor(day, doctor, new Set(doctor.visits.map((visit) => visit.startAt.getTime())), now);
}

export async function directory() {
  const now = Date.now();
  const today = dayKey(now, zone);
  const last = shiftDay(today, bookAheadDays, zone);
  const departments = await db.department.findMany({
    orderBy: { name: "asc" },
    include: {
      doctors: {
        orderBy: { name: "asc" },
        select: {
          ...doctorFields,
          schedule: true,
          exceptions: { where: { date: { gte: isoDate(today), lte: isoDate(last) } } },
          visits: {
            where: { startAt: { gte: new Date(now), lt: onDay(shiftDay(last, 1, zone), 0, zone) }, status: { in: ["CONFIRMED", "COMPLETED"] } },
            select: { startAt: true },
          },
        },
      },
    },
  });
  return departments.map(({ doctors, ...department }) => ({
    ...department,
    doctors: doctors.map(({ visits, schedule, exceptions, ...doctor }) => {
      const occupied = new Set(visits.map((visit) => visit.startAt.getTime()));
      for (let day = today; day <= last; day = shiftDay(day, 1, zone)) {
        const next = slotsFor(day, { schedule, exceptions }, occupied, now)[0];
        if (next) return { ...doctor, next: next.startAt };
      }
      return { ...doctor, next: null };
    }),
  }));
}

async function chosenSlot(tx: Prisma.TransactionClient, doctorId: string, startAt: string) {
  const start = new Date(startAt);
  const slots = await availableSlots(tx, doctorId, dayKey(start, zone));
  const match = slots.find((slot) => slot.startAt === start.toISOString());
  if (!match) throw conflict();
  return { startAt: start, endAt: new Date(match.endAt) };
}

async function bookingTransaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.$transaction(operation, { isolationLevel: "Serializable" });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError)) throw error;
      if (error.code === "P2002") throw conflict();
      if (error.code !== "P2034") throw error;
      if (attempt === 2) throw new HttpError(409, "This visit changed. Refresh and try again.");
    }
  }
  throw conflict();
}

export async function book(accountId: string, input: { doctorId: string; patientId: string; startAt: string }) {
  return bookingTransaction(async (tx) => {
    const patient = await tx.patient.findFirst({
      where: { id: input.patientId, accountId, archivedAt: null },
      select: { id: true },
    });
    if (!patient) throw new HttpError(404, "Patient profile not found.");
    const times = await chosenSlot(tx, input.doctorId, input.startAt);
    return tx.visit.create({ data: { doctorId: input.doctorId, patientId: patient.id, ...times }, include: visitInclude });
  });
}

export async function changeVisit(accountId: string, id: string, version: number, startAt?: string) {
  return bookingTransaction(async (tx) => {
    const visit = await tx.visit.findFirst({
      where: { id, patient: { accountId } },
      include: { prescription: { select: { id: true } } },
    });
    if (!visit) throw new HttpError(404, "Appointment not found.");
    if (visit.version !== version) throw new HttpError(409, "This appointment changed. Reopen it and try again.");
    if (visit.status !== "CONFIRMED" || visit.startAt.getTime() <= Date.now() || visit.prescription) {
      throw new HttpError(409, "This appointment can no longer be changed.");
    }
    const changes = startAt ? await chosenSlot(tx, visit.doctorId, startAt) : { status: "CANCELLED" as const };
    return tx.visit.update({ where: { id, version }, data: { ...changes, version: { increment: 1 } }, include: visitInclude });
  });
}

export async function archiveProfile(accountId: string, id: string) {
  return bookingTransaction(async (tx) => {
    const profile = await tx.patient.findFirst({
      where: { id, accountId, relationship: { not: "SELF" }, archivedAt: null },
    });
    if (!profile) throw new HttpError(404, "Child profile not found.");
    const upcoming = await tx.visit.count({
      where: { patientId: id, status: "CONFIRMED", startAt: { gt: new Date() } },
    });
    if (upcoming) throw new HttpError(409, "Cancel this child’s upcoming appointments before archiving the profile.");
    return tx.patient.update({ where: { id }, data: { archivedAt: new Date() }, select: { id: true } });
  });
}
