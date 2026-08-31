import { COUNTRIES, DEFAULT_COUNTRY, type Country } from './countries';

export { COUNTRIES, DEFAULT_COUNTRY, type Country };

export const COUNTRY_CODE = '92';
export const COUNTRY_PREFIX = '+92';

export function digitsOf(raw: string): string {
  return (raw || '').replace(/\D/g, '');
}

/**
 * Returns the exact required digit count for the number as currently typed.
 * E.g. for Pakistan:
 * - If user typed leading '0' (e.g. 03xx): requires 11 digits
 * - If user typed without leading '0' (e.g. 3xx): requires 10 digits
 */
export function getRequiredDigitsCount(raw: string, country: Country = DEFAULT_COUNTRY): number {
  const d = digitsOf(raw);
  if (d.startsWith('0')) {
    return country.fullLengthWithZero;
  }
  return country.fullLengthWithoutZero;
}

/**
 * Checks if the phone number has reached the complete required number of digits for that country.
 */
export function isCountryPhoneComplete(raw: string, country: Country = DEFAULT_COUNTRY): boolean {
  const d = digitsOf(raw);
  if (!d) return false;

  const required = getRequiredDigitsCount(raw, country);
  return d.length === required;
}

/**
 * Normalise a phone number for a specific country into E.164.
 * E.g. with Pakistan (PK): `0300-4567890`, `3004567890` → `+923004567890`
 * E.g. with Saudi (SA): `050 123 4567`, `501234567` → `+966501234567`
 */
export function toE164WithCountry(raw: string, country: Country = DEFAULT_COUNTRY): string | null {
  let d = digitsOf(raw);
  if (!d) return null;

  const dialDigits = digitsOf(country.dialCode);

  // If user included 00+dialCode or dialCode at start
  if (d.startsWith('00' + dialDigits)) {
    d = d.slice(2 + dialDigits.length);
  } else if (d.startsWith(dialDigits) && d.length > country.fullLengthWithoutZero) {
    d = d.slice(dialDigits.length);
  }

  // Strip leading zero if present
  if (d.startsWith('0')) {
    d = d.slice(1);
  }

  // Pakistan special case: a 9-digit number is missing its leading mobile-prefix '3'
  if (country.code === 'PK' && d.length === 9) {
    d = '3' + d;
  }

  // Significant number length must match fullLengthWithoutZero
  if (d.length !== country.fullLengthWithoutZero) {
    return null;
  }

  return country.dialCode + d;
}

export function isValidCountryPhone(raw: string, country: Country = DEFAULT_COUNTRY): boolean {
  return isCountryPhoneComplete(raw, country) && toE164WithCountry(raw, country) !== null;
}

/**
 * Normalise anything typed into E.164.
 * If raw starts with `+`, attempts to match against known country dial codes.
 * Otherwise defaults to Pakistan for backward compatibility.
 */
export function toE164(raw: string, fallbackCountry: Country = DEFAULT_COUNTRY): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();

  if (trimmed.startsWith('+')) {
    for (const c of COUNTRIES) {
      if (trimmed.startsWith(c.dialCode)) {
        const rest = trimmed.slice(c.dialCode.length);
        const res = toE164WithCountry(rest, c);
        if (res) return res;
      }
    }
    const d = digitsOf(trimmed);
    return d.length >= 7 && d.length <= 15 ? '+' + d : null;
  }

  return toE164WithCountry(raw, fallbackCountry);
}

export function isValidPhone(raw: string): boolean {
  return toE164(raw) !== null;
}

/** Format E.164 phone numbers nicely for display. */
export function formatLocal(e164: string | null | undefined): string {
  if (!e164) return '—';
  const trimmed = e164.trim();
  if (!trimmed) return '—';

  const d = digitsOf(trimmed);

  // Pakistan local formatting: `0300-4567890`
  if (trimmed.startsWith('+92') || (d.startsWith('92') && d.length === 12)) {
    const nsn = d.startsWith('92') ? d.slice(2) : d;
    if (nsn.length === 10) {
      return `0${nsn.slice(0, 3)}-${nsn.slice(3)}`;
    }
  }

  // Find country if starts with +
  if (trimmed.startsWith('+')) {
    const country = COUNTRIES.find((c) => trimmed.startsWith(c.dialCode));
    if (country) {
      const rest = trimmed.slice(country.dialCode.length);
      return `${country.dialCode} ${rest}`;
    }
    return trimmed;
  }

  if (d.length === 10) {
    return `0${d.slice(0, 3)}-${d.slice(3)}`;
  }

  return e164;
}

/** Parse an existing phone string into its matching country object and local digits. */
export function parsePhoneToCountryAndDigits(e164: string | null | undefined): { country: Country; digits: string } {
  if (!e164) return { country: DEFAULT_COUNTRY, digits: '' };
  const trimmed = e164.trim();
  if (trimmed.startsWith('+')) {
    for (const c of COUNTRIES) {
      if (trimmed.startsWith(c.dialCode)) {
        const rest = digitsOf(trimmed.slice(c.dialCode.length));
        if (c.code === 'PK' && rest.length === 10) {
          return { country: c, digits: '0' + rest };
        }
        return { country: c, digits: rest };
      }
    }
  }
  const d = digitsOf(trimmed);
  if (d.startsWith('92') && d.length === 12) {
    return { country: DEFAULT_COUNTRY, digits: '0' + d.slice(2) };
  }
  return { country: DEFAULT_COUNTRY, digits: d };
}

/** Two-letter initials for the avatar circles. */
export function initialsOf(name: string | null | undefined): string {
  const n = (name || '').trim();
  if (!n) return '?';
  return n
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
