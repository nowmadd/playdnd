// Shrink a picture in the browser before it's uploaded: crop it to a centered square and scale it.

/**
 * Crop the image to a centered square, scale it to `size` px and encode it. JPEG suits photos and
 * portraits; WebP keeps transparency (round token art), and browsers that can't write WebP give PNG.
 */
export async function squareImage(file: File, size: number, type: "image/jpeg" | "image/webp" = "image/jpeg", quality = 0.85): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  return canvas.toDataURL(type, quality);
}
