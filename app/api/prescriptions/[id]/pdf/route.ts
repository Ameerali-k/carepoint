import { sessionAccount } from "@/lib/server/auth";
import { patientPrescription } from "@/lib/server/prescriptions";
import { prescriptionPdf } from "@/lib/server/prescription-pdf";

const headers = { "Cache-Control": "private, no-store" };
export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const account = await sessionAccount();
    if (!account) return Response.json({ message: "Sign in to continue." }, { status: 401, headers });
    if (account.role !== "PATIENT") return Response.json({ message: "Access denied." }, { status: 403, headers });
    const { id } = await params;
    const rx = await patientPrescription(account.id, id);
    if (!rx) return Response.json({ message: "Prescription not found." }, { status: 404, headers });
    const buffer = await prescriptionPdf(rx);
    return new Response(new Uint8Array(buffer), {
      headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="carepoint-prescription.pdf"' },
    });
  } catch {
    return Response.json({ message: "The PDF could not be generated. Try again." }, { status: 500, headers });
  }
}
