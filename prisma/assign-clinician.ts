import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { parsePhoneNumberFromString } from "libphonenumber-js";

const db = new PrismaClient();

async function assign() {
  const [doctorId, phone] = process.argv.slice(2);
  const number = phone && parsePhoneNumberFromString(phone, { extract: false });
  if (!doctorId || !number || !number.isValid() || number.number !== phone) {
    throw new Error("Usage: npm run db:assign-clinician -- <doctor-id> <E.164-phone>");
  }
  await db.$transaction(async (tx) => {
    const doctor = await tx.doctor.findUniqueOrThrow({ where: { id: doctorId } });
    if (doctor.accountId) throw new Error("This doctor is already linked to an account.");
    const account = await tx.account.findUnique({ where: { phone }, include: { doctor: true, patients: { select: { id: true } } } });
    if (account?.doctor || account?.patients.length) throw new Error("Use an unassigned clinician phone number.");
    const clinician = await tx.account.upsert({
      where: { phone }, create: { phone, role: "CLINICIAN" }, update: { role: "CLINICIAN" },
    });
    await tx.doctor.update({ where: { id: doctorId }, data: { accountId: clinician.id } });
  }, { isolationLevel: "Serializable" });
  console.log("Clinician access assigned.");
}

assign().catch((error) => {
  console.error(error instanceof Error ? error.message : "Clinician assignment failed.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
