import { ImageResponse } from "next/og";
import { logoDataUri } from "@/lib/logo";

export const alt = "Prépa ATS : cours, cartes, QCM et devoirs corrigés";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Image affichée quand on partage le lien du site dans une messagerie. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 64, padding: 96, background: "#ffffff", color: "#0f172a" }}>
        <img src={logoDataUri(14)} width={300} height={300} alt="" />
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 96 }}>Prépa ATS</div>
          <div style={{ fontSize: 40, color: "#475569", width: 620 }}>Cours, cartes, QCM et devoirs corrigés pour préparer le concours</div>
        </div>
      </div>
    ),
    size
  );
}
