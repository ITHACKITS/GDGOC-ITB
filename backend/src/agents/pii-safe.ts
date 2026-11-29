/**
 * Linear-time helpers for PII scrubbing. The previous email regex (`[A-Za-z0-9._%+-]+@...`) is
 * quadratic on a long run of local-part characters without an "@" (100k "x" took seconds), so emails
 * are found by locating each "@" and scanning a bounded window around it instead.
 */

const LOCAL_MAX = 64;
const DOMAIN_MAX = 255;

function isLocalChar(c: number): boolean {
  return (
    (c >= 48 && c <= 57) || // 0-9
    (c >= 65 && c <= 90) || // A-Z
    (c >= 97 && c <= 122) || // a-z
    c === 46 || // .
    c === 95 || // _
    c === 37 || // %
    c === 43 || // +
    c === 45 // -
  );
}

function isDomainChar(c: number): boolean {
  return (
    (c >= 48 && c <= 57) ||
    (c >= 65 && c <= 90) ||
    (c >= 97 && c <= 122) ||
    c === 46 ||
    c === 45
  );
}

function isLetter(c: number): boolean {
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
}

/** Length of the longest `[A-Za-z0-9.-]+\.[A-Za-z]{2,}` prefix of `domain`, or 0. */
function domainMatchLength(domain: string): number {
  // The match ends where a run of letters ends; walk back over dots to find the last valid TLD.
  let best = 0;
  let i = 0;
  while (i < domain.length) {
    if (domain.charCodeAt(i) === 46 && i > 0) {
      let j = i + 1;
      while (j < domain.length && isLetter(domain.charCodeAt(j))) j++;
      if (j - (i + 1) >= 2) best = j;
    }
    i++;
  }
  return best;
}

/** Replaces e-mail addresses with `replacement`; returns the new text and how many were replaced. */
export function replaceEmails(text: string, replacement: string): { text: string; count: number } {
  if (!text.includes("@")) return { text, count: 0 };
  let out = "";
  let last = 0;
  let count = 0;
  let at = text.indexOf("@");
  while (at !== -1) {
    let start = at;
    while (start > last && at - start < LOCAL_MAX && isLocalChar(text.charCodeAt(start - 1))) start--;
    let end = at + 1;
    while (end < text.length && end - at - 1 < DOMAIN_MAX && isDomainChar(text.charCodeAt(end))) end++;
    const len = start < at ? domainMatchLength(text.slice(at + 1, end)) : 0;
    if (len > 0) {
      out += text.slice(last, start) + replacement;
      last = at + 1 + len;
      count++;
      at = text.indexOf("@", last);
    } else {
      at = text.indexOf("@", at + 1);
    }
  }
  return { text: out + text.slice(last), count };
}
