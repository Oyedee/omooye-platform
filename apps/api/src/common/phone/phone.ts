/**
 * AM-17, BR-020: phone numbers are stored in E.164. Nigerian local numbers are converted:
 * 0803 123 4567, 803 123 4567 and 234 803 123 4567 all become +2348031234567. Anything
 * else needs its country code (+1 909 529 9988). Returns null for numbers that can't be valid.
 */
export function normalisePhone(input: string): string | null {
  const trimmed = input.trim();
  const plus = trimmed.startsWith('+');
  let digits = trimmed.replace(/[\s().\-/]/g, '');
  if (plus) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;

  let e164: string;
  if (plus) {
    e164 = `+${digits}`;
  } else if (digits.startsWith('00')) {
    e164 = `+${digits.slice(2)}`;
  } else if (/^0[789][01]\d{8}$/.test(digits)) {
    e164 = `+234${digits.slice(1)}`; // Nigerian mobile, local form
  } else if (/^[789][01]\d{8}$/.test(digits)) {
    e164 = `+234${digits}`; // Nigerian mobile without the leading 0
  } else if (/^234[789][01]\d{8}$/.test(digits)) {
    e164 = `+${digits}`;
  } else {
    return null;
  }

  if (!/^\+[1-9]\d{7,14}$/.test(e164)) return null;
  // Nigerian numbers are exactly +234 and 10 digits.
  if (e164.startsWith('+234') && e164.length !== 14) return null;
  return e164;
}
