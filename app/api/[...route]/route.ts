import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dayKey, onDay, shiftDay } from "@/lib/clinic";
import { bookingSchema, daySchema, idSchema, phoneSchema, prescriptionSchema, profileSchema, verifySchema } from "@/lib/schemas";
import { requireRole, sendOtp, signOut, verifyOtp } from "@/lib/server/auth";
import { db, HttpError, zone } from "@/lib/server/db";
import { archiveProfile, availableSlots, book, changeVisit, directory, profileFields, visitInclude } from "@/lib/server/scheduling";
import { clinicianPrescription, patientPrescription, patientPrescriptions, savePrescription } from "@/lib/server/prescriptions";

type Context = { params: Promise<{ route: string[] }> };
const noStore = { "Cache-Control": "private, no-store" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore });
const notFound = () => new HttpError(404, "Record not found.");

async function body(request: NextRequest) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new HttpError(415, "Send a JSON request.");
  }
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) {
    throw new HttpError(403, "Request origin is not allowed.");
  }
  const raw = await request.text();
  if (raw.length > 64_000) throw new HttpError(413, "This request is too large.");
  try { return JSON.parse(raw) as unknown; } catch { throw new HttpError(400, "Invalid request."); }
}

async function run(request: NextRequest, context: Context) {
  const { route } = await context.params;
  const [resource, rawId, extra] = route;
  const method = request.method;
  if (extra) throw notFound();
  const id = rawId ? idSchema.parse(rawId) : undefined;
  const query = request.nextUrl.searchParams;

  if (resource === "auth" && method === "POST") {
    const data = await body(request);
    if (id === "send") return json(await sendOtp(request, phoneSchema.parse(data)));
    if (id === "verify") return json(await verifyOtp(request, verifySchema.parse(data)));
    if (id === "logout") {
      await signOut();
      return json({ ok: true });
    }
    throw notFound();
  }

  if (resource === "clinician") {
    const account = await requireRole("CLINICIAN");
    const doctorId = account.doctor!.id;
    if (method === "GET" && !id) {
      const day = daySchema.parse(query.get("day") || dayKey(Date.now(), zone));
      return json(await db.visit.findMany({
        where: {
          doctorId, status: { not: "CANCELLED" },
          startAt: { gte: onDay(day, 0, zone), lt: onDay(shiftDay(day, 1, zone), 0, zone) },
        },
        include: visitInclude,
        orderBy: { startAt: "asc" },
      }));
    }
    if (method === "GET" && id) return json(await clinicianPrescription(doctorId, id));
    if (method === "PUT" && id) {
      return json(await savePrescription(doctorId, id, prescriptionSchema.parse(await body(request))));
    }
    throw notFound();
  }

  const { id: accountId } = await requireRole("PATIENT");
  if (resource === "directory" && method === "GET" && !id) return json(await directory());
  if (resource === "slots" && method === "GET" && id) {
    return json(await availableSlots(db, id, daySchema.parse(query.get("day"))));
  }
  if (resource === "profiles") {
    if (method === "GET" && !id) {
      return json(await db.patient.findMany({
        where: { accountId, archivedAt: null }, select: profileFields, orderBy: [{ relationship: "asc" }, { name: "asc" }],
      }));
    }
    if ((method === "POST" && !id) || (method === "PUT" && id)) {
      const { birthDate, ...profile } = profileSchema.parse(await body(request));
      if (birthDate > dayKey(Date.now(), zone)) throw new HttpError(400, "Date of birth must be today or earlier.");
      const data = { ...profile, birthDate: new Date(`${birthDate}T00:00:00Z`) };
      if (!id) return json(await db.patient.create({ data: { ...data, accountId }, select: profileFields }), 201);
      const result = await db.patient.updateMany({
        where: { id, accountId, archivedAt: null, relationship: { not: "SELF" } }, data,
      });
      if (!result.count) throw notFound();
      return json({ ok: true });
    }
    if (method === "DELETE" && id) {
      await body(request);
      return json(await archiveProfile(accountId, id));
    }
  }
  if (resource === "visits") {
    if (method === "GET") {
      const where = { patient: { accountId } };
      if (!id) return json(await db.visit.findMany({ where, include: visitInclude, orderBy: { startAt: "asc" } }));
      const visit = await db.visit.findFirst({ where: { ...where, id }, include: visitInclude });
      if (!visit) throw notFound();
      return json(visit);
    }
    if (method === "POST" && !id) return json(await book(accountId, bookingSchema.parse(await body(request))), 201);
    if (method === "PATCH" && id) {
      const change = z.discriminatedUnion("action", [
        z.object({ action: z.literal("cancel"), version: z.number().int().nonnegative() }),
        z.object({ action: z.literal("reschedule"), version: z.number().int().nonnegative(), startAt: z.iso.datetime() }),
      ]).parse(await body(request));
      return json(await changeVisit(accountId, id, change.version, change.action === "reschedule" ? change.startAt : undefined));
    }
  }
  if (resource === "prescriptions" && method === "GET") {
    if (!id) return json(await patientPrescriptions(accountId));
    const prescription = await patientPrescription(accountId, id);
    if (!prescription) throw notFound();
    return json(prescription);
  }
  throw notFound();
}

async function handle(request: NextRequest, context: Context) {
  try {
    return await run(request, context);
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ message: error.message, retryAfter: error.retryAfter }, {
        status: error.status,
        headers: { ...noStore, ...(error.retryAfter ? { "Retry-After": String(error.retryAfter) } : {}) },
      });
    }
    if (error instanceof z.ZodError) return json({ message: error.issues[0]?.message ?? "Check the submitted fields." }, 400);
    console.error("CarePoint request failed", error instanceof Error ? error.name : "Unknown error");
    return json({ message: "Something went wrong. Please try again." }, 500);
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
