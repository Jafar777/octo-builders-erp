"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { Crosshair, MapPin, Smartphone, Monitor } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { useOnlineUsers, usePollingFallback, useRealtimeEvent, userChannelName } from "@/context/RealtimeContext";
import { api, errorText } from "@/lib/clientApi";
import { formatRelative } from "@/lib/formatTime";
import Avatar from "@/components/erp/ui/Avatar";
import { Card, ErrorText, PageHeader, Toggle } from "@/components/erp/ui/fields";
import { SkeletonList } from "@/components/erp/ui/Loading";

// Live locations (CEO change request #61): everyone's latest position on an OpenStreetMap
// map (Leaflet, no API key), who is online right now, and every update the moment it
// arrives (realtime "location:updated" on the CEO's own channel; polling as a fallback).
const FRESH_MS = 2 * 60000; // a position younger than this counts as "live"
const DEFAULT_CENTER = [21.5433, 39.1728]; // Jeddah

const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const initialOf = (name) => {
  const text = (name || "?").trim();
  return (text.match(/\p{L}/u)?.[0] || Array.from(text)[0] || "?").toUpperCase();
};

function markerHtml(person, live) {
  const ring = live ? "#22c55e" : "#64748b";
  // The initial underneath; the photo on top (removed if it doesn't load).
  const face = `<span style="position:absolute;font:600 14px/1 system-ui;color:#fff">${esc(initialOf(person.name))}</span>${
    person.avatarUrl ? `<img src="${esc(person.avatarUrl)}" alt="" onerror="this.remove()" style="position:relative;width:100%;height:100%;object-fit:cover;border-radius:9999px" />` : ""
  }`;
  return `<div style="display:flex;flex-direction:column;align-items:center;transform:translateY(-6px)">
    <div style="width:38px;height:38px;border-radius:9999px;border:3px solid ${ring};background:#1f2f3d;position:relative;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.45);overflow:hidden">${face}</div>
    <div style="margin-top:3px;max-width:130px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:1px 7px;border-radius:8px;background:rgba(10,18,26,.85);color:#fff;font:600 11px/1.5 system-ui">${esc(person.name)}</div>
  </div>`;
}

export default function LiveLocations() {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const online = useOnlineUsers();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [onlyLive, setOnlyLive] = useState(false);
  const [, setTick] = useState(0);
  const mapEl = useRef(null);
  const map = useRef(null);
  const L = useRef(null);
  const markers = useRef({});
  const circles = useRef({});
  const fitted = useRef(false);

  const load = useCallback(() => {
    api("/api/locations")
      .then(setData)
      .catch((err) => setError(errorText(t, err)));
  }, [t]);
  useEffect(() => {
    load();
  }, [load]);
  usePollingFallback(load, 20000);
  // "2 minutes ago" keeps moving.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 15000);
    return () => clearInterval(id);
  }, []);

  useRealtimeEvent(userChannelName(user?.id), "location:updated", ({ userId, location }) => {
    setData((d) => (d ? { ...d, people: d.people.map((p) => (p.id === userId ? { ...p, location } : p)) } : d));
  });

  const isLive = useCallback(
    (p) => {
      const loc = p.location;
      const fresh = loc?.status === "ok" && loc.seenAt && Date.now() - new Date(loc.seenAt).getTime() < FRESH_MS;
      return Boolean(fresh && (online.size === 0 || online.has(p.id)));
    },
    [online]
  );

  const people = useMemo(() => {
    if (!data) return [];
    const rank = (p) => (isLive(p) ? 0 : online.has(p.id) ? 1 : p.location?.status === "ok" ? 2 : 3);
    return [...data.people].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  }, [data, isLive, online]);

  // The map itself (Leaflet works only in the browser).
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((mod) => {
      if (cancelled || map.current || !mapEl.current) return;
      L.current = mod.default || mod;
      map.current = L.current.map(mapEl.current, { zoomControl: true, attributionControl: true }).setView(DEFAULT_CENTER, 11);
      L.current
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" })
        .addTo(map.current);
      setTick((n) => n + 1);
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      markers.current = {};
      circles.current = {};
    };
  }, []);

  // Markers follow the data.
  useEffect(() => {
    const Lf = L.current;
    if (!Lf || !map.current || !data) return;
    const shown = new Set();
    for (const p of people) {
      const loc = p.location;
      if (loc?.status !== "ok" || loc.lat == null) continue;
      const live = isLive(p);
      if (onlyLive && !live) continue;
      shown.add(p.id);
      const icon = Lf.divIcon({ className: "", html: markerHtml(p, live), iconSize: [130, 60], iconAnchor: [65, 22] });
      const tip = `${esc(p.name)}${p.department ? ` · ${esc(p.department?.[lang] || p.department?.ar || "")}` : ""}<br/>${esc(formatRelative(loc.seenAt, lang))}${loc.accuracy ? ` · ±${Math.round(loc.accuracy)} m` : ""}`;
      if (markers.current[p.id]) {
        markers.current[p.id].setLatLng([loc.lat, loc.lng]).setIcon(icon).setTooltipContent(tip);
      } else {
        markers.current[p.id] = Lf.marker([loc.lat, loc.lng], { icon }).bindTooltip(tip, { direction: "top", offset: [0, -24] }).addTo(map.current);
      }
      const radius = Math.min(loc.accuracy || 0, 5000);
      if (circles.current[p.id]) circles.current[p.id].setLatLng([loc.lat, loc.lng]).setRadius(radius);
      else circles.current[p.id] = Lf.circle([loc.lat, loc.lng], { radius, color: "#38bdf8", weight: 1, fillOpacity: 0.08 }).addTo(map.current);
    }
    for (const id of Object.keys(markers.current)) {
      if (shown.has(id)) continue;
      markers.current[id].remove();
      circles.current[id]?.remove();
      delete markers.current[id];
      delete circles.current[id];
    }
    // The first time: show everyone.
    const points = Object.values(markers.current).map((m) => m.getLatLng());
    if (!fitted.current && points.length) {
      fitted.current = true;
      map.current.fitBounds(Lf.latLngBounds(points), { padding: [60, 60], maxZoom: 15 });
    }
  });

  const focus = (p) => {
    const loc = p.location;
    if (!map.current || loc?.status !== "ok") return;
    map.current.flyTo([loc.lat, loc.lng], Math.max(map.current.getZoom(), 16), { duration: 0.8 });
    markers.current[p.id]?.openTooltip();
  };

  async function toggle(change) {
    try {
      await api("/api/locations", { method: "PUT", body: change });
      load();
    } catch (err) {
      setError(errorText(t, err));
    }
  }

  const liveCount = people.filter(isLive).length;
  const onlineCount = people.filter((p) => online.has(p.id)).length;

  return (
    <div className="space-y-5">
      <PageHeader title={t("erp.nav.liveLocations")} subtitle={t("erp.live.subtitle")} />
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {data && <Toggle checked={data.enabled} onChange={(enabled) => toggle({ enabled })} label={t("erp.live.enabled")} />}
        {data?.enabled && <Toggle checked={data.enforce} onChange={(enforce) => toggle({ enforce })} label={t("erp.live.enforce")} />}
        <Toggle checked={onlyLive} onChange={setOnlyLive} label={t("erp.live.onlyLive")} />
        <span className="text-sm text-white/60">
          {t("erp.live.counts", { live: liveCount, online: onlineCount, total: people.length })}
        </span>
      </div>
      {data && !data.enabled && <Card className="text-sm text-amber-200">{t("erp.live.disabledHint")}</Card>}
      {data?.enabled && <p className="-mt-2 text-xs text-white/55">{t(data.enforce ? "erp.live.enforceOnHint" : "erp.live.enforceOffHint")}</p>}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="relative z-0 overflow-hidden rounded-2xl border border-white/10">
          <div ref={mapEl} className="h-[62vh] min-h-[380px] w-full bg-[#0d1822]" />
        </div>
        <Card className="max-h-[62vh] min-h-[380px] space-y-1 overflow-auto !p-2">
          {!data && <SkeletonList rows={6} />}
          {people.map((p) => {
            const loc = p.location;
            const live = isLive(p);
            const status = live
              ? t("erp.live.status.live")
              : loc?.status === "denied"
                ? t("erp.live.status.denied")
                : loc?.status === "unavailable"
                  ? t("erp.live.status.unavailable")
                  : loc?.status === "ok"
                    ? t("erp.live.status.last", { when: formatRelative(loc.seenAt, lang) })
                    : online.has(p.id)
                      ? t("erp.live.status.waiting")
                      : t("erp.live.status.never");
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => focus(p)}
                disabled={loc?.status !== "ok"}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-start hover:bg-white/[0.05] disabled:cursor-default disabled:hover:bg-transparent"
              >
                <Avatar name={p.name} src={p.avatarUrl} size={34} online={online.has(p.id)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{p.name}</span>
                  <span className={`block truncate text-xs ${live ? "text-emerald-300" : loc?.status === "denied" ? "text-red-300" : "text-white/50"}`}>{status}</span>
                </span>
                {loc?.status === "ok" && (
                  <span className="flex shrink-0 items-center gap-1 text-[11px] text-white/45">
                    {loc.device === "phone" ? <Smartphone size={12} /> : <Monitor size={12} />}
                    {loc.accuracy ? `±${loc.accuracy >= 1000 ? `${(loc.accuracy / 1000).toFixed(1)} km` : `${Math.round(loc.accuracy)} m`}` : ""}
                  </span>
                )}
                {loc?.status === "ok" ? <Crosshair size={14} className="shrink-0 text-white/40" /> : <MapPin size={14} className="shrink-0 text-white/15" />}
              </button>
            );
          })}
        </Card>
      </div>
      <p className="text-xs text-white/45">{t("erp.live.accuracyHint")}</p>
    </div>
  );
}
