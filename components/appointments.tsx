"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, CalendarDays, Check, ChevronRight, Plus } from "lucide-react";
import { api, errorMessage, RequestError, useResource } from "@/lib/client";
import { dayKey, onDay, validDay, visitTime } from "@/lib/clinic";
import type { Slot, Visit } from "@/lib/types";
import { useDemoPrefix } from "@/lib/workspace";
import { DateStrip, MonthPicker } from "./date-picker";
import { SlotPicker, VisitSummary } from "./booking";
import { Avatar, Button, Empty, Heading, Loading, Problem, Status } from "./ui";

const DesktopCalendar = dynamic(() => import("./desktop-calendar"), { ssr: false, loading: () => <Loading label="Loading calendar…" /> });
const desktopQuery = "(min-width: 1024px)";
function subscribe(change: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}
const isDesktop = () => window.matchMedia(desktopQuery).matches;

function useClock(initialNow: number) {
  const [now, setNow] = useState(initialNow);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function VisitLink({ visit, zone, withDate = false }: { visit: Visit; zone: string; withDate?: boolean }) {
  const prefix = useDemoPrefix();
  return <Link href={`${prefix}/portal/appointments/${visit.id}`} className="visit-link">
    <div className="person min-w-0">
      <Avatar name={visit.doctor.name} image={visit.doctor.image} />
      <div><strong>{visit.doctor.name}</strong><span className="muted block text-xs">{visit.patient.name} · {visit.doctor.specialty}</span>
        <span className="mt-1 block font-mono text-xs">{visitTime(visit.startAt, zone, withDate ? "MMM d · h:mm a" : "h:mm a")}</span></div>
    </div>
    <div className="visit-indicators flex flex-col items-end gap-2"><Status value={visit.status} /><ChevronRight size={16} className="muted" /></div>
  </Link>;
}

export function Appointments({ zone, today, initialNow, day }: { zone: string; today: string; initialNow: number; day?: string }) {
  const prefix = useDemoPrefix();
  const router = useRouter();
  const resource = useResource<Visit[]>("visits");
  const [selected, setSelected] = useState(day && validDay(day) ? day : today);
  const [period, setPeriod] = useState<"upcoming" | "past">("upcoming");
  const [patient, setPatient] = useState("");
  const [status, setStatus] = useState("");
  const desktop = useSyncExternalStore(subscribe, isDesktop, () => false);
  const visits = resource.data || [];
  const patients = [...new Map(visits.map((visit) => [visit.patient.id, visit.patient])).values()];
  const filtered = visits.filter((visit) => (!patient || visit.patient.id === patient) && (!status || visit.status === status));
  const now = useClock(initialNow);
  const upcoming = (visit: Visit) => visit.status === "CONFIRMED" && new Date(visit.endAt).getTime() > now;
  const shown = period === "upcoming" ? filtered.filter(upcoming) : filtered.filter((visit) => !upcoming(visit)).toReversed();
  const selectedVisits = shown.filter((visit) => dayKey(visit.startAt, zone) === selected);
  const otherVisits = shown.filter((visit) => dayKey(visit.startAt, zone) !== selected);

  return <div className="stack">
    <Heading title="Appointments" description={`Manage visits for your family · ${zone}`}
      action={<Button asChild><Link href={`${prefix}/portal/departments`}><Plus size={17} /> Book appointment</Link></Button>} />
    <div className="filters">
      <div className="switcher" role="group" aria-label="Appointment period">
        {(["upcoming", "past"] as const).map((value) => <button type="button" key={value} aria-pressed={period === value} onClick={() => {
          setPeriod(value);
          const matching = value === "past" ? filtered.filter((visit) => !upcoming(visit)).at(-1) : filtered.find(upcoming);
          setSelected(matching ? dayKey(matching.startAt, zone) : today);
        }}>{value === "past" ? "Past" : "Upcoming"}</button>)}
      </div>
      <label className="field"><span>Patient</span><select value={patient} onChange={(event) => setPatient(event.target.value)}>
        <option value="">All patients</option>{patients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="field"><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="">All statuses</option><option value="CONFIRMED">Confirmed</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option>
      </select></label>
    </div>
    {resource.error && <Problem message={resource.error} retry={resource.reload} />}
    {resource.loading && <Loading label="Loading appointments…" />}
    {desktop ? <div className="split calendar-layout">
      <aside className="stack-sm">
        <section className="card"><MonthPicker value={selected} onChange={setSelected} zone={zone} /></section>
        <section className="card stack-sm"><h2 className="text-base">{period === "upcoming" ? "Upcoming visits" : "Past visits"}</h2>
          {!resource.loading && !shown.length && <Empty>No matching visits.</Empty>}
          {shown.map((visit) => <VisitLink key={visit.id} visit={visit} zone={zone} withDate />)}
        </section>
      </aside>
      <DesktopCalendar day={selected} today={today} zone={zone} visits={shown} onDay={setSelected}
        onVisit={(visit) => router.push(`${prefix}/portal/appointments/${visit.id}`)} />
    </div> : <div className="stack-sm">
      <section className="card"><DateStrip value={selected} onChange={setSelected} zone={zone} /></section>
      <section className="stack-tight" aria-label="Appointments agenda">
        <h2 className="agenda-date">{visitTime(onDay(selected, 720, zone), zone, "EEEE, MMMM d")}</h2>
        {!resource.loading && !selectedVisits.length && <Empty>No matching visits on this date.</Empty>}
        {selectedVisits.map((visit) => <VisitLink key={visit.id} visit={visit} zone={zone} />)}
      </section>
      {!!otherVisits.length && <section className="stack-tight" aria-label="Other visits">
        <h2 className="agenda-date">Other {period === "upcoming" ? "upcoming" : "past"} visits</h2>
        {otherVisits.map((visit) => <VisitLink key={visit.id} visit={visit} zone={zone} withDate />)}
      </section>}
    </div>}
  </div>;
}

export function AppointmentDetails({ id, zone, today, initialNow, booked }: { id: string; zone: string; today: string; initialNow: number; booked: boolean }) {
  const prefix = useDemoPrefix();
  const router = useRouter();
  const resource = useResource<Visit>(`visits/${id}`);
  const [changed, setChanged] = useState<Visit>();
  const [action, setAction] = useState<"cancel" | "reschedule">();
  const [slot, setSlot] = useState<Slot>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);
  const visit = changed || resource.data;
  const now = useClock(initialNow);
  const canChange = visit?.status === "CONFIRMED" && !visit.prescription && new Date(visit.startAt).getTime() > now;
  const confirmed = booked && !changed && visit?.status === "CONFIRMED";

  function open(next: "cancel" | "reschedule") {
    setAction(next);
    setSlot(undefined);
    setError("");
  }

  async function update() {
    if (!visit || !action) return;
    setPending(true);
    setError("");
    try {
      const updated = await api<Visit>(`visits/${id}`, "PATCH", { action, startAt: slot?.startAt, version: visit.version });
      setChanged(updated);
      setMessage(action === "cancel" ? "Appointment cancelled." : "Appointment rescheduled.");
      setAction(undefined);
      if (booked) router.replace(`${prefix}/portal/appointments/${id}`, { scroll: false });
    } catch (error) {
      setError(errorMessage(error));
      if (error instanceof RequestError && error.status === 409) {
        setChanged(undefined);
        setSlot(undefined);
        setRefresh((value) => value + 1);
        resource.reload();
      }
    } finally { setPending(false); }
  }

  return <div className="stack-sm">
    <Button asChild variant="ghost" className="self-start -ml-3"><Link href={`${prefix}/portal/appointments`}><ArrowLeft size={17} /> Appointments</Link></Button>
    {resource.loading && !visit && <Loading label="Loading appointment…" />}
    {resource.error && <Problem message={resource.error} retry={resource.reload} />}
    {visit && <article className="card elevated detail-card stack">
      <div className="stack-tight">
        {confirmed && <span className="success-icon"><Check size={29} /></span>}
        <h1>{confirmed ? "Appointment confirmed" : "Appointment details"}</h1>
        <p className="muted">{confirmed ? `${visit.patient.name}’s visit is booked.` : `Visit for ${visit.patient.name}`}</p>
        <div><Status value={visit.status} /></div>
      </div>
      {message && <p className="notice" role="status">{message}</p>}
      <VisitSummary doctor={visit.doctor} patient={visit.patient.name} startAt={visit.startAt} endAt={visit.endAt} zone={zone} />
      <div className="flex flex-wrap gap-2">
        <Button asChild><Link href={`${prefix}/portal/appointments?day=${dayKey(visit.startAt, zone)}`}><CalendarDays size={17} /> View on calendar</Link></Button>
        {visit.prescription?.issuedAt && <Button asChild variant="outline"><Link href={`${prefix}/portal/prescriptions/${visit.prescription.id}`}>View prescription</Link></Button>}
        {canChange && <><Button variant="outline" onClick={() => open("reschedule")}>Reschedule</Button>
          <Button variant="danger" onClick={() => open("cancel")}>Cancel appointment</Button></>}
      </div>
    </article>}
    <Dialog.Root open={!!action} onOpenChange={(open) => { if (!open && !pending) setAction(undefined); }}>
      {action && <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content stack-sm">
        <Dialog.Title asChild><h2>{action === "reschedule" ? "Reschedule appointment" : "Cancel appointment?"}</h2></Dialog.Title>
        <Dialog.Description className="muted">{action === "reschedule" ? `Choose a new time for ${visit?.patient.name || "this patient"}. Your current booking is held until the change is confirmed.` : "This appointment time will be released."}</Dialog.Description>
        {action === "reschedule" && visit && <SlotPicker doctorId={visit.doctor.id} today={today} zone={zone} initialDay={dayKey(visit.startAt, zone)}
          slot={slot} onSelect={setSlot} refresh={refresh} />}
        {error && <Problem message={error} />}
        <div className="flex flex-wrap gap-2"><Dialog.Close asChild><Button variant="outline" disabled={pending}>Keep appointment</Button></Dialog.Close>
          <Button variant={action === "cancel" ? "danger" : "primary"} disabled={pending || !visit || (action === "reschedule" && !slot)} onClick={update}>
            {pending ? "Saving…" : action === "cancel" ? "Confirm cancellation" : "Confirm new time"}
          </Button></div>
      </Dialog.Content></Dialog.Portal>}
    </Dialog.Root>
  </div>;
}
