import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { visitTime } from "@/lib/clinic";
import { medicineSchema } from "@/lib/schemas";
import { zone } from "./db";
import type { patientPrescription } from "./prescriptions";

const styles = StyleSheet.create({
  page: { padding: 42, fontSize: 11, color: "#0F1E3D", lineHeight: 1.5 },
  brand: { color: "#1B4EE3", fontSize: 14, marginBottom: 20 },
  heading: { fontSize: 25, marginBottom: 10 },
  info: { marginBottom: 14, padding: 12, backgroundColor: "#EEF3FF" },
  row: { borderBottomWidth: 1, borderBottomColor: "#E2E8F0", paddingVertical: 10 },
  label: { fontFamily: "Helvetica-Bold", marginBottom: 3 },
});

export async function prescriptionPdf(rx: NonNullable<Awaited<ReturnType<typeof patientPrescription>>>) {
  const medicines = medicineSchema.array().parse(rx.medicines);
  return renderToBuffer(
    <Document title="CarePoint prescription" author="CarePoint">
      <Page size="A4" style={styles.page}>
        <Text style={styles.brand}>CarePoint</Text>
        <Text style={styles.heading}>Prescription</Text>
        <View style={styles.info}>
          <Text>Patient: {rx.visit.patient.name}</Text>
          <Text>Issuing clinician: {rx.visit.doctor.name} · {rx.visit.doctor.specialty}</Text>
          <Text>Clinic: {rx.visit.doctor.location}</Text>
          <Text>Visit date: {visitTime(rx.visit.startAt, zone, "PPPp")} ({zone})</Text>
          {rx.issuedAt && <Text>Issued: {visitTime(rx.issuedAt, zone, "PPP")}</Text>}
        </View>
        <Text style={styles.label}>Medications</Text>
        {medicines.map((medicine, index) => (
          <View key={index} style={styles.row} wrap={false}>
            <Text style={styles.label}>{medicine.name} · {medicine.strength}</Text>
            <Text>Dose: {medicine.dose}   Frequency: {medicine.frequency}   Duration: {medicine.duration}</Text>
            {medicine.instructions && <Text>Instructions: {medicine.instructions}</Text>}
          </View>
        ))}
        {rx.notes && <View style={styles.row}><Text style={styles.label}>Clinician notes</Text><Text>{rx.notes}</Text></View>}
      </Page>
    </Document>,
  );
}
