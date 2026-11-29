import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { htmlLang, t } from "@/lib/i18n";
import { AsciiPageTransition } from "@/components/AsciiPageTransition";
import { LazyGlobalMascotChatbot as GlobalMascotChatbot } from "@/components/lazy";

const pixelify = localFont({
  src: "./fonts/pixelify-sans-latin-wght-normal.woff2",
  weight: "400 700",
  variable: "--font-pixelify",
  display: "swap",
  fallback: ["Courier New", "ui-monospace", "monospace"],
  preload: false,
});
const fell = localFont({
  src: "./fonts/im-fell-english-latin-400-normal.woff2",
  weight: "400",
  style: "normal",
  variable: "--font-fell",
  display: "swap",
  fallback: ["Iowan Old Style", "Georgia", "serif"],
});
const sourceSerif = localFont({
  src: "./fonts/source-serif-4-latin-wght-normal.woff2",
  weight: "200 900",
  style: "normal",
  variable: "--font-source-serif",
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
  preload: false, // spec 0.15 row 8a: `/` preloads exactly one font file (LCP is the H1, set in IM Fell)
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: t("site.name"),
  description: t("site.description"),
  applicationName: t("site.name"),
  openGraph: {
    type: "website",
    siteName: t("site.name"),
    title: t("site.name"),
    description: t("site.description"),
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: t("site.name"),
    description: t("site.description"),
  },
  icons: {
    icon: "/logo-maskot/logo.png?v=2",
    shortcut: "/logo-maskot/logo.png?v=2",
    apple: "/logo-maskot/logo.png?v=2",
  },
};

// Zoom stays enabled (WCAG 1.4.4); scripts/lint-viewport.ts enforces it.
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang={htmlLang()}
      className={`${pixelify.variable} ${fell.variable} ${sourceSerif.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <a className="skip-link" href="#main">{t("nav.skipToMain")}</a>
        <AsciiPageTransition />
        <GlobalMascotChatbot />
        {children}
      </body>
    </html>
  );
}
