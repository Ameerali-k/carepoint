"use client";

import { Problem } from "@/components/ui";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main id="main" className="frame"><Problem message="CarePoint couldn’t load this page." retry={reset} /></main>;
}
