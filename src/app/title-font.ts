import { National_Park } from "next/font/google";

/**
 * Titre et grands nombres de la séance du jour et de son bilan : un trait à bouts ronds, comme celui du logo.
 * À part de `font.ts`, pour que seules les pages qui s'en servent la chargent.
 */
export const titleFont = National_Park({
  subsets: ["latin"],
  variable: "--font-national-park",
  display: "swap",
  // Next ne connaît pas les mesures de cette police : en attendant qu'elle arrive, c'est Inter qui s'affiche.
  adjustFontFallback: false,
});
