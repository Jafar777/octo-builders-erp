// Paused while working on other tasks, before that stopped counting as delay (CEO, 22 Dec
// 2026, lib/pauseCredit.js): finds handed-in or resumed tasks whose pauses overlapped the
// employee's other work, and moves their due time / promise later by that working time.
//
//   node --env-file=.env --import ./scripts/legacy/register.mjs scripts/pause-credit-backfill.mjs [--since 2026-12-01]
//        shows what it would change
//   … --apply --task <taskId>[,<taskId>…]      changes those tasks only
import mongoose from "mongoose";
import { connectScriptDB } from "./connect.mjs";
import { addWorkHours } from "@/lib/gantt";
import { cascadeFrom, clearOverlaps, getWorkCalendar, personCalendar } from "@/lib/ganttServer";
import { busyMs } from "@/lib/pauseCredit";
import { ACTIVE_STATUSES, logActivity, publishTaskChange } from "@/lib/tasks";
import Task from "@/models/Task";
import TaskActivity from "@/models/TaskActivity";
import User from "@/models/User";

const HOUR = 3600000;
const arg = (k) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : null;
};
const apply = process.argv.includes("--apply");
const only = (arg("--task") || "").split(",").filter(Boolean);
const since = new Date(arg("--since") || "2026-11-01");

await connectScriptDB();
const cal = await getWorkCalendar();
const ids = only.length ? only.map((x) => new mongoose.Types.ObjectId(x)) : await TaskActivity.distinct("task", { type: { $in: ["pause", "auto_paused", "help"] }, createdAt: { $gte: since } });
const tasks = await Task.find({ _id: { $in: ids }, kind: { $ne: "meeting" }, pauseCreditMs: { $in: [0, null] } });
const rows = [];
for (const task of tasks) {
  const events = await TaskActivity.find({ task: task._id, type: { $in: ["pause", "auto_paused", "help", "resume", "submit"] } }, { type: 1, data: 1, createdAt: 1 }).sort({ createdAt: 1 }).lean();
  const pc = await personCalendar(task.assignee, cal);
  let pausedAt = null;
  let ms = 0;
  const parts = [];
  for (const e of events) {
    const at = new Date(e.data?.at || e.createdAt);
    if (["pause", "auto_paused", "help"].includes(e.type)) pausedAt ??= at;
    else if (pausedAt) {
      const b = await busyMs(task.assignee, task._id, pausedAt, at, pc);
      if (b >= 60000) parts.push({ from: pausedAt, to: at, hours: Math.round((b / HOUR) * 100) / 100 });
      ms += b;
      pausedAt = null;
    }
  }
  if (ms < 60000 || !task.dueAt) continue;
  const dueTo = new Date(addWorkHours(task.dueAt.getTime(), ms / HOUR, pc));
  const promTo = task.promisedAt ? new Date(addWorkHours(task.promisedAt.getTime(), ms / HOUR, pc)) : null;
  const ref = task.submittedAt || null;
  const user = await User.findById(task.assignee, { name: 1 }).lean();
  rows.push({ task, user: user?.name, ms, parts, dueTo, promTo, lateBefore: ref ? ref > task.dueAt : null, lateAfter: ref ? ref > dueTo : null });
}
rows.sort((a, b) => (b.task.submittedAt || b.task.updatedAt) - (a.task.submittedAt || a.task.updatedAt));
for (const r of rows) {
  const t = r.task;
  console.log(`#${t.number} ${t._id} ${r.user} status=${t.status} credit=${(r.ms / HOUR).toFixed(2)}h due ${t.dueAt.toISOString()} → ${r.dueTo.toISOString()} submitted=${t.submittedAt?.toISOString() || "—"} late ${r.lateBefore} → ${r.lateAfter}`);
  for (const p of r.parts) console.log(`    paused ${p.from.toISOString()} … ${p.to.toISOString()}: ${p.hours}h on other work`);
  if (apply && only.includes(String(t._id))) {
    const from = t.dueAt;
    t.dueAt = r.dueTo;
    if (r.promTo) t.promisedAt = r.promTo;
    t.pauseCreditMs = r.ms;
    await t.save();
    await logActivity(t._id, null, "pause_credit", "", { hours: Math.round((r.ms / HOUR) * 100) / 100, from, to: r.dueTo, backfill: true });
    // Work still going: the plan after it makes room, as on a resume.
    if (ACTIVE_STATUSES.includes(t.status)) {
      const moved = await clearOverlaps(t.assignee, cal, null);
      await cascadeFrom([t._id, ...moved], cal, null);
      await publishTaskChange(t);
    }
    console.log("    APPLIED");
  }
}
console.log(`${rows.length} task(s)`);
await mongoose.disconnect();
