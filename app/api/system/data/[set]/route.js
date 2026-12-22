import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/currentUser";
import { forbidden, notFound, readJson } from "@/lib/apiUtils";
import { audit } from "@/lib/audit";
import { canManageAllData, dataSet, fieldsOf, hiddenFilter, labelOf, parseValues, refLabels, saveError, searchFilter, valuesOf } from "@/lib/allData";
import { CODER_ROLE } from "@/lib/permissions";

const PAGE = 50;

// ?q=&page=  → { fields, rows: [{ id, label, values }], total, refs }   (newest first)
// ?options=1&q= → [{ id, label }] for pickers (up to 50 matches)
export async function GET(request, { params }) {
  const user = await requireStaff();
  if (!user || !canManageAllData(user)) return forbidden();
  const { set: name } = await params;
  const set = dataSet(name);
  if (!set) return notFound();
  const url = new URL(request.url).searchParams;
  const fields = fieldsOf(set.Model);
  const filter = { ...hiddenFilter(name), ...searchFilter(url.get("q"), fields) };
  const sort = set.Model.schema.path("createdAt") ? { createdAt: -1, _id: -1 } : { _id: -1 };
  const coll = set.Model.collection;
  if (url.get("options")) {
    const list = await coll.find(filter).sort(sort).limit(50).toArray();
    return NextResponse.json({ options: list.map((d) => ({ id: String(d._id), label: labelOf(d) })) });
  }
  const page = Math.max(0, Number(url.get("page")) || 0);
  const [total, docs] = await Promise.all([coll.countDocuments(filter), coll.find(filter).sort(sort).skip(page * PAGE).limit(PAGE).toArray()]);
  return NextResponse.json({
    name,
    fields,
    total,
    page,
    pageSize: PAGE,
    refs: await refLabels(docs, fields),
    rows: docs.map((d) => ({ id: String(d._id), label: labelOf(d), createdAt: d.createdAt || null, values: valuesOf(d, fields) })),
  });
}

// { values } → a new record, checked by its schema.
export async function POST(request, { params }) {
  const user = await requireStaff();
  if (!user || !canManageAllData(user)) return forbidden();
  const { set: name } = await params;
  const set = dataSet(name);
  if (!set) return notFound();
  const fields = fieldsOf(set.Model);
  const body = await readJson(request);
  const { set: values, error, field } = parseValues(body?.values, fields);
  if (error) return NextResponse.json({ error, field }, { status: 400 });
  if ((name === "User" && values.role === CODER_ROLE) || (name === "Role" && values.key === CODER_ROLE)) return forbidden();
  const doc = new set.Model();
  for (const [path, v] of Object.entries(values)) if (v !== undefined) doc.set(path, v);
  try {
    await doc.save();
  } catch (err) {
    return saveError(err);
  }
  await audit(user, "data.created", { entityType: name, entityId: doc._id, summary: `${name}: ${labelOf(doc.toObject())}` });
  return NextResponse.json({ id: String(doc._id) });
}
