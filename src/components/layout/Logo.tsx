import { LOGO } from "@/lib/logo";

/** Logo du site. Décoratif : le nom « Prépa ATS » est toujours écrit à côté. */
export default function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round">
      <rect width="64" height="64" rx="14" fill={LOGO.background} />
      <path d={LOGO.target.d} stroke={LOGO.target.color} strokeWidth={LOGO.target.width} />
      <path d={LOGO.curve.d} stroke={LOGO.curve.color} strokeWidth={LOGO.curve.width} />
    </svg>
  );
}
