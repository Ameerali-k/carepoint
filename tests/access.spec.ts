import { expect, test } from "@playwright/test";
import type { Department, Profile, Slot, Visit } from "../lib/types";
import { dayKey, defaultZone, shiftDay } from "../lib/clinic";
import { db, e164, phoneInput, resetOtp, signInApi } from "./fixtures";

test.afterAll(() => db.$disconnect());

test("concurrent booking, atomic rescheduling, and cross-account access", async ({ playwright, baseURL }) => {
  const a = await playwright.request.newContext({ baseURL });
  const b = await playwright.request.newContext({ baseURL });
  const otherParent = await playwright.request.newContext({ baseURL });
  const otherClinician = await playwright.request.newContext({ baseURL });
  try {
    const phone = "12025550123";
    const clinician = await db.account.upsert({
      where: { phone: e164(phone) },
      create: { phone: e164(phone), role: "CLINICIAN" },
      update: {},
    });
    await db.doctor.update({ where: { id: "sarah-jenkins" }, data: { accountId: clinician.id } });
    await Promise.all([signInApi(a, "12025550121"), signInApi(b, "12025550122"), signInApi(otherParent, "12025550101")]);
    await signInApi(otherClinician, phone);
    const [p1, p2] = await Promise.all([a, b].map(async (request) => {
      const response = await request.get("/api/profiles");
      return ((await response.json()) as Profile[])[0];
    }));
    const directory = await a.get("/api/directory").then((response) => response.json()) as Department[];
    const doctor = directory.find((item) => item.id === "pediatrics")!.doctors.find((item) => item.id === "emily-chen")!;
    const zone = process.env.CLINIC_TIME_ZONE || defaultZone;
    const day = shiftDay(dayKey(Date.now(), zone), 2, zone);
    const slots = await a.get(`/api/slots/${doctor.id}?day=${day}`).then((response) => response.json()) as Slot[];
    expect(slots.length).toBeGreaterThanOrEqual(3);
    const [shared, available, existing] = slots;
    const attemptA = { doctorId: doctor.id, patientId: p1.id, startAt: shared.startAt };
    const attemptB = { ...attemptA, patientId: p2.id };
    expect((await b.post("/api/visits", { data: attemptA })).status()).toBe(404);
    expect((await b.put(`/api/profiles/${p1.id}`, { data: { name: "Cross account", birthDate: "2018-01-01", relationship: "CHILD" } })).status()).toBe(404);
    const responses = await Promise.all([a.post("/api/visits", { data: attemptA }), b.post("/api/visits", { data: attemptB })]);
    expect(responses.map((response) => response.status()).sort()).toEqual([201, 409]);
    const winner = responses[0].status() === 201 ? 0 : 1;
    const winningRequest = winner === 0 ? a : b;
    const losingRequest = winner === 0 ? b : a;
    const losingPatient = winner === 0 ? p2 : p1;
    const winningVisit = await responses[winner].json() as Visit;
    const at = new Date(shared.startAt);
    const endAt = new Date(shared.endAt);
    expect(await db.visit.count({ where: { doctorId: doctor.id, startAt: at, status: { in: ["CONFIRMED", "COMPLETED"] } } })).toBe(1);
    await expect(db.visit.create({ data: { doctorId: doctor.id, patientId: losingPatient.id, startAt: at, endAt } })).rejects.toMatchObject({ code: "P2002" });

    expect((await losingRequest.get(`/api/visits/${winningVisit.id}`)).status()).toBe(404);
    expect((await losingRequest.patch(`/api/visits/${winningVisit.id}`, { data: { action: "cancel", version: winningVisit.version } })).status()).toBe(404);
    expect((await winningRequest.get(`/api/clinician/${winningVisit.id}`)).status()).toBe(403);
    expect((await otherClinician.get(`/api/clinician/${winningVisit.id}`)).status()).toBe(404);
    expect((await otherClinician.put(`/api/clinician/${winningVisit.id}`, { data: { medicines: [], notes: "", issue: false, version: null } })).status()).toBe(404);
    expect((await otherParent.get("/api/prescriptions/demo-past-prescription")).status()).toBe(200);
    expect((await otherParent.get("/api/prescriptions/demo-past-prescription/pdf")).status()).toBe(200);
    expect((await losingRequest.get("/api/prescriptions/demo-past-prescription")).status()).toBe(404);
    expect((await losingRequest.get("/api/prescriptions/demo-past-prescription/pdf")).status()).toBe(404);

    const originalResponse = await losingRequest.post("/api/visits", { data: { doctorId: doctor.id, patientId: losingPatient.id, startAt: existing.startAt } });
    expect(originalResponse.status()).toBe(201);
    const original = await originalResponse.json() as Visit;
    const path = `/api/visits/${original.id}`;
    expect((await losingRequest.patch(path, { data: { action: "reschedule", version: original.version, startAt: shared.startAt } })).status()).toBe(409);
    const unchanged = await losingRequest.get(path).then((response) => response.json()) as Visit;
    expect(unchanged.startAt).toBe(original.startAt);
    expect(unchanged.version).toBe(original.version);
    const rescheduled = await losingRequest.patch(path, { data: { action: "reschedule", version: original.version, startAt: available.startAt } });
    expect(rescheduled.status()).toBe(200);
    const moved = await rescheduled.json() as Visit;
    expect(moved.startAt).toBe(available.startAt);
    expect((await losingRequest.patch(path, { data: { action: "cancel", version: moved.version } })).status()).toBe(200);
    const remaining = await losingRequest.get(`/api/slots/${doctor.id}?day=${day}`).then((response) => response.json()) as Slot[];
    expect(remaining.map((slot) => slot.startAt)).toEqual(expect.arrayContaining([available.startAt, existing.startAt]));
  } finally {
    await Promise.all([a.dispose(), b.dispose(), otherParent.dispose(), otherClinician.dispose()]);
  }
});

test("OTP reports incorrect and expired codes and limits requests", async ({ request }) => {
  const phone = "12025550124";
  const data = phoneInput(phone);
  await resetOtp(phone);
  expect((await request.post("/api/auth/send", { data })).status()).toBe(200);
  const resend = await request.post("/api/auth/send", { data });
  expect(resend.status()).toBe(429);
  expect(Number(resend.headers()["retry-after"])).toBeGreaterThan(0);
  expect(Number(resend.headers()["retry-after"])).toBeLessThanOrEqual(45);
  const incorrect = await request.post("/api/auth/verify", { data: { ...data, code: "000000" } });
  expect(incorrect.status()).toBe(400);
  expect((await incorrect.json()).message).toContain("incorrect");
  await db.otpChallenge.update({ where: { phone: e164(phone) }, data: { expiresAt: new Date(Date.now() - 1000) } });
  const expired = await request.post("/api/auth/verify", { data: { ...data, code: "123456" } });
  expect(expired.status()).toBe(400);
  expect((await expired.json()).message).toContain("expired");
  for (let i = 0; i < 6; i++) await request.post("/api/auth/verify", { data: { ...data, code: "000000" } });
  expect((await request.post("/api/auth/verify", { data: { ...data, code: "000000" } })).status()).toBe(429);
});
