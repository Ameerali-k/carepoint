import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { dayKey, defaultZone, shiftDay } from "../lib/clinic";

async function signIn(page: Page, clinician = false) {
  await page.goto(clinician ? "/demo?workspace=clinician" : "/demo");
  await expect(page.getByText("Hosted demo", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Use demo number" }).click();
  await expect(page.getByLabel("Mobile number")).toHaveValue(clinician ? "2025550102" : "2025550101");
  await page.getByRole("button", { name: "Send OTP" }).click();
  await expect(page.getByText("123456", { exact: true })).toBeVisible();
  await page.getByLabel("Verification code").fill("000000");
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "incorrect" })).toBeVisible();
  await page.getByLabel("Verification code").fill("123456");
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page).toHaveURL(clinician ? /\/demo\/clinician$/ : /\/demo\/portal\/departments$/);
}

test("hosted OTP allows child booking, clinician prescribing, and a demo PDF without the clinic API", async ({ page, context }) => {
  const sent: string[] = [];
  const watch = (tab: Page) => tab.on("request", (item) => {
    if (new URL(item.url()).pathname.startsWith("/api/")) sent.push(item.url());
  });
  watch(page);
  await signIn(page);
  await page.getByRole("link", { name: "View availability for Dr. Emily Chen" }).click();
  const tomorrow = shiftDay(dayKey(Date.now(), defaultZone), 1, defaultZone);
  const nextDate = new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" }).format(new Date(tomorrow));
  await page.getByRole("button", { name: nextDate }).click();
  await page.getByRole("button", { name: "9:00 AM", exact: true }).click();
  await page.getByRole("radio", { name: /Leo Patel/ }).check();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByRole("heading", { name: "Appointment confirmed" })).toBeVisible();
  await page.getByRole("link", { name: "View on calendar" }).click();
  await expect(page.getByRole("heading", { name: "Appointments", exact: true })).toBeVisible();
  await expect(page.getByText(/Leo Patel · Pediatrics/).filter({ visible: true })).toBeVisible();

  const clinician = await context.newPage();
  watch(clinician);
  await signIn(clinician, true);
  await expect(clinician.getByRole("heading", { name: "Daily schedule" })).toBeVisible();
  await expect(clinician.getByText("Loading schedule…")).not.toBeVisible();
  await clinician.getByRole("button", { name: "Next day" }).click();
  await clinician.getByRole("button", { name: /Leo Patel/ }).click();
  await clinician.getByRole("button", { name: "Add medicine" }).click();
  await clinician.getByLabel("Medicine name").fill("Browser Demo Medicine");
  await clinician.getByLabel("Strength").fill("Demo strength");
  await clinician.getByLabel("Dose", { exact: true }).fill("Demo dose");
  await clinician.getByLabel("Frequency").fill("Demo frequency");
  await clinician.getByLabel("Duration").fill("Demo duration");
  await clinician.getByRole("button", { name: "Preview prescription" }).click();
  await clinician.getByRole("button", { name: "Issue prescription" }).click();
  await expect(clinician.getByText("Prescription issued.")).toBeVisible();

  await page.getByRole("link", { name: "Prescriptions" }).click();
  await expect(page.getByRole("heading", { name: "Prescriptions", exact: true })).toBeVisible();
  await page.getByRole("complementary").getByRole("link", { name: /Leo Patel/ }).first().click();
  await expect(page.getByText("Browser Demo Medicine", { exact: true }).filter({ visible: true })).toBeVisible();
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const download = await waiting;
  const path = await download.path();
  expect((await readFile(path)).subarray(0, 5).toString()).toBe("%PDF-");
  expect(sent).toEqual([]);
  expect((await page.request.get("/api/profiles")).status()).toBe(401);
});
