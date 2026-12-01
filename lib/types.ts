import type { Medicine } from "./schemas";

export type Profile = {
  id: string;
  name: string;
  birthDate: string | null;
  relationship: "SELF" | "SON" | "DAUGHTER" | "CHILD";
};
export type Doctor = {
  id: string;
  name: string;
  specialty: string;
  location: string;
  departmentId: string;
  image: string | null;
};
export type DoctorCard = Doctor & { next: string | null };
export type Department = {
  id: string;
  name: string;
  description: string;
  doctors: DoctorCard[];
};
export type Visit = {
  id: string;
  version: number;
  startAt: string;
  endAt: string;
  status: "CONFIRMED" | "CANCELLED" | "COMPLETED";
  doctor: Doctor;
  patient: Profile;
  prescription: { id: string; issuedAt: string | null } | null;
};
export type Prescription = {
  id: string;
  visitId: string;
  medicines: Medicine[];
  notes: string;
  issuedAt: string | null;
  visit: Visit;
  version: number;
};
export type Slot = { startAt: string; endAt: string; minute: number };
