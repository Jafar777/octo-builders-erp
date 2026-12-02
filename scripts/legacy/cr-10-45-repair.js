// One-off data repair for the CEO's change requests #10–#45 (run with mongosh):
//   docker exec -i mongo mongosh -u … --authenticationDatabase admin <db> --quiet --eval 'var APPLY=false' --file - < this file
// APPLY=false (default) only prints what would change.
//
// 1. Two departments were deleted on 2026-11-26 ("Interior Design" …807f and
//    "Real-Estate Developers" …8080) while 44 projects, ~1,900 tasks and templates still
//    pointed at them, so nobody's department matched (heads couldn't manage or review,
//    reviews got stuck — #19, #20, #21, #23, #26, #45). Each project moves to the
//    department of the people who did most of its work (else the Design Department);
//    its tasks follow it; the rest go to their assignee's department.
// 2. Yasser still "managed" the deleted department: removed.
// 3. Work handed in by department heads waited for themselves at the manager step: it
//    now goes straight to the GM / CEO step (as new hand-ins do — lib/taskReview startReview).
// 4. Notifications that read "undefined …": the sender's name is put back.
// 5. Appearance is now a page the Roles page can turn off (#33): roles with a page list
//    that had it implicitly get it explicitly, so nobody loses it by the change.
/* global db, ObjectId, print, APPLY */
const apply = typeof APPLY !== "undefined" && APPLY === true;
const DEAD = [ObjectId("6abd188a3879e7f4e42b807f"), ObjectId("6abd188a3879e7f4e42b8080")];
const DESIGN = ObjectId("6af58977126fa732232f5f58");
const hex = (x) => (x ? x.toHexString() : "");
const live = new Set(db.departments.find({}, { _id: 1 }).toArray().map((d) => hex(d._id)));
if (DEAD.some((d) => live.has(hex(d)))) throw new Error("a 'deleted' department exists again — stop");
if (!live.has(hex(DESIGN))) throw new Error("Design Department missing — stop");

const users = Object.fromEntries(db.users.find({}, { department: 1, name: 1, nameAr: 1, email: 1 }).toArray().map((u) => [hex(u._id), u]));
const deptOfUser = (id) => {
  const d = id && users[hex(id)]?.department;
  return d && live.has(hex(d)) ? d : null;
};
const run = (label, fn) => {
  const r = apply ? fn() : null;
  print(`${apply ? "DONE" : "WOULD"} ${label}${r && r.modifiedCount !== undefined ? ` (${r.modifiedCount} changed)` : ""}`);
};

// 1. projects → majority department, then their tasks.
const moved = {};
for (const p of db.workprojects.find({ department: { $in: DEAD } }, { department: 1, name: 1 }).toArray()) {
  const count = {};
  for (const t of db.tasks.find({ project: p._id }, { assignee: 1 }).toArray()) {
    const d = deptOfUser(t.assignee);
    if (d) count[hex(d)] = (count[hex(d)] || 0) + 1;
  }
  const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  const to = top ? ObjectId(top[0]) : DESIGN;
  moved[hex(p._id)] = to;
  print(`project ${p.name?.ar || p.name?.en || p._id}: ${hex(p.department).slice(-4)} → ${hex(to).slice(-4)}`);
  run(`  move project`, () => db.workprojects.updateOne({ _id: p._id }, { $set: { department: to } }));
  run(`  move its tasks`, () => db.tasks.updateMany({ project: p._id, department: { $in: DEAD } }, { $set: { department: to } }));
}
// Tasks left in a deleted department: their project's department, else the assignee's.
const projDept = Object.fromEntries(db.workprojects.find({}, { department: 1 }).toArray().map((p) => [hex(p._id), p.department]));
let rest = 0;
for (const t of db.tasks.find({ department: { $in: DEAD } }, { project: 1, assignee: 1 }).toArray()) {
  const pd = t.project && projDept[hex(t.project)];
  const to = (pd && live.has(hex(pd)) && pd) || deptOfUser(t.assignee) || DESIGN;
  rest += 1;
  if (apply) db.tasks.updateOne({ _id: t._id }, { $set: { department: to } });
}
print(`${apply ? "DONE" : "WOULD"} move ${rest} other tasks`);
// Templates, and the few other records naming a deleted department.
run("templates → Design Department", () => db.projecttemplates.updateMany({ department: { $in: DEAD } }, { $set: { department: DESIGN } }));
for (const c of ["leaverequests", "overtimerequests"]) {
  for (const x of db.getCollection(c).find({ department: { $in: DEAD } }, { user: 1 }).toArray()) {
    run(`${c} ${x._id} → requester's department`, () => db.getCollection(c).updateOne({ _id: x._id }, { $set: { department: deptOfUser(x.user) || DESIGN } }));
  }
}
for (const c of ["quotations", "jobopenings"]) run(`${c} → Design Department`, () => db.getCollection(c).updateMany({ department: { $in: DEAD } }, { $set: { department: DESIGN } }));

// 2. managed departments that no longer exist.
run("remove deleted departments from managedDepartments", () => db.users.updateMany({ managedDepartments: { $in: DEAD } }, { $pull: { managedDepartments: { $in: DEAD } } }));

// 3. heads' own hand-ins waiting at the manager step → GM / CEO step.
const headIds = db.users.find({ role: "dept_head" }, { _id: 1 }).toArray().map((u) => u._id);
const stuck = db.tasks.find({ status: "submitted", reviewLevel: "manager", assignee: { $in: headIds } }, { number: 1 }).toArray();
print(`head hand-ins waiting for themselves: ${stuck.map((t) => `#${t.number}`).join(", ") || "none"}`);
run("route them to the GM / CEO", () =>
  db.tasks.updateMany({ _id: { $in: stuck.map((t) => t._id) } }, { $set: { reviewLevel: "gm", "review.manager": false, "review.gm": true } })
);

// 4. "undefined …" notifications.
for (const n of db.notifications.find({ $or: [{ "message.ar": /^undefined / }, { "message.en": /^undefined / }] }).toArray()) {
  const u = n.actor && users[hex(n.actor)];
  const ar = (u && (u.nameAr || u.name || u.email)) || "";
  const en = (u && (u.name || u.nameAr || u.email)) || "";
  if (apply)
    db.notifications.updateOne(
      { _id: n._id },
      { $set: { "message.ar": String(n.message?.ar || "").replace(/^undefined /, ar ? `${ar} ` : ""), "message.en": String(n.message?.en || "").replace(/^undefined /, en ? `${en} ` : "") } }
    );
}
print(`${apply ? "DONE" : "WOULD"} fix "undefined" notifications: ${db.notifications.countDocuments({ "message.ar": /^undefined / })} left`);

// 5. keep Appearance for roles with a page list.
run("add appearance to roles' page lists", () => db.roles.updateMany({ "pages.0": { $exists: true }, pages: { $ne: "appearance" } }, { $addToSet: { pages: "appearance" } }));
