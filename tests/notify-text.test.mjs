// Every notification text, in both languages: no blanks, no code words, right counts.
import "../scripts/legacy/register.mjs";
import assert from "node:assert/strict";
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:1/none"; // never connected to
const { NOTIFICATION_TYPES, messageOf } = await import("../lib/notify.js");
const { count, day, month, why, officeWhen, cut } = await import("../lib/notifyText.js");
const { taskTitles } = await import("../lib/tasks.js");
const ok = (name, fn) => { fn(); console.log("PASS", name); };

const two = (ar, en) => ({ ar, en });
const base = {
  actor: "Sara", name: two("سلام", "Salam"), person: "Salam", manager: "Yasser", by: "Yasser", employee: two("سلام", "Salam"), role: two("مهندس", "Engineer"),
  number: 12, title: two("مخطط", "Drawing"), code: "#3", text: "نص text", note: "ملاحظة note", reason: "سبب reason", page: "المهام", project: two("مشروع", "Project"), stage: two("مرحلة", "Stage"), client: "Client",
  from: "2026-12-01", to: "2026-12-04", date: "2026-12-23", month: "2026-12", days: 3, hours: 2, n: 1, at: two("الثلاثاء", "Tuesday"), level: two("حرج", "critical"), next: "gm", revision: "01", rejected: 11, root: 10,
  amount: 5, currency: "USD", cost: 9, budget: 8, departments: "A, B", conversation: "Group", skill: two("أ، ب", "a, b"), device: "ZK", milestone: "M", message: "err", need: "need", time: "10:00", place: "", due: 1, overdue: 2, waiting: 3, closed: 4, complaints: 0, stars: 4, pushed: "#1", paused: "#2", kind: "start",
};
ok("every type has both texts, without blanks or code words", () => {
  for (const type of NOTIFICATION_TYPES) for (const extra of [{}, { approved: true }, { late: true, started: true, resumed: true, changed: true, meeting: true, review: true, again: "1", task: 5 }]) {
    const m = messageOf(type, { ...base, ...(type === "task.review_passed" ? { level: "manager" } : {}), ...(type === "task.hours_changed" ? { from: 2, to: 4 } : {}), ...extra });
    for (const lang of ["ar", "en"]) assert.ok(m[lang] && !/undefined|null|NaN|\[object|\$\{|\{\w+\}/.test(m[lang]), `${type} ${lang}: ${m[lang]}`);
    if (!["change.requested"].includes(type)) assert.ok(!/\d{4}-\d{2}/.test(m.ar + m.en), `${type}: raw date in ${m.ar} | ${m.en}`);
  }
});
ok("each text takes its own language", () => {
  const m = messageOf("task.approved", { number: 1, title: two("مخطط", "Drawing") });
  assert.match(m.ar, /مخطط/); assert.match(m.en, /Drawing/);
  assert.deepEqual(taskTitles({ title: "", stage: { name: { ar: "كاد", en: "CAD" } }, project: { name: { ar: "الهامة", en: "AL HAMA" }, code: "" } }), { ar: "كاد · الهامة", en: "CAD · AL HAMA" });
});
ok("counts", () => {
  assert.equal(count(1, "day", "en"), "1 day"); assert.equal(count(3, "day", "en"), "3 days");
  assert.deepEqual([1, 2, 3, 11, 102, 103].map((n) => count(n, "day", "ar")), ["يوم واحد", "يومين", "3 أيام", "11 يوماً", "102 يوماً", "103 أيام"]);
  assert.equal(count(2.5, "hour", "ar"), "2.5 ساعة");
});
ok("reasons that aren't words are left out", () => { assert.equal(why("."), ""); assert.equal(why("0"), ""); assert.equal(why("عاجل"), " — عاجل"); });
ok("dates", () => {
  assert.equal(day("2026-12-23", "en"), "Dec 23, 2026"); assert.match(day("2026-12-23", "ar"), /23 ديسمبر/); assert.match(month("2026-12", "ar"), /ديسمبر/);
  assert.match(officeWhen("2026-12-22T14:30:00Z", "Asia/Damascus").en, /5:30/);
  assert.equal(cut("abcdef", 4), "abc…");
});
ok("a decided request says what really happens", () => {
  const t = (x) => messageOf("task.work_decided", { title: "CAD", note: "", ...x }).en;
  assert.match(t({ kind: "start", approved: true, hours: 3, started: true, paused: "#7" }), /started now and your task #7 is paused/);
  assert.doesNotMatch(t({ kind: "start", approved: true, hours: 3, started: true, paused: "" }), /paused/);
  assert.doesNotMatch(t({ kind: "client", approved: true }), /start work/);
});
const { deviceSilent } = await import("../lib/deviceStatus.js");
const { makeCalendar } = await import("../lib/gantt.js");
const cal = makeCalendar({ hr: { timezone: "Asia/Damascus" }, calendar: { weekend: [5], holidays: [] }, workHours: { workStart: "09:00", workEnd: "17:30", dailyHours: 8.5 } });
ok("device: off overnight is normal, silent through a working day isn't", () => {
  const now = "2026-12-23T05:00:00Z";
  assert.equal(deviceSilent({ lastSeenAt: "2026-12-22T15:00:00Z" }, now, cal), false);
  assert.equal(deviceSilent({ lastSeenAt: "2026-12-22T07:00:00Z" }, now, cal), true);
});
process.exit(0);
