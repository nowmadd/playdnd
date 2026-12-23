import "server-only";

/**
 * A stored data URL as an image response. The URL it's served at changes whenever the picture does,
 * so browsers may keep it for good.
 */
export function imageResponse(dataUrl: string | null | undefined): Response {
  const [, type, data] = dataUrl?.match(/^data:(image\/(?:jpeg|png|webp));base64,([\s\S]*)$/) ?? [];
  if (!type || !data) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(data, "base64"), {
    headers: { "Content-Type": type, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
