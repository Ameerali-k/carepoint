import { notFound } from "next/navigation";
import { connection } from "next/server";
import { DemoGate } from "@/components/demo-gate";
import { Clinician } from "@/components/clinician";
import { PortalContent } from "@/components/portal-content";
import { SignIn } from "@/components/sign-in";
import { dayKey, defaultZone } from "@/lib/clinic";

function demoClock() {
  const now = Date.now();
  return { now, today: dayKey(now, defaultZone) };
}

export default async function DemoPage({ params, searchParams }: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ day?: string; booked?: string; workspace?: string }>;
}) {
  const { section = [] } = await params;
  const query = await searchParams;
  if (!section.length) return <SignIn demo clinician={query.workspace === "clinician"} />;
  await connection();
  const { now, today } = demoClock();

  if (section[0] === "portal") return <DemoGate role="PATIENT">
    <PortalContent section={section.slice(1)} query={query} zone={defaultZone} today={today} now={now} />
  </DemoGate>;
  if (section[0] === "clinician" && section.length === 1) return <DemoGate role="CLINICIAN">
    <Clinician doctor="Dr. Emily Chen" image={null} zone={defaultZone} today={today} initialDay={query.day} />
  </DemoGate>;
  notFound();
}
