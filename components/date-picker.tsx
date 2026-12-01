"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { onDay, shiftDay, visitTime } from "@/lib/clinic";
import { Button } from "./ui";

type Props = { value: string; zone: string; onChange: (day: string) => void; min?: string; max?: string };
const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function moveFocus(event: React.KeyboardEvent<HTMLButtonElement>, columns: number) {
  const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
  const offset = offsets[event.key];
  if (offset === undefined) return;
  event.preventDefault();
  const buttons = Array.from(event.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>("button.day:not(:disabled)"));
  const index = buttons.indexOf(event.currentTarget);
  buttons[Math.min(buttons.length - 1, Math.max(0, index + offset))]?.focus();
}

export function MonthPicker({ value, zone, onChange, min, max }: Props) {
  const [browsed, setBrowsed] = useState<{ selected: string; month: string }>();
  const month = browsed?.selected === value ? browsed.month : `${value.slice(0, 7)}-01`;
  const first = onDay(month, 720, zone);
  const start = shiftDay(month, -((first.getDay() + 6) % 7), zone);
  const previous = `${shiftDay(month, -1, zone).slice(0, 7)}-01`;
  const next = `${shiftDay(month, 32, zone).slice(0, 7)}-01`;
  const label = visitTime(first, zone, "MMMM yyyy");
  return <div className="month-picker">
    <div className="calendar-nav">
      <h2 aria-live="polite">{label}</h2>
      <div className="flex gap-1">
        <Button variant="ghost" className="icon-button" aria-label="Previous month" disabled={!!min && month.slice(0, 7) <= min.slice(0, 7)} onClick={() => setBrowsed({ selected: value, month: previous })}><ChevronLeft size={18} /></Button>
        <Button variant="ghost" className="icon-button" aria-label="Next month" disabled={!!max && next.slice(0, 7) > max.slice(0, 7)} onClick={() => setBrowsed({ selected: value, month: next })}><ChevronRight size={18} /></Button>
      </div>
    </div>
    <div className="month-grid" role="group" aria-label={label}>
      {weekdays.map((weekday) => <span key={weekday} className="weekday" aria-hidden="true">{weekday}</span>)}
      {Array.from({ length: 42 }, (_, index) => shiftDay(start, index, zone)).map((day) =>
        <button type="button" className={`day ${day.slice(0, 7) !== month.slice(0, 7) ? "other-month" : ""}`} key={day}
          disabled={!!((min && day < min) || (max && day > max))}
          aria-label={visitTime(onDay(day, 720, zone), zone, "EEEE, MMMM d, yyyy")} aria-pressed={value === day}
          onKeyDown={(event) => moveFocus(event, 7)} onClick={() => onChange(day)}>{Number(day.slice(-2))}</button>)}
    </div>
  </div>;
}

export function DateStrip({ value, zone, onChange }: Props) {
  const selected = onDay(value, 720, zone);
  const start = shiftDay(value, -((selected.getDay() + 6) % 7), zone);
  return <div>
    <div className="calendar-nav">
      <Button variant="ghost" className="icon-button" aria-label="Previous week" onClick={() => onChange(shiftDay(value, -7, zone))}><ChevronLeft size={18} /></Button>
      <h2 aria-live="polite">{visitTime(selected, zone, "MMMM yyyy")}</h2>
      <Button variant="ghost" className="icon-button" aria-label="Next week" onClick={() => onChange(shiftDay(value, 7, zone))}><ChevronRight size={18} /></Button>
    </div>
    <div className="date-strip" role="group" aria-label="Choose an agenda date">
      {Array.from({ length: 7 }, (_, index) => shiftDay(start, index, zone)).map((day) => {
        const date = onDay(day, 720, zone);
        return <button key={day} type="button" className="day" aria-pressed={day === value}
          aria-label={visitTime(date, zone, "EEEE, MMMM d, yyyy")} onClick={() => onChange(day)} onKeyDown={(event) => moveFocus(event, 7)}>
          <span>{visitTime(date, zone, "EEE")}</span><strong>{date.getDate()}</strong>
        </button>;
      })}
    </div>
  </div>;
}

