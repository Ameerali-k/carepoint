import { parsePhoneNumberFromString } from "libphonenumber-js";
import { RequestError } from "./client";
import { dayKey, defaultZone, onDay, shiftDay, slotMinutes, validDay } from "./clinic";
import { demoCode, demoPhones } from "./demo";
import { demoRole, setDemoRole } from "./demo-session";
import { bookingSchema, phoneSchema, prescriptionSchema, profileSchema, verifySchema } from "./schemas";
import type { Department, Doctor, Prescription, Profile, Slot, Visit } from "./types";

const dataKey = "carepoint-demo-data-v1";
const challengeKey = "carepoint-demo-challenge";
const resendAfter = 45;
const zone = defaultZone;
const doctors: Doctor[] = [
  { id: "emily-chen", name: "Dr. Emily Chen", specialty: "Pediatrics · MD", departmentId: "pediatrics", location: "Oakridge Children’s Clinic · Suite 204", image: null },
  { id: "sarah-jenkins", name: "Dr. Sarah Jenkins", specialty: "Pediatrics · MD", departmentId: "pediatrics", location: "Bayside Medical Center · Floor 2", image: null },
  { id: "jordan-rivera", name: "Dr. Jordan Rivera", specialty: "Family Physician", departmentId: "family-medicine", location: "Family Clinic · Room 110", image: null },
];
const departments = [
  { id: "family-medicine", name: "General Medicine", description: "Primary care for the whole family." },
  { id: "pediatrics", name: "Pediatrics", description: "Child health, growth, and preventive care." },
];
type State = {
  profiles: Profile[];
  archived: string[];
  visits: Visit[];
  prescriptions: Omit<Prescription, "visit">[];
};
type Challenge = { phone: string; sentAt: number };
const invalid = (message: string) => new RequestError(400, message);
const missing = () => new RequestError(404, "Demo record not found.");
const conflict = (message: string) => new RequestError(409, message);

function seed(): State {
  const profiles: Profile[] = [
    { id: "demo-maya", name: "Maya Patel", birthDate: "1988-07-16", relationship: "SELF" },
    { id: "demo-leo", name: "Leo Patel", birthDate: "2017-09-12", relationship: "SON" },
    { id: "demo-mia", name: "Mia Patel", birthDate: "2021-04-22", relationship: "DAUGHTER" },
  ];
  const previous = shiftDay(dayKey(Date.now(), zone), -7, zone);
  const issuedAt = new Date(onDay(previous, 630, zone).getTime()).toISOString();
  const prescription = {
    id: "demo-issued", visitId: "demo-visit", issuedAt, version: 0, notes: "Fictional visit record.",
    medicines: [{ name: "Demo Medicine A", strength: "Sample strength", dose: "Sample dose", frequency: "Sample frequency", duration: "Sample duration", instructions: "Fictional example." }],
  };
  const visit: Visit = {
    id: "demo-visit", version: 0, doctor: doctors[0], patient: profiles[1], status: "COMPLETED",
    startAt: new Date(onDay(previous, 600, zone).getTime()).toISOString(), endAt: issuedAt,
    prescription: { id: prescription.id, issuedAt },
  };
  return { profiles, archived: [], visits: [visit], prescriptions: [prescription] };
}

function state(): State {
  const stored = localStorage.getItem(dataKey);
  if (stored) return JSON.parse(stored) as State;
  const initial = seed();
  persist(initial);
  return initial;
}

function persist(data: State) {
  localStorage.setItem(dataKey, JSON.stringify(data));
}

function authenticate(action: string | undefined, body: unknown) {
  if (action === "logout") {
    setDemoRole(null);
    sessionStorage.removeItem(challengeKey);
    return { ok: true };
  }
  if (action !== "send" && action !== "verify") throw missing();
  const input = phoneSchema.parse(body);
  const normalized = parsePhoneNumberFromString(input.phone, { defaultCountry: input.country, extract: false });
  const role = Object.entries(demoPhones).find(([, number]) => normalized?.number === `+1${number}`)?.[0];
  if (role !== "PATIENT" && role !== "CLINICIAN") throw invalid("Use one of the fictional demo mobile numbers.");
  const phone = normalized!.number;
  const stored = sessionStorage.getItem(challengeKey);
  const challenge = stored ? JSON.parse(stored) as Challenge : null;
  const now = Date.now();
  if (action === "send") {
    const remaining = challenge?.phone === phone ? resendAfter - Math.floor((now - challenge.sentAt) / 1000) : 0;
    if (remaining > 0) throw new RequestError(429, "Wait before requesting another code.", remaining);
    sessionStorage.setItem(challengeKey, JSON.stringify({ phone, sentAt: now } satisfies Challenge));
    return { phone, resendAfter };
  }
  if (!challenge || challenge.phone !== phone || now - challenge.sentAt > 600_000) {
    throw invalid("This demo code has expired. Request a new code.");
  }
  if (verifySchema.parse(body).code !== demoCode) throw invalid("That code is incorrect. Try again.");
  sessionStorage.removeItem(challengeKey);
  setDemoRole(role);
  return { role };
}

function slots(data: State, doctorId: string, day: string, now: number): Slot[] {
  const today = dayKey(now, zone);
  if (!validDay(day) || day < today || day > shiftDay(today, 60, zone)) return [];
  const taken = new Set(data.visits.filter((visit) => visit.doctor.id === doctorId && visit.status !== "CANCELLED").map((visit) => visit.startAt));
  return [540, 570, 600, 630, 780, 810, 840, 870, 1020, 1050, 1080].flatMap((minute) => {
    const start = new Date(onDay(day, minute, zone).getTime());
    const startAt = start.toISOString();
    return start.getTime() <= now || taken.has(startAt) ? [] :
      [{ minute, startAt, endAt: new Date(start.getTime() + slotMinutes * 60_000).toISOString() }];
  });
}

function directory(data: State, now: number): Department[] {
  const today = dayKey(now, zone);
  return departments.map((department) => ({
    ...department,
    doctors: doctors.filter((doctor) => doctor.departmentId === department.id).map((doctor) => {
      for (let offset = 0; offset <= 60; offset++) {
        const next = slots(data, doctor.id, shiftDay(today, offset, zone), now)[0];
        if (next) return { ...doctor, next: next.startAt };
      }
      return { ...doctor, next: null };
    }),
  }));
}

function selectedSlot(data: State, doctorId: string, startAt: string, now: number) {
  const slot = slots(data, doctorId, dayKey(startAt, zone), now).find((item) => item.startAt === startAt);
  if (!slot) throw conflict("This time is no longer available. Choose another time.");
  return slot;
}

export function demoRequest(path: string, method: string, body: unknown): unknown {
  const [resource, id] = path.split("?")[0].split("/");
  const query = new URL(path, "https://demo.invalid/").searchParams;
  if (resource === "auth" && method === "POST") return authenticate(id, body);
  const role = demoRole();
  if (!role) throw new RequestError(401, "Sign in to the demo to continue.");
  if ((resource === "clinician") !== (role === "CLINICIAN")) throw new RequestError(403, "Switch demo roles to use this workspace.");
  const data = state();
  const now = Date.now();
  const profile = data.profiles.find((item) => item.id === id && !data.archived.includes(item.id));
  const visit = data.visits.find((item) => item.id === id);

  if (resource === "directory" && method === "GET") return directory(data, now);
  if (resource === "slots" && method === "GET" && id) {
    if (!doctors.some((doctor) => doctor.id === id)) throw missing();
    return slots(data, id, query.get("day") || "", now);
  }
  if (resource === "profiles") {
    if (method === "GET") return data.profiles.filter((item) => !data.archived.includes(item.id));
    if (method === "DELETE" && profile && profile.relationship !== "SELF") {
      if (data.visits.some((item) => item.patient.id === id && item.status === "CONFIRMED" && Date.parse(item.startAt) > now)) {
        throw conflict("Cancel this child’s upcoming appointments before archiving the profile.");
      }
      data.archived.push(profile.id);
      persist(data);
      return { id };
    }
    if ((method === "POST" && !id) || (method === "PUT" && profile && profile.relationship !== "SELF")) {
      const input = profileSchema.parse(body);
      if (input.birthDate > dayKey(now, zone)) throw invalid("Date of birth must be today or earlier.");
      const updated = { ...input, id: profile?.id ?? crypto.randomUUID() };
      data.profiles = [...data.profiles.filter((item) => item.id !== updated.id), updated];
      for (const item of data.visits) if (item.patient.id === updated.id) item.patient = updated;
      persist(data);
      return updated;
    }
  }
  if (resource === "visits") {
    if (method === "GET" && !id) return [...data.visits].sort((a, b) => a.startAt.localeCompare(b.startAt));
    if (method === "GET" && visit) return visit;
    if (method === "POST" && !id) {
      const input = bookingSchema.parse(body);
      const doctor = doctors.find((item) => item.id === input.doctorId);
      const patient = data.profiles.find((item) => item.id === input.patientId && !data.archived.includes(item.id));
      if (!doctor || !patient) throw missing();
      const { startAt, endAt } = selectedSlot(data, doctor.id, input.startAt, now);
      const booked: Visit = { id: crypto.randomUUID(), version: 0, startAt, endAt, status: "CONFIRMED", doctor, patient, prescription: null };
      data.visits.push(booked);
      persist(data);
      return booked;
    }
    if (method === "PATCH" && visit) {
      const input = body as { action?: string; startAt?: string; version?: number };
      if (visit.status !== "CONFIRMED" || visit.prescription || Date.parse(visit.startAt) <= now || input.version !== visit.version) {
        throw conflict("This appointment can no longer be changed. Reopen it and try again.");
      }
      if (input.action === "cancel") visit.status = "CANCELLED";
      else if (input.action === "reschedule" && input.startAt) {
        const { startAt, endAt } = selectedSlot(data, visit.doctor.id, input.startAt, now);
        Object.assign(visit, { startAt, endAt });
      } else throw invalid("Choose a valid appointment action.");
      visit.version++;
      persist(data);
      return visit;
    }
  }
  if (resource === "prescriptions" && method === "GET") {
    const issued = data.prescriptions.filter((rx) => rx.issuedAt).map((rx) => ({
      ...rx, visit: data.visits.find((item) => item.id === rx.visitId)!,
    })).sort((a, b) => b.issuedAt!.localeCompare(a.issuedAt!));
    if (!id) return issued;
    const prescription = issued.find((rx) => rx.id === id);
    if (!prescription) throw missing();
    return prescription;
  }
  if (resource === "clinician") {
    const own = data.visits.filter((item) => item.doctor.id === "emily-chen" && item.status !== "CANCELLED");
    if (method === "GET" && !id) return own.filter((item) => dayKey(item.startAt, zone) === query.get("day")).sort((a, b) => a.startAt.localeCompare(b.startAt));
    if (visit && own.includes(visit)) {
      const draft = data.prescriptions.find((item) => item.visitId === id);
      if (method === "GET") return draft ? { ...draft, visit } : null;
      if (method === "PUT") {
        const input = prescriptionSchema.parse(body);
        if (draft?.issuedAt || input.version !== (draft?.version ?? null)) throw conflict("This prescription changed. Reopen the visit and try again.");
        const issuedAt = input.issue ? new Date(now).toISOString() : null;
        const prescription = { id: draft?.id || crypto.randomUUID(), visitId: visit.id, medicines: input.medicines, notes: input.notes, version: (draft?.version ?? -1) + 1, issuedAt };
        data.prescriptions = [...data.prescriptions.filter((item) => item.visitId !== visit.id), prescription];
        visit.prescription = { id: prescription.id, issuedAt };
        if (issuedAt) visit.status = "COMPLETED";
        visit.version++;
        persist(data);
        return { ...prescription, visit };
      }
    }
  }
  throw missing();
}
