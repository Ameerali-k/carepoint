import { db, HttpError } from "./db";
import { visitInclude } from "./scheduling";
import type { PrescriptionInput } from "@/lib/schemas";

const include = { visit: { include: visitInclude } } as const;
export function patientPrescription(accountId: string, id: string) {
  return db.prescription.findFirst({
    where: { id, issuedAt: { not: null }, visit: { patient: { accountId } } },
    include,
  });
}

export function patientPrescriptions(accountId: string) {
  return db.prescription.findMany({
    where: { issuedAt: { not: null }, visit: { patient: { accountId } } },
    orderBy: { issuedAt: "desc" },
    include,
  });
}

export async function clinicianPrescription(doctorId: string, visitId: string) {
  const visit = await db.visit.findFirst({
    where: { id: visitId, doctorId, status: { not: "CANCELLED" } },
    include: { prescription: true },
  });
  if (!visit) throw new HttpError(404, "Visit not found.");
  return visit.prescription ? { ...visit.prescription, visit: await db.visit.findUniqueOrThrow({ where: { id: visitId }, include: visitInclude }) } : null;
}

export async function savePrescription(doctorId: string, visitId: string, input: PrescriptionInput) {
  return db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Visit"
      WHERE "id" = ${visitId} AND "doctorId" = ${doctorId} AND "status" <> 'CANCELLED'
      FOR UPDATE`;
    if (!locked.length) throw new HttpError(404, "Visit not found.");

    const existing = await tx.prescription.findUnique({ where: { visitId } });
    if (existing?.issuedAt) throw new HttpError(409, "This prescription has already been issued.");
    if ((existing?.version ?? null) !== input.version) {
      throw new HttpError(409, "This draft changed. Reopen the visit to load the latest version.");
    }

    const issuedAt = input.issue ? new Date() : null;
    const { medicines, notes } = input;
    const prescription = await tx.prescription.upsert({
      where: { visitId },
      create: { visitId, medicines, notes, issuedAt },
      update: { medicines, notes, issuedAt, version: { increment: 1 } },
    });
    await tx.visit.update({
      where: { id: visitId },
      data: { status: input.issue ? "COMPLETED" : undefined, version: { increment: 1 } },
    });
    return tx.prescription.findUniqueOrThrow({ where: { id: prescription.id }, include });
  });
}
