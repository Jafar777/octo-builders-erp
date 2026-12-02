import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/currentUser";
import { fail, forbidden, isObjectId, notFound, readJson } from "@/lib/apiUtils";
import { audit } from "@/lib/audit";
import Client from "@/models/Client";
import ProjectIntake from "@/models/ProjectIntake";
import { isTopRole } from "@/lib/permissions";

async function load(params) {
  const user = await requirePermission("finance.manage");
  if (!user) return { error: forbidden() };
  const { id } = await params;
  const client = isObjectId(id) ? await Client.findById(id) : null;
  return client ? { user, client } : { error: notFound() };
}

export async function PATCH(request, { params }) {
  const { user, client, error } = await load(params);
  if (error) return error;
  const body = await readJson(request);
  const name = String(body.name ?? client.name).trim().slice(0, 150);
  if (!name) return fail("name_required");
  client.set({
    name,
    phone: String(body.phone ?? client.phone).slice(0, 40),
    email: String(body.email ?? client.email).slice(0, 120),
    notes: String(body.notes ?? client.notes).slice(0, 1000),
  });
  await client.save();
  await audit(user, "finance.client_updated", { entityType: "client", entityId: client._id, summary: name });
  return NextResponse.json({ ok: true });
}

// Records that name a client. Deleting a client in use is the CEO's (CEO change request
// #24): with ?force=1 the client goes and these records stay, without the client.
const USES = ["FinanceEntry", "Invoice", "Correspondence", "Interaction", "Lead", "Meeting", "OfficeItem"];
async function models() {
  return Promise.all(USES.map(async (n) => (await import(`@/models/${n}`)).default));
}

export async function DELETE(request, { params }) {
  const { user, client, error } = await load(params);
  if (error) return error;
  const list = await models();
  const counts = await Promise.all(list.map((M) => M.countDocuments({ client: client._id })));
  const used = counts.reduce((a, b) => a + b, 0);
  const force = new URL(request.url).searchParams.get("force") === "1";
  if (used && !(force && isTopRole(user.role))) return fail("client_in_use", 409, { count: used, canForce: isTopRole(user.role) });
  if (used) await Promise.all(list.map((M) => M.updateMany({ client: client._id }, { $set: { client: null } })));
  await ProjectIntake.updateMany({ "finance.client": client._id }, { $set: { "finance.client": null } }).catch(() => {});
  await client.deleteOne();
  await audit(user, "finance.client_deleted", { entityType: "client", entityId: client._id, summary: client.name, details: { unlinked: used } });
  return NextResponse.json({ ok: true, unlinked: used });
}
