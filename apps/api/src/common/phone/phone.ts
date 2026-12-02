import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

/**
 * AM-17, BR-020: phone numbers are stored in E.164, using libphonenumber-js (PRD §19).
 * Numbers without a country code are read as Nigerian, so 0803 123 4567, 803 123 4567 and
 * 234 803 123 4567 all become +2348031234567. Others need their code (+1 909 529 9988).
 * Returns null unless the result is a valid number for its country.
 */
export function normalisePhone(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  // International forms written without "+": 00 234…, or 234… for Nigeria.
  const digits = trimmed.replace(/[\s().\-/]/g, '');
  if (/^00\d+$/.test(digits)) candidate = `+${digits.slice(2)}`;
  else if (/^234\d{10}$/.test(digits)) candidate = `+${digits}`;

  const phone = parsePhoneNumberFromString(candidate, 'NG');
  if (!phone?.isValid()) return null;
  return phone.number;
}
