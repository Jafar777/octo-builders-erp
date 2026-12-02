import { PassThrough, Readable } from "node:stream";
import archiver from "archiver";
import { requirePermission } from "@/lib/currentUser";
import { fail, forbidden } from "@/lib/apiUtils";
import { audit } from "@/lib/audit";
import { folderFiles, relOf } from "@/lib/storageAdmin";

// ?folder=<key> → the whole folder as one .zip (to keep a copy before cleaning up).
export async function GET(request) {
  const user = await requirePermission("system.health");
  if (!user) return forbidden();
  const key = new URL(request.url).searchParams.get("folder") || "";
  const files = await folderFiles(key);
  if (!files) return fail("invalid_request");
  if (!files.length) return fail("not_found", 404);
  const zip = archiver("zip", { zlib: { level: 1 } });
  const out = new PassThrough();
  zip.on("error", (err) => out.destroy(err));
  zip.pipe(out);
  for (const f of files) zip.file(f.abs, { name: relOf(f.abs).replace(/^octabuilders\//, "") });
  zip.finalize();
  await audit(user, "storage.folder_downloaded", { entityType: "storage", summary: `${key}: ${files.length} files` });
  return new Response(Readable.toWeb(out), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="octa-${key}-${new Date().toISOString().slice(0, 10)}.zip"`,
    },
  });
}
