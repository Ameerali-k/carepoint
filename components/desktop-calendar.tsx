"use client";

import { useEffect, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import luxonPlugin from "@fullcalendar/luxon3";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { dayKey, onDay as dateOnDay, shiftDay, visitTime } from "@/lib/clinic";
import type { Visit } from "@/lib/types";
import { useDemoPrefix } from "@/lib/workspace";
import { Button } from "./ui";

const plugins = [dayGridPlugin, timeGridPlugin, luxonPlugin];

export default function DesktopCalendar({ day, today, zone, visits, onDay, onVisit }: {
  day: string; today: string; zone: string; visits: Visit[]; onDay: (day: string) => void; onVisit: (visit: Visit) => void;
}) {
  const prefix = useDemoPrefix();
  const [mode, setMode] = useState<"timeGridWeek" | "dayGridMonth">("timeGridWeek");
  const calendar = useRef<FullCalendar>(null);
  const monday = shiftDay(day, -((dateOnDay(day, 720, zone).getDay() + 6) % 7), zone);
  const range = mode === "timeGridWeek"
    ? `${visitTime(dateOnDay(monday, 720, zone), zone, "MMM d")} – ${visitTime(dateOnDay(shiftDay(monday, 6, zone), 720, zone), zone, "MMM d, yyyy")}`
    : visitTime(dateOnDay(day, 720, zone), zone, "MMMM yyyy");
  const showEarly = visits.some((visit) => visitTime(visit.startAt, zone, "HH:mm") < "08:00");
  const showLate = visits.some((visit) => visitTime(visit.startAt, zone, "HH:mm") >= "20:00");
  useEffect(() => {
    const api = calendar.current?.getApi();
    if (!api) return;
    if (api.view.type !== mode) api.changeView(mode, day);
    else api.gotoDate(day);
  }, [day, mode]);

  function move(direction: number) {
    if (mode === "timeGridWeek") onDay(shiftDay(day, direction * 7, zone));
    else {
      const date = dateOnDay(`${day.slice(0, 7)}-01`, 720, zone);
      date.setMonth(date.getMonth() + direction);
      onDay(dayKey(date, zone));
    }
  }

  return <section className="card stack-sm" aria-label="Desktop appointment calendar">
    <div className="calendar-nav flex-wrap gap-2">
      <div className="flex items-center gap-1">
        <Button variant="outline" className="icon-button" aria-label="Previous calendar period" onClick={() => move(-1)}><ChevronLeft size={17} /></Button>
        <Button variant="outline" className="icon-button" aria-label="Next calendar period" onClick={() => move(1)}><ChevronRight size={17} /></Button>
        <Button variant="ghost" onClick={() => onDay(today)}>Today</Button>
      </div>
      <h2 aria-live="polite">{range}</h2>
      <div className="switcher" aria-label="Calendar view" role="group">
        <button type="button" aria-pressed={mode === "timeGridWeek"} onClick={() => setMode("timeGridWeek")}>Week</button>
        <button type="button" aria-pressed={mode === "dayGridMonth"} onClick={() => setMode("dayGridMonth")}>Month</button>
      </div>
    </div>
    <FullCalendar ref={calendar} plugins={plugins} timeZone={zone} initialView="timeGridWeek" initialDate={day} firstDay={1}
      slotMinTime={showEarly ? "00:00:00" : "08:00:00"} slotMaxTime={showLate ? "24:00:00" : "20:00:00"}
      scrollTime="08:00:00" slotDuration="00:30:00" allDaySlot={false} height={510}
      headerToolbar={false} dayMaxEvents={3} navLinks={false} displayEventEnd={false}
      events={visits.map((visit) => ({
        id: visit.id, title: visit.patient.name,
        start: visit.startAt, end: visit.endAt, url: `${prefix}/portal/appointments/${visit.id}`,
        classNames: [`status-${visit.status.toLowerCase()}`],
        extendedProps: { status: visit.status, specialty: visit.doctor.specialty },
      }))}
      eventContent={(info) => <div className="event-label" title={`${info.timeText} · ${info.event.title} · ${info.event.extendedProps.specialty} · ${info.event.extendedProps.status}`}>
        <strong>{info.timeText} · {info.event.title}</strong>
        <span>{String(info.event.extendedProps.status).toLowerCase()}</span>
      </div>}
      eventClick={(info) => {
        if (info.jsEvent.ctrlKey || info.jsEvent.metaKey || info.jsEvent.shiftKey || info.jsEvent.altKey) return;
        info.jsEvent.preventDefault();
        const visit = visits.find((item) => item.id === info.event.id);
        if (visit) onVisit(visit);
      }} />
  </section>;
}
