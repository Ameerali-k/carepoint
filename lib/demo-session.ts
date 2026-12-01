"use client";

import { useSyncExternalStore } from "react";
import type { DemoRole } from "./demo";

const key = "carepoint-demo-role";
const changed = "carepoint-demo-role-change";

export function demoRole() {
  const role = sessionStorage.getItem(key);
  return role === "PATIENT" || role === "CLINICIAN" ? role : null;
}

export function setDemoRole(role: DemoRole | null) {
  if (role) sessionStorage.setItem(key, role);
  else sessionStorage.removeItem(key);
  window.dispatchEvent(new Event(changed));
}

function subscribe(callback: () => void) {
  window.addEventListener(changed, callback);
  return () => window.removeEventListener(changed, callback);
}

export function useDemoRole() {
  return useSyncExternalStore(subscribe, demoRole, () => undefined);
}
