import { notFound } from "next/navigation";
import { Departments } from "./departments";
import { Family } from "./family";
import { AppointmentDetails, Appointments } from "./appointments";
import { Booking } from "./booking";
import { Prescriptions } from "./prescriptions";

export function PortalContent({ section: [section, id, extra], query, zone, today, now }: {
  section: string[];
  query: { booked?: string; day?: string };
  zone: string;
  today: string;
  now: number;
}) {
  if (extra) notFound();
  if (section === "departments" && !id) return <Departments zone={zone} />;
  if (section === "family" && !id) return <Family today={today} />;
  if (section === "appointments") {
    return id ? <AppointmentDetails key={id} id={id} zone={zone} today={today} initialNow={now} booked={query.booked === "1"} /> :
      <Appointments zone={zone} today={today} initialNow={now} day={query.day} />;
  }
  if (section === "book" && id) return <Booking key={id} doctorId={id} zone={zone} today={today} />;
  if (section === "prescriptions") return <Prescriptions id={id} zone={zone} />;
  notFound();
}
