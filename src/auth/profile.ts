import { contactPhone, validContactPhone } from "./contact-phone";
import { z } from "zod";

const name = z
  .string()
  .trim()
  .min(1, "Enter your name.")
  .max(80, "Use 80 characters or fewer.")
  .refine(
    (value) => !/[\p{C}]/u.test(value),
    "Enter a name without control characters.",
  );
export const profileInputSchema = z
  .object({
    first_name: name,
    last_name: name,
    phone: z
      .string()
      .trim()
      .nullable()
      .transform((value) => (value ? contactPhone(value) : null))
      .refine(
        (value) => value === null || validContactPhone(value),
        "Include the country code for numbers outside Kenya, or leave it blank.",
      ),
  })
  .strict();
