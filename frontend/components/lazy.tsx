"use client";

/**
 * Code-split wrappers for the heavy canvas and ASCII-data components (audit F15, budget.json).
 * `ssr: false` is only allowed in Client Components, hence this module. The canvases paint client-side
 * only, so nothing visible is lost from the server HTML; the chunks load after hydration, off the LCP path.
 */
import dynamic from "next/dynamic";

export const LazyGlobalMascotChatbot = dynamic(
  () => import("./GlobalMascotChatbot").then((m) => m.GlobalMascotChatbot),
  { ssr: false },
);

export const LazyAsciiCreatureBackdropCanvas = dynamic(
  () => import("./AsciiCreatureBackdropCanvas").then((m) => m.AsciiCreatureBackdropCanvas),
  { ssr: false },
);

export const LazyMeadowLakeWorldCanvas = dynamic(
  () => import("./MeadowLakeWorldCanvas").then((m) => m.MeadowLakeWorldCanvas),
  { ssr: false },
);

export const LazyAntarcticFooterCanvas = dynamic(
  () => import("./AntarcticFooterCanvas").then((m) => m.AntarcticFooterCanvas),
  { ssr: false },
);

export const LazyFlagKoiPondCanvas = dynamic(
  () => import("./FlagKoiPondCanvas").then((m) => m.FlagKoiPondCanvas),
  { ssr: false },
);

export const LazyAgentDetailView = dynamic(
  () => import("./AgentDetailView").then((m) => m.AgentDetailView),
  { ssr: false },
);
