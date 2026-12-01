import { notFound } from "next/navigation";
import { clinicClock, zone } from "@/lib/server/db";
import { Departments } from "@/components/departments";
import { Family } from "@/components/family";
import { AppointmentDetails, Appointments } from "@/components/appointments";
import { Booking } from "@/components/booking";
import { Prescriptions } from "@/components/prescriptions";

export default async function PortalPage({ params, searchParams }: {
  params: Promise<{ section: string[] }>;
  searchParams: Promise<{ booked?: string; day?: string }>;
}) {
  const [section, id, extra] = (await params).section;
  const { today, now } = clinicClock();
  if (extra) notFound();
  if (section === "departments" && !id) return <Departments zone={zone} />;
  if (section === "family" && !id) return <Family today={today} />;
  if (section === "appointments") {
    const query = await searchParams;
    return id ? <AppointmentDetails key={id} id={id} zone={zone} today={today} initialNow={now} booked={query.booked === "1"} /> :
      <Appointments zone={zone} today={today} initialNow={now} day={query.day} />;
  }
  if (section === "book" && id) return <Booking key={id} doctorId={id} zone={zone} today={today} />;
  if (section === "prescriptions") return <Prescriptions id={id} zone={zone} />;
  notFound();
}
