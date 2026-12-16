import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { isUploadPath, type UploadFolder } from "./upload-path";
import type { MediaStorage, StoredFile } from "./storage";

export const usesHostGator = Boolean(process.env.HOSTGATOR_MEDIA_ORIGIN || process.env.VERCEL === "1");

function mediaOrigin() {
  const value = process.env.HOSTGATOR_MEDIA_ORIGIN;
  if (!value) throw new Error("HOSTGATOR_MEDIA_ORIGIN is required.");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.origin !== value) {
    throw new Error("HOSTGATOR_MEDIA_ORIGIN must be an HTTPS origin without a trailing slash.");
  }
  return value;
}

export function mediaUrl(fileName: string) {
  if (!isUploadPath(fileName)) throw new Error("Invalid media path.");
  return `${mediaOrigin()}/uploads/${fileName}`;
}

function authorization(scope: "upload" | "list" | "delete", origin = "", file = "", folder?: UploadFolder, kind?: "video") {
  const secret = process.env.HOSTGATOR_MEDIA_SECRET;
  if (!secret || !/^[0-9a-f]{64}$/.test(secret)) {
    throw new Error("HOSTGATOR_MEDIA_SECRET must be a 32-byte lowercase hex secret.");
  }
  const expiresIn = kind === "video" ? 600 : 120;
  const claims = { scope, origin, file, folder, kind, exp: Math.floor(Date.now() / 1000) + expiresIn, id: randomUUID() };
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${payload}.${createHmac("sha256", secret).update(payload).digest("base64url")}`;
}

function endpoint() {
  return `${mediaOrigin()}/waves-media.php`;
}

export function authorizeUpload(origin: string, folder?: UploadFolder, kind?: "video") {
  return { url: endpoint(), token: authorization("upload", origin, "", folder, kind) };
}

async function manage(scope: "list" | "delete", file?: string) {
  const result = await fetch(endpoint(), {
    method: "POST",
    headers: { "X-Waves-Token": authorization(scope, "", file) },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!result.ok) throw new Error(`HostGator media ${scope} failed (HTTP ${result.status}).`);
  return result;
}

export const hostGatorMediaStorage: MediaStorage = {
  async save() { throw new Error("Use a direct HostGator upload."); },
  async read() { throw new Error("Serve HostGator media by URL."); },

  async list() {
    const response = await manage("list");
    const { files } = await response.json() as { files: (Omit<StoredFile, "modified"> & { modified: number })[] };
    return files.map((file) => ({ ...file, modified: new Date(file.modified * 1000) }));
  },

  async remove(fileName) {
    await manage("delete", fileName);
  },
};
