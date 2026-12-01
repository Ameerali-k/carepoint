"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardPlus, HeartPulse, LogOut, UsersRound } from "lucide-react";
import { useState } from "react";
import { api, errorMessage } from "@/lib/client";
import { useDemoPrefix } from "@/lib/workspace";
import { Avatar, Brand, Button, Problem } from "./ui";

const pages = [
  { href: "departments", title: "Departments", icon: HeartPulse },
  { href: "appointments", title: "Appointments", icon: CalendarDays },
  { href: "prescriptions", title: "Prescriptions", icon: ClipboardPlus },
  { href: "family", title: "Family", icon: UsersRound },
];

export function SignOut() {
  const prefix = useDemoPrefix();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return <div className="flex flex-wrap items-center gap-2">
    <Button variant="ghost" aria-label="Sign out" disabled={pending} onClick={async () => {
      setPending(true);
      setError("");
      try {
        await api("auth/logout", "POST");
        window.location.replace(window.location.origin + prefix);
      } catch (error) {
        setError(errorMessage(error));
        setPending(false);
      }
    }}><LogOut size={17} /><span className="hidden lg:inline">{pending ? "Signing out…" : "Sign out"}</span></Button>
    {error && <Problem message={error} />}
  </div>;
}

export function PortalShell({ name, children }: { name: string; children: ReactNode }) {
  const pathname = usePathname();
  const prefix = useDemoPrefix();
  const active = pathname.slice(prefix.length).split("/")[2];
  return <div className="frame portal">
    <header className="app-header"><Brand href={`${prefix}/portal/departments`} />
      <nav className="portal-nav" aria-label="Patient portal">{pages.map(({ href, title, icon: Icon }) => {
        const current = active === href || (href === "departments" && active === "book");
        return <Link key={href} href={`${prefix}/portal/${href}`} className={current ? "active" : ""} aria-current={current ? "page" : undefined}>
          <Icon size={18} className="lg:hidden" aria-hidden="true" /><span>{title}</span>
        </Link>;
      })}</nav>
      <div className="account"><Avatar name={name} /><span>{name}</span><SignOut /></div>
    </header>
    <main id="main" className="portal-main">
      {prefix && <p className="notice mb-4">Demo workspace · Fictional data saved in this browser.</p>}
      {children}
    </main>
  </div>;
}
