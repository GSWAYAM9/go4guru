/**
 * Shrink homework photos in the browser before upload.
 *
 * Requests to the hosted API are capped at about 4.5 MB (Vercel), while a phone photo is often
 * 3-6 MB. Photos are re-encoded as JPEG with the longest side capped, which keeps handwriting
 * legible for OCR and usually brings a page well under 1 MB. PDFs are sent unchanged.
 */

/** Bytes one upload request may carry, leaving room for the multipart envelope. */
export const HOMEWORK_UPLOAD_BUDGET_BYTES = 4 * 1024 * 1024;
export const HOMEWORK_IMAGE_MAX_SIDE = 2000;
const SMALL_ENOUGH_BYTES = 900 * 1024;
const RESIZABLE = new Set(["image/jpeg", "image/png", "image/webp"]);

export function shouldShrinkImage(type: string, size: number): boolean {
  return RESIZABLE.has(type) && size > SMALL_ENOUGH_BYTES;
}

export function scaledDimensions(
  width: number,
  height: number,
  maxSide = HOMEWORK_IMAGE_MAX_SIDE
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width, height };
  const k = maxSide / longest;
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

export function uploadBudgetError(files: Array<{ size: number }>): string | null {
  const total = files.reduce((n, f) => n + f.size, 0);
  if (total <= HOMEWORK_UPLOAD_BUDGET_BYTES) return null;
  const mb = (total / (1024 * 1024)).toFixed(1);
  return (
    `These pages are ${mb} MB after compression; one upload can carry about 4 MB. ` +
    "Submit fewer pages at a time, or use photos instead of a large PDF."
  );
}

async function shrinkImage(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  let bitmap: ImageBitmap;
  try {
    // Respect the camera's EXIF orientation so pages are not uploaded sideways.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  const { width, height } = scaledDimensions(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.fillStyle = "#ffffff"; // transparent PNG areas become white, not black
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85)
  );
  if (!blob || blob.size >= file.size) return file;
  const stem = file.name.replace(/\.[^/.]+$/, "");
  return new File([blob], `${stem}.jpg`, { type: "image/jpeg", lastModified: file.lastModified });
}

/** Returns the files to upload (photos shrunk, order kept) or an error to show the student. */
export async function prepareHomeworkUpload(
  files: File[]
): Promise<{ files: File[]; error: string | null }> {
  const prepared = await Promise.all(
    files.map((f) => (shouldShrinkImage(f.type, f.size) ? shrinkImage(f) : Promise.resolve(f)))
  );
  return { files: prepared, error: uploadBudgetError(prepared) };
}
