"use client";

import { usePathname } from "next/navigation";
import { demoPath } from "./demo";

export function useDemoPrefix() {
  return demoPath(usePathname()) ? "/demo" : "";
}
