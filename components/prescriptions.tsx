"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ChevronRight, ClipboardPlus, Download } from "lucide-react";
import { useResource } from "@/lib/client";
import { visitTime } from "@/lib/clinic";
import type { Medicine } from "@/lib/schemas";
import type { Prescription } from "@/lib/types";
import { useDemoPrefix } from "@/lib/workspace";
import { Button, Empty, Heading, Loading, Problem, Status } from "./ui";

export const medicineFields = {
  name: "Medicine name",
  strength: "Strength",
  dose: "Dose",
  frequency: "Frequency",
  duration: "Duration",
  instructions: "Instructions",
} as const;
export const medicineKeys = Object.keys(medicineFields) as (keyof Medicine)[];

export function MedicineRows({ medicines }: { medicines: Medicine[] }) {
  if (!medicines.length) return <Empty>No medications added.</Empty>;
  return <>
    <div className="hidden overflow-x-auto md:block">
      <table className="rx-table">
        <caption className="sr-only">Prescription medications</caption>
        <thead><tr>{medicineKeys.map((key) => <th key={key} scope="col">{medicineFields[key]}</th>)}</tr></thead>
        <tbody>{medicines.map((medicine, index) => <tr key={index}>{medicineKeys.map((key) => <td key={key}>{medicine[key] || "—"}</td>)}</tr>)}</tbody>
      </table>
    </div>
    <div className="stack-tight md:hidden">
      {medicines.map((medicine, index) => <dl className="summary-list" key={index}>
        {medicineKeys.map((key) => <div key={key}><dt>{medicineFields[key]}</dt><dd>{medicine[key] || "—"}</dd></div>)}
      </dl>)}
    </div>
  </>;
}

function PrescriptionDetail({ rx, zone }: { rx: Prescription; zone: string }) {
  const prefix = useDemoPrefix();
  const [pending, setPending] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  return <section className="card stack-sm p-5 lg:p-6" aria-label="Prescription detail">
    <div className="page-heading">
      <div><Status value="ISSUED" /><h2 className="mt-2">{rx.visit.patient.name} · {rx.visit.doctor.specialty}</h2></div>
      {prefix ? <Button disabled={pending} onClick={async () => {
        setPending(true);
        setPdfError(false);
        try {
          const { downloadDemoPdf } = await import("@/lib/demo-pdf");
          await downloadDemoPdf(rx, zone);
        } catch {
          setPdfError(true);
        } finally {
          setPending(false);
        }
      }}><Download size={17} /> {pending ? "Preparing PDF…" : "Download PDF"}</Button> :
        <Button asChild><a href={`/api/prescriptions/${rx.id}/pdf`} download><Download size={17} /> Download PDF</a></Button>}
    </div>
    {pdfError && <Problem message="The demo PDF could not be generated. Try again." />}
    <dl className="summary-list">
      <div><dt>Issuing clinician</dt><dd>{rx.visit.doctor.name}</dd></div>
      <div><dt>Clinic</dt><dd>{rx.visit.doctor.location}</dd></div>
      <div><dt>Visit date</dt><dd>{visitTime(rx.visit.startAt, zone, "EEE, MMM d, yyyy")}</dd></div>
      {rx.issuedAt && <div><dt>Issued</dt><dd>{visitTime(rx.issuedAt, zone, "MMM d, yyyy")}</dd></div>}
    </dl>
    <h3>Medications</h3>
    <MedicineRows medicines={rx.medicines} />
    {rx.notes && <div className="notice"><h3>Clinician notes</h3><p className="whitespace-pre-wrap">{rx.notes}</p></div>}
  </section>;
}

export function Prescriptions({ id, zone }: { id?: string; zone: string }) {
  const prefix = useDemoPrefix();
  const history = useResource<Prescription[]>("prescriptions");
  const detail = useResource<Prescription>(id ? `prescriptions/${id}` : null);
  const [patient, setPatient] = useState("");
  const patients = [...new Map(history.data?.map((rx) => [rx.visit.patient.id, rx.visit.patient]) || []).values()];
  const filtered = history.data?.filter((rx) => !patient || rx.visit.patient.id === patient) || [];
  const active = id ? detail.data : filtered[0];

  return <div className="stack">
    {id && <Button asChild variant="ghost" className="self-start -ml-3 lg:hidden"><Link href={`${prefix}/portal/prescriptions`}><ArrowLeft size={17} /> Prescription history</Link></Button>}
    <Heading title="Prescriptions" description="Review and download prescriptions issued for your family." />
    <div className="split rx-layout">
      <aside className={`stack-sm ${id ? "hidden lg:flex" : ""}`}>
        <label className="field"><span>Patient</span><select value={patient} onChange={(event) => setPatient(event.target.value)}>
          <option value="">All patients</option>{patients.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select></label>
        {history.loading && <Loading label="Loading prescriptions…" />}
        {history.error && <Problem message={history.error} retry={history.reload} />}
        {!history.loading && !history.error && !filtered.length && <Empty>No issued prescriptions for this selection.</Empty>}
        {filtered.map((rx) => <Link key={rx.id} href={`${prefix}/portal/prescriptions/${rx.id}`} className="visit-link" aria-current={rx.id === active?.id ? "page" : undefined}>
          <div className="person min-w-0"><span className="icon-tile tone-blue"><ClipboardPlus size={19} /></span>
            <div><strong>{rx.visit.patient.name}</strong><span className="muted block text-xs">{rx.visit.doctor.name} · {rx.visit.doctor.specialty}</span>
              <span className="mt-1 block text-xs">{visitTime(rx.visit.startAt, zone, "MMM d, yyyy")}</span></div></div>
          <ChevronRight size={17} className="shrink-0 muted" />
        </Link>)}
      </aside>
      <div className={id ? "min-w-0" : "hidden min-w-0 lg:block"}>
        {detail.loading && <Loading label="Loading prescription…" />}
        {detail.error && <Problem message={detail.error} retry={detail.reload} />}
        {active && <PrescriptionDetail rx={active} zone={zone} />}
      </div>
    </div>
  </div>;
}
