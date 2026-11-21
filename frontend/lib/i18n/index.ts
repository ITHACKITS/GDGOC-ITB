import { en, type Message, type MessageKey } from "./messages.en";

export type Locale = "en" | "pseudo";

const ACCENTS: Record<string, string> = {
  a: "á", e: "é", i: "í", o: "ö", u: "ü", y: "ý", c: "ç", n: "ñ", s: "š", z: "ž",
  A: "Å", E: "Ë", I: "Î", O: "Ø", U: "Û", Y: "Ý", C: "Ç", N: "Ñ", S: "Š", Z: "Ž",
};
const FILLER = "ëöûïáé";

/** Pseudo-locale: accent letters and grow by 35 % (rounded up). {placeholders} are left intact. */
export function pseudo(text: string): string {
  const parts = text.split(/(\{[a-zA-Z]+\})/);
  const accented = parts
    .map((p) => (p.startsWith("{") ? p : [...p].map((ch) => ACCENTS[ch] ?? ch).join("")))
    .join("");
  const target = Math.ceil(text.length * 1.35);
  let out = accented;
  let i = 0;
  // Filler goes in as short words so pseudo text wraps like real text instead of forming one long token.
  while ([...out].length < target) {
    out += (i % 4 === 0 ? " " : "") + FILLER[i % FILLER.length];
    i++;
  }
  return out;
}

export function activeLocale(): Locale {
  return process.env.NEXT_PUBLIC_LOCALE === "pseudo" ? "pseudo" : "en";
}

function pick(msg: Message, count: number | undefined, lang: string): string {
  if (typeof msg === "string") return msg;
  const form = new Intl.PluralRules(lang).select(count ?? 0);
  return form === "one" ? msg.one : msg.other;
}

export type MessageVars = { count?: number } & Record<string, string | number | undefined>;

export function t(key: MessageKey, vars: MessageVars = {}, locale: Locale = activeLocale()): string {
  const raw = pick(en[key] as Message, vars.count, "en");
  let text = locale === "pseudo" ? pseudo(raw) : raw;
  for (const [k, v] of Object.entries(vars)) {
    if (v === undefined) continue;
    const formatted =
      k === "count" && typeof v === "number" ? new Intl.NumberFormat("en").format(v) : String(v);
    text = text.replaceAll(`{${k}}`, formatted);
  }
  return text;
}

export function htmlLang(locale: Locale = activeLocale()): string {
  return locale === "pseudo" ? "en-XA" : "en";
}

export { en };
export type { MessageKey };
