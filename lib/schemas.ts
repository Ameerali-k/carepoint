import { z } from "zod";
import { validDay } from "./clinic";

export const phoneSchema = z.object({
  country: z.enum(["IN", "US", "CA", "GB", "AU", "AE", "SG"]),
  phone: z.string().trim().min(5, "Enter your phone number.").max(32),
});
export const verifySchema = phoneSchema.extend({
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code."),
});
export const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter the full name.").max(100),
  birthDate: z.string().refine(validDay, "Enter a valid date of birth."),
  relationship: z.enum(["SON", "DAUGHTER", "CHILD"]),
});
export const idSchema = z.string().min(1).max(100);
export const daySchema = z.string().refine(validDay, "Enter a valid date.");
export const bookingSchema = z.object({
  doctorId: idSchema,
  patientId: idSchema,
  startAt: z.iso.datetime(),
});
export const medicineSchema = z.object({
  name: z.string().trim().min(1, "Enter a medicine name.").max(120),
  strength: z.string().trim().min(1, "Enter a strength.").max(80),
  dose: z.string().trim().min(1, "Enter a dose.").max(80),
  frequency: z.string().trim().min(1, "Enter a frequency.").max(100),
  duration: z.string().trim().min(1, "Enter a duration.").max(80),
  instructions: z.string().trim().max(300),
});
export const prescriptionSchema = z.object({
  medicines: z.array(medicineSchema).max(20, "Add at most 20 medicines."),
  notes: z.string().trim().max(1000),
  version: z.number().int().nonnegative().nullable(),
  issue: z.boolean(),
}).refine((value) => !value.issue || value.medicines.length > 0, {
  path: ["medicines"],
  message: "Add at least one medicine before issuing.",
});

export type PhoneInput = z.infer<typeof phoneSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type Medicine = z.infer<typeof medicineSchema>;
export type PrescriptionInput = z.infer<typeof prescriptionSchema>;
