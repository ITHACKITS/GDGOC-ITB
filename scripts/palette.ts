/**
 * The palette, copied by hand from desain.md section 8.1 (tokens, verdict colours, agent tab colours).
 * It is deliberately NOT parsed from styles/tokens.css: the check must be able to fail the token file itself.
 * Adding a colour here requires a computed contrast row in desain.md first (desain 12, Colour).
 */
export const TOKENS = {
  paper: "#F5EAE3",
  gum: "#FBF6EE",
  parch: "#E3D0B7",
  "parch-2": "#D8C4A9",
  ink: "#2B2218",
  "ink-soft": "#584A3B",
  "ink-muted": "#6F6256",
  harbour: "#2E3B49",
  "harbour-deep": "#1F2A36",
  "airmail-red": "#A63D2B",
  "airmail-blue": "#2E4B7A",
  "cancel-ink": "#7A2E22",
  mustard: "#D1B589",
  "sage-fill": "#6A6C4E",
  "teal-fill": "#345053",
  "plum-fill": "#4E4050",
  "rose-fill": "#C98A7A",
} as const;

export const VERDICTS = {
  met: { ink: "#3F4A2A", fill: "#DDE3CC" },
  partly: { ink: "#5A430F", fill: "#EFDDA8" },
  missing: { ink: "#853D2E", fill: "#F0D3CA" },
  unknown: { ink: "#4E4050", fill: "#E4DCE6" },
  na: { ink: "#5C5045", fill: "#E6DCCB" },
} as const;

export const AGENT_TABS = {
  postmaster: "#2E4B7A",
  inspector: "#345053",
  planner: "#8A4B22",
  cartographer: "#34627A",
  consul: "#6B4A5E",
  telegraphist: "#5B4F2A",
  examiner: "#4A4A66",
} as const;

export const POSTCARD_TOKENS = {
  paper: "#EAE2D6",
  ink: "#2B2622",
  harbour: "#175066",
  vermilion: "#E0531F",
  teal: "#379C95",
  gold: "#C99A45",
  "primary-hover": "#443D36",
  "secondary-hover": "#EFE7DA",
} as const;

export const DARK_PIXEL_TOKENS = {
  obsidian: "#090A0D",
  surface: "#0F1117",
  cream: "#F4ECE0",
  muted: "#B4BCC8",
  cyan: "#64B5D6",
  vermilion: "#E0531F",
  gold: "#E8B84B",
  teal: "#379C95",
  copper: "#C87A42",
} as const;

/**
 * Reference-matched visual tokens for Overseas v2:
 * - Video A crimson hero (`#B30A0A`, `#F4ECE0`, koi stops)
 * - Video B obsidian ASCII koi pond (`#090A0D`, `#14161D`, dark glass controls & koi palette)
 * - Digital Postcard warm paper (`#EAE2D6`, `#EDE6D8`, `#FAF4EB`, `#FFFDF9`)
 * - Isometric Agent Office Studio (`image-7.png`: wood, sage foliage, terracotta, character tones)
 * - 2-column Koi Pond Collection (`image-8.png`: pastel badges, card surfaces)
 */
export const REFERENCE_VISUAL_PALETTE = [
  "#000000", "#090A0D", "#0B0D12", "#0F3848", "#100F0E", "#121012", "#121318", "#13151B",
  "#141312", "#141618", "#14161D", "#181614", "#1B1917", "#1C1816", "#1C1917", "#1C2229",
  "#1D1A18", "#1E424B", "#22252A", "#224357", "#231E1B", "#24211E", "#25706B", "#266D88",
  "#2A0000", "#2A2420", "#2A2F3B", "#2A3038", "#2B2722", "#2B303C", "#2C4A32", "#2D323D",
  "#2D4A1F", "#32363D", "#334C41", "#340000", "#346B78", "#3A322D", "#3B6E8C", "#3D7C8A",
  "#3E0404", "#4A6B5D", "#4C3A66", "#4C7D8F", "#4D321C", "#4D6653", "#4E7A38", "#4E7A56",
  "#543820", "#55B8B1", "#580606", "#593A21", "#5A3D23", "#5A4837", "#5A534A", "#5B534B",
  "#5B90A6", "#5D8F44", "#60A5FA", "#662730", "#678A7B", "#6AA04E", "#6B538C", "#6D7482",
  "#6E221D", "#6E241B", "#6E3B21", "#6E6860", "#704D2E", "#78512E", "#7A3519", "#7A5B3A",
  "#7AB35B", "#7B6855", "#7BC5BF", "#7D5432", "#7D6854", "#7D9B84", "#896FAC", "#8A633A",
  "#8C2B12", "#8C623D", "#8C7F70", "#8E3B46", "#8E6743", "#8E7964", "#8F0606", "#90C7DB",
  "#996F1F", "#99722B", "#9A4A1F", "#9A6D42", "#9C9284", "#9CA3AF", "#9E8A74", "#9E968B",
  "#A63518", "#A63A32", "#A66B1B", "#A8794C", "#A87E4B", "#A88232", "#AE5460", "#B00909",
  "#B30A0A", "#B5A999", "#B5AFA6", "#B68E60", "#B82510", "#B84233", "#B8663E", "#B87654",
  "#B88B32", "#B88E5E", "#B8BDC6", "#BA7A22", "#BE0F0F", "#C49662", "#C49A6C", "#C7B8A3",
  "#C7B9A5", "#C82A24", "#C95D3A", "#C96438", "#C96A2B", "#C99F6B", "#C9BFB1", "#CC4521",
  "#CC794E", "#CF4A24", "#D1EAE7", "#D2E2E8", "#D4AE80", "#D4D6DC", "#D6B083", "#D94B26",
  "#D9826A", "#D98A4E", "#D9A336", "#D9A84E", "#D9B486", "#D9CCB7", "#DCD2C0", "#DD3819",
  "#DDA63A", "#DDD0BE", "#DF7A4E", "#DFD0BF", "#E0B462", "#E24A1E", "#E3A93B", "#E3D7C5",
  "#E4D7C5", "#E4E6EE", "#E5E7EB", "#E65A2B", "#E6B43C", "#E6C67A", "#E83C1A", "#E8C374",
  "#E8E9EE", "#EAE0D1", "#EBEDF5", "#ECEEF5", "#EDE6D8", "#EE6B46", "#EE8C68", "#EFE5D6",
  "#EFE6D8", "#EFEAE2", "#F0986E", "#F0E2C4", "#F25A29", "#F29E8E", "#F2A47E", "#F2D16B",
  "#F2D5CC", "#F2EAE0", "#F2F2EE", "#F47A52", "#F4C753", "#F4E3B2", "#F4E5C2", "#F4ECE0",
  "#F4F4F6", "#F59E0B", "#F5D98E", "#F6F6F2", "#F7EFE4", "#F7F3EC", "#F7F7F3", "#F9D65C",
  "#F9EFE4", "#FAF0E4", "#FAF1E6", "#FAF4EB", "#FDE68A", "#FF4D1A", "#FFD43B", "#FFF0A8",
  "#FFF2B8", "#FFF3BD", "#FFF7E2", "#FFF8F0", "#FFFBF2", "#FFFBF6", "#FFFDF9", "#FFFFFF",
  "#0B0D13", "#0F1117", "#10131C", "#151A26", "#171B26", "#1A1F2E", "#1D273B", "#1D3C45",
  "#232A3E", "#28545E", "#2B2118", "#2E5238", "#2F3852", "#36291E", "#437850", "#4A3828",
  "#64B5D6", "#6B4E35", "#7A4E34", "#8C2D19", "#B4BCC8", "#C87A42", "#E8B84B", "#FFE169",
  // Moonlit Meadow, Serene Lake & Underwater Dive painterly + fine ASCII palette
  "#060D17", "#07111F", "#08182C", "#0A192D", "#0C1428", "#0F241B", "#102842", "#111E3A",
  "#163327", "#18395B", "#1A2F5C", "#1F4736", "#243C5A", "#27557D", "#2C4982", "#2D6146",
  "#3A5B82", "#3F7D5B", "#487FA8", "#4A6CA8", "#7B9ED4", "#88B8D8", "#B9CEE8", "#DCE6F2",
  "#EEF4FF",
  // Real-life Time-of-Day Meadow Landing themes (Morning dawn-ivory/pine, Afternoon sky-ivory/cobalt, Evening twilight-plum)
  "#172B24", "#1F3D34", "#223F35", "#3D5249",
  "#0E2238", "#1A3A5C", "#1B3A5C", "#354E68", "#F4F9FF",
  "#1A1228", "#F2DDD4", "#D9C4DB",
  // High-Craft 7px ASCII Koi Pond (/start) obsidian grid, 5 koi varieties & frosted glass
  "#08090C", "#12141C", "#1C2029", "#4A5264", "#9A4B20", "#A8B2C4",
  "#E08A45", "#E59412", "#E83E18", "#F04A1C", "#F6D884", "#F8F8F5", "#FFD84A",
  // Tactile 3D Sky Toggle & Raised Sculpted Pill Start CTA (Morning / Afternoon / Evening / Night)
  "#111829", "#11221B", "#1E283D", "#2B7DC4", "#2D2354", "#52A5E4", "#5695C9",
  "#828C9E", "#8B94A6", "#98A2B3", "#9E4A6C", "#AED9F7", "#BA6F3B", "#BCC5D4",
  "#C0890E", "#C28816", "#C7CED9", "#C95E32", "#C97A7E", "#CAD2DF", "#D98A1C",
  "#DCA118", "#DCE2EC", "#E07D5C", "#E7ECF4", "#EDF1F7", "#EEA668", "#F0B938",
  "#F0B98C", "#F0BA26", "#F29C50", "#F2B37A", "#F5B841", "#F5C44C", "#F5C4A8",
  "#F5C53D", "#F5F7FB", "#F6D7C2", "#F7BF82", "#F7C93B", "#F7FBFF", "#FACC98",
  "#FAD865", "#FBD64E", "#FDE06A", "#FDE17C", "#FFE8B5", "#FFE8C2", "#FFF0D4",
  "#FFF199", "#FFF4A8", "#FFF4B8", "#FFF4BD", "#FFF8C2", "#FFF8CF",
  // Rippling Ocean & True-Color Skyline surface tokens
  "#071326", "#76A8D8",
  // Obsidian ASCII Auth Canvas (/login Flamingos & /register 4 Shark Varieties)
  "#343A4A", "#486070", "#4E627A", "#5AD2E6", "#5F8A9E", "#7B8FA6",
  "#8AB4C8", "#9BA8B4", "#D94862", "#E83E4C", "#F25A7A", "#F7C6D4",
  "#FF6B8B", "#FFD0DC",
  // Landing-Matched 4-Theme Auth UI & Luminous Pixel-ASCII Butterflies / Pelagic Sharks
  "#0C223D", "#0D1B30", "#0D1D1E", "#102424", "#11203A", "#112A48",
  "#132642", "#133054", "#140E24", "#144896", "#161026", "#162B4A",
  "#163034", "#173132", "#193D6B", "#1B4272", "#1E3E40", "#1E6CC8",
  "#211838", "#214446", "#22173B", "#274A8C", "#2B204A", "#2F2250",
  "#38A8F0", "#3A64B4", "#5E94E0", "#762058", "#7CE0FF", "#90B8DC",
  "#95B2D4", "#9AC8F8", "#9E82B8", "#9EBAB2", "#A83278", "#A8581E",
  "#B39AC2", "#C6E0F5", "#C6E6FC", "#D5E3DC", "#D97E2A", "#E04A98",
  "#E8A838", "#E8FAFF", "#EEF6FF", "#FF7BC2", "#FFE6F2", "#FFF3B0",
  "#FFF4D6", "#B8F0FF", "#FFB5DF",
  // Animated True-Color ASCII Mascot Chatbot (lib/v2/mascot-ascii-data.ts & components/v2/AsciiMascotCanvas.tsx)
  "#186894", "#289ED4", "#54D2FF", "#8F3214", "#9E988E", "#C4471C",
  "#D6CFC4", "#D99B38", "#E85D2A", "#F4EFE6", "#FF7844", "#FFD166",
  // Global 4-Theme Pixel-ASCII Grid Backdrops (Morning / Afternoon / Evening / Night)
  "#102038",
  "#0B1626", "#102845", "#152C2E", "#22183A",
  // Pixel-ASCII Frogs (/office) & Dragonflies (/plans) from 20261121-1033-40.2662826.mp4
  "#76C850", "#58A838", "#3B7A24", "#265416",
  "#48F596", "#2AD878", "#22C868", "#148E48", "#146838",
  "#D8F4EE", "#88D8C8", "#E07868", "#E8FFF4",
  // Luminous Pixel-ASCII Jellyfish (/map) from Screen Recording 2026-11-21 173354.mp4
  "#E848E8", "#C864E8", "#9B42C8", "#6E2898", "#E8D0F8", "#B898D8",
] as const;

export const PALETTE: ReadonlySet<string> = new Set(
  [
    ...Object.values(TOKENS),
    ...Object.values(POSTCARD_TOKENS),
    ...Object.values(DARK_PIXEL_TOKENS),
    ...REFERENCE_VISUAL_PALETTE,
    ...Object.values(VERDICTS).flatMap((v) => [v.ink, v.fill]),
    ...Object.values(AGENT_TABS),
  ].map((h) => h.toLowerCase()),
);
