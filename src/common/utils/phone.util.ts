import { BadRequestException } from '@nestjs/common';
import { parsePhoneNumberFromString, CountryCode } from 'libphonenumber-js';

const DEFAULT_COUNTRY: CountryCode = 'UZ';

/**
 * Telefon raqamini E.164 ga normalize qiladi.
 * `null`/`undefined` keladigan bo'lsa — undefined qaytaradi.
 * Notog'ri format bo'lsa — null.
 */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  const cleaned = input.trim();
  if (cleaned.length === 0) return null;
  const parsed = parsePhoneNumberFromString(cleaned, DEFAULT_COUNTRY);
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number;
}

/**
 * Telefon raqami valid bo'lishini majburlaydi — bo'lmasa BadRequest.
 */
export function ensureValidPhone(input: string): string {
  const normalized = normalizePhone(input);
  if (!normalized) {
    throw new BadRequestException({
      code: 'INVALID_PHONE',
      message: "Telefon raqami noto'g'ri formatda",
    });
  }
  return normalized;
}

/**
 * Telefon raqamini partial-mask qilib qaytaradi (loglar uchun).
 * +998901234567 → +998***4567
 */
export function maskPhone(phone: string | null): string {
  if (!phone) return '';
  if (phone.length <= 6) return phone;
  const tail = phone.slice(-4);
  return `${phone.slice(0, phone.length - 7)}***${tail}`;
}
