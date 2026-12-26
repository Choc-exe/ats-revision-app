import { ImageResponse } from "next/og";
import { logoDataUri } from "@/lib/logo";

export const size = { width: 48, height: 48 };
export const contentType = "image/png";

/** Icône de l'onglet. */
export default function Icon() {
  return new ImageResponse(<img src={logoDataUri(14)} width={size.width} height={size.height} alt="" />, size);
}
