"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, UserRound } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { api, errorMessage, useResource } from "@/lib/client";
import { type ProfileInput, profileSchema } from "@/lib/schemas";
import type { Profile } from "@/lib/types";
import { Avatar, Button, Empty, Heading, Loading, Problem } from "./ui";

export const relationships = { SELF: "Self", SON: "Son", DAUGHTER: "Daughter", CHILD: "Child" };
const childRelationships = ["SON", "DAUGHTER", "CHILD"] as const;

export function ProfileForm({ profile, today, onSaved, onCancel }: {
  profile?: Profile; today: string; onSaved: (profile?: Profile) => void; onCancel?: () => void;
}) {
  const [error, setError] = useState("");
  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: profile?.name || "",
      birthDate: profile?.birthDate?.slice(0, 10) || "",
      relationship: profile && profile.relationship !== "SELF" ? profile.relationship : "CHILD",
    },
  });
  async function save(values: ProfileInput) {
    setError("");
    try {
      const result = await api<Profile>(profile ? `profiles/${profile.id}` : "profiles", profile ? "PUT" : "POST", values);
      form.reset();
      onSaved(profile ? undefined : result);
    } catch (error) {
      setError(errorMessage(error));
    }
  }
  const fields = form.formState.errors;
  return <form onSubmit={form.handleSubmit(save)} className="form-stack">
    <label className="field"><span>Full name</span>
      <input autoComplete="off" maxLength={100} aria-invalid={!!fields.name} placeholder="Child’s full name" {...form.register("name")} />
      {fields.name && <span className="field-error" role="alert">{fields.name.message}</span>}
    </label>
    <label className="field"><span>Date of birth</span>
      <input type="date" max={today} aria-invalid={!!fields.birthDate} {...form.register("birthDate")} />
      {fields.birthDate && <span className="field-error" role="alert">{fields.birthDate.message}</span>}
    </label>
    <label className="field"><span>Relationship</span><select {...form.register("relationship")}>{childRelationships.map((key) => <option key={key} value={key}>{relationships[key]}</option>)}</select></label>
    {error && <Problem message={error} />}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Saving…" : profile ? "Save changes" : "Add child"}</Button>
      {onCancel && <Button variant="outline" onClick={onCancel}>Cancel</Button>}
    </div>
  </form>;
}

export function Family({ today }: { today: string }) {
  const resource = useResource<Profile[]>("profiles");
  const [edit, setEdit] = useState<Profile>();
  const [archive, setArchive] = useState<Profile>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  return <div className="stack">
    <Heading title="Family profiles" description="Manage the patients linked to your verified phone number." />
    {message && <p role="status" className="notice">{message}</p>}
    {resource.error && <Problem message={resource.error} retry={resource.reload} />}
    <div className="split family-layout">
      <section aria-label="Your profiles" className="family-grid">
        {resource.loading && <Loading label="Loading family profiles…" />}
        {resource.data?.map((profile) => <article className="card stack-sm" key={profile.id}>
          <div className="person"><Avatar name={profile.name} tone={profile.relationship === "SELF" ? "blue" : "lavender"} />
            <div><h2 className="text-base">{profile.name}</h2><p className="muted">{relationships[profile.relationship]}{profile.birthDate && ` · ${profile.birthDate.slice(0, 10)}`}</p></div>
          </div>
          {profile.relationship === "SELF" ? <p className="icon-line muted text-xs"><UserRound size={15} />Primary account holder</p> : <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => { setEdit(profile); setMessage(""); document.getElementById("profile-editor")?.scrollIntoView({ block: "nearest" }); }}><Pencil size={15} /> Edit profile</Button>
            <Button variant="ghost" onClick={() => { setArchive(profile); setError(""); }}>Archive</Button>
          </div>}
        </article>)}
        {resource.data?.length === 0 && <Empty>No profiles yet.</Empty>}
      </section>
      <aside className="card stack-sm p-5" id="profile-editor">
        <div><h2 className="icon-line">{!edit && <Plus size={19} />} {edit ? "Edit child" : "Add child"}</h2>
          <p className="muted mt-1">Each child has their own appointment and prescription history.</p></div>
        <ProfileForm key={edit?.id || "new"} today={today} profile={edit} onCancel={edit ? () => setEdit(undefined) : undefined}
          onSaved={(profile) => { setMessage(profile ? `${profile.name} was added.` : "Profile updated."); setEdit(undefined); resource.reload(); }} />
      </aside>
    </div>
    <Dialog.Root open={!!archive} onOpenChange={(open) => { if (!open && !pending) setArchive(undefined); }}>
      {archive && <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content stack-sm">
        <Dialog.Title asChild><h2>Archive {archive.name}?</h2></Dialog.Title>
        <Dialog.Description className="muted">Their previous appointments and prescriptions will remain available in your history.</Dialog.Description>
        {error && <Problem message={error} />}
        <div className="flex gap-2">
          <Dialog.Close asChild><Button variant="outline" disabled={pending}>Keep profile</Button></Dialog.Close>
          <Button variant="danger" disabled={pending} onClick={async () => {
            setPending(true);
            setError("");
            try {
              await api(`profiles/${archive.id}`, "DELETE");
              if (edit?.id === archive.id) setEdit(undefined);
              setMessage(`${archive.name} was archived.`);
              setArchive(undefined);
              resource.reload();
            } catch (error) { setError(errorMessage(error)); }
            finally { setPending(false); }
          }}>{pending ? "Archiving…" : "Archive profile"}</Button>
        </div>
      </Dialog.Content></Dialog.Portal>}
    </Dialog.Root>
  </div>;
}
