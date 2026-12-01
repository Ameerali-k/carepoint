export const demoCode = "123456";
export const demoPhones = { PATIENT: "2025550101", CLINICIAN: "2025550102" } as const;
export type DemoRole = keyof typeof demoPhones;

export function demoPath(pathname: string) {
  return pathname === "/demo" || pathname.startsWith("/demo/");
}
