// Live locations (CEO change request #61): the CEO sees on a map where every employee who
// has the system open is right now.
//   - Who is tracked: staff with a real role, not the CEO / coder, and never while the
//     CEO is viewing the dashboard as them (that would be the CEO's own position).
//   - Who sees it: the CEO (and the coder), as themselves.
//   - The CEO can switch it off (Setting "liveLocation" { enabled }); on by default.
//   - "Enforce locations" ({ enforce }, on by default): an employee whose browser blocks
//     location can't use the dashboard until they allow it (LocationBeacon's screen).
// Employees are told before their browser is asked (LocationBeacon).
import { isTopRole, TOP_ROLES } from "@/lib/permissions";
import Setting from "@/models/Setting";
import User from "@/models/User";

export const LIVE_SETTING = "liveLocation";

export const canSeeLocations = (user) => Boolean(user?.isStaff && isTopRole(user.role) && !user.actingAs);
export const sharesLocation = (user) => Boolean(user?.isStaff && !user.isCustomer && !isTopRole(user.role) && !user.actingAs);

// { enabled, enforce }: both on unless the CEO switched them off.
export async function liveSettings() {
  const v = (await Setting.findOne({ key: LIVE_SETTING }).lean())?.value || {};
  return { enabled: v.enabled !== false, enforce: v.enforce !== false };
}

export async function liveEnabled() {
  return (await liveSettings()).enabled;
}

export async function setLiveSettings(patch) {
  const next = { ...(await liveSettings()), ...patch };
  await Setting.findOneAndUpdate({ key: LIVE_SETTING }, { $set: { value: { enabled: Boolean(next.enabled), enforce: Boolean(next.enforce) } } }, { upsert: true });
  return next;
}

// Everyone who watches the map (they get each update on their own user channel).
export async function watcherIds() {
  const list = await User.find({ role: { $in: TOP_ROLES }, status: { $ne: "inactive" } }, { _id: 1 }).lean();
  return list.map((u) => String(u._id));
}

const num = (v, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

// A position from the browser, or null when it isn't one.
export function cleanPosition(body) {
  const lat = num(body?.lat, -90, 90);
  const lng = num(body?.lng, -180, 180);
  if (lat === null || lng === null) return null;
  const at = new Date(body?.at);
  return {
    lat,
    lng,
    accuracy: num(body?.accuracy, 0, 1e6),
    speed: num(body?.speed, 0, 500),
    heading: num(body?.heading, 0, 360),
    at: Number.isNaN(at.getTime()) || Math.abs(Date.now() - at.getTime()) > 10 * 60000 ? new Date() : at,
  };
}

export function serializeLocation(doc) {
  if (!doc) return null;
  return {
    status: doc.status,
    lat: doc.lat,
    lng: doc.lng,
    accuracy: doc.accuracy,
    speed: doc.speed,
    heading: doc.heading,
    at: doc.at,
    seenAt: doc.seenAt,
    device: doc.device || "",
  };
}
