/**
 * Sodda slug generatsiya: bo'sh joylarni '-' bilan, kiril/o'zbek harflarini lotin transliteratsiyaga.
 * Foydalanish: kategoriya, brend, atribut nomidan slug yaratish.
 */
const TRANSLIT: Record<string, string> = {
  ё: 'yo',
  й: 'y',
  ц: 'ts',
  у: 'u',
  к: 'k',
  е: 'e',
  н: 'n',
  г: 'g',
  ш: 'sh',
  щ: 'shch',
  з: 'z',
  х: 'h',
  ъ: '',
  ф: 'f',
  ы: 'i',
  в: 'v',
  а: 'a',
  п: 'p',
  р: 'r',
  о: 'o',
  л: 'l',
  д: 'd',
  ж: 'j',
  э: 'e',
  я: 'ya',
  ч: 'ch',
  с: 's',
  м: 'm',
  и: 'i',
  т: 't',
  ь: '',
  б: 'b',
  ю: 'yu',
  ў: 'o',
  қ: 'q',
  ғ: 'g',
  ҳ: 'h',
};

export function slugify(input: string): string {
  const lower = input.trim().toLowerCase();
  let out = '';
  for (const ch of lower) {
    if (TRANSLIT[ch] !== undefined) {
      out += TRANSLIT[ch];
    } else if (/[a-z0-9]/.test(ch)) {
      out += ch;
    } else if (/\s|-|_/.test(ch)) {
      out += '-';
    }
    // boshqa belgilar tashlab yuboriladi
  }
  return out.replace(/-+/g, '-').replace(/^-|-$/g, '').substring(0, 140);
}

export function ensureUniqueSlug(
  base: string,
  exists: (slug: string) => Promise<boolean>,
): Promise<string> {
  return (async (): Promise<string> => {
    let candidate = base || 'item';
    let suffix = 1;
    while (await exists(candidate)) {
      suffix += 1;
      candidate = `${base}-${suffix}`;
      if (suffix > 100) {
        candidate = `${base}-${Date.now()}`;
        break;
      }
    }
    return candidate;
  })();
}
