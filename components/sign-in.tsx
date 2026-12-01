"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, ShieldCheck, Smartphone } from "lucide-react";
import Link from "next/link";
import { z } from "zod";
import { api, errorMessage, RequestError } from "@/lib/client";
import { demoCode, demoPhones } from "@/lib/demo";
import { type PhoneInput, phoneSchema, verifySchema } from "@/lib/schemas";
import { useDemoPrefix } from "@/lib/workspace";
import { Brand, Button, Problem } from "./ui";

const otpOnly = verifySchema.pick({ code: true });
const countries = [["US", "US +1"], ["IN", "IN +91"], ["CA", "CA +1"], ["GB", "UK +44"], ["AU", "AU +61"], ["AE", "UAE +971"], ["SG", "SG +65"]];

export function SignIn({ demo, clinician }: { demo: boolean; clinician: boolean }) {
  const prefix = useDemoPrefix();
  const demoNumber = clinician ? "+1 202 555 0102" : "+1 202 555 0101";
  const [challenge, setChallenge] = useState<(PhoneInput & { e164: string }) | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [cooldownWindow, setCooldownWindow] = useState<{ seconds: number }>();
  const [error, setError] = useState("");
  const [resending, setResending] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const phoneForm = useForm<PhoneInput>({ resolver: zodResolver(phoneSchema), defaultValues: { country: demo ? "US" : "IN", phone: "" } });
  const otpForm = useForm<z.infer<typeof otpOnly>>({ resolver: zodResolver(otpOnly), defaultValues: { code: "" } });
  const codeValue = useWatch({ control: otpForm.control, name: "code" });

  useEffect(() => {
    if (!cooldownWindow) return;
    const until = performance.now() + cooldownWindow.seconds * 1000;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((until - performance.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) window.clearInterval(timer);
    };
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [cooldownWindow]);

  function cooldown(seconds: number) {
    setRemaining(seconds);
    setCooldownWindow({ seconds });
  }

  async function send(input: PhoneInput) {
    setError("");
    setAnnouncement("");
    try {
      const response = await api<{ phone: string; resendAfter: number }>("auth/send", "POST", input);
      setChallenge({ ...input, e164: response.phone });
      otpForm.reset();
      cooldown(response.resendAfter);
      setAnnouncement(demo ? "The demo code is ready." : "Verification code sent.");
    } catch (error) {
      if (error instanceof RequestError && error.retryAfter) cooldown(error.retryAfter);
      setError(errorMessage(error));
    }
  }

  async function verify({ code }: { code: string }) {
    if (!challenge) return;
    setError("");
    try {
      const { role } = await api<{ role: string }>("auth/verify", "POST", { ...challenge, code });
      window.location.replace(window.location.origin + prefix + (role === "CLINICIAN" ? "/clinician" : "/portal/departments"));
    } catch (error) {
      setError(errorMessage(error));
    }
  }

  return <div className="auth-shell">
    <header className="auth-header"><Brand href={prefix || "/"} />
      <Button asChild variant="outline"><Link href={clinician ? (prefix || "/") : `${prefix || "/"}?workspace=clinician`}>{clinician ? "Patient portal" : "Clinician workspace"}</Link></Button>
    </header>
    <main id="main" className={`auth-main ${challenge ? "auth-otp" : ""}`}>
      {!challenge && <section className="auth-intro">
        <h1>{clinician ? "CarePoint clinician workspace" : "One phone number for your whole family’s care."}</h1>
        <p className="muted">{clinician ? "Review your daily schedule and issue prescriptions for your patients." : "Book specialist visits, check live availability, and access prescriptions for yourself and your children in one place."}</p>
        {!clinician && <ul className="intro-checks">
          <li><CheckCircle2 />{demo ? "Fictional phone and verification code" : "Instant SMS verification"}</li>
          <li><CheckCircle2 />One profile for you and your children</li>
        </ul>}
      </section>}
      <section className="card auth-card">
        {challenge ? <>
          <Button className="self-start" variant="ghost" onClick={() => { setChallenge(null); setError(""); setAnnouncement(""); }}>
            <ArrowLeft size={17} /> Change phone number
          </Button>
          <div className="icon-tile tone-blue"><Smartphone size={23} /></div>
          <div><h1>Verify your number</h1><p className="muted mt-1">{demo ? `Enter the demo code for ${challenge.e164}.` : `Enter the 6-digit code sent to ${challenge.e164}.`}</p></div>
          <form onSubmit={otpForm.handleSubmit(verify)} className="form-stack">
            <label htmlFor="otp">Verification code</label>
            <div className="otp-box">
              <div className="otp-digits" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <span key={index}>{codeValue[index] || "·"}</span>)}</div>
              <input autoFocus id="otp" className="otp-input" inputMode="numeric" maxLength={6} autoComplete="one-time-code" aria-invalid={!!otpForm.formState.errors.code}
                {...otpForm.register("code", { onChange: (event) => otpForm.setValue("code", event.target.value.replace(/\D/g, "").slice(0, 6)) })} />
            </div>
            {otpForm.formState.errors.code && <Problem message={otpForm.formState.errors.code.message!} />}
            {error && <Problem message={error} />}
            <Button type="submit" disabled={otpForm.formState.isSubmitting || resending}>{otpForm.formState.isSubmitting ? "Verifying…" : "Verify code"}</Button>
          </form>
          <Button variant="ghost" disabled={remaining > 0 || resending || otpForm.formState.isSubmitting} onClick={async () => {
            setResending(true);
            await send(challenge);
            setResending(false);
          }}>{remaining > 0 ? `Resend code in ${remaining}s` : resending ? "Sending…" : "Resend code"}</Button>
          <span className="sr-only" role="status">{announcement}</span>
          {demo && <p className="notice">Demo code <strong>{demoCode}</strong></p>}
        </> : <>
          <div><h2 className="auth-title"><span className="hidden lg:inline">Sign in</span><span className="lg:hidden">Sign in with your phone</span></h2>
            <p className="muted mt-1">{demo ? "Use the fictional phone number and code below." : "Enter your mobile number to receive a 6-digit verification code."}</p></div>
          <form onSubmit={phoneForm.handleSubmit(send)} className="form-stack">
            <label htmlFor="phone">Mobile number</label>
            <div className="phone-row">
              <label className="sr-only" htmlFor="country">Country code</label>
              <select id="country" {...phoneForm.register("country")}>{countries.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
              <input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="Enter phone number" aria-invalid={!!phoneForm.formState.errors.phone} {...phoneForm.register("phone")} />
            </div>
            {phoneForm.formState.errors.phone && <Problem message={phoneForm.formState.errors.phone.message!} />}
            {error && <Problem message={error} />}
            <Button type="submit" disabled={phoneForm.formState.isSubmitting}>{phoneForm.formState.isSubmitting ? "Sending…" : "Send OTP"}</Button>
          </form>
          {demo ? <div className="notice">
            <p><strong>{prefix ? "Hosted demo" : "Local demo"}</strong> · {demoNumber} · Code <strong>{demoCode}</strong></p>
            {prefix && <p className="muted mt-1">Use fictional details. Demo changes are saved in this browser.</p>}
            <Button variant="ghost" className="demo-fill" onClick={() => {
              phoneForm.setValue("country", "US");
              phoneForm.setValue("phone", demoPhones[clinician ? "CLINICIAN" : "PATIENT"]);
              phoneForm.setFocus("phone");
            }}>Use demo number</Button>
            {prefix && <Link className="ml-2 text-cobalt underline" href={clinician ? "/?workspace=clinician" : "/"}>SMS sign-in</Link>}
          </div> : <div className="notice">
            <p className="icon-line"><ShieldCheck size={18} /> Protected by one-time SMS passcodes.</p>
            <p className="mt-2">Demo mobile <strong>{demoNumber}</strong> · OTP <strong>{demoCode}</strong></p>
            <Button variant="ghost" className="demo-fill" asChild><Link href={clinician ? "/demo?workspace=clinician" : "/demo"}>Try the demo</Link></Button>
          </div>}
        </>}
      </section>
    </main>
    <footer className="auth-footer">CarePoint Health Systems</footer>
  </div>;
}
