import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: { optimizePackageImports: ["lucide-react"] },

  poweredByHeader: false,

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
