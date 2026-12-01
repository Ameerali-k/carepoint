import type { ComponentProps, ReactNode } from "react";
import { Slot } from "@radix-ui/react-slot";
import { AlertCircle, CalendarDays, LoaderCircle } from "lucide-react";
import Link from "next/link";

// Button follows the shadcn/ui Slot pattern for rendering links with button styles.
export function Button({ asChild, variant = "primary", className = "", ...props }: ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "primary" | "outline" | "ghost" | "danger";
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp {...(!asChild && { type: "button" })} {...props} className={`button button-${variant} ${className}`} />;
}

export function Brand({ href = "/" }: { href?: string }) {
  return <Link href={href} className="brand" aria-label="CarePoint home">
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="currentColor">
        <circle cx="12" cy="5.5" r="2.2" /><circle cx="17.6" cy="8.7" r="2.2" />
        <circle cx="17.6" cy="15.3" r="2.2" /><circle cx="12" cy="18.5" r="2.2" />
        <circle cx="6.4" cy="15.3" r="2.2" /><circle cx="6.4" cy="8.7" r="2.2" />
      </svg>
    </span>
    CarePoint
  </Link>;
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return <div className="state muted" role="status"><LoaderCircle className="animate-spin" size={20} aria-hidden="true" />{label}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="state muted"><CalendarDays size={23} aria-hidden="true" />{children}</div>;
}

export function Problem({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="problem" role="alert">
    <AlertCircle size={18} aria-hidden="true" /><span>{message}</span>
    {retry && <Button variant="outline" onClick={retry}>Try again</Button>}
  </div>;
}

export function Avatar({ name, image, tone = "blue" }: { name: string; image?: string | null; tone?: string }) {
  const initials = name.replace(/^Dr\. /, "").trim().split(/\s+/).slice(0, 2).map((item) => item[0]).join("");
  return <span className={`avatar tone-${tone}`} aria-hidden="true">
    {initials}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {image && <img src={image} alt="" width={56} height={56} onError={(event) => { event.currentTarget.hidden = true; }} />}
  </span>;
}

export function Status({ value }: { value: string }) {
  return <span className={`badge status-${value.toLowerCase()}`}>{value.charAt(0) + value.slice(1).toLowerCase()}</span>;
}

export function Heading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1>{description && <p className="muted mt-1">{description}</p>}</div>{action}</div>;
}
