import { TZDate, tz } from "@date-fns/tz";
import { addDays, format, isMatch } from "date-fns";

export const defaultZone = "Asia/Kolkata";
export const slotMinutes = 30;

export function clinicDate(value: string | number | Date, zone: string) {
  return new TZDate(new Date(value).getTime(), zone);
}

export function dayKey(value: string | number | Date, zone: string) {
  return format(clinicDate(value, zone), "yyyy-MM-dd");
}

export function validDay(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && isMatch(value, "yyyy-MM-dd");
}

export function onDay(day: string, minute: number, zone: string) {
  const [year, month, date] = day.split("-").map(Number);
  return new TZDate(year, month - 1, date, Math.floor(minute / 60), minute % 60, zone);
}

export function shiftDay(day: string, amount: number, zone: string) {
  return dayKey(addDays(onDay(day, 720, zone), amount, { in: tz(zone) }), zone);
}

export function visitTime(value: string | Date, zone: string, pattern = "h:mm a") {
  return format(clinicDate(value, zone), pattern);
}
