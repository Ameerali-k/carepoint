"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, CalendarDays, Clock3, MapPin, Moon, Plus, Sun, Sunrise } from "lucide-react";
import { api, errorMessage, RequestError, useResource } from "@/lib/client";
import { dayKey, onDay, shiftDay, visitTime } from "@/lib/clinic";
import type { Department, Doctor, Profile, Slot, Visit } from "@/lib/types";
import { useDemoPrefix } from "@/lib/workspace";
import { MonthPicker } from "./date-picker";
import { ProfileForm, relationships } from "./family";
import { Avatar, Button, Empty, Heading, Loading, Problem } from "./ui";

const groups = [
  { name: "Morning", from: 0, to: 720, Icon: Sunrise },
  { name: "Afternoon", from: 720, to: 1020, Icon: Sun },
  { name: "Evening", from: 1020, to: 1440, Icon: Moon },
];

export function SlotPicker({ doctorId, today, zone, initialDay, slot, onSelect, refresh = 0 }: {
  doctorId: string; today: string; zone: string; initialDay?: string; slot?: Slot; onSelect: (slot?: Slot) => void; refresh?: number;
}) {
  const [day, setDay] = useState(initialDay || today);
  const slots = useResource<Slot[]>(`slots/${doctorId}?day=${day}&refresh=${refresh}`);
  return <div className="stack-sm">
    <section className="card"><MonthPicker value={day} zone={zone} min={today} max={shiftDay(today, 60, zone)} onChange={(next) => { setDay(next); onSelect(undefined); }} /></section>
    <section className="card stack-sm" aria-label="Available times">
      <div><h2>Available times</h2><p className="muted mt-1">{visitTime(onDay(day, 720, zone), zone, "EEEE, MMMM d")} · {zone}</p></div>
      {slots.loading && <Loading label="Checking availability…" />}
      {slots.error && <Problem message={slots.error} retry={slots.reload} />}
      {slots.data?.length === 0 && <Empty>No openings on this date. Choose another day.</Empty>}
      {!!slots.data?.length && groups.map(({ name, from, to, Icon }) => {
        const group = slots.data?.filter((item) => item.minute >= from && item.minute < to) || [];
        return <div className="stack-tight" key={name}>
          <h3 className="icon-line"><Icon size={17} className="text-cobalt" />{name}</h3>
          {group.length ? <div className="slots">{group.map((item) => <Button variant="outline" className="slot" key={item.startAt}
            aria-pressed={slot?.startAt === item.startAt} onClick={() => onSelect(item)}>{visitTime(item.startAt, zone)}</Button>)}</div> :
            <p className="muted text-xs">No openings</p>}
        </div>;
      })}
    </section>
  </div>;
}

export function VisitSummary({ doctor, patient, startAt, endAt, zone }: {
  doctor: Doctor; patient: string; startAt?: string; endAt?: string; zone: string;
}) {
  return <dl className="summary-list">
    <div><dt>Patient</dt><dd>{patient}</dd></div>
    <div><dt>Doctor</dt><dd>{doctor.name}</dd></div>
    <div><dt>Specialty</dt><dd>{doctor.specialty}</dd></div>
    <div><dt>Clinic</dt><dd>{doctor.location}</dd></div>
    <div><dt>Date</dt><dd>{startAt ? visitTime(startAt, zone, "EEE, MMM d, yyyy") : "Select a date and time"}</dd></div>
    <div><dt>Time</dt><dd>{startAt && endAt ? `${visitTime(startAt, zone)} – ${visitTime(endAt, zone)}` : "Select a time"}{startAt && <small className="block muted">{zone}</small>}</dd></div>
  </dl>;
}

export function Booking({ doctorId, zone, today }: { doctorId: string; zone: string; today: string }) {
  const prefix = useDemoPrefix();
  const router = useRouter();
  const directory = useResource<Department[]>("directory");
  const profiles = useResource<Profile[]>("profiles");
  const [added, setAdded] = useState<Profile[]>([]);
  const [patientId, setPatientId] = useState("");
  const [slot, setSlot] = useState<Slot>();
  const [addChild, setAddChild] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const doctor = directory.data?.flatMap((item) => item.doctors).find((item) => item.id === doctorId);
  const choices = [...(profiles.data || []), ...added.filter((item) => !profiles.data?.some((profile) => profile.id === item.id))];
  const patient = choices.find((item) => item.id === patientId) || choices[0];

  async function confirm() {
    if (!doctor || !slot || !patient) return;
    setPending(true);
    setError("");
    try {
      const visit = await api<Visit>("visits", "POST", { doctorId, patientId: patient.id, startAt: slot.startAt });
      router.push(`${prefix}/portal/appointments/${visit.id}?booked=1`);
    } catch (error) {
      if (error instanceof RequestError && error.status === 409) {
        setRefresh((value) => value + 1);
        setSlot(undefined);
      }
      setError(errorMessage(error));
      setPending(false);
    }
  }

  return <div className="stack">
    <Button asChild variant="ghost" className="self-start -ml-3"><Link href={`${prefix}/portal/departments`}><ArrowLeft size={17} /> Departments</Link></Button>
    <Heading title="Book appointment" description={patient ? `Booking for ${patient.name}` : undefined} />
    {directory.loading && <Loading label="Loading doctor profile…" />}
    {directory.error && <Problem message={directory.error} retry={directory.reload} />}
    {directory.data && !doctor && <Empty>Doctor not found.</Empty>}
    {doctor && <div className="split booking-layout">
      <div className="stack-sm">
        <section className="card person booking-doctor">
          <Avatar name={doctor.name} image={doctor.image} />
          <div className="stack-tight"><h2>{doctor.name}</h2><p className="muted">{doctor.specialty}</p>
            <p className="icon-line muted"><MapPin size={16} />{doctor.location}</p>
            <p className="icon-line available"><CalendarDays size={16} />{doctor.next ? `Next available ${visitTime(doctor.next, zone, "EEE, MMM d · h:mm a")}` : "No upcoming availability"}</p>
          </div>
        </section>
        <SlotPicker doctorId={doctorId} today={today} zone={zone} initialDay={doctor.next ? dayKey(doctor.next, zone) : today} slot={slot} onSelect={setSlot} refresh={refresh} />
      </div>
      <section className="card elevated stack-sm p-5">
        <div><h2>Review &amp; confirm</h2><p className="muted mt-1">Check the visit details before you book.</p></div>
        {profiles.loading && <Loading label="Loading family profiles…" />}
        {profiles.error && <Problem message={profiles.error} retry={profiles.reload} />}
        <fieldset className="stack-tight">
          <legend className="mb-2 font-semibold">Who is this visit for?</legend>
          {choices.map((item) => <label key={item.id} className="profile-choice">
            <input type="radio" name="patient" checked={patient?.id === item.id} value={item.id} disabled={pending} onChange={() => setPatientId(item.id)} />
            <Avatar name={item.name} tone={item.relationship === "SELF" ? "blue" : "lavender"} />
            <span><strong className="block">{item.name}</strong><small className="muted">{relationships[item.relationship]}</small></span>
          </label>)}
        </fieldset>
        <Dialog.Root open={addChild} onOpenChange={setAddChild}>
          <Dialog.Trigger asChild><Button variant="outline" disabled={pending}><Plus size={17} /> Add child</Button></Dialog.Trigger>
          <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content stack-sm">
            <Dialog.Title asChild><h2>Add child</h2></Dialog.Title>
            <Dialog.Description className="muted">This child will be linked to your verified phone number.</Dialog.Description>
            <ProfileForm today={today} onCancel={() => setAddChild(false)} onSaved={(profile) => {
              if (profile) { setAdded((previous) => [...previous, profile]); setPatientId(profile.id); }
              setAddChild(false);
            }} />
          </Dialog.Content></Dialog.Portal>
        </Dialog.Root>
        {slot && <p className="icon-line available" role="status"><Clock3 size={16} />Time selected</p>}
        <VisitSummary doctor={doctor} patient={patient?.name || "Choose a patient"} startAt={slot?.startAt} endAt={slot?.endAt} zone={zone} />
        {error && <Problem message={error} />}
        <Button disabled={!slot || !patient || pending} onClick={confirm}>{pending ? "Confirming…" : "Confirm booking"}</Button>
      </section>
    </div>}
  </div>;
}
