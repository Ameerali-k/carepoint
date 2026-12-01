"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type { DemoRole } from "@/lib/demo";
import { useDemoRole } from "@/lib/demo-session";
import { PortalShell } from "./portal-shell";
import { Loading } from "./ui";

export function DemoGate({ role, children }: { role: DemoRole; children: ReactNode }) {
  const signedIn = useDemoRole();
  const router = useRouter();
  useEffect(() => {
    if (signedIn !== undefined && signedIn !== role) {
      router.replace(role === "CLINICIAN" ? "/demo?workspace=clinician" : "/demo");
    }
  }, [role, router, signedIn]);
  if (signedIn !== role) return <main id="main" className="frame"><Loading label="Opening the demo…" /></main>;
  return role === "PATIENT" ? <PortalShell name="Maya Patel">{children}</PortalShell> : children;
}
