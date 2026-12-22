"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { api } from "@/lib/clientApi";
import { Button } from "@/components/erp/ui/fields";

// Live locations (CEO change request #61): while an employee has the dashboard open, their
// browser sends where they are to the server (app/api/locations), and the CEO's map moves
// at once. The employee is told first (once per browser); only then does the browser ask
// for permission. Nothing is sent for the CEO / coder or while the CEO views as someone.
const ACK_KEY = "octa_location_ack";
const MIN_MOVE_M = 15; // a new position counts after moving this far…
const MAX_QUIET_MS = 30000; // …or after this long anyway, so the map knows they're still there

function metres(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const device = () => (typeof navigator !== "undefined" && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? "phone" : "computer");

export default function LocationBeacon({ user }) {
  const { t } = useLanguage();
  const [share, setShare] = useState(false);
  const [asking, setAsking] = useState(false);
  const last = useRef(null); // { lat, lng, sent }
  const off = !user?.isStaff || user.actingAs || ["ceo", "coder"].includes(user.role);

  useEffect(() => {
    if (off) return;
    api("/api/locations?me=1", { quiet: true })
      .then((d) => {
        if (!d.share || typeof navigator === "undefined" || !navigator.geolocation) return;
        if (localStorage.getItem(ACK_KEY)) setShare(true);
        else setAsking(true);
      })
      .catch(() => {});
  }, [off]);

  const send = useCallback((body) => {
    api("/api/locations", { method: "POST", body: { ...body, device: device() }, quiet: true })
      .then((d) => d.share === false && setShare(false))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!share) return undefined;
    const onPos = (p) => {
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
      const prev = last.current;
      const now = Date.now();
      if (prev && metres(prev, pos) < MIN_MOVE_M && now - prev.sent < MAX_QUIET_MS) return;
      last.current = { ...pos, sent: now };
      send({ ...pos, accuracy: p.coords.accuracy, speed: p.coords.speed, heading: p.coords.heading, at: new Date(p.timestamp || now).toISOString() });
    };
    // Blocked: always said. A timeout or no signal: only while no position was ever sent
    // (one slow reading shouldn't take a live person off the map).
    const onErr = (err) => {
      if (err?.code === 1) send({ status: "denied" });
      else if (!last.current) send({ status: "unavailable" });
    };
    const opts = { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 };
    const watch = navigator.geolocation.watchPosition(onPos, onErr, opts);
    // Standing still, watchPosition may stay silent: ask now and then so "seen" stays fresh.
    const timer = setInterval(() => navigator.geolocation.getCurrentPosition(onPos, () => {}, { ...opts, maximumAge: 20000 }), MAX_QUIET_MS);
    return () => {
      navigator.geolocation.clearWatch(watch);
      clearInterval(timer);
    };
  }, [share, send]);

  if (!asking) return null;
  return (
    <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-2xl border border-white/10 bg-[#101b26]/95 p-4 shadow-2xl backdrop-blur lg:bottom-6">
      <div className="flex gap-3">
        <MapPin size={20} className="mt-0.5 shrink-0 text-brand-orange" />
        <div className="space-y-3">
          <p className="text-sm font-semibold">{t("erp.live.notice.title")}</p>
          <p className="text-sm text-white/70">{t("erp.live.notice.text")}</p>
          <Button
            onClick={() => {
              localStorage.setItem(ACK_KEY, new Date().toISOString());
              setAsking(false);
              setShare(true);
            }}
          >
            {t("erp.live.notice.ok")}
          </Button>
        </div>
      </div>
    </div>
  );
}
