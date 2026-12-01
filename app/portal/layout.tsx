import { redirect } from "next/navigation";
import { sessionAccount } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { PortalShell } from "@/components/portal-shell";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const account = await sessionAccount();
  if (!account) redirect("/");
  if (account.role !== "PATIENT") redirect("/clinician");
  const self = await db.patient.findFirst({ where: { accountId: account.id, relationship: "SELF" }, select: { name: true } });
  return <PortalShell name={self?.name || "Account"}>{children}</PortalShell>;
}
