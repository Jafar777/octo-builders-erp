import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/currentUser";
import { forbidden } from "@/lib/apiUtils";
import { isTopRole } from "@/lib/permissions";
import { archiveCounts, storageSummary } from "@/lib/storageAdmin";

// The Storage tab (CEO change request #31): sizes of the disk, the upload folders and the
// database, and how many old records could be archived (?months=6).
export async function GET(request) {
  const user = await requirePermission("system.health");
  if (!user) return forbidden();
  const months = new URL(request.url).searchParams.get("months") || 6;
  const [summary, archivable] = await Promise.all([storageSummary(), archiveCounts(months)]);
  return NextResponse.json({ ...summary, archivable, canClean: isTopRole(user.role) && !user.actingAs });
}
