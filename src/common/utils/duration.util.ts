/**
 * "15m", "30d", "12h" kabi qatorlarni millisekundga aylantirish.
 * Faqat lokal foydalanish uchun yengil parser.
 */
export function parseDuration(input: string): number {
  const match = /^(\d+)\s*(ms|s|m|h|d|w)$/i.exec(input.trim());
  if (!match) {
    throw new Error(`Invalid duration: ${input}`);
  }
  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  switch (unit) {
    case 'ms':
      return value;
    case 's':
      return value * 1000;
    case 'm':
      return value * 60 * 1000;
    case 'h':
      return value * 60 * 60 * 1000;
    case 'd':
      return value * 24 * 60 * 60 * 1000;
    case 'w':
      return value * 7 * 24 * 60 * 60 * 1000;
    default:
      throw new Error(`Unknown duration unit: ${unit}`);
  }
}

export function addMillis(date: Date, ms: number): Date {
  return new Date(date.getTime() + ms);
}
