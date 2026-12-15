// Seven invitation templates share one layout (ClassicTemplate) and differ by theme: palette,
// fonts, ornaments, and copy. Name, description, active state, and the four main colors can be
// overridden from the RibuRupa CMS (see src/lib/template-catalog.ts); everything else lives here.

export const COLOR_KEYS = ["dark", "light", "accent", "soft"] as const;
export type ColorKey = (typeof COLOR_KEYS)[number];

export type Theme = {
  id: string;
  name: string;
  description: string;
  /** dark = main background, light = light sections, accent = buttons/headings, soft = text on dark. */
  colors: Record<ColorKey, string>;
  ink: string;
  card: string;
  coverBg: string;
  onAccent: string;
  fonts: { script: string; serif: string; sans: string; number: string };
  /** minang: Minang pattern + Rumah Gadang; floral: flowers/leaves only; clean: no illustrations. */
  ornament: "minang" | "floral" | "clean";
  coverTitle: string;
  greeting: string;
  intro: string;
};

const script = { yellowtail: "var(--font-yellowtail), cursive", vibes: "var(--font-great-vibes), cursive" };
const serif = { cormorant: "var(--font-cormorant), Georgia, serif", playfair: "var(--font-playfair), Georgia, serif" };
const sans = { montserrat: "var(--font-montserrat), sans-serif", poppins: "var(--font-poppins), sans-serif", inter: "var(--font-inter), sans-serif" };

const islamic = {
  greeting: "Assalamualaikum wr. wb.",
  intro: "Dengan memohon rahmat dan ridho Allah SWT, kami dengan penuh kebahagiaan mengundang Bapak/Ibu/Saudara/i untuk hadir dan memberikan doa restu pada acara pernikahan kami.",
};

export const themes = {
  classic: {
    id: "classic", name: "Minang Klasik", description: "Cokelat-oranye dengan motif Minang dan Rumah Gadang.",
    colors: { dark: "#914b29", light: "#fdfaf4", accent: "#e26a2f", soft: "#ffebec" },
    ink: "#000000", card: "#ffffff", coverBg: "#32170a", onAccent: "#ffffff",
    fonts: { script: script.yellowtail, serif: serif.cormorant, sans: sans.montserrat, number: sans.poppins },
    ornament: "minang", coverTitle: "Maimbau Baralek", ...islamic,
  },
  elegan: {
    id: "elegan", name: "Elegan Emas", description: "Hitam pekat dengan aksen emas, kesan mewah dan formal.",
    colors: { dark: "#141414", light: "#f7f3ea", accent: "#c9a24b", soft: "#efe3c4" },
    ink: "#1d1a14", card: "#fffdf7", coverBg: "#0b0b0b", onAccent: "#141414",
    fonts: { script: script.vibes, serif: serif.playfair, sans: sans.inter, number: serif.playfair },
    ornament: "clean", coverTitle: "The Wedding Of", ...islamic,
  },
  floral: {
    id: "floral", name: "Floral Pastel", description: "Merah muda lembut dan hijau sage dengan bunga.",
    colors: { dark: "#b56576", light: "#fff7f8", accent: "#7a9e7e", soft: "#ffe4ea" },
    ink: "#3a2a2e", card: "#ffffff", coverBg: "#5c2f3a", onAccent: "#ffffff",
    fonts: { script: script.vibes, serif: serif.cormorant, sans: sans.montserrat, number: sans.poppins },
    ornament: "floral", coverTitle: "Undangan Pernikahan", ...islamic,
  },
  rustic: {
    id: "rustic", name: "Rustic Kraft", description: "Nuansa kertas kraft, kayu, dan dedaunan.",
    colors: { dark: "#6b4f3a", light: "#f4ece1", accent: "#8a9a5b", soft: "#f1e3cf" },
    ink: "#2f241b", card: "#fbf6ee", coverBg: "#3b2a1e", onAccent: "#ffffff",
    fonts: { script: script.yellowtail, serif: serif.cormorant, sans: sans.montserrat, number: sans.poppins },
    ornament: "floral", coverTitle: "Kami Menikah", ...islamic,
  },
  modern: {
    id: "modern", name: "Modern Minimalis", description: "Hitam-putih bersih dengan huruf modern.",
    colors: { dark: "#1f1f1f", light: "#ffffff", accent: "#1f1f1f", soft: "#e8e8e8" },
    ink: "#111111", card: "#ffffff", coverBg: "#0f0f0f", onAccent: "#ffffff",
    fonts: { script: serif.playfair, serif: sans.inter, sans: sans.inter, number: sans.inter },
    ornament: "clean", coverTitle: "Save The Date",
    greeting: "Dengan penuh sukacita",
    intro: "Kami mengundang Bapak/Ibu/Saudara/i untuk hadir dan memberikan doa restu pada acara pernikahan kami.",
  },
  jawa: {
    id: "jawa", name: "Jawa Sogan", description: "Cokelat sogan khas batik dengan aksen emas.",
    colors: { dark: "#5a3a22", light: "#f6efe3", accent: "#b8862f", soft: "#f3e2c2" },
    ink: "#2b1d12", card: "#fffaf1", coverBg: "#2e1d10", onAccent: "#ffffff",
    fonts: { script: script.vibes, serif: serif.cormorant, sans: sans.montserrat, number: serif.cormorant },
    ornament: "floral", coverTitle: "Pawiwahan", ...islamic,
  },
  samudra: {
    id: "samudra", name: "Biru Samudra", description: "Biru navy dan toska yang tenang dan segar.",
    colors: { dark: "#16324f", light: "#f3f8fb", accent: "#2a9d8f", soft: "#d8eef3" },
    ink: "#10243a", card: "#ffffff", coverBg: "#0b1e31", onAccent: "#ffffff",
    fonts: { script: script.vibes, serif: serif.playfair, sans: sans.inter, number: sans.poppins },
    ornament: "clean", coverTitle: "The Wedding Of", ...islamic,
  },
} satisfies Record<string, Theme>;

export type ThemeId = keyof typeof themes;

const HEX = /^#[0-9a-f]{6}$/i;

/** Applies CMS overrides (validated again here; the CMS is not trusted blindly). */
export function withOverrides(theme: Theme, colors: Partial<Record<string, unknown>> | undefined): Theme {
  if (!colors) return theme;
  const next = { ...theme.colors };
  for (const key of COLOR_KEYS) {
    const value = colors[key];
    if (typeof value === "string" && HEX.test(value)) next[key] = value.toLowerCase();
  }
  return { ...theme, colors: next };
}

/** CSS custom properties consumed by classic.module.css. */
export function themeStyle(theme: Theme): Record<string, string> {
  return {
    "--brown": theme.colors.dark,
    "--cream": theme.colors.light,
    "--orange": theme.colors.accent,
    "--blush": theme.colors.soft,
    "--ink": theme.ink,
    "--card": theme.card,
    "--cover-bg": theme.coverBg,
    "--on-accent": theme.onAccent,
    "--f-script": theme.fonts.script,
    "--f-serif": theme.fonts.serif,
    "--f-sans": theme.fonts.sans,
    "--f-number": theme.fonts.number,
  };
}
