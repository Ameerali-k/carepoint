import { redirect } from "next/navigation";
import { sessionAccount } from "@/lib/server/auth";
import { clinicClock, zone } from "@/lib/server/db";
import { Clinician } from "@/components/clinician";

export default async function ClinicianPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const account = await sessionAccount();
  if (!account) redirect("/?workspace=clinician");
  if (account.role !== "CLINICIAN") redirect("/portal/departments");
  if (!account.doctor) return <main id="main" className="frame"><h1>Clinician access is pending</h1><p>Ask the clinic administrator to link your verified account to a doctor profile.</p></main>;
  return <Clinician doctor={account.doctor.name} image={account.doctor.image} zone={zone} today={clinicClock().today} initialDay={(await searchParams).day} />;
}
