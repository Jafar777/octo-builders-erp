import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/currentUser";
import { fail, forbidden, readJson } from "@/lib/apiUtils";
import { audit } from "@/lib/audit";
import { hrStaff } from "@/lib/hr";
import { canSeeLocations, cleanPosition, liveEnabled, liveSettings, serializeLocation, setLiveSettings, sharesLocation, watcherIds } from "@/lib/liveLocation";
import { isTopRole } from "@/lib/permissions";
import { publish, userChannel } from "@/lib/realtime/server";
import Department from "@/models/Department";
import UserLocation from "@/models/UserLocation";

const idStr = (v) => (v ? v.toString() : null);

// Live locations (CEO change request #61), lib/liveLocation.js.
//   GET  ?me=1 → { share, enforce }: does this browser send its position, and must it
//              (blocked = the dashboard is closed to them until they allow it; LocationBeacon)?
//   GET        → the CEO's map: every employee with their latest position.
//   POST { lat, lng, accuracy, speed, heading, at } | { status: "denied" | "unavailable" }
//              → the employee's browser reports where it is (watchers told at once).
//   PUT  { enabled } | { enforce } → the CEO switches tracking / enforcing on or off.
export async function GET(request) {
  const user = await requireStaff({ limited: true });
  if (!user) return forbidden();
  if (new URL(request.url).searchParams.get("me")) {
    const live = await liveSettings();
    const share = sharesLocation(user) && live.enabled;
    return NextResponse.json({ share, enforce: share && live.enforce });
  }
  if (!canSeeLocations(user)) return forbidden();
  const staff = (await hrStaff({ status: "active" })).filter((s) => !isTopRole(s.role));
  const [locations, departments] = await Promise.all([
    UserLocation.find({ user: { $in: staff.map((s) => s.id) } }).lean(),
    Department.find({}, { name: 1 }).lean(),
  ]);
  const byUser = Object.fromEntries(locations.map((l) => [idStr(l.user), l]));
  const deptName = Object.fromEntries(departments.map((d) => [idStr(d._id), d.name]));
  const live = await liveSettings();
  return NextResponse.json({
    enabled: live.enabled,
    enforce: live.enforce,
    now: new Date(),
    people: staff.map((s) => ({
      id: s.id,
      name: s.name,
      avatarUrl: s.avatarUrl,
      role: s.role,
      department: deptName[s.department] || null,
      location: serializeLocation(byUser[s.id]),
    })),
  });
}

export async function POST(request) {
  const user = await requireStaff({ limited: true });
  if (!user || !sharesLocation(user)) return forbidden();
  if (!(await liveEnabled())) return NextResponse.json({ share: false });
  const body = await readJson(request);
  const device = body?.device === "phone" ? "phone" : "computer";
  let set;
  if (["denied", "unavailable"].includes(body?.status)) {
    // "Couldn't find one" right after a good position: keep the position.
    if (body.status === "unavailable") {
      const prev = await UserLocation.findOne({ user: user.id }, { status: 1, seenAt: 1 }).lean();
      if (prev?.status === "ok" && Date.now() - new Date(prev.seenAt).getTime() < 5 * 60000) return NextResponse.json({ share: true });
    }
    set = { status: body.status, seenAt: new Date(), device };
  } else {
    const pos = cleanPosition(body);
    if (!pos) return fail("invalid_request");
    set = { status: "ok", ...pos, seenAt: new Date(), device };
  }
  const doc = await UserLocation.findOneAndUpdate({ user: user.id }, { $set: set }, { upsert: true, new: true }).lean();
  const watchers = await watcherIds();
  await publish(watchers.map((id) => userChannel(id)), "location:updated", { userId: user.id, location: serializeLocation(doc) });
  return NextResponse.json({ share: true });
}

export async function PUT(request) {
  const user = await requireStaff();
  if (!user || !canSeeLocations(user)) return forbidden();
  const body = await readJson(request);
  if (typeof body?.enforce === "boolean") {
    const next = await setLiveSettings({ enforce: body.enforce });
    await audit(user, body.enforce ? "locations.enforced" : "locations.not_enforced", { entityType: "settings", summary: "liveLocation" });
    return NextResponse.json(next);
  }
  if (typeof body?.enabled !== "boolean") return fail("invalid_request");
  const next = await setLiveSettings({ enabled: body.enabled });
  // Switched off: the positions already sent are removed too.
  if (!body.enabled) await UserLocation.deleteMany({});
  await audit(user, body.enabled ? "locations.enabled" : "locations.disabled", { entityType: "settings", summary: "liveLocation" });
  return NextResponse.json(next);
}
