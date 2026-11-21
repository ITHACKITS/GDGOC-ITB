import { t } from "@/lib/i18n";

export {
  StampArtwork,
  clampMotif,
  clampPalette,
  deriveStampVisual,
  fnv1a32,
  type DerivedStampVisual,
  type StampArtworkProps,
} from "./StampArtwork";

/**
 * Step 0 smoke-test component preserved for backwards compatibility with `/` stub.
 * Step 1 real procedural stamp generator lives in components/StampArtwork.tsx.
 */
export function StampGeneratorStub() {
  return <p data-testid="stamp-generator-stub">{t("stamp.smoke.caption")}</p>;
}
