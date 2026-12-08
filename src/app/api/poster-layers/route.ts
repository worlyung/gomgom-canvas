import { getKey } from "@/lib/server-keys";
import { NANO_BANANA_3 } from "@/lib/providers";

export const maxDuration = 240;
export async function POST(req: Request) {
  const key = getKey("GEMINI_API_KEY");
  if (!key)
    return Response.json(
      { error: "설정에서 Gemini 키를 연결해 주세요." },
      { status: 400 },
    );
  const { image } = await req.json();
  if (
    typeof image !== "string" ||
    image.length > 24_000_000 ||
    !/^data:image\/png;base64,/.test(image)
  )
    return Response.json(
      { error: "포스터 이미지를 읽을 수 없어요." },
      { status: 400 },
    );
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${NANO_BANANA_3}:generateContent`,
    {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      signal: req.signal,
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType: "image/png",
                  data: image.slice(image.indexOf(",") + 1),
                },
              },
              {
                text: "Decompose this exact poster into an aligned SVG. Put each visual subject, prop (including any hand-held fan), and the clean inpainted background into separate top-level g elements in paint order. Give them meaningful IDs. Keep all visible lettering as actual SVG text, one text element per line with explicit numeric x, y, font-size, fill and text-anchor in viewBox coordinates. Do not rasterize or duplicate lettering or props into other layers. Preserve the poster's composition, colors and wording.",
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
          imageConfig: { task: "SVG_LAYERING" },
        },
      }),
    },
  );
  if (!response.ok)
    return Response.json(
      { error: `Gemini 레이어 분리 요청 실패 (HTTP ${response.status}).` },
      { status: 502 },
    );
  const data = await response.json();
  const svg = data.candidates?.[0]?.content?.parts?.find(
    (p: { thought?: boolean; inlineData?: { mimeType: string } }) =>
      !p.thought && p.inlineData?.mimeType === "image/svg+xml",
  )?.inlineData?.data;
  if (!svg)
    return Response.json(
      { error: "편집 가능한 SVG가 반환되지 않았어요. 원본은 그대로 있어요." },
      { status: 422 },
    );
  return Response.json({ svg });
}
