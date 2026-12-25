import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [{ size: "192" }, { size: "512" }];

/** Icône du site installé, en plusieurs tailles. */
export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const side = Number((await params).size);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#dc2626",
          color: "white",
          fontWeight: 800,
          fontSize: side * 0.32,
          fontFamily: "sans-serif",
        }}
      >
        ATS
      </div>
    ),
    { width: side, height: side }
  );
}
