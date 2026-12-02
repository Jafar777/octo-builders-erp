import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/currentUser";
import { forbidden, isObjectId, notFound } from "@/lib/apiUtils";
import { audit } from "@/lib/audit";
import { isTopRole } from "@/lib/permissions";
import LeaveRequest from "@/models/LeaveRequest";
import OvertimeRequest from "@/models/OvertimeRequest";
import PurchaseRequest from "@/models/PurchaseRequest";
import WorkRequest from "@/models/WorkRequest";

// The CEO deletes any request on the Requests page for good, whatever its state (CEO
// change request #22): leave, overtime, purchase and work requests. Everyone else keeps
// the usual "cancel my pending request".
const MODELS = { leave: LeaveRequest, overtime: OvertimeRequest, purchase: PurchaseRequest, work: WorkRequest };

export async function DELETE(request, { params }) {
  const user = await requireStaff();
  if (!user || !isTopRole(user.role)) return forbidden();
  const { kind, id } = await params;
  const Model = MODELS[kind];
  if (!Model || !isObjectId(id)) return notFound();
  const doc = await Model.findById(id).lean();
  if (!doc) return notFound();
  await Model.deleteOne({ _id: doc._id });
  await audit(user, "orders.deleted", { entityType: kind, entityId: id, summary: [kind, doc.number || doc.title || doc.status].filter(Boolean).join(" · "), details: { status: doc.status } });
  return NextResponse.json({ ok: true });
}
