/**
 * Logo du site : une réponse indicielle. La courbe dépasse la consigne, puis se stabilise dessus.
 * Elle dessine un A, dont la consigne est la barre. Repère : un carré de 64 de côté.
 */
export const LOGO = {
  background: "#2563eb",
  target: { d: "M9 38H55", color: "#fbbf24", width: 5 },
  curve: {
    d: "M11 51C19.5 51 20.5 13 28.5 13C36.5 13 37 51 45 51C50 51 49.5 38 55 38",
    color: "#ffffff",
    width: 6.5,
  },
};

/** Logo en image, pour les icônes. « radius » arrondit les coins ; 0 laisse le téléphone les découper. */
export function logoDataUri(radius: number): string {
  const { background, target, curve } = LOGO;
  const line = ({ d, color, width }: typeof curve) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="${background}"/>${line(target)}${line(curve)}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
