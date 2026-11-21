import { t } from "@/lib/i18n";

/** Hidden sprite sheet (width and height 0, class not inline style, for the strict CSP). Step 0 smoke test: one symbol. */
export function SpriteSheet() {
  return (
    <svg className="sprite" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <symbol id="sym-stamp-outline" viewBox="0 0 32 40">
          <rect x="2" y="2" width="28" height="36" fill="var(--gum)" stroke="var(--ink)" strokeWidth="2" />
          <rect x="7" y="7" width="18" height="26" fill="none" stroke="var(--ink-soft)" strokeWidth="1" />
        </symbol>
      </defs>
    </svg>
  );
}

export function SpriteUse({ id, size = 64, decorative = false }: { id: string; size?: number; decorative?: boolean }) {
  const a11y = decorative
    ? ({ "aria-hidden": true, focusable: false } as const)
    : ({ role: "img", "aria-label": t("sprite.smoke.label") } as const);
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 32 40" {...a11y} className="sprite-use" data-testid="sprite-use">
      <use href={`#${id}`} />
    </svg>
  );
}
