import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { dayKey, defaultZone, shiftDay } from "../lib/clinic";
import type { Visit } from "../lib/types";
import { db, resetOtp } from "./fixtures";

const zone = process.env.CLINIC_TIME_ZONE || defaultZone;

async function signIn(page: Page, phone: string, clinician = false) {
  await resetOtp(phone);
  await page.goto(clinician ? "/?workspace=clinician" : "/");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send OTP" }).click();
  await page.getByLabel("Verification code").fill("123456");
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page).toHaveURL(clinician ? /\/clinician$/ : /\/portal\/departments$/);
}

test.afterAll(() => db.$disconnect());

test("parent books a Pediatrics visit for a child, clinician issues, parent downloads PDF", async ({ page, browser, baseURL }, testInfo) => {
  const mobile = testInfo.project.name === "mobile";
  const child = `Ari ${mobile ? "Mobile" : "Desktop"} ${randomUUID().slice(0, 5)}`;
  const medicine = mobile ? "Demo Mobile Medicine" : "Demo Desktop Medicine";
  await signIn(page, mobile ? "12025550112" : "12025550111");
  await expect(page.getByRole("button", { name: /Pediatrics/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "View availability for Dr. Emily Chen" }).click();
  await page.getByRole("button", { name: /^\d{1,2}:\d{2} [AP]M$/ }).first().click();
  await page.getByRole("button", { name: "Add child" }).click();
  const childForm = page.getByRole("dialog", { name: "Add child" });
  await childForm.getByLabel("Full name").fill(child);
  await childForm.getByLabel("Date of birth").fill("2018-06-15");
  await childForm.getByLabel("Relationship").selectOption("CHILD");
  await childForm.getByRole("button", { name: "Add child" }).click();
  await expect(page.getByRole("radio", { name: new RegExp(child) })).toBeChecked();
  await expect(page.getByText(`Booking for ${child}`)).toBeVisible();

  const bookedResponse = page.waitForResponse((response) => response.url().endsWith("/api/visits") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Confirm booking" }).click();
  const booked = await bookedResponse;
  expect(booked.status()).toBe(201);
  const visit = await booked.json() as Visit;
  await expect(page.getByRole("heading", { name: "Appointment confirmed" })).toBeVisible();
  await page.getByRole("link", { name: "View on calendar" }).click();
  if (mobile) {
    await expect(page.getByRole("group", { name: "Choose an agenda date" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Appointments agenda" }).getByRole("link", { name: new RegExp(child) })).toBeVisible();
  } else {
    const calendar = page.getByRole("region", { name: "Desktop appointment calendar" });
    await expect(calendar).toBeVisible();
    await expect(calendar.locator(".fc-event").filter({ hasText: child })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Upcoming visits" })).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("appointments.png"), fullPage: true });

  const clinicianContext = await browser.newContext({
    baseURL,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  try {
    const clinician = await clinicianContext.newPage();
    await signIn(clinician, "12025550102", true);
    await expect(clinician.getByRole("heading", { name: "Daily schedule" })).toBeVisible();
    await expect(clinician.getByText("Loading schedule…")).not.toBeVisible();
    const bookedDay = dayKey(visit.startAt, zone);
    let day = dayKey(Date.now(), zone);
    while (day < bookedDay) {
      await clinician.getByRole("button", { name: "Next day" }).click();
      day = shiftDay(day, 1, zone);
      await expect(clinician.getByLabel("Schedule date")).toHaveValue(day);
    }
    await clinician.getByRole("button", { name: new RegExp(child) }).click();
    await clinician.getByRole("button", { name: "Add medicine" }).click();
    await clinician.getByLabel("Medicine name").fill(medicine);
    await clinician.getByLabel("Strength").fill("Demo strength");
    await clinician.getByLabel("Dose", { exact: true }).fill("Demo dose");
    await clinician.getByLabel("Frequency").fill("Demo frequency");
    await clinician.getByLabel("Duration").fill("Demo duration");
    await clinician.getByLabel("Instructions").fill("Fictional demo data.");
    await clinician.getByRole("button", { name: "Save draft" }).click();
    await expect(clinician.getByText("Draft saved.")).toBeVisible();
    expect((await page.request.get("/api/prescriptions").then((response) => response.json()) as { visitId: string }[]).some((rx) => rx.visitId === visit.id)).toBe(false);
    await clinician.getByRole("button", { name: "Preview prescription" }).click();
    const preview = clinician.getByRole("dialog", { name: "Preview prescription" });
    await expect(preview.getByText(medicine, { exact: true }).filter({ visible: true })).toBeVisible();
    await preview.getByRole("button", { name: "Issue prescription" }).click();
    await expect(clinician.getByText("Prescription issued.")).toBeVisible();
  } finally {
    await clinicianContext.close();
  }

  await page.getByRole("navigation", { name: "Patient portal" }).getByRole("link", { name: "Prescriptions" }).click();
  await expect(page.getByRole("heading", { name: "Prescriptions", exact: true })).toBeVisible();
  await page.getByRole("complementary").getByRole("link", { name: new RegExp(child) }).click();
  await expect(page.getByRole("region", { name: "Prescription detail" }).getByText(medicine, { exact: true }).filter({ visible: true })).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download PDF" }).click();
  const pdf = await downloaded;
  expect(pdf.suggestedFilename()).toBe("carepoint-prescription.pdf");
  expect(await pdf.failure()).toBeNull();
  const response = await page.request.get(pdf.url());
  expect(response.headers()["content-type"]).toContain("application/pdf");
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
});
