import type { Metadata } from "next";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/red-hat-text";
import "@fontsource-variable/spline-sans-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "CarePoint",
  description: "Appointments and prescriptions for the whole family.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>
    <a className="skip-link" href="#main">Skip to content</a>
    {children}
  </body></html>;
}
