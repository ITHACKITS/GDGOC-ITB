export type MascotBubbleLang = "en" | "id";

export interface MascotBubbleInput {
  pathname?: string | null;
  tabId?: string | null;
  hasPlans?: boolean;
  lang?: MascotBubbleLang | string | null;
}

export interface MascotBubbleCopy {
  routeKey: string;
  text: string;
}

interface BilingualText {
  readonly en: string;
  readonly id: string;
}

export const MASCOT_BUBBLE_DISMISS_PREFIX = "overseas.bubble_dismissed.";

const ROUTE_BUBBLE_COPY: Readonly<Record<string, BilingualText>> = {
  home: {
    en: "Chat here to learn how Overseas works.",
    id: "Chat di sini untuk mengenal cara kerja Overseas.",
  },
  start: {
    en: "Need help preparing or checking your CV?",
    id: "Butuh bantuan menyiapkan atau mengecek CV-mu?",
  },
  office: {
    en: "Ask what each specialist agent is checking.",
    id: "Tanyakan apa yang sedang diperiksa tiap agen.",
  },
  "plans-populated": {
    en: "Ask me to compare your saved scholarship plans.",
    id: "Minta saya membandingkan rencana beasiswa tersimpanmu.",
  },
  "plans-empty": {
    en: "Ask me how to start your first plan.",
    id: "Tanyakan cara memulai rencana beasiswa pertamamu.",
  },
  map: {
    en: "Ask me to compare living costs across cities.",
    id: "Minta saya membandingkan biaya hidup antar kota.",
  },
  about: {
    en: "Ask about local privacy and rule verification.",
    id: "Tanyakan soal privasi lokal dan verifikasi aturan.",
  },
  admin: {
    en: "Ask about verifying or indexing scholarship sources.",
    id: "Tanyakan cara memverifikasi sumber link beasiswa.",
  },
  login: {
    en: "Questions before signing in? Ask Whelo here.",
    id: "Ada pertanyaan sebelum masuk? Tanya Whelo di sini.",
  },
  register: {
    en: "Questions before signing in? Ask Whelo here.",
    id: "Ada pertanyaan sebelum masuk? Tanya Whelo di sini.",
  },
};

const TAB_BUBBLE_COPY: Readonly<Record<string, BilingualText>> = {
  inspector: {
    en: "Ask me to explain any requirement check.",
    id: "Minta saya jelaskan tiap syarat beasiswa ini.",
  },
  planner: {
    en: "Chat here to adjust your action checklist.",
    id: "Chat di sini untuk menyesuaikan daftar tugasmu.",
  },
  telegraphist: {
    en: "Ask me to shift or edit your timeline.",
    id: "Minta saya menggeser atau mengubah jadwalmu.",
  },
  cartographer: {
    en: "Ask about stipend coverage or living costs.",
    id: "Tanyakan cakupan tunjangan atau biaya hidup.",
  },
  examiner: {
    en: "Ask for tips on essays or document review.",
    id: "Minta saran esai atau ulasan dokumenmu.",
  },
  consul: {
    en: "Ask about alumni tips and common pitfalls.",
    id: "Tanyakan tips alumni dan kesalahan umum pelamar.",
  },
};

function normalizePathname(raw?: string | null): string {
  if (!raw) return "/";
  const trimmed = raw.trim().split("?")[0]?.split("#")[0] ?? "/";
  if (!trimmed || trimmed === "/") return "/";
  return trimmed.endsWith("/") ? trimmed.slice(0, -1).toLowerCase() : trimmed.toLowerCase();
}

function normalizeTabId(raw?: string | null): string | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === "community" || normalized === "consul") {
    return "consul";
  }
  return normalized in TAB_BUBBLE_COPY ? normalized : null;
}

export function getMascotBubbleStorageKey(routeKey: string): string {
  return `${MASCOT_BUBBLE_DISMISS_PREFIX}${routeKey}`;
}

export function getMascotBubbleCopy({
  pathname,
  tabId,
  hasPlans = false,
  lang = "en",
}: MascotBubbleInput): MascotBubbleCopy {
  const safeLang: MascotBubbleLang = lang === "id" ? "id" : "en";
  const path = normalizePathname(pathname);
  const explicitTab = normalizeTabId(tabId);

  if (explicitTab) {
    return {
      routeKey: `tab-${explicitTab}`,
      text: TAB_BUBBLE_COPY[explicitTab][safeLang],
    };
  }

  if (path.startsWith("/office/") && path !== "/office") {
    const segment = path.slice("/office/".length).split("/")[0];
    const inferredTab = normalizeTabId(segment) ?? "inspector";
    return {
      routeKey: `tab-${inferredTab}`,
      text: TAB_BUBBLE_COPY[inferredTab][safeLang],
    };
  }

  if (path.startsWith("/plans/") && path !== "/plans") {
    return {
      routeKey: "tab-inspector",
      text: TAB_BUBBLE_COPY.inspector[safeLang],
    };
  }

  if (path === "/plans") {
    const routeKey = hasPlans ? "plans-populated" : "plans-empty";
    return {
      routeKey,
      text: ROUTE_BUBBLE_COPY[routeKey][safeLang],
    };
  }

  const staticKeyMap: Readonly<Record<string, string>> = {
    "/": "home",
    "/start": "start",
    "/office": "office",
    "/map": "map",
    "/about": "about",
    "/admin": "admin",
    "/login": "login",
    "/register": "register",
  };

  const routeKey = staticKeyMap[path] ?? "home";
  const entry = ROUTE_BUBBLE_COPY[routeKey] ?? ROUTE_BUBBLE_COPY.home;

  return {
    routeKey,
    text: entry[safeLang],
  };
}
