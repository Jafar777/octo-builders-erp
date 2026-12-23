// "Paused at the end of the day" lines written before 22 Dec 2026 have no stop time, so the
// history showed when the morning job ran. Works the stop out again with the rule of
// lib/hybridServer.js pauseAfterHours and saves it as data.at (nothing else changes).
//
//   node --env-file=.env --import ./scripts/legacy/register.mjs scripts/auto-pause-times-backfill.mjs [--apply]
import mongoose from "mongoose";
import { connectScriptDB } from "./connect.mjs";
import { HOUR, officeDate, workDayEnd } from "@/lib/gantt";
import { getWorkCalendar, personCalendar } from "@/lib/ganttServer";
import OvertimeRequest from "@/models/OvertimeRequest";
import Task from "@/models/Task";
import TaskActivity from "@/models/TaskActivity";

const apply = process.argv.includes("--apply");
const STARTS = ["start", "self_started", "resume"];
const STOPS = ["pause", "auto_paused", "help", "submit", "undo_start", "cancel", "cancelled"];
await connectScriptDB();
const cal = await getWorkCalendar();
const events = await TaskActivity.find({ type: "auto_paused", "data.at": { $exists: false } }).sort({ createdAt: 1 }).lean();
const stopOf = {};
let skipped = 0;
for (const e of events) {
  const task = await Task.findById(e.task).lean();
  const from = await TaskActivity.findOne({ task: e.task, type: { $in: STARTS }, createdAt: { $lt: e.createdAt } }).sort({ createdAt: -1 }).lean();
  if (!task || !from) { skipped += 1; console.log("skip", String(e._id), task ? `#${task.number} no start` : "task gone"); continue; }
  const pc = await personCalendar(task.assignee, cal);
  const since = from.createdAt.getTime();
  let end = workDayEnd(since, pc);
  const extra = await OvertimeRequest.findOne({ user: task.assignee, date: officeDate(since, pc), status: { $in: ["pending", "approved"] } }, { hours: 1 }).lean();
  if (end && extra?.hours) end += extra.hours * HOUR;
  const at = new Date(end && since < end ? end : since + 4 * HOUR);
  if (at > e.createdAt) { skipped += 1; console.log("skip", `#${task.number}`, "stop after the line itself"); continue; }
  stopOf[String(e._id)] = at;
  console.log(`#${task.number} started ${from.createdAt.toISOString()} logged ${e.createdAt.toISOString()} → stopped ${at.toISOString()}`);
}
// Check: the running time of each task from its history against its counted hours.
for (const id of new Set(events.map((e) => String(e.task)))) {
  const task = await Task.findById(id).lean();
  if (!task) continue;
  let since = null, sum = 0;
  for (const a of await TaskActivity.find({ task: id }).sort({ createdAt: 1 }).lean()) {
    const at = new Date(a.data?.at || stopOf[String(a._id)] || a.createdAt).getTime();
    if (STARTS.includes(a.type)) since ??= at;
    else if (since !== null && STOPS.includes(a.type)) { sum += at - since; since = null; }
  }
  const diff = Math.round((sum - (task.activeMs || 0)) / 60000);
  console.log(`check #${task.number}: history ${(sum / HOUR).toFixed(2)}h counted ${((task.activeMs || 0) / HOUR).toFixed(2)}h ${Math.abs(diff) < 2 ? "OK" : `DIFF ${diff} min (${task.status}, ${task.legacy?.source || "-"})`}`);
}
if (apply) for (const [id, at] of Object.entries(stopOf)) await TaskActivity.updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: { "data.at": at } });
console.log(`${Object.keys(stopOf).length} lines, ${skipped} skipped${apply ? " — saved" : " — dry run"}`);
await mongoose.disconnect();
