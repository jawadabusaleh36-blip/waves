import { type NextRequest } from "next/server";
import { isAdmin } from "@/lib/auth";
import { isUploadFolder } from "@/lib/content/upload-path";
import { authorizeUpload, usesHostGator } from "@/lib/content/hostgator";

export async function POST(request: NextRequest) {
  if (!(await isAdmin())) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.origin) {
    return Response.json({ error: "Invalid upload origin." }, { status: 403 });
  }

  const folder = request.nextUrl.searchParams.get("folder");
  if (folder !== null && !isUploadFolder(folder)) {
    return Response.json({ error: "Unknown upload folder." }, { status: 400 });
  }

  const kind = request.nextUrl.searchParams.get("kind");
  if (kind !== null && (kind !== "video" || folder !== "works")) {
    return Response.json({ error: "Video uploads are only available for Works." }, { status: 400 });
  }

  return Response.json(usesHostGator ? authorizeUpload(origin, folder ?? undefined, kind ?? undefined) : { url: "/api/admin/upload" }, {
    headers: { "Cache-Control": "no-store" },
  });
}
