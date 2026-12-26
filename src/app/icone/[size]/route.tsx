import { ImageResponse } from "next/og";
import { logoDataUri } from "@/lib/logo";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [{ size: "192" }, { size: "512" }];

/** Icône du site installé, en plusieurs tailles. */
export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const side = Number((await params).size);
  return new ImageResponse(<img src={logoDataUri(0)} width={side} height={side} alt="" />, { width: side, height: side });
}
