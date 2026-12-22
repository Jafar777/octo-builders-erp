// A paused task isn't late for the time its employee spent working on other tasks (CEO,
// 22 Dec 2026): pausing to do other work is still work. Time paused with nothing else
// running (stopped, idle) still counts as delay.
//
// The other work is read from the task timelines (TaskActivity): start / self_started /
// resume start a task's clock; pause / auto_paused / help / submit / cancel /
// undo_start / reassigned stop it. Overlapping work (a meeting alongside a task) counts
// once. When the task leaves its pause (resume, hand-in) its due time and promise move
// later by that much working time (applyPauseCredit).
import { addWorkHours, workMsBetween } from "@/lib/gantt";
import Task from "@/models/Task";
import TaskActivity from "@/models/TaskActivity";

const HOUR = 3600000;
const STARTS = ["start", "self_started", "resume"];
const STOPS = ["pause", "auto_paused", "help", "submit", "cancel", "cancelled", "undo_start", "reassigned"];
const S = (v) => (v ? v.toString() : "");

// Working time (the person's working hours, `pc`) an employee had another task's clock
// running inside [from, to], in ms. Only working hours count, so a timer left running
// overnight (or an end-of-day stop logged the next morning) adds nothing.
export async function busyMs(assigneeId, exceptTaskId, from, to, pc) {
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  if (!assigneeId || !(b > a)) return 0;
  const others = await Task.find(
    {
      assignee: assigneeId,
      _id: { $ne: exceptTaskId },
      $and: [{ $or: [{ submittedAt: null }, { submittedAt: { $gte: new Date(a) } }] }, { $or: [{ activeMs: { $gt: 0 } }, { lastResumedAt: { $ne: null } }] }],
    },
    { _id: 1, status: 1 }
  ).lean();
  if (!others.length) return 0;
  const events = await TaskActivity.find({ task: { $in: others.map((t) => t._id) }, type: { $in: [...STARTS, ...STOPS] }, createdAt: { $lte: new Date(b) } }, { task: 1, type: 1, data: 1, createdAt: 1 })
    .sort({ createdAt: 1 })
    .lean();
  const byTask = {};
  for (const e of events) (byTask[S(e.task)] ||= []).push(e);
  const spans = [];
  for (const t of others) {
    let since = null;
    for (const e of byTask[S(t._id)] || []) {
      // The end-of-day stop is logged a little later than the moment the clock stopped.
      const at = new Date(e.data?.at || e.createdAt).getTime();
      if (STARTS.includes(e.type)) since ??= at;
      else if (since !== null) {
        spans.push([since, at]);
        since = null;
      }
    }
    // Still running now.
    if (since !== null && t.status === "in_progress") spans.push([since, b]);
  }
  // Union of the spans, inside [a, b].
  const clipped = spans.map(([s, e]) => [Math.max(s, a), Math.min(e, b)]).filter(([s, e]) => e > s).sort((x, y) => x[0] - y[0]);
  let total = 0;
  let cur = null;
  for (const [s, e] of clipped) {
    if (!cur || s > cur[1]) {
      if (cur) total += workMsBetween(cur[0], cur[1], pc);
      cur = [s, e];
    } else cur[1] = Math.max(cur[1], e);
  }
  if (cur) total += workMsBetween(cur[0], cur[1], pc);
  return total;
}

// Called with the task still paused (status on_hold / help, pausedAt set), before the
// transition that ends the pause. Moves dueAt and promisedAt later by the working time
// spent on other tasks during this pause and returns { hours, from, to } (or null).
export async function applyPauseCredit(task, now, pc) {
  if (!task.pausedAt || !task.dueAt || !["on_hold", "help"].includes(task.status)) return null;
  const ms = await busyMs(task.assignee, task._id, task.pausedAt, now, pc);
  if (ms < 60000) return null;
  const hours = ms / HOUR;
  const from = task.dueAt;
  task.dueAt = new Date(addWorkHours(task.dueAt.getTime(), hours, pc));
  if (task.promisedAt) task.promisedAt = new Date(addWorkHours(task.promisedAt.getTime(), hours, pc));
  task.pauseCreditMs = (task.pauseCreditMs || 0) + ms;
  if (task.dueAt > now) {
    task.overdueNotified = false;
    task.dueReminderSent = false;
  }
  return { hours: Math.round(hours * 100) / 100, from, to: task.dueAt };
}

// For screens: is a paused task late right now, counting the other work so far?
export async function pausedLate(task, pc, now = Date.now()) {
  if (!task.dueAt || now <= new Date(task.dueAt).getTime()) return false;
  const ms = task.pausedAt ? await busyMs(task.assignee, task._id, task.pausedAt, now, pc) : 0;
  return now > addWorkHours(new Date(task.dueAt).getTime(), ms / HOUR, pc);
}
