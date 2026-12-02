import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/currentUser";
import { fail, forbidden, isObjectId, notFound, readJson } from "@/lib/apiUtils";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { getSettings } from "@/lib/settings";
import { fromLocal } from "@/lib/attendance";
import { cleanAttachments, MEETING_STATUSES } from "@/lib/office";
import { canUseOffice, createItem, dueFor, lookupNames, OFFICE_LINK, serializeMeeting } from "@/lib/officeServer";
import Meeting from "@/models/Meeting";
import Task from "@/models/Task";
import User from "@/models/User";
import { nextNumber } from "@/models/Counter";
import { logActivity, publishTaskChange } from "@/lib/tasks";

const clip = (v, n) => String(v || "").trim().slice(0, n);
const ref = (v) => (isObjectId(v) ? v : null);

// { action, ... }
//   edit     {title, date, time, minutes (length), place, participants, guests, agenda, client, project}
//   status   {to: scheduled|held|cancelled}
//   minutes  {text, share} — the minutes (a meeting with minutes counts as held); share
//            sends them to the participants
//   decision {text, owner, due, as} — a decision from the minutes (CEO change request #11):
//            as "item" (default) a tracked office item; "task" a task in the owner's list;
//            "reminder" the owner (or the organizer) is reminded on its day
export async function PATCH(request, { params }) {
  const user = await getCurrentUser();
  if (!canUseOffice(user)) return forbidden();
  const { id } = await params;
  const meeting = isObjectId(id) ? await Meeting.findById(id) : null;
  if (!meeting) return notFound();
  const b = await readJson(request);
  const tz = (await getSettings()).hr.timezone;

  if (b.action === "edit") {
    if (b.title !== undefined) meeting.title = clip(b.title, 200) || meeting.title;
    if (b.date || b.time) {
      const length = meeting.end - meeting.start;
      const start = fromLocal(b.date, b.time || "10:00", tz);
      if (!start) return fail("invalid_date");
      meeting.start = start;
      meeting.end = new Date(start.getTime() + (Number(b.minutes) ? Number(b.minutes) * 60000 : length));
    } else if (Number(b.minutes)) meeting.end = new Date(meeting.start.getTime() + Math.min(600, Math.max(15, Number(b.minutes))) * 60000);
    for (const f of ["place", "guests", "agenda"]) if (b[f] !== undefined) meeting[f] = clip(b[f], f === "agenda" ? 4000 : 500);
    if (Array.isArray(b.participants)) meeting.participants = [...new Set(b.participants.filter(isObjectId))].slice(0, 200);
    if (b.client !== undefined) meeting.client = ref(b.client);
    if (b.project !== undefined) meeting.project = ref(b.project);
  } else if (b.action === "attach") {
    // Files, pictures, voice notes and links on the meeting (CEO change request #13).
    meeting.attachments = cleanAttachments([...(meeting.attachments || []).map((a) => a.toObject?.() || a), ...(Array.isArray(b.attachments) ? b.attachments : [])].slice(-10));
  } else if (b.action === "detach") {
    meeting.attachments = (meeting.attachments || []).filter((a) => a.url !== b.url);
  } else if (b.action === "status") {
    if (!MEETING_STATUSES.includes(b.to)) return fail("invalid_request");
    meeting.status = b.to;
  } else if (b.action === "minutes") {
    meeting.minutes = clip(b.text, 20000);
    if (meeting.minutes && !meeting.minutesAt) meeting.minutesAt = new Date();
    if (meeting.minutes && meeting.status === "scheduled") meeting.status = "held";
    if (b.share) {
      const to = meeting.participants.map(String).filter((p) => p !== user.id);
      if (to.length) await notify({ type: "office.minutes_shared", recipients: to, actor: user, params: { title: meeting.title }, link: OFFICE_LINK, entityType: "meeting", entityId: meeting._id });
    }
  } else if (b.action === "decision") {
    const text = clip(b.text, 300);
    if (!text) return fail("office_text_required");
    const owner = ref(b.owner);
    const as = ["item", "task", "reminder"].includes(b.as) ? b.as : "item";
    if (as === "task") {
      if (!owner) return fail("office_owner_required");
      const person = await User.findOne({ _id: owner, status: "active" }, { department: 1, name: 1 }).lean();
      if (!person) return fail("invalid_assignee");
      const due = dueFor(b.due, tz) || dueFor("week", tz);
      // A task of its own in the owner's list (no project, no review): done when they finish it.
      const task = await Task.create({
        number: await nextNumber("task"),
        kind: "personal",
        title: text,
        description: `${meeting.title}${meeting.minutes ? `\n\n${meeting.minutes.slice(0, 3000)}` : ""}`,
        department: person.department || null,
        type: "other",
        assignee: owner,
        createdBy: user.id,
        dueAt: due,
      });
      await logActivity(task._id, user, "created", "", { meeting: meeting.title });
      await notify({ type: "task.assigned", recipients: [owner], actor: user, params: { actor: user.name || user.email, number: task.number, title: text }, link: `/dashboard/tasks?task=${task._id}`, entityType: "task", entityId: task._id });
      await publishTaskChange(task).catch(() => {});
      meeting.decisions.push({ text, owner, due, as, task: task._id });
    } else if (as === "reminder") {
      const due = dueFor(b.due, tz) || dueFor("tomorrow", tz);
      // Today's: the owner hears it now (the daily job sends the others on their day).
      const now = due.getTime() - Date.now() < 20 * 3600000;
      meeting.decisions.push({ text, owner: owner || user.id, due, as, reminded: now });
      if (now) await notify({ type: "office.decision_reminder", recipients: [String(owner || user.id)], params: { text, title: meeting.title }, link: OFFICE_LINK, entityType: "meeting", entityId: meeting._id });
    } else {
      const item = await createItem(user, { kind: owner ? "request" : "followup", title: text, details: meeting.title, assignee: owner, due: dueFor(b.due, tz), meeting: meeting._id, client: meeting.client, project: meeting.project });
      meeting.decisions.push({ text, owner, due: item.due, item: item._id, as });
    }
  } else {
    return fail("invalid_request");
  }
  await meeting.save();
  await audit(user, `office.meeting_${b.action}`, { entityType: "meeting", entityId: meeting._id, summary: meeting.title });
  const names = await lookupNames([meeting.toObject()]);
  return NextResponse.json({ meeting: serializeMeeting(meeting.toObject(), names) });
}
