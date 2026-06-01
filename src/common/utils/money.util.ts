/**
 * Pul arifmetikasi — `numeric(18,2)` so'm qiymatlari uchun.
 *
 * Float (`parseFloat` + `*` + `+`) yig'ilib aniqlik xatosini beradi (masalan
 * 0.1 + 0.2 !== 0.3). Buning oldini olish uchun barcha pul hisobi butun *tiyin*
 * (1 so'm = 100 tiyin) `bigint` sifatida bajariladi, natija oxirida "X.XX"
 * stringga (DB uchun) yoki number ga (javob uchun) formatlanadi.
 */

export type MoneyInput = string | number | null | undefined;

/** "123.45" | 123.45 → 12345n (tiyin). null/yaroqsiz → 0n. */
export function toTiyin(value: MoneyInput): bigint {
  if (value === null || value === undefined) return 0n;
  const s = typeof value === 'number' ? value.toFixed(2) : value.trim();
  if (s === '' || s === '-' || s === '.') return 0n;
  const neg = s.startsWith('-');
  const abs = neg ? s.slice(1) : s;
  const [int = '0', fracRaw = ''] = abs.split('.');
  const frac = (fracRaw + '00').slice(0, 2);
  const t = BigInt(int || '0') * 100n + BigInt(frac || '0');
  return neg ? -t : t;
}

/** 12345n → "123.45" (DB numeric(18,2) uchun). */
export function fromTiyin(t: bigint): string {
  const neg = t < 0n;
  const abs = neg ? -t : t;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${neg ? '-' : ''}${(abs / 100n).toString()}.${frac}`;
}

/** Tiyin → number so'm (faqat ko'rsatuv/javob uchun, DB uchun emas). */
export function tiyinToNumber(t: bigint): number {
  return Number(t) / 100;
}

/** Yaxlitlash bilan butun bo'lish (yarmi yuqoriga, ya'ni "round half up"). */
export function roundedDiv(numer: bigint, denom: bigint): bigint {
  if (denom < 0n) return roundedDiv(-numer, -denom);
  const half = denom / 2n;
  return numer >= 0n ? (numer + half) / denom : -((-numer + half) / denom);
}

/** base (tiyin) ning percent qismi, eng yaqin tiyinga yaxlitlangan. */
export function percentTiyin(baseTiyin: bigint, percent: number): bigint {
  // percent 4 kasrgacha (masalan 12.5%) qo'llab-quvvatlanadi.
  const pctScaled = BigInt(Math.round(percent * 1e4));
  return roundedDiv(baseTiyin * pctScaled, 1000000n); // /100 (percent) /10^4 (scale)
}

/** narx (tiyin) × miqdor (kasrli bo'lishi mumkin) → tiyin. */
export function mulQtyTiyin(priceTiyin: bigint, quantity: number): bigint {
  // miqdor 3 kasrgacha (masalan 1.250 kg) qo'llab-quvvatlanadi.
  const qtyScaled = BigInt(Math.round(quantity * 1e3));
  return roundedDiv(priceTiyin * qtyScaled, 1000n);
}

export function sumTiyin(values: bigint[]): bigint {
  return values.reduce((s, v) => s + v, 0n);
}

export function maxTiyin(a: bigint, b: bigint): bigint {
  return a > b ? a : b;
}

export function minTiyin(a: bigint, b: bigint): bigint {
  return a < b ? a : b;
}
