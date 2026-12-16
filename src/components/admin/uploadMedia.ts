import { isUploadPath, isWorksVideo, MAX_IMAGE_UPLOAD_BYTES, MAX_VIDEO_UPLOAD_BYTES, type UploadFolder } from "@/lib/content/upload-path";

type UploadedMedia = { src: string; blurDataURL?: string };

export async function uploadMedia(file: File, folder: UploadFolder, kind: "image" | "video" = "image"): Promise<UploadedMedia> {
  const isVideo = kind === "video";
  if (file.size > (isVideo ? MAX_VIDEO_UPLOAD_BYTES : MAX_IMAGE_UPLOAD_BYTES)) {
    throw new Error(isVideo ? "That video is larger than 50 MB." : "That image is larger than 15 MB.");
  }

  const query = new URLSearchParams({ folder });
  if (isVideo) query.set("kind", kind);
  const authorization = await fetch(`/api/admin/upload/authorization?${query}`, { method: "POST" });
  if (!authorization.ok) {
    throw new Error(authorization.status === 401 ? "Please sign in again." : "Couldn’t authorize the upload.");
  }
  const { url, token } = (await authorization.json()) as { url: string; token?: string };
  const body = new FormData();
  body.append("file", file);
  if (!token) {
    body.append("folder", folder);
    if (isVideo) body.append("kind", kind);
  }
  const response = await fetch(url, {
    method: "POST",
    body,
    headers: token ? { "X-Waves-Token": token } : undefined,
    credentials: token ? "omit" : "same-origin",
  });
  const result = await response.json().catch(() => null) as (UploadedMedia & { error?: string }) | null;
  if (!response.ok || !result?.src) {
    if (response.status === 413) throw new Error("The upload exceeds the media server’s file size limit.");
    throw new Error(result?.error ?? "The upload failed. Try again.");
  }

  const relativePath = result.src.slice("/uploads/".length);
  if (!result.src.startsWith(`/uploads/${folder}/`) || !isUploadPath(relativePath) || isVideo !== isWorksVideo(relativePath)) {
    throw new Error("The media server returned an unexpected upload path.");
  }

  return result;
}
