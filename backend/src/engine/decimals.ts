/**
 * Exact arbitrary-precision decimal parsing & comparison (spec §0.13 item 3).
 * Never uses floating-point arithmetic and never rounds values.
 */

export interface ParsedDecimal {
  readonly raw: string;
  readonly normalized: string;
  readonly intPart: bigint;
  readonly fracDigits: string;
}

export type DecimalParseResult =
  | { readonly ok: true; readonly decimal: ParsedDecimal }
  | { readonly ok: false; readonly reason: string };

const UNSIGNED_DECIMAL_RE = /^\d+(?:[.,]\d+)?$/;

export function parseDecimal(raw: string): DecimalParseResult {
  if (typeof raw !== "string") {
    return { ok: false, reason: "Expected a string decimal" };
  }
  const trimmed = raw.trim();
  if (!trimmed || !UNSIGNED_DECIMAL_RE.test(trimmed)) {
    return { ok: false, reason: `Invalid decimal string: "${raw}"` };
  }
  const normalized = trimmed.replace(",", ".");
  const [intStr, fracStr = ""] = normalized.split(".");
  return {
    ok: true,
    decimal: {
      raw,
      normalized,
      intPart: BigInt(intStr),
      fracDigits: fracStr,
    },
  };
}

/**
 * Exact comparison of two non-negative decimal strings.
 * Pads fractional digits with trailing zeros and compares without rounding.
 * Returns -1 if a < b, 0 if a == b, 1 if a > b.
 */
export function compareParsedDecimals(a: ParsedDecimal, b: ParsedDecimal): -1 | 0 | 1 {
  if (a.intPart < b.intPart) return -1;
  if (a.intPart > b.intPart) return 1;
  const maxLen = Math.max(a.fracDigits.length, b.fracDigits.length);
  const fa = a.fracDigits.padEnd(maxLen, "0");
  const fb = b.fracDigits.padEnd(maxLen, "0");
  if (fa < fb) return -1;
  if (fa > fb) return 1;
  return 0;
}

export function compareDecimals(a: string, b: string): -1 | 0 | 1 | null {
  const pa = parseDecimal(a);
  const pb = parseDecimal(b);
  if (!pa.ok || !pb.ok) return null;
  return compareParsedDecimals(pa.decimal, pb.decimal);
}

const SCALE_MAX_VALUES: Record<string, string | null> = {
  "4.0": "4.0",
  "5.0": "5.0",
  "10": "10",
  "100": "100",
  other: null,
};

export function gpaScaleMax(scale: string): string | null {
  return scale in SCALE_MAX_VALUES ? SCALE_MAX_VALUES[scale] : null;
}
