import fsp from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/currentUser";
import { fail, forbidden, readJson } from "@/lib/apiUtils";
import { audit } from "@/lib/audit";
import { isTopRole } from "@/lib/permissions";
import { filesInUse, folderFiles, relOf, safeUploadPath, urlOf } from "@/lib/storageAdmin";

const LIMIT = 500;

// ?folder=<key> → its files, largest first, each with whether a record still uses it.
export async function GET(request) {
  const user = await requirePermission("system.health");
  if (!user) return forbidden();
  const key = new URL(request.url).searchParams.get("folder") || "";
  const files = await folderFiles(key);
  if (!files) return fail("invalid_request");
  files.sort((a, b) => b.size - a.size);
  const shown = files.slice(0, LIMIT);
  const used = await filesInUse(shown.map((f) => relOf(f.abs)));
  return NextResponse.json({
    total: files.length,
    files: shown.map((f) => {
      const rel = relOf(f.abs);
      return { path: rel, url: urlOf(f.abs), name: path.basename(f.abs), size: f.size, mtime: f.mtime, used: used ? used.has(rel) : null };
    }),
  });
}

// { paths: ["octabuilders/…", …] } → deletes those files. CEO (as themselves) only.
export async function DELETE(request) {
  const user = await requirePermission("system.health");
  if (!user || !isTopRole(user.role) || user.actingAs) return forbidden();
  const { paths } = await readJson(request);
  if (!Array.isArray(paths) || !paths.length || paths.length > 500) return fail("invalid_request");
  let deleted = 0;
  let bytes = 0;
  for (const p of paths) {
    const abs = safeUploadPath(p);
    if (!abs) continue;
    const st = await fsp.stat(abs).catch(() => null);
    if (!st?.isFile()) continue;
    await fsp.rm(abs, { force: true });
    deleted += 1;
    bytes += st.size;
  }
  await audit(user, "storage.files_deleted", { entityType: "storage", summary: `${deleted} files, ${Math.round(bytes / 1024)} KB`, details: { paths: paths.slice(0, 100) } });
  return NextResponse.json({ deleted, bytes });
}
