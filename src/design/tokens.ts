/**
 * DESIGN TOKENS — unica fonte di verità.
 * - `npm run tokens` genera src/styles/tokens.css (CSS variables) da questo file.
 * - Tailwind (src/app/globals.css) legge le CSS variables tramite @theme.
 * - Il PDF (@react-pdf) importa direttamente questo modulo.
 */
export const colors = {
  navy: "#013570",
  navyDeep: "#012250",
  royal: "#1D39BB",
  sky: "#66AEFA",
  blue: "#2FA2F8",
  gold: "#EEC12B",
  cream: "#EFECE7",
  creamSoft: "#F7F5F1",
  ink: "#0D0D0D",
  white: "#FFFFFF",
  // neutrali derivati dalla palette
  slate: "#4A5871",
  mist: "#8793A8",
  line: "#DDD8CF",
  lineSoft: "#E9E5DD",
  // semantici (variazioni)
  positive: "#16874F",
  positiveSoft: "#DDF3E6",
  negative: "#C93B3B",
  negativeSoft: "#FBE3E1",
  neutralSoft: "#E8EAEE",
  warning: "#B7791F",
  warningSoft: "#FBEFD0",
} as const;

export const fonts = {
  display: "Nudge",
  text: "Inter",
  pdfText: "Inter",
} as const;

export const radius = { sm: 6, md: 10, lg: 16, xl: 24 } as const;

export const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
