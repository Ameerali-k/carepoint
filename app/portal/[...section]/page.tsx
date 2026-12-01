import { clinicClock, zone } from "@/lib/server/db";
import { PortalContent } from "@/components/portal-content";

export default async function PortalPage({ params, searchParams }: {
  params: Promise<{ section: string[] }>;
  searchParams: Promise<{ booked?: string; day?: string }>;
}) {
  return <PortalContent section={(await params).section} query={await searchParams} zone={zone} {...clinicClock()} />;
}
