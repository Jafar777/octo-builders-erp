import { gzipSync } from "node:zlib";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/currentUser";
import { fail, forbidden, readJson } from "@/lib/apiUtils";
import { audit } from "@/lib/audit";
import { isTopRole } from "@/lib/permissions";
import { ARCHIVE_KINDS, archiveCutoff } from "@/lib/storageAdmin";

// Archiving old records: first download them (GET ?kind=notifications|audit&months=6 →
// a .json.gz), then remove them from the database (POST { kind, months }).
export async function GET(request) {
  const user = await requirePermission("system.health");
  if (!user) return forbidden();
  const params = new URL(request.url).searchParams;
  const kind = ARCHIVE_KINDS[params.get("kind")];
  if (!kind) return fail("invalid_request");
  const { months, before } = archiveCutoff(params.get("months"));
  const docs = await mongoose.connection.db.collection(kind.collection).find(kind.query(before)).toArray();
  const body = gzipSync(Buffer.from(JSON.stringify({ kind: params.get("kind"), before, months, count: docs.length, docs })));
  return new Response(body, {
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": `attachment; filename="octa-archive-${params.get("kind")}-before-${before.toISOString().slice(0, 10)}.json.gz"`,
    },
  });
}

export async function POST(request) {
  const user = await requirePermission("system.health");
  if (!user || !isTopRole(user.role) || user.actingAs) return forbidden();
  const { kind: key, months: m } = await readJson(request);
  const kind = ARCHIVE_KINDS[key];
  if (!kind) return fail("invalid_request");
  const { months, before } = archiveCutoff(m);
  const r = await mongoose.connection.db.collection(kind.collection).deleteMany(kind.query(before));
  await audit(user, "storage.archived", { entityType: "storage", summary: `${key}: ${r.deletedCount} older than ${months} months` });
  return NextResponse.json({ deleted: r.deletedCount });
}
