"use client";

import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as Dialog from "@radix-ui/react-dialog";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { dayKey, onDay, shiftDay, validDay, visitTime } from "@/lib/clinic";
import { api, errorMessage, useResource } from "@/lib/client";
import { type Medicine, type PrescriptionInput, prescriptionSchema } from "@/lib/schemas";
import type { Prescription, Visit } from "@/lib/types";
import { useDemoPrefix } from "@/lib/workspace";
import { SignOut } from "./portal-shell";
import { medicineFields, medicineKeys, MedicineRows } from "./prescriptions";
import { Avatar, Brand, Button, Empty, Loading, Problem, Status } from "./ui";

const blank: Medicine = { name: "", strength: "", dose: "", frequency: "", duration: "", instructions: "" };

function PrescriptionEditor({ visit, initial, zone, onSaved }: {
  visit: Visit; initial: Prescription | null; zone: string; onSaved: () => void;
}) {
  const [saved, setSaved] = useState(initial);
  const [preview, setPreview] = useState<PrescriptionInput>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const form = useForm<PrescriptionInput>({
    resolver: zodResolver(prescriptionSchema),
    defaultValues: { notes: initial?.notes || "", medicines: initial?.medicines ?? [], version: initial?.version ?? null, issue: false },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "medicines" });
  const issued = !!saved?.issuedAt;

  async function save(values: PrescriptionInput, issue: boolean) {
    setError("");
    setMessage("");
    if (issue && !values.medicines.length) {
      setError("Add at least one medicine before issuing.");
      return;
    }
    setBusy(true);
    try {
      const result = await api<Prescription>(`clinician/${visit.id}`, "PUT", { ...values, version: saved?.version ?? null, issue });
      setSaved(result);
      form.reset({ medicines: result.medicines, notes: result.notes, version: result.version, issue: false });
      setMessage(issue ? "Prescription issued." : "Draft saved.");
      setPreview(undefined);
      onSaved();
    } catch (error) { setError(errorMessage(error)); }
    finally { setBusy(false); }
  }

  return <section className="card stack-sm p-5 lg:p-6" aria-label="Prescription editor">
    <div className="page-heading"><div><h2>Prescription editor</h2><p className="muted mt-1">{visit.patient.name} · {visit.doctor.specialty}</p></div>
      <Status value={issued ? "ISSUED" : "DRAFT"} /></div>
    <dl className="summary-list">
      <div><dt>Patient</dt><dd>{visit.patient.name}</dd></div>
      {visit.patient.birthDate && <div><dt>Date of birth</dt><dd>{visit.patient.birthDate.slice(0, 10)}</dd></div>}
      <div><dt>Visit date</dt><dd>{visitTime(visit.startAt, zone, "EEE, MMM d, yyyy · h:mm a")}</dd></div>
      <div><dt>Clinic</dt><dd>{visit.doctor.location}</dd></div>
    </dl>
    {message && <p role="status" className="notice">{message}</p>}
    {issued && saved ? <>
      <h3>Medications</h3><MedicineRows medicines={saved.medicines} />
      {saved.notes && <div className="notice"><h3>Clinician notes</h3><p>{saved.notes}</p></div>}
    </> : <form className="form-stack" onSubmit={form.handleSubmit((values) => save(values, false))}>
      <div className="page-heading"><h3>Medications</h3><Button disabled={busy || fields.length >= 20} variant="outline" onClick={() => append(blank)}><Plus size={17} /> Add medicine</Button></div>
      {!fields.length && <Empty>No medications added.</Empty>}
      {fields.map((field, index) => <fieldset key={field.id} className="medicine-row" disabled={busy}>
        <legend>Medicine {index + 1}</legend>
        {medicineKeys.map((key) => {
          const invalid = form.formState.errors.medicines?.[index]?.[key];
          return <label className="field" key={key}><span>{medicineFields[key]}</span>
            <input aria-invalid={!!invalid} {...form.register(`medicines.${index}.${key}`)} />
            {invalid && <span className="field-error" role="alert">{invalid.message}</span>}
          </label>;
        })}
        <Button variant="ghost" className="justify-self-start text-rose-800" aria-label={`Remove medicine ${index + 1}`} onClick={() => remove(index)}><Trash2 size={16} /> Remove</Button>
      </fieldset>)}
      <label className="field"><span>Clinician notes</span><textarea rows={3} maxLength={1000} disabled={busy} {...form.register("notes")} /></label>
      {error && !preview && <Problem message={error} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="outline" disabled={busy}>{busy && !preview ? "Saving…" : "Save draft"}</Button>
        <Button disabled={busy} onClick={form.handleSubmit((values) => { setError(""); setPreview(values); })}>Preview prescription</Button>
      </div>
    </form>}
    <Dialog.Root open={!!preview} onOpenChange={(open) => { if (!open && !busy) setPreview(undefined); }}>
      {preview && <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content stack-sm">
        <Dialog.Title asChild><h2>Preview prescription</h2></Dialog.Title>
        <Dialog.Description className="muted">{visit.patient.name} · {visit.doctor.name} · {visitTime(visit.startAt, zone, "MMM d, yyyy")}</Dialog.Description>
        <MedicineRows medicines={preview.medicines} />
        {preview.notes && <p className="notice whitespace-pre-wrap">{preview.notes}</p>}
        {error && <Problem message={error} />}
        <div className="flex flex-wrap gap-2">
          <Dialog.Close asChild><Button variant="outline" disabled={busy}>Back to editor</Button></Dialog.Close>
          <Button disabled={busy || !preview.medicines.length} onClick={() => save(preview, true)}>{busy ? "Issuing…" : "Issue prescription"}</Button>
        </div>
      </Dialog.Content></Dialog.Portal>}
    </Dialog.Root>
  </section>;
}

export function Clinician({ doctor, image, today, initialDay, zone }: {
  doctor: string; image: string | null; today: string; initialDay?: string; zone: string;
}) {
  const prefix = useDemoPrefix();
  const [day, setDay] = useState(initialDay && validDay(initialDay) ? initialDay : today);
  const [selected, setSelected] = useState<Visit>();
  const schedule = useResource<Visit[]>(`clinician?day=${day}`);
  const selection = selected && dayKey(selected.startAt, zone) === day ? selected : undefined;
  const draft = useResource<Prescription | null>(selection ? `clinician/${selection.id}` : null);

  function changeDay(next: string) {
    setDay(next);
    setSelected(undefined);
  }

  return <div className="frame clinician-frame">
    <header className="app-header clinician-header"><Brand href={`${prefix}/clinician`} />
      <span className="font-semibold text-cobalt">Clinician workspace</span>
      <div className="account"><Avatar name={doctor} image={image} /><span>{doctor}</span><SignOut /></div>
    </header>
    <main id="main" className="portal-main stack">
      {prefix && <p className="notice">Demo workspace · Fictional data saved in this browser.</p>}
      <div><h1>Daily schedule</h1><p className="muted mt-1">{doctor} · {zone}</p></div>
      <div className="split rx-layout">
        <aside className="card stack-sm bg-subtle" aria-label="Daily schedule">
          <div className="calendar-nav">
            <Button variant="outline" className="icon-button" aria-label="Previous day" onClick={() => changeDay(shiftDay(day, -1, zone))}><ChevronLeft size={17} /></Button>
            <strong aria-live="polite">{visitTime(onDay(day, 720, zone), zone, "EEE, MMM d, yyyy")}</strong>
            <Button variant="outline" className="icon-button" aria-label="Next day" onClick={() => changeDay(shiftDay(day, 1, zone))}><ChevronRight size={17} /></Button>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="field flex-1"><span>Schedule date</span><input type="date" value={day} onChange={(event) => { if (validDay(event.target.value)) changeDay(event.target.value); }} /></label>
            <Button variant="outline" onClick={() => changeDay(today)}>Today</Button>
          </div>
          {schedule.loading && <Loading label="Loading schedule…" />}
          {schedule.error && <Problem message={schedule.error} retry={schedule.reload} />}
          {schedule.data?.length === 0 && <Empty>No visits scheduled for this date.</Empty>}
          <div className="stack-tight">{schedule.data?.map((visit) => <button key={visit.id} type="button" className="visit-link text-left"
            aria-pressed={selection?.id === visit.id} onClick={() => {
              if (selection?.id === visit.id) draft.reload();
              setSelected(visit);
            }}>
            <div><strong>{visit.patient.name}</strong><span className="muted block text-xs">{visit.doctor.specialty}</span><span className="font-mono text-xs">{visitTime(visit.startAt, zone)}</span></div><Status value={visit.status} />
          </button>)}</div>
        </aside>
        <div className="min-w-0">
          {!selection && <div className="card stack-tight"><CalendarDays size={24} className="text-cobalt" /><h2>Prescription editor</h2><p className="muted">Select a visit from the daily schedule.</p></div>}
          {draft.loading && <Loading label="Loading visit details…" />}
          {draft.error && <Problem message={draft.error} retry={draft.reload} />}
          {selection && draft.data !== undefined && <PrescriptionEditor key={selection.id} visit={selection} initial={draft.data} zone={zone} onSaved={schedule.reload} />}
        </div>
      </div>
    </main>
  </div>;
}
