import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

/** Python s'exécute dans la page : même adresse et même version que dans public/python-worker.js. */
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.26.2/full/";

/**
 * La voix devient du texte dans la page : moteur de calcul, puis modèle de la langue. Mêmes adresses que dans public/voix-worker.js.
 * Hugging Face renvoie vers ses serveurs de fichiers, en « hf.co ».
 */
const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
const VOICE_MODELS = "https://huggingface.co/csukuangfj/ https://*.hf.co";

/** Sujets officiels, affichés depuis le site du concours à côté de la feuille de réponses. Rien d'autre de ce site. */
const OFFICIAL_PAPERS = "https://www.concoursats.fr/pdfs/ats/annales/";

const csp = (rules: Record<string, string>) => ({
  key: "Content-Security-Policy",
  value: Object.entries(rules).map(([name, value]) => `${name} ${value}`).join("; "),
});

/**
 * Ce qu'une page a le droit de charger et de contacter : ce site, et rien d'autre.
 * Une nouvelle adresse externe (image, police, service) doit être ajoutée ici, sinon le navigateur la bloque.
 * scripts/proteger-pages.mjs ajoute à chaque page l'empreinte de ses propres scripts.
 */
const PAGE_RULES = csp({
  "default-src": "'self'",
  // Le mode développement de Next.js a besoin de eval et d'une connexion WebSocket.
  "script-src": `'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src": "'self' 'unsafe-inline'",
  "img-src": "'self' data:",
  "connect-src": `'self'${dev ? " ws:" : ""}`,
  "frame-src": OFFICIAL_PAPERS,
  "object-src": "'none'",
  "base-uri": "'none'",
  "form-action": "'self'",
  // Aucun autre site ne peut afficher celui-ci dans un cadre pour piéger les clics.
  "frame-ancestors": "'none'",
});

const nextConfig: NextConfig = {
  experimental: { optimizePackageImports: ["lucide-react"] },

  poweredByHeader: false,

  // Le site n'utilise pas next/image : son service de conversion d'images reste fermé.
  images: { unoptimized: true },

  async headers() {
    return [
      // Une seule règle par fichier : si deux s'appliquaient, le navigateur garderait la plus stricte et bloquerait Python.
      { source: "/:path((?!python-worker\\.js$|voix-worker\\.js$|sw\\.js$).*)", headers: [PAGE_RULES] },
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          // Le micro sert aux khôlles, pour écrire ce que dit l'élève. Aucun autre site ne peut s'en servir ici.
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), serial=(), hid=()" },
        ],
      },
      {
        // Un programme Python ne peut contacter que le serveur de Pyodide : ni le compte de l'élève, ni un autre site.
        source: "/python-worker.js",
        headers: [
          csp({
            "default-src": "'none'",
            "script-src": `${PYODIDE} 'wasm-unsafe-eval'`,
            "connect-src": PYODIDE,
          }),
        ],
      },
      {
        // Le son du micro reste sur l'appareil : ce fichier ne peut contacter que les adresses du moteur et des modèles.
        source: "/voix-worker.js",
        headers: [
          csp({
            "default-src": "'none'",
            "script-src": `${ORT} 'wasm-unsafe-eval'`,
            "connect-src": `${ORT} ${VOICE_MODELS}`,
          }),
        ],
      },
      {
        source: "/sw.js",
        headers: [csp({ "default-src": "'none'", "connect-src": `'self' https://cdn.jsdelivr.net/pyodide/ ${ORT}` })],
      },
      {
        source: "/api/compte/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },

  // L'ancien chapitre d'anglais (synthèse et essai) n'existe plus : le concours est un QCM.
  async redirects() {
    return [
      {
        source: "/anglais/02-methodologie-synthese-essay/:tab*",
        destination: "/anglais/02-methodologie-qcm-oral/:tab*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
