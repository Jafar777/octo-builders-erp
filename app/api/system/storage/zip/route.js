import { PassThrough, Readable } from "node:stream";
import archiver from "archiver";
import { requirePermission } from "@/lib/currentUser";
import { fail, forbidden, readJson } from "@/lib/apiUtils";
import { audit } from "@/lib/audit";
import fsp from "node:fs/promises";
import { isTopRole } from "@/lib/permissions";
import { folderFiles, relOf, safeUploadPath } from "@/lib/storageAdmin";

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

// { paths: ["octabuilders/…", …] } → just those files as one .zip: the first step of
// "archive selected" (CEO change request #51) — the page deletes them once the copy is
// saved. CEO (as themselves) only, like deleting.
export async function POST(request) {
  const user = await requirePermission("system.health");
  if (!user || !isTopRole(user.role) || user.actingAs) return forbidden();
  const { paths } = await readJson(request);
  if (!Array.isArray(paths) || !paths.length || paths.length > 500) return fail("invalid_request");
  const files = [];
  for (const p of paths) {
    const abs = safeUploadPath(p);
    if (!abs) continue;
    const st = await fsp.stat(abs).catch(() => null);
    if (st?.isFile()) files.push(abs);
  }
  if (!files.length) return fail("not_found", 404);
  const zip = archiver("zip", { zlib: { level: 1 } });
  const out = new PassThrough();
  zip.on("error", (err) => out.destroy(err));
  zip.pipe(out);
  for (const abs of files) zip.file(abs, { name: relOf(abs).replace(/^octabuilders\//, "") });
  zip.finalize();
  await audit(user, "storage.files_archived", { entityType: "storage", summary: `${files.length} files` });
  return new Response(Readable.toWeb(out), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="octa-archive-${new Date().toISOString().slice(0, 10)}.zip"`,
    },
  });
}
