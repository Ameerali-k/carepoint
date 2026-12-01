import { renderToBuffer } from "@react-pdf/renderer";
import { PrescriptionDocument } from "@/lib/prescription-document";
import { medicineSchema } from "@/lib/schemas";
import { zone } from "./db";
import type { patientPrescription } from "./prescriptions";

export async function prescriptionPdf(rx: NonNullable<Awaited<ReturnType<typeof patientPrescription>>>) {
  const medicines = medicineSchema.array().parse(rx.medicines);
  return renderToBuffer(<PrescriptionDocument rx={{ ...rx, medicines }} zone={zone} />);
}
