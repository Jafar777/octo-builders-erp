import { HOUR, workMsBetween } from "@/lib/gantt";

// A fingerprint device is reported as not sending once this many office hours pass
// without a sign of it. Nights, weekends and holidays don't count: the office PC that
// sends the punches is off then.
export const DEVICE_SILENT_HOURS = 6;

export function deviceSilent(device, now, cal) {
  const since = device.lastSeenAt || device.createdAt;
  return !since || workMsBetween(new Date(since).getTime(), new Date(now).getTime(), cal) >= DEVICE_SILENT_HOURS * HOUR;
}
