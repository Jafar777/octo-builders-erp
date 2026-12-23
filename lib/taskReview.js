// Reviewing handed-in work, level by level (see lib/reviewFlow): who may review a task
// now, whom to tell, each reviewer's queue, and the decision itself.

import { hasPermission } from "@/lib/currentUser";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { cascadeFrom, getWorkCalendar } from "@/lib/ganttServer";
import { HOUR, taskSpan, workMsBetween } from "@/lib/gantt";
import { checkStageHandoffs } from "@/lib/projects";
import { trackDelays } from "@/lib/projectDelay";
import { reachMilestones } from "@/lib/customerProgress";
import { INTERNAL_LEVELS, pendingLevel, REVIEW_DECISIONS, routedFlags, selfApproves } from "@/lib/reviewFlow";
import { getSettings, getTaskSettings } from "@/lib/settings";
import { localParts } from "@/lib/attendance";
import HrMonth from "@/models/HrMonth";
import { isTopRole } from "@/lib/permissions";
import { insertRedo } from "@/lib/taskSchedule";
import { changeBlockers, enrichTask, logActivity, notifyPredecessorRejected, publishTaskChange, taskTitles } from "@/lib/tasks";
import { nextNumber } from "@/models/Counter";
import Department from "@/models/Department";
import Role from "@/models/Role";
import Task from "@/models/Task";
import User from "@/models/User";
import WorkProject from "@/models/WorkProject";
import { HIDDEN_ROLES } from "@/lib/permissions";
import { headsOf, inDepartments, userDepartments } from "@/lib/scope";
import { activeMerges, mergeLead } from "@/lib/mergeState";
import { cleanAttachments } from "@/lib/office";

const idStr = (v) => (v ? v.toString() : null);
// Older tasks have no level: they wait for the department manager.
const MANAGER_LEVEL = { $in: ["manager", "", null] };

// The GM / CEO: reviewers whose role sees the whole company.
export const isTopReviewer = (user) => Boolean(user?.isStaff && user.scope === "all" && hasPermission(user, "tasks.review"));
// A department manager reviews the work of their departments, and the work of their own
// employees whatever department the work is in (CEO change request #45: a manager
// opening their employee's task from Team tasks could not approve it).
const isDepartmentReviewer = (user, departmentId, assigneeDepartment = null) =>
  Boolean(
    user?.isStaff &&
      user.scope === "department" &&
      hasPermission(user, "tasks.review") &&
      [departmentId, assigneeDepartment].some((d) => d && userDepartments(user).includes(idStr(d)))
  );

async function assigneeDepartment(task) {
  return idStr((await User.findById(task.assignee, { department: 1 }).lean())?.department);
}

// What kind of reviewer the task's employee is: "top" (the GM / CEO), "head" (a department
// manager) or null. Nobody reviews their own work (lib/reviewFlow.js routedFlags).
export async function reviewerKind(userId) {
  const u = userId ? await User.findById(userId, { role: 1 }).lean() : null;
  if (!u) return null;
  const role = await Role.findOne({ key: u.role }, { scope: 1, permissions: 1 }).lean();
  if (!role?.permissions?.includes("tasks.review")) return null;
  return role.scope === "all" ? "top" : role.scope === "department" ? "head" : null;
}

export async function reviewerRoles(scope) {
  // Not the hidden coder role: it isn't asked to review.
  return (await Role.find({ permissions: "tasks.review", scope, key: { $nin: HIDDEN_ROLES } }, { key: 1 }).lean()).map((r) => r.key);
}

async function topReviewers() {
  const roles = await reviewerRoles("all");
  return (await User.find({ status: "active", role: { $in: roles } }, { _id: 1 }).lean()).map((u) => idStr(u._id));
}

// The managers of the work's department and of the employee's own department.
async function departmentReviewers(departmentId, assigneeDept = null) {
  const ids = [...new Set([departmentId, assigneeDept].filter(Boolean).map(idStr))];
  if (!ids.length) return [];
  const roles = await reviewerRoles("department");
  const found = [];
  for (const d of ids) found.push(...(await User.find({ status: "active", ...(await headsOf(d)), role: { $in: roles } }, { _id: 1 }).lean()).map((u) => idStr(u._id)));
  return [...new Set(found)];
}

async function customerOf(task) {
  if (!task.project) return null;
  return idStr((await WorkProject.findById(task.project, { customer: 1 }).lean())?.customer);
}

// Who reviews `task` at `level`. A level nobody holds (a department without a manager,
// a project without a customer) falls to the GM / CEO.
export async function reviewersAt(task, level) {
  let ids = [];
  if (level === "customer") ids = [await customerOf(task)].filter(Boolean);
  else if (level === "manager") ids = await departmentReviewers(task.department, await assigneeDepartment(task));
  if (!ids.length || level === "gm") ids = await topReviewers();
  return ids.filter((id) => id !== idStr(task.assignee));
}

// Can `user` review `task` right now? Returns { level, covers, onBehalf } or null.
export async function reviewAccess(user, task) {
  // Nobody reviews their own work, except the GM / CEO: nobody is above them (their own
  // work handed in before CEO change request #21 waits for them).
  if (!user || task.status !== "submitted" || (idStr(task.assignee) === user.id && !isTopReviewer(user))) return null;
  const level = pendingLevel(task);
  if (!level) return null;
  const top = isTopReviewer(user);
  if (level === "customer") {
    if ((await customerOf(task)) === user.id) return { level, covers: ["customer"], onBehalf: false };
    return top ? { level, covers: ["customer"], onBehalf: true } : null;
  }
  // The GM / CEO's review counts for both internal levels.
  if (top) return { level, covers: INTERNAL_LEVELS, onBehalf: false };
  if (level === "manager" && isDepartmentReviewer(user, task.department, await assigneeDepartment(task))) return { level, covers: ["manager"], onBehalf: false };
  return null;
}

// Mongo filter of the handed-in tasks waiting for `user`'s review, or null.
export async function queueQuery(user) {
  if (!user) return null;
  if (!user.isStaff) {
    const projects = await WorkProject.find({ customer: user.id }, { _id: 1 }).lean();
    if (!projects.length) return null;
    return { status: "submitted", reviewLevel: "customer", project: { $in: projects.map((p) => p._id) } };
  }
  if (!hasPermission(user, "tasks.review")) return null;
  const notMine = { status: "submitted", assignee: { $ne: user.id } };
  if (!isTopReviewer(user)) {
    // Every department they belong to or head (merges, "also manages"), not only their own.
    if (user.scope !== "department" || !userDepartments(user).length) return null;
    // ...and their own employees' work in any department.
    const team = (await User.find({ department: { $in: userDepartments(user) } }, { _id: 1 }).lean()).map((u) => u._id);
    return { ...notMine, reviewLevel: MANAGER_LEVEL, $or: [inDepartments(user), { assignee: { $in: team } }] };
  }
  // The GM / CEO: their own level, plus levels nobody else holds.
  const roles = await reviewerRoles("department");
  // Headed by someone: their own department, or one they also head (merges, "also manages").
  const heads = await User.find({ status: "active", role: { $in: roles } }, { department: 1, managedDepartments: 1 }).lean();
  const managed = [...new Set(heads.flatMap((h) => [h.department, ...(h.managedDepartments || [])]).filter(Boolean).map(String))];
  const unmanaged = await Department.distinct("_id", { _id: { $nin: managed } });
  // Work whose department no longer exists (it was deleted) has no manager either.
  const existing = await Department.distinct("_id");
  const noCustomer = await WorkProject.distinct("_id", { customer: null });
  // A head's own work in a department they head alone (nobody else there can review it:
  // it comes to the GM / CEO, like reviewersAt). A merged department has its lead only.
  const merges = await activeMerges();
  const headsOfDept = {};
  for (const h of heads) {
    for (const d of new Set([h.department, ...(h.managedDepartments || [])].filter(Boolean).map(String))) {
      const lead = mergeLead(merges, d);
      if (!lead || lead === idStr(h._id)) (headsOfDept[d] ||= []).push(idStr(h._id));
    }
  }
  const ownWork = Object.entries(headsOfDept)
    .filter(([, ids]) => ids.length === 1)
    .map(([d, [h]]) => ({ reviewLevel: MANAGER_LEVEL, assignee: h, department: d }));
  return {
    status: "submitted",
    $or: [
      { assignee: user.id, reviewLevel: { $ne: "customer" } },
      { reviewLevel: "gm", assignee: { $ne: user.id } },
      { reviewLevel: MANAGER_LEVEL, department: { $in: [...unmanaged, null] }, assignee: { $ne: user.id } },
      { reviewLevel: MANAGER_LEVEL, department: { $nin: existing }, assignee: { $ne: user.id } },
      ...ownWork,
      { reviewLevel: "customer", $or: [{ project: { $in: noCustomer } }, { project: null }], assignee: { $ne: user.id } },
    ],
  };
}

async function tellReviewers(task, level, actor) {
  const enriched = await enrichTask(task);
  const recipients = await reviewersAt(task, level);
  await notify({
    type: level === "customer" ? "task.customer_review" : "task.submitted",
    recipients,
    actor,
    params: { actor: actor?.name || actor?.email || "", number: task.number, title: taskTitles(enriched) },
    link: `/dashboard/reviews?task=${task._id}`,
    entityType: "task",
    entityId: task._id,
  });
  return recipients;
}

// Handed in: the first review level starts. Returns the people told. A department
// manager's own work goes to the GM / CEO; the GM / CEO's own work is approved at once
// (CEO change requests #20, #21).
export async function startReview(task, actor, now = new Date()) {
  const kind = await reviewerKind(task.assignee);
  task.review = routedFlags(task.review?.toObject ? task.review.toObject() : task.review, kind);
  task.reviews = [];
  if (selfApproves(task.review, kind)) {
    task.reviews.push({ level: "gm", covers: INTERNAL_LEVELS, by: task.assignee, at: now, decision: "approve", notes: "", selfApproved: true });
    task.status = "approved";
    task.reviewLevel = "";
    task.reviewedBy = task.assignee;
    task.reviewedAt = now;
    await task.save();
    await logActivity(task._id, actor, "approved", "", { self: true });
    await reachMilestones(task, actor).catch((err) => console.error("reachMilestones", err));
    const { closeItemsForTask } = await import("@/lib/officeServer");
    await closeItemsForTask(task, actor).catch((err) => console.error("closeItemsForTask", err));
    return [];
  }
  task.reviewLevel = pendingLevel(task) || "manager";
  await task.save();
  return tellReviewers(task, task.reviewLevel, actor);
}

const roundStars = (list) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0);

// A review decision. body = { decision: approve|reject, stars, ratings[], notes,
// rejectCause, redoHours }. Returns { error, status } or { task, revisionTaskId, done }.
export async function reviewTask(user, task, body, now = new Date()) {
  const access = await reviewAccess(user, task);
  if (!access) return { error: task.status === "submitted" ? "forbidden" : "not_submitted", status: task.status === "submitted" ? 403 : 409 };
  if (!REVIEW_DECISIONS.includes(body.decision)) return { error: "invalid_request", status: 400 };
  // Held: a client change to work it builds on isn't ready yet.
  if ((await changeBlockers(task)).length) return { error: "waiting_client_change", status: 409 };
  // "Accept if the CEO accepts": the department manager's, while the task doesn't go to
  // the CEO already (the CEO's own review covers it).
  const escalate = body.decision === "approve_ceo";
  if (escalate && (access.level !== "manager" || access.covers.includes("gm"))) return { error: "invalid_request", status: 400 };
  const approve = body.decision === "approve" || escalate;
  const customer = access.level === "customer" && !access.onBehalf;

  // Every approval carries 1–5 stars; a rejection carries none (only its mistakes).
  const stars = approve ? Math.round(Number(body.stars)) : 0;
  const validStars = stars >= 1 && stars <= 5;
  if (approve && !validStars) return { error: "stars_required", status: 400 };
  // Rating tags are the team's own (KPIs): the customer gives stars and notes.
  const settings = await getTaskSettings();
  // An approval takes the good tags only, a rejection the mistakes only.
  const validTags = new Set(settings.ratingTags.filter((r) => (r.kind === "error") !== approve).map((r) => r.key));
  const ratings = customer ? [] : [...new Set((Array.isArray(body.ratings) ? body.ratings : []).filter((r) => validTags.has(r)))];
  const notes = String(body.notes || "").slice(0, 2000);
  // Voice notes and other attachments with the notes (#70): staff reviewers only (the
  // files live in a staff-only folder).
  const attachments = user.isStaff ? cleanAttachments(body.attachments) : [];
  // The GM / CEO may give the redo its working hours (default: the original task's).
  const planner = user.isStaff && user.scope === "all" && hasPermission(user, "projects.manage");
  let redoHours = null;
  if (!approve && planner && body.redoHours != null && body.redoHours !== "") {
    redoHours = Math.round(Number(body.redoHours) * 2) / 2;
    if (!(redoHours >= 0.5 && redoHours <= 200)) return { error: "invalid_task_hours", status: 400 };
  }
  const rejectCause = approve ? "" : customer || access.level === "customer" ? "customer" : ["employee", "management", "project"].includes(body.rejectCause) ? body.rejectCause : "employee";

  task.reviews.push({
    level: access.level,
    covers: access.covers,
    by: user.id,
    at: now,
    decision: approve ? "approve" : "reject",
    stars: validStars ? stars : 0,
    ratings,
    notes,
    attachments,
    rejectCause,
    onBehalf: access.onBehalf,
    escalated: escalate,
  });
  // Now it also waits for the CEO: their accept approves it, their reject rejects it.
  if (escalate) task.ceoApproval = true;
  const next = approve ? pendingLevel(task) : null;
  const enriched = await enrichTask(task);
  const title = taskTitles(enriched);

  // Approved at this level, another level still to review.
  if (next) {
    task.reviewLevel = next;
    await task.save();
    await logActivity(task._id, user, "review_passed", notes, { level: access.level, stars: validStars ? stars : 0, next, attachments });
    const told = await tellReviewers(task, next, user);
    await notify({
      type: "task.review_passed",
      recipients: [idStr(task.assignee)],
      actor: user,
      params: { number: task.number, title, level: access.level, next },
      link: `/dashboard/tasks?task=${task._id}`,
      entityType: "task",
      entityId: task._id,
    });
    await publishTaskChange(task, [user.id, ...told]);
    return { task: await enrichTask(task), revisionTaskId: null, done: false };
  }

  // The final decision: the task's summary follows it.
  const approvals = task.reviews.filter((r) => r.decision === "approve");
  task.status = approve ? "approved" : "rejected";
  task.reviewLevel = "";
  task.reviewedBy = user.id;
  task.reviewedAt = now;
  task.stars = approve ? roundStars(approvals.map((r) => r.stars).filter((s) => s > 0)) : validStars ? stars : 0;
  task.ratings = approve ? [...new Set(approvals.flatMap((r) => r.ratings || []))] : ratings;
  task.headNotes = approve ? approvals.map((r) => r.notes).filter(Boolean).join("\n\n") : notes;
  task.rejectCause = rejectCause;
  await task.save();
  await logActivity(task._id, user, approve ? "approved" : "rejected", notes, { ratings, stars: task.stars, rejectCause, level: access.level, attachments });
  await audit(user, approve ? "task.approved" : "task.rejected", { entityType: "task", entityId: task._id, summary: `#${task.number}` });

  let revisionTask = null;
  if (approve) {
    // Payment stages / milestones waiting for this task may be reached now.
    await reachMilestones(task, user).catch((err) => console.error("reachMilestones", err));
    // An executive office request made into this task is done now (the office hears it).
    const { closeItemsForTask } = await import("@/lib/officeServer");
    await closeItemsForTask(task, user).catch((err) => console.error("closeItemsForTask", err));
    await notify({
      type: "task.approved",
      recipients: [idStr(task.assignee)],
      actor: user,
      params: { number: task.number, title },
      link: `/dashboard/tasks?task=${task._id}`,
      entityType: "task",
      entityId: task._id,
    });
  } else {
    // Rejection opens the next revision for the same person — the Excel "طلبات التعديلات".
    // The redo gets the same reviewers as the original and its hours (the GM / CEO may
    // give it other hours), and goes straight into the employee's schedule, pushing
    // their other planned tasks later. Its due time follows from the hours.
    const cal = await getWorkCalendar();
    const span = taskSpan(task);
    const hours = redoHours || task.maxHours || task.estimatedHours || Math.max(0.5, Math.round((workMsBetween(span.start, span.end, cal) / HOUR) * 2) / 2);
    revisionTask = await Task.create({
      number: await nextNumber("task"),
      kind: task.project && task.stage ? "revision" : task.kind,
      title: task.title,
      project: task.project,
      item: task.item || null,
      stage: task.stage,
      department: task.department,
      type: task.type,
      assignee: task.assignee,
      createdBy: user.id,
      priority: task.priority,
      revision: task.revision + 1,
      revisionCause: rejectCause,
      previousTask: task._id,
      maxHours: hours,
      estimatedHours: hours,
      dueManual: true,
      description: notes,
      review: { manager: task.review?.manager ?? true, gm: Boolean(task.review?.gm), customer: Boolean(task.review?.customer) },
      // The redone work goes out for the same external review (a fresh one).
      externalReview: { hours: task.externalReview?.hours || 0 },
    });
    // Moves of the team's plan are the system's when a customer rejects, not the customer's.
    const planActor = user.isStaff ? user : null;
    await insertRedo(revisionTask, hours, cal, planActor);
    // Tasks waiting for the rejected task now wait for its redo (and move after it).
    await Task.updateMany({ dependsOn: task._id }, { $set: { "dependsOn.$": revisionTask._id } });
    // The same for work held for a client change, and work it doesn't affect.
    await Task.updateMany({ waitsForChange: task._id }, { $set: { "waitsForChange.$": revisionTask._id } });
    await Task.updateMany({ changeExempt: task._id }, { $addToSet: { changeExempt: revisionTask._id } });
    await cascadeFrom([revisionTask._id], cal, planActor);
    await notifyPredecessorRejected(task, revisionTask, notify);
    await logActivity(revisionTask._id, user, "created", notes, { revisionOf: task.number, attachments });
    await notify({
      type: customer ? "task.customer_rejected" : "task.rejected",
      recipients: [idStr(task.assignee)],
      actor: user,
      params: { number: task.number, title, revision: String(revisionTask.revision).padStart(2, "0") },
      link: `/dashboard/tasks?task=${revisionTask._id}`,
      entityType: "task",
      entityId: revisionTask._id,
    });
    // The team hears when the customer turns work down.
    if (customer) {
      await notify({
        type: "task.customer_rejected",
        recipients: (await topReviewers()).filter((id) => id !== idStr(task.assignee)),
        actor: user,
        params: { number: task.number, title, revision: String(revisionTask.revision).padStart(2, "0") },
        link: `/dashboard/tasks?task=${revisionTask._id}`,
        entityType: "task",
        entityId: revisionTask._id,
      });
    }
    await publishTaskChange(revisionTask);
  }

  await publishTaskChange(task, [user.id]);
  // The next tasks and stages were released when the work was handed in. A rejection
  // locks the stages after it again until the redo is handed in.
  if (task.project && task.stage) await checkStageHandoffs(task.project, user.isStaff ? user : null);
  await trackDelays({ cause: approve ? "approved" : "rejected", task, note: approve ? "" : notes }, user.isStaff ? user : null);
  return { task: await enrichTask(task), revisionTaskId: revisionTask ? idStr(revisionTask._id) : null, done: true };
}

// What a customer sees of a task: the work to review, not the team's internal data
// (ratings, the team's reviews, hours, KPIs).
export function customerTask(t) {
  return {
    id: t.id,
    number: t.number,
    kind: t.kind,
    title: t.title,
    revision: t.revision,
    project: t.project,
    stage: t.stage,
    status: t.status,
    reviewLevel: t.reviewLevel,
    assignee: t.assignee ? { id: t.assignee.id, name: t.assignee.name, avatarUrl: t.assignee.avatarUrl } : null,
    submittedAt: t.submittedAt,
    deliveryLink: t.deliveryLink,
    deliveryFiles: t.deliveryFiles || [],
    attachments: t.attachments,
    employeeNotes: t.employeeNotes,
  };
}

// ---------- changing a review afterwards ----------
// The details of a review can change (stars, tags, notes, attachments, the reject cause);
// the decision can't: the system already acted on it (the redo, the next level, the next
// stage, payments). Who: the reviewer, or the CEO. Until the HR month the task was handed
// in is closed — the KPI reads these live until then (lib/kpi/engine.js).

const ACTIVE_REDO = ["todo", "in_progress", "on_hold", "help", "cancelled"];
const sameAt = (a, b) => a && b && new Date(a).getTime() === new Date(b).getTime();

async function taskMonthClosed(task) {
  if (!task.submittedAt) return false;
  const tz = (await getSettings()).hr.timezone;
  const month = localParts(new Date(task.submittedAt), tz).date.slice(0, 7);
  return Boolean((await HrMonth.findOne({ month }, { closed: 1 }).lean())?.closed);
}

const canEditOne = (user, r) => !r.selfApproved && (idStr(r.by) === user.id || (user.isStaff && isTopRole(user.role)));

// The `at` of every review of `task` this user may still change.
export async function editableReviews(user, task) {
  const mine = (task.reviews || []).filter((r) => canEditOne(user, r));
  if (!mine.length || (await taskMonthClosed(task))) return [];
  return mine.map((r) => new Date(r.at).toISOString());
}

// body = { at, stars, ratings[], notes, attachments[], rejectCause }
export async function editReview(user, task, body) {
  const r = (task.reviews || []).find((x) => sameAt(x.at, body.at));
  if (!r) return { error: "not_found", status: 404 };
  if (!canEditOne(user, r)) return { error: "forbidden", status: 403 };
  if (await taskMonthClosed(task)) return { error: "review_month_closed", status: 409 };
  const approve = r.decision === "approve";
  const customer = r.level === "customer" && !r.onBehalf;

  const stars = approve ? Math.round(Number(body.stars)) : 0;
  if (approve && !(stars >= 1 && stars <= 5)) return { error: "stars_required", status: 400 };
  const settings = await getTaskSettings();
  const validTags = new Set(settings.ratingTags.filter((x) => (x.kind === "error") !== approve).map((x) => x.key));
  const ratings = customer ? [] : [...new Set((Array.isArray(body.ratings) ? body.ratings : []).filter((x) => validTags.has(x)))];
  const notes = String(body.notes ?? r.notes ?? "").slice(0, 2000);
  const attachments = user.isStaff && body.attachments !== undefined ? cleanAttachments(body.attachments) : r.attachments || [];

  // The reject cause decides whose fault the redo is; it changes until the redo is handed in.
  let rejectCause = r.rejectCause;
  let redo = null;
  const wanted = body.rejectCause;
  if (!approve && r.level !== "customer" && wanted !== undefined && wanted !== r.rejectCause) {
    if (!["employee", "management", "project"].includes(wanted)) return { error: "invalid_request", status: 400 };
    // Its redo (help requests point back to the task too).
    redo = await Task.findOne({ previousTask: task._id, kind: { $ne: "help" }, revision: { $gt: task.revision || 0 } }).sort({ revision: -1 });
    if (redo && !ACTIVE_REDO.includes(redo.status)) return { error: "review_cause_locked", status: 409 };
    rejectCause = wanted;
  }

  const from = { stars: r.stars || 0, ratings: [...(r.ratings || [])], notes: r.notes || "", rejectCause: r.rejectCause || "", attachments: (r.attachments || []).length };
  r.stars = stars;
  r.ratings = ratings;
  r.notes = notes;
  r.attachments = attachments;
  r.rejectCause = rejectCause;
  r.editedAt = new Date();
  r.editedBy = user.id;
  task.markModified("reviews");

  // The task's summary follows its reviews, as when it was decided.
  const last = task.reviews[task.reviews.length - 1];
  if (task.status === "approved") {
    const approvals = task.reviews.filter((x) => x.decision === "approve");
    task.stars = roundStars(approvals.map((x) => x.stars).filter((x) => x > 0));
    task.ratings = [...new Set(approvals.flatMap((x) => x.ratings || []))];
    task.headNotes = approvals.map((x) => x.notes).filter(Boolean).join("\n\n");
  } else if (task.status === "rejected" && last === r) {
    task.stars = 0;
    task.ratings = ratings;
    task.headNotes = notes;
    task.rejectCause = rejectCause;
  }
  await task.save();
  if (redo && redo.revisionCause === from.rejectCause) {
    redo.revisionCause = rejectCause;
    await redo.save();
    await publishTaskChange(redo);
  }

  const to = { stars, ratings, notes, rejectCause, attachments: attachments.length };
  await logActivity(task._id, user, "review_edited", notes, { level: r.level, decision: r.decision, from, to });
  await audit(user, "task.review_edited", { entityType: "task", entityId: task._id, summary: `#${task.number}` });
  await publishTaskChange(task);
  return { task: await enrichTask(task) };
}
