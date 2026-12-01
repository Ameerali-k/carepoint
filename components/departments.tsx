"use client";

import { Baby, CalendarDays, ChevronRight, Ear, HeartPulse, MapPin, Search, Sparkles, Stethoscope, Bone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client";
import { visitTime } from "@/lib/clinic";
import type { Department } from "@/lib/types";
import { useDemoPrefix } from "@/lib/workspace";
import { Avatar, Button, Empty, Heading, Loading, Problem } from "./ui";

const departmentIcons = {
  pediatrics: [Baby, "lavender"],
  cardiology: [HeartPulse, "rose"],
  dermatology: [Sparkles, "amber"],
  "family-medicine": [Stethoscope, "mint"],
  orthopedics: [Bone, "blue"],
  ent: [Ear, "lavender"],
} as const;
const order = ["family-medicine", "pediatrics", "dermatology", "cardiology", "orthopedics", "ent"];

export function Departments({ zone }: { zone: string }) {
  const prefix = useDemoPrefix();
  const resource = useResource<Department[]>("directory");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("pediatrics");
  const term = search.trim().toLowerCase();
  const departments = [...(resource.data || [])].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const matches = departments.filter((department) => `${department.name} ${department.description}`.toLowerCase().includes(term) ||
    department.doctors.some((doctor) => `${doctor.name} ${doctor.specialty} ${doctor.location}`.toLowerCase().includes(term)));
  const department = matches.find((item) => item.id === selected) ?? matches[0];
  const doctors = department?.doctors.filter((doctor) => `${department.name} ${department.description} ${doctor.name} ${doctor.specialty} ${doctor.location}`.toLowerCase().includes(term)) || [];

  return <div className="stack">
    <Heading title="Departments & specialists" description="Select a department to browse doctors and view live appointment slots."
      action={<div className="search-control"><Search size={19} aria-hidden="true" /><label className="sr-only" htmlFor="department-search">Search department, doctor, or clinic</label>
        <input id="department-search" type="search" placeholder="Search department, doctor, or clinic" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>} />
    {resource.loading && <Loading label="Loading departments…" />}
    {resource.error && <Problem message={resource.error} retry={resource.reload} />}
    {!resource.loading && !resource.error && !matches.length && <Empty>No departments or doctors match your search.</Empty>}
    {!!matches.length && <>
      <div className="department-grid" role="group" aria-label="Medical departments">
        {matches.map((item) => {
          const [Icon, tone] = departmentIcons[item.id as keyof typeof departmentIcons] || [Stethoscope, "blue"];
          return <button className="card department-card" type="button" key={item.id} aria-pressed={department?.id === item.id} onClick={() => setSelected(item.id)}>
            <span className={`icon-tile tone-${tone}`}><Icon size={22} aria-hidden="true" /></span>
            <strong>{item.name}</strong><span className="muted text-xs">{item.doctors.length} {item.doctors.length === 1 ? "specialist" : "specialists"}</span>
          </button>;
        })}
      </div>
      {department && <section className="stack-sm" aria-labelledby="doctor-group">
        <div><h2 id="doctor-group">{department.name} specialists</h2><p className="muted mt-1">{department.description}</p></div>
        {!doctors.length && <Empty>No doctors listed in this department.</Empty>}
        <div className="doctor-grid">
          {doctors.map((doctor) => <article key={doctor.id} className="card doctor-card">
            <header className="person"><Avatar name={doctor.name} image={doctor.image} />
              <div><h3>{doctor.name}</h3><p className="muted">{doctor.specialty}</p></div></header>
            <div className="stack-tight items-start">
              <p className="icon-line muted"><MapPin size={16} />{doctor.location}</p>
              <p className="badge status-confirmed icon-line"><CalendarDays size={14} />{doctor.next ? `Next: ${visitTime(doctor.next, zone, "EEE, MMM d · h:mm a")}` : "No upcoming availability"}</p>
            </div>
            <footer className="mt-auto border-t border-line pt-3">
              <Button asChild className="w-full"><Link href={`${prefix}/portal/book/${doctor.id}`} aria-label={`View availability for ${doctor.name}`}>View availability <ChevronRight size={16} /></Link></Button>
            </footer>
          </article>)}
        </div>
      </section>}
    </>}
  </div>;
}
