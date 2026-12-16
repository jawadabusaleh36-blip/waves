import { mediaUrl, usesHostGator } from "@/lib/content/hostgator";
import { mediaStorage } from "@/lib/content/storage";
import { isUploadPath, isWorksVideo } from "@/lib/content/upload-path";

const CONTENT_TYPES: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  mp4: "video/mp4",
};

/**
 * Serves media uploaded from the admin. They live outside public/ because
 * Next.js only serves public/ files that existed at build time.
 */
export async function GET(request: Request, { params }: { params: Promise<{ file: string[] }> }) {
  const { file: segments } = await params;
  const file = segments.join("/");
  if (segments.some((segment) => segment.includes("/")) || !isUploadPath(file)) {
    return new Response("Not found", { status: 404 });
  }
  if (usesHostGator) {
    return new Response(null, {
      status: 307,
      headers: { Location: mediaUrl(file), "Cache-Control": "public, max-age=300" },
    });
  }
  const data = await mediaStorage.read(file);
  if (!data) return new Response("Not found", { status: 404 });

  const headers = new Headers({
    "Content-Type": CONTENT_TYPES[file.split(".").pop() ?? ""] ?? "application/octet-stream",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  });

  if (isWorksVideo(file)) {
    headers.set("Accept-Ranges", "bytes");
    const range = request.headers.get("range");
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      const size = data.byteLength;
      const start = match?.[1] ? Number(match[1]) : Math.max(0, size - Number(match?.[2]));
      const end = match?.[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
      if (!match || !Number.isSafeInteger(start) || start >= size || start > end) {
        headers.set("Content-Range", `bytes */${size}`);
        return new Response(null, { status: 416, headers });
      }
      headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
      headers.set("Content-Length", String(end - start + 1));
      return new Response(new Uint8Array(data.subarray(start, end + 1)), { status: 206, headers });
    }
  }

  headers.set("Content-Length", String(data.byteLength));
  return new Response(new Uint8Array(data), { headers });
}
