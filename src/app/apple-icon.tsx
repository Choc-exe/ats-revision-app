import { ImageResponse } from "next/og";
import { logoDataUri } from "@/lib/logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Icône de l'écran d'accueil sur iPhone et iPad, qui arrondissent eux-mêmes les coins. */
export default function AppleIcon() {
  return new ImageResponse(<img src={logoDataUri(0)} width={size.width} height={size.height} alt="" />, size);
}
