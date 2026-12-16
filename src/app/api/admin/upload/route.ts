import sharp from "sharp";
import { usesHostGator } from "@/lib/content/hostgator";
import { isAdmin } from "@/lib/auth";
import { isUploadFolder, MAX_IMAGE_UPLOAD_BYTES, MAX_VIDEO_UPLOAD_BYTES } from "@/lib/content/upload-path";
import { mediaStorage } from "@/lib/content/storage";

/** Longest side of the stored image; plenty for full-width heroes, light enough to serve. */
const MAX_DIMENSION = 2400;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);

function fail(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

/**
 * Receives an image from the admin, normalises it (orientation, max size, WebP)
 * and stores it. Returns what an image slot needs: src, size and a blur preview.
 */
export async function POST(request: Request) {
  if (!(await isAdmin())) return fail("Your session has expired. Please sign in again.", 401);

  if (usesHostGator) return fail("Request authorization for a direct upload.", 410);

  const form = await request.formData();
  const folder = form.get("folder");
  if (folder !== null && !isUploadFolder(folder)) return fail("Unknown upload folder.", 400);

  const file = form.get("file");
  if (!(file instanceof File)) return fail("No image was sent.", 400);
  const kind = form.get("kind");
  if (kind === "video") {
    if (folder !== "works") return fail("Video uploads are only available for Works.", 400);
    if (file.size > MAX_VIDEO_UPLOAD_BYTES) return fail("That video is larger than 50 MB.", 413);
    const header = Buffer.from(await file.slice(0, 16).arrayBuffer());
    if (header.length < 16 || header.toString("ascii", 4, 8) !== "ftyp"
      || header.readUInt32BE(0) < 16 || header.readUInt32BE(0) > file.size
      || header.toString("ascii", 8, 12) === "qt  ") {
      return fail("Please upload an MP4 video.", 415);
    }
    const src = await mediaStorage.save(Buffer.from(await file.arrayBuffer()), "mp4", folder);
    return Response.json({ src }, { status: 201 });
  }
  if (kind !== null) return fail("Unknown upload type.", 400);
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) return fail("That image is larger than 15 MB.", 413);
  if (!ACCEPTED_TYPES.has(file.type)) {
    return fail("Please upload a JPG, PNG, WebP, AVIF or GIF image.", 415);
  }

  try {
    const { data, info } = await sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 120_000_000,
    })
      .rotate()
      .resize({
        width: MAX_DIMENSION,
        height: MAX_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });

    const blur = await sharp(data).resize(16, 16, { fit: "inside" }).webp({ quality: 40 }).toBuffer();
    const src = await mediaStorage.save(data, "webp", folder ?? undefined);

    return Response.json({
      src,
      width: info.width,
      height: info.height,
      blurDataURL: `data:image/webp;base64,${blur.toString("base64")}`,
    });
  } catch (error) {
    console.error("Image upload failed", error);
    return fail("That file couldn't be read as an image.", 422);
  }
}
