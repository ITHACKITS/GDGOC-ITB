/**
 * Fit summary calibration (W6c). The band is computed from rule counts only, never from model prose.
 * It never says "strong fit": the strongest wording is "Looks promising", and only when nothing is
 * not met and at least one rule is met and met >= unknown.
 */

export type FitBand =
  | "blocked"
  | "blocked_unverified"
  | "all_met"
  | "promising"
  | "too_early";

export interface FitCounts {
  readonly met: number;
  readonly notMet: number;
  readonly unknown: number;
  /** Rules that are human-verified against the official page. 0 means every rule is unverified. */
  readonly verified: number;
}

export interface FitSummary {
  readonly band: FitBand;
  /** True when no rule has been verified against an official page. */
  readonly unverified: boolean;
}

export function computeFitBand(counts: FitCounts): FitSummary {
  const { met, notMet, unknown, verified } = counts;
  const unverified = verified <= 0;
  if (notMet >= 1) {
    return { band: unverified ? "blocked_unverified" : "blocked", unverified };
  }
  if (met >= 1 && unknown === 0) return { band: "all_met", unverified };
  if (met >= 1 && met >= unknown) return { band: "promising", unverified };
  return { band: "too_early", unverified };
}

export interface FitNoteInput extends FitCounts {
  readonly destName: string;
  /** Label of the first input the applicant still has to give, when known. */
  readonly nextInput?: string;
  readonly lang: "en" | "id";
}

export function buildFitNote(input: FitNoteInput): string {
  const { met, notMet, unknown, destName, nextInput, lang } = input;
  const summary = computeFitBand(input);
  const next = nextInput ? nextInput.toLowerCase() : null;
  const s = (n: number, one: string, many: string) => (n === 1 ? one : many);

  let text: string;
  if (lang === "id") {
    const confirm = next ? ` Isi dulu: ${next}.` : "";
    switch (summary.band) {
      case "blocked":
        text = `Terhalang di ${notMet} syarat untuk ${destName} (${met} terpenuhi, ${unknown} belum diketahui).`;
        break;
      case "blocked_unverified":
        text = `${notMet} syarat belum terpenuhi untuk ${destName} menurut data kami (${met} terpenuhi, ${unknown} belum diketahui), tetapi aturan ini belum diverifikasi ke halaman resmi.`;
        break;
      case "all_met":
        text = `Semua ${met} pemeriksaan terenkode terpenuhi untuk ${destName}. Konfirmasi di halaman resmi.`;
        break;
      case "promising":
        text = `Tampak menjanjikan untuk ${destName}: ${met} terpenuhi, ${unknown} masih butuh info darimu.${confirm}`;
        break;
      default:
        text = `Terlalu dini untuk menilai ${destName}: ${unknown} pemeriksaan butuh info, ${met} terpenuhi.${confirm}`;
    }
    if (summary.unverified && summary.band !== "blocked_unverified") {
      text += " Aturan belum diverifikasi ke halaman resmi.";
    }
    return text;
  }

  const confirm = next ? ` Next, give: ${next}.` : "";
  switch (summary.band) {
    case "blocked":
      text = `Blocked on ${notMet} ${s(notMet, "rule", "rules")} for ${destName} (${met} met, ${unknown} unknown).`;
      break;
    case "blocked_unverified":
      text = `${notMet} ${s(notMet, "rule is", "rules are")} not met for ${destName} on our data (${met} met, ${unknown} unknown), but these rules are not yet verified against the official page.`;
      break;
    case "all_met":
      text = `All ${met} encoded checks met for ${destName}. Confirm on the official page.`;
      break;
    case "promising":
      text = `Looks promising for ${destName}: ${met} met, ${unknown} still need your info.${confirm}`;
      break;
    default:
      text = `Too early to tell for ${destName}: ${unknown} ${s(unknown, "check needs", "checks need")} info, ${met} met.${confirm}`;
  }
  if (summary.unverified && summary.band !== "blocked_unverified") {
    text += " Rules not yet verified against official pages.";
  }
  return text;
}

/**
 * True when free text claims a stronger fit than the counts support (used to reject live model notes).
 */
export function overstatesFit(text: string, counts: FitCounts): boolean {
  const claimsStrong =
    /\b(?:strong|great|excellent|perfect|good|solid)\s+(?:fit|match|candidate)\b|\bcocok\s+(?:sekali|banget)\b|\bsangat\s+(?:cocok|sesuai)\b|\bsesuai\s+jalur\b|\bwell[- ]suited\b/i.test(
      text,
    );
  if (!claimsStrong) return false;
  const { band } = computeFitBand(counts);
  const supported = (band === "all_met" || band === "promising") && counts.met >= 3 && counts.verified > 0;
  return !supported;
}
