import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireStaff } from "@/lib/currentUser";
import { fail, forbidden, notFound, readJson } from "@/lib/apiUtils";
import { audit } from "@/lib/audit";
import { canManageAllData } from "@/lib/allData";
import Trash from "@/models/Trash";
import User from "@/models/User";

// Records deleted from System → All data (kind "record"): kept 30 days, restorable here.
//   GET            → the list, newest first
//   POST { id }    → puts the record back exactly as it was
export async function GET() {
  const user = await requireStaff();
  if (!user || !canManageAllData(user)) return forbidden();
  const items = await Trash.collection.find({ kind: "record" }, { projection: { docs: 0 } }).sort({ deletedAt: -1 }).limit(500).toArray();
  const people = await User.find({ _id: { $in: items.map((i) => i.deletedBy).filter(Boolean) } }, { name: 1, displayName: 1, email: 1 }).lean();
  const names = Object.fromEntries(people.map((p) => [String(p._id), p.displayName || p.name || p.email]));
  return NextResponse.json({
    items: items.map((i) => ({ id: String(i._id), model: i.model || "", label: i.label, deletedBy: names[String(i.deletedBy)] || null, deletedAt: i.deletedAt, purgeAt: i.purgeAt })),
  });
}

export async function POST(request) {
  const user = await requireStaff();
  if (!user || !canManageAllData(user)) return forbidden();
  const { id } = await readJson(request);
  if (!/^[a-f0-9]{24}$/i.test(String(id || ""))) return fail("invalid_request");
  const item = await Trash.collection.findOne({ _id: new mongoose.Types.ObjectId(id), kind: "record" });
  if (!item) return notFound();
  for (const [name, list] of Object.entries(item.docs || {})) {
    const coll = mongoose.connection.collection(name);
    for (const d of list || []) {
      if (await coll.findOne({ _id: d._id }, { projection: { _id: 1 } })) continue;
      await coll.insertOne(d);
    }
  }
  await Trash.collection.deleteOne({ _id: item._id });
  await audit(user, "data.restored", { entityType: item.model || "record", entityId: item.refId, summary: item.label });
  return NextResponse.json({ ok: true });
}
