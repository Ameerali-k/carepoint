import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { dayKey, defaultZone, onDay, shiftDay } from "../lib/clinic";

const db = new PrismaClient();
const zone = process.env.CLINIC_TIME_ZONE || defaultZone;
const departments = [
  ["pediatrics", "Pediatrics", "Child health, growth, and preventive care."],
  ["cardiology", "Cardiology", "Heart health and cardiovascular care."],
  ["dermatology", "Dermatology", "Care for skin, hair, and nails."],
  ["family-medicine", "General Medicine", "Primary care for the whole family."],
  ["orthopedics", "Orthopedics", "Care for bones, joints, and mobility."],
  ["ent", "ENT", "Ear, nose, and throat care."],
] as const;
const doctors = [
  ["emily-chen", "Dr. Emily Chen", "Pediatrics · MD", "Oakridge Children’s Clinic · Suite 204", "pediatrics"],
  ["sarah-jenkins", "Dr. Sarah Jenkins", "Pediatrics · MD", "Bayside Medical Center · Floor 2", "pediatrics"],
  ["robert-kim", "Dr. Robert Kim", "Pediatric ENT · MD", "Oakridge Children’s Clinic · Suite 108", "pediatrics"],
  ["michael-lee", "Dr. Michael Lee", "Cardiologist", "West Clinic · Room 302", "cardiology"],
  ["aisha-shah", "Dr. Aisha Shah", "Dermatologist", "North Clinic · Room 101", "dermatology"],
  ["jordan-rivera", "Dr. Jordan Rivera", "Family Physician", "Family Clinic · Room 110", "family-medicine"],
  ["anika-rao", "Dr. Anika Rao", "Orthopedic Specialist", "West Clinic · Room 320", "orthopedics"],
  ["kai-nguyen", "Dr. Kai Nguyen", "ENT Specialist", "North Clinic · Room 116", "ent"],
] as const;

async function main() {
  if (process.env.NODE_ENV === "production" || process.env.LOCAL_DEMO !== "true") {
    throw new Error("Seed requires LOCAL_DEMO=true outside production.");
  }
  const today = dayKey(Date.now(), zone);
  await db.$transaction(async (tx) => {
    for (const [id, name, description] of departments) {
      await tx.department.upsert({ where: { id }, create: { id, name, description }, update: { name, description } });
    }
    for (const [id, name, specialty, location, departmentId] of doctors) {
      const data = { name, specialty, location, departmentId };
      await tx.doctor.upsert({ where: { id }, create: { id, ...data }, update: data });
      const weekdays = id === "emily-chen" ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6];
      await tx.weeklySchedule.createMany({
        data: weekdays.flatMap((weekday) => [[540, 690], [780, 960], [1020, 1140]].map(([startMinute, endMinute]) =>
          ({ doctorId: id, weekday, startMinute, endMinute }))),
        skipDuplicates: true,
      });
    }
    const exceptionDate = new Date(`${shiftDay(today, 3, zone)}T00:00:00Z`);
    await tx.scheduleException.upsert({
      where: { doctorId_date: { doctorId: "emily-chen", date: exceptionDate } },
      create: { doctorId: "emily-chen", date: exceptionDate, windows: [] },
      update: {},
    });
    const parent = await tx.account.upsert({ where: { phone: "+12025550101" }, create: { phone: "+12025550101" }, update: {} });
    const clinician = await tx.account.upsert({
      where: { phone: "+12025550102" }, create: { phone: "+12025550102", role: "CLINICIAN" }, update: { role: "CLINICIAN" },
    });
    await tx.doctor.update({ where: { id: "emily-chen" }, data: { accountId: clinician.id } });
    const otherParent = await tx.account.upsert({ where: { phone: "+12025550103" }, create: { phone: "+12025550103" }, update: {} });
    await tx.patient.createMany({
      data: [
        { id: "demo-maya", accountId: parent.id, name: "Maya Patel", birthDate: new Date("1988-07-16"), relationship: "SELF" },
        { id: "demo-leo", accountId: parent.id, name: "Leo Patel", birthDate: new Date("2017-09-12"), relationship: "SON" },
        { id: "demo-mia", accountId: parent.id, name: "Mia Patel", birthDate: new Date("2021-04-22"), relationship: "DAUGHTER" },
        { id: "demo-jamie", accountId: otherParent.id, name: "Jamie Morgan", relationship: "SELF" },
        { id: "demo-alex", accountId: otherParent.id, name: "Alex Morgan", birthDate: new Date("2019-07-24"), relationship: "CHILD" },
      ],
      skipDuplicates: true,
    });
    const past = shiftDay(today, -7, zone);
    await tx.visit.upsert({
      where: { id: "demo-past-visit" },
      create: {
        id: "demo-past-visit", doctorId: "emily-chen", patientId: "demo-leo", status: "COMPLETED",
        startAt: onDay(past, 600, zone), endAt: onDay(past, 630, zone),
        prescription: { create: {
          id: "demo-past-prescription", issuedAt: onDay(past, 630, zone),
          medicines: [{ name: "Demo Medicine A", strength: "Sample strength", dose: "Sample dose", frequency: "Sample frequency", duration: "Sample duration", instructions: "Fictional example for the CarePoint demo." }],
          notes: "Fictional visit record.",
        } },
      },
      update: {},
    });
    const next = shiftDay(today, 1, zone);
    await tx.visit.upsert({
      where: { id: "demo-upcoming-visit" },
      create: { id: "demo-upcoming-visit", doctorId: "emily-chen", patientId: "demo-mia", startAt: onDay(next, 630, zone), endAt: onDay(next, 660, zone) },
      update: {},
    });
  });
  console.log("Fictional CarePoint demo data is ready.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
