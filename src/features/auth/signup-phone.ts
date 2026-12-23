import {
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/min";
import { contactPhone, validContactPhone } from "@/auth/contact-phone";
import names from "./country-names.json";

// Keep English names available offline on Hermes builds without Intl.DisplayNames.
export const countries = (Object.keys(names) as CountryCode[])
  .map((id) => ({
    id,
    name: names[id],
    prefix: "+" + getCountryCallingCode(id),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

export function findCountries(query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return countries;
  return countries.filter(
    ({ name, id, prefix }) =>
      name.toLowerCase().includes(term) ||
      id.toLowerCase() === term ||
      prefix.slice(1).startsWith(term.replace(/^\+/, "")),
  );
}

// Paste and autofill may supply the entire international number in one event.
export function splitSignupPhone(raw: string, selected: CountryCode) {
  const number = contactPhone(raw);
  if (/^\+\d+$/.test(number)) {
    const parsed = parsePhoneNumberFromString(number);
    if (parsed?.isPossible()) {
      const prefix = "+" + parsed.countryCallingCode;
      const country =
        parsed.country ??
        (getCountryCallingCode(selected) === parsed.countryCallingCode
          ? selected
          : (parsed.getPossibleCountries()[0] ??
            countries.find((item) => item.prefix === prefix)?.id));
      if (country) return { country, phone: String(parsed.nationalNumber) };
    }
  }
  return { country: selected, phone: raw };
}

export function signupPhone(value: string, country: CountryCode) {
  const digits = contactPhone(value);
  if (!/^\d+$/.test(digits)) return "";
  const phone = parsePhoneNumberFromString(digits, country);
  if (
    !phone?.isPossible() ||
    phone.countryCallingCode !== getCountryCallingCode(country)
  )
    return "";
  return validContactPhone(phone.number) ? String(phone.number) : "";
}
