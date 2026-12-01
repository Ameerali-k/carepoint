import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { localDemo, sessionAccount } from "@/lib/server/auth";
import { SignIn } from "@/components/sign-in";

export default async function Home({ searchParams }: { searchParams: Promise<{ workspace?: string }> }) {
  const account = await sessionAccount();
  if (account) redirect(account.role === "CLINICIAN" ? "/clinician" : "/portal/departments");
  const clinician = (await searchParams).workspace === "clinician";
  return <SignIn demo={localDemo((await headers()).get("host"))} clinician={clinician} />;
}
