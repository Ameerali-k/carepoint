import { pdf } from "@react-pdf/renderer";
import { PrescriptionDocument } from "./prescription-document";
import type { Prescription } from "./types";

export async function downloadDemoPdf(rx: Prescription, zone: string) {
  const blob = await pdf(<PrescriptionDocument rx={rx} zone={zone} demo />).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "carepoint-demo-prescription.pdf";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
