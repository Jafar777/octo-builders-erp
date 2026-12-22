import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireStaff } from "@/lib/currentUser";
import { fail, forbidden, notFound, readJson } from "@/lib/apiUtils";
import { audit } from "@/lib/audit";
import { canManageAllData, dataSet, fieldsOf, isHiddenDoc, labelOf, parseValues, refLabels, saveError, showValue, valuesOf } from "@/lib/allData";
import { CODER_ROLE } from "@/lib/permissions";
import { TRASH_DAYS } from "@/lib/trash";
import Trash from "@/models/Trash";

async function load(params) {
  const { set: name, id } = await params;
  const set = dataSet(name);
  if (!set || !/^[a-f0-9]{24}$/i.test(id)) return {};
  const doc = await set.Model.findById(id);
  if (!doc || isHiddenDoc(name, doc)) return {};
  return { name, set, doc };
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// One record: { fields, values, refs }.
export async function GET(request, { params }) {
  const user = await requireStaff();
  if (!user || !canManageAllData(user)) return forbidden();
  const { set, doc } = await load(params);
  if (!doc) return notFound();
  const fields = fieldsOf(set.Model);
  const raw = doc.toObject();
  return NextResponse.json({ id: String(doc._id), label: labelOf(raw), fields, values: valuesOf(raw, fields), refs: await refLabels([raw], fields), createdAt: raw.createdAt || null, updatedAt: raw.updatedAt || null });
}

// { values } → only the fields that changed are written, checked by the schema.
export async function PATCH(request, { params }) {
  const user = await requireStaff();
  if (!user || !canManageAllData(user)) return forbidden();
  const { name, set, doc } = await load(params);
  if (!doc) return notFound();
  const fields = fieldsOf(set.Model);
  const body = await readJson(request);
  const { set: values, error, field } = parseValues(body?.values, fields);
  if (error) return NextResponse.json({ error, field }, { status: 400 });
  if ((name === "User" && values.role === CODER_ROLE) || (name === "Role" && values.key === CODER_ROLE)) return forbidden();
  // Nobody locks themselves out from here.
  if (name === "User" && String(doc._id) === user.id && ((values.role !== undefined && values.role !== doc.role) || (values.status !== undefined && values.status !== doc.status))) {
    return fail("data_own_account", 409);
  }
  const before = valuesOf(doc.toObject(), fields);
  const changes = {};
  for (const [path, v] of Object.entries(values)) {
    const now = showValue(fields.find((f) => f.path === path), v);
    if (same(before[path], now)) continue;
    changes[path] = { from: before[path], to: now };
    doc.set(path, v === undefined ? undefined : v);
  }
  if (!Object.keys(changes).length) return NextResponse.json({ ok: true, changed: 0 });
  try {
    await doc.save();
  } catch (err) {
    return saveError(err);
  }
  await audit(user, "data.updated", {
    entityType: name,
    entityId: doc._id,
    summary: `${name}: ${labelOf(doc.toObject())} (${Object.keys(changes).join(", ").slice(0, 150)})`,
    details: { changes: JSON.parse(JSON.stringify(changes).slice(0, 20000) || "{}") },
  });
  return NextResponse.json({ ok: true, changed: Object.keys(changes).length });
}

// → Deleted items for 30 days (restorable from the All data tab), then erased.
export async function DELETE(request, { params }) {
  const user = await requireStaff();
  if (!user || !canManageAllData(user)) return forbidden();
  const { name, set, doc } = await load(params);
  if (!doc) return notFound();
  if (name === "User" && String(doc._id) === user.id) return fail("data_own_account", 409);
  const raw = await set.Model.collection.findOne({ _id: doc._id });
  const now = new Date();
  await Trash.collection.insertOne({
    kind: "record",
    refId: doc._id,
    label: `${name}: ${labelOf(raw)}`.slice(0, 200),
    counts: { [set.Model.collection.collectionName]: 1 },
    docs: { [set.Model.collection.collectionName]: [raw] },
    model: name,
    deletedBy: new mongoose.Types.ObjectId(user.id),
    deletedAt: now,
    purgeAt: new Date(now.getTime() + TRASH_DAYS * 86400000),
  });
  await set.Model.collection.deleteOne({ _id: doc._id });
  await audit(user, "data.deleted", { entityType: name, entityId: doc._id, summary: `${name}: ${labelOf(raw)}` });
  return NextResponse.json({ ok: true });
}
