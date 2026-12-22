"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, MapPin, MapPinOff, RefreshCw } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/clientApi";
import { Button } from "@/components/erp/ui/fields";

// Live locations (CEO change request #61): while an employee has the dashboard open, their
// browser sends where they are to the server (app/api/locations), and the CEO's map moves
// at once. The employee is told first; only then does the browser ask for permission.
// Nothing is sent for the CEO / coder or while the CEO views as someone.
// "Enforce locations" (the CEO's switch on the map page, on by default): the notice can't be
// skipped, and while the browser blocks location a full screen closes the dashboard, with
// the steps to allow it for their phone or computer. It goes away as soon as it's allowed.
const ACK_KEY = "octa_location_ack";
const MIN_MOVE_M = 15; // a new position counts after moving this far…
const MAX_QUIET_MS = 30000; // …or after this long anyway, so the map knows they're still there
const BLOCKED_CHECK_MS = 5000; // while blocked: how often to look whether it was allowed

function metres(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const device = () =>
  typeof navigator !== "undefined" &&
  (isIos() || /Android|Mobile/i.test(navigator.userAgent))
    ? "phone"
    : "computer";

// Which steps to show: the browser and system this person is on.
function platform() {
  const ua = navigator.userAgent;
  if (isIos())
    return {
      guide: /CriOS|EdgiOS|FxiOS/.test(ua) ? "ios_chrome" : "ios_safari",
      os: "",
    };
  if (/Android/.test(ua)) return { guide: "android", os: "" };
  const os = /Windows/.test(ua) ? "windows" : /Mac OS X/.test(ua) ? "mac" : "";
  const guide = /Edg\//.test(ua)
    ? "edge"
    : /Firefox\//.test(ua)
      ? "firefox"
      : /Chrome\//.test(ua)
        ? "chrome"
        : /Safari\//.test(ua)
          ? "safari_mac"
          : "chrome";
  return { guide, os };
}

// The browser's own answer, where it gives one ("granted" | "denied" | "prompt" | null).
async function permissionState() {
  try {
    return (
      (await navigator.permissions?.query({ name: "geolocation" }))?.state ||
      null
    );
  } catch {
    return null;
  }
}

export default function LocationBeacon({ user }) {
  const { t } = useLanguage();
  const [share, setShare] = useState(false);
  const [enforce, setEnforce] = useState(false);
  const [asking, setAsking] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [round, setRound] = useState(0); // restarts the watch after it was allowed again
  const last = useRef(null); // { lat, lng, sent }
  const off =
    !user?.isStaff || user.actingAs || ["ceo", "coder"].includes(user.role);

  useEffect(() => {
    if (off) return;
    api("/api/locations?me=1", { quiet: true })
      .then(async (d) => {
        if (
          !d.share ||
          typeof navigator === "undefined" ||
          !navigator.geolocation
        )
          return;
        setEnforce(Boolean(d.enforce));
        const state = await permissionState();
        // Already decided in this browser: no notice (blocked → the watch reports it).
        if (
          state === "granted" ||
          state === "denied" ||
          (!d.enforce && localStorage.getItem(ACK_KEY))
        )
          setShare(true);
        else setAsking(true);
      })
      .catch(() => {});
  }, [off]);

  const send = useCallback((body) => {
    api("/api/locations", {
      method: "POST",
      body: { ...body, device: device() },
      quiet: true,
    })
      .then((d) => d.share === false && (setShare(false), setBlocked(false)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!share) return undefined;
    const onPos = (p) => {
      setBlocked(false);
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
      const prev = last.current;
      const now = Date.now();
      if (
        prev &&
        metres(prev, pos) < MIN_MOVE_M &&
        now - prev.sent < MAX_QUIET_MS
      )
        return;
      last.current = { ...pos, sent: now };
      send({
        ...pos,
        accuracy: p.coords.accuracy,
        speed: p.coords.speed,
        heading: p.coords.heading,
        at: new Date(p.timestamp || now).toISOString(),
      });
    };
    // Blocked: always said (and, enforced, the screen closes). A timeout or no signal: only
    // while no position was ever sent (one slow reading shouldn't take a live person off the map).
    const onErr = (err) => {
      if (err?.code === 1) {
        setBlocked(true);
        send({ status: "denied" });
      } else if (!last.current) send({ status: "unavailable" });
    };
    const opts = {
      enableHighAccuracy: true,
      maximumAge: 10000,
      timeout: 30000,
    };
    const watch = navigator.geolocation.watchPosition(onPos, onErr, opts);
    // Standing still, watchPosition may stay silent: ask now and then so "seen" stays fresh.
    const timer = setInterval(
      () =>
        navigator.geolocation.getCurrentPosition(
          onPos,
          (err) => err?.code === 1 && setBlocked(true),
          { ...opts, maximumAge: 20000 },
        ),
      MAX_QUIET_MS,
    );
    return () => {
      navigator.geolocation.clearWatch(watch);
      clearInterval(timer);
    };
  }, [share, send, round]);

  // While blocked: allowed in the browser's settings → the screen goes away by itself.
  useEffect(() => {
    if (!blocked) return undefined;
    let status = null;
    const unblock = () => {
      setBlocked(false);
      setRound((n) => n + 1);
    };
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((s) => {
        status = s;
        s.onchange = () => s.state === "granted" && unblock();
      })
      .catch(() => {});
    const timer = setInterval(async () => {
      if ((await permissionState()) === "granted") unblock();
    }, BLOCKED_CHECK_MS);
    return () => {
      clearInterval(timer);
      if (status) status.onchange = null;
    };
  }, [blocked]);

  const start = () => {
    localStorage.setItem(ACK_KEY, new Date().toISOString());
    setAsking(false);
    setShare(true);
  };

  if (enforce && blocked)
    return (
      <BlockedScreen
        onAllowed={() => (setBlocked(false), setRound((n) => n + 1))}
      />
    );
  if (!asking) return null;
  if (enforce) {
    return (
      <Wall
        icon={<MapPin size={28} className="text-brand-orange" />}
        title={t("erp.live.wall.noticeTitle")}
        text={t("erp.live.wall.noticeText")}
      >
        <Button onClick={start}>{t("erp.live.wall.noticeOk")}</Button>
      </Wall>
    );
  }
  return (
    <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-2xl border border-white/10 bg-[#101b26]/95 p-4 shadow-2xl backdrop-blur lg:bottom-6">
      <div className="flex gap-3">
        <MapPin size={20} className="mt-0.5 shrink-0 text-brand-orange" />
        <div className="space-y-3">
          <p className="text-sm font-semibold">{t("erp.live.notice.title")}</p>
          <p className="text-sm text-white/70">{t("erp.live.notice.text")}</p>
          <Button onClick={start}>{t("erp.live.notice.ok")}</Button>
        </div>
      </div>
    </div>
  );
}

// A full screen over the dashboard: nothing behind it can be used.
function Wall({ icon, title, text, children }) {
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-[300] overflow-y-auto bg-[#0b1520]"
    >
      <div className="mx-auto flex min-h-full max-w-lg flex-col justify-center gap-5 px-5 py-10">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5">
          {icon}
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold">{title}</h1>
          <p className="text-sm leading-relaxed text-white/70">{text}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

function BlockedScreen({ onAllowed }) {
  const { t } = useLanguage();
  const { logout } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [still, setStill] = useState(false);
  const [{ guide, os }] = useState(platform);
  const steps = t(`erp.live.wall.steps.${guide}`);

  const retry = () => {
    setBusy(true);
    setStill(false);
    navigator.geolocation.getCurrentPosition(
      () => {
        setBusy(false);
        onAllowed();
      },
      (err) => {
        setBusy(false);
        if (err?.code === 1) setStill(true);
        else onAllowed(); // allowed, just no fix yet: the watch takes it from here
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  };

  return (
    <Wall
      icon={<MapPinOff size={28} className="text-red-300" />}
      title={t("erp.live.wall.title")}
      text={t("erp.live.wall.text")}
    >
      <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-sm font-semibold text-white/80">
          {t(
            device() === "phone"
              ? "erp.live.wall.phone"
              : "erp.live.wall.computer",
          )}
        </p>
        <ol className="list-decimal space-y-2 ps-5 text-sm leading-relaxed text-white/80">
          {(Array.isArray(steps) ? steps : []).map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        {os && (
          <p className="text-xs leading-relaxed text-white/60">
            {t(`erp.live.wall.os.${os}`)}
          </p>
        )}
      </div>
      {still && (
        <p className="text-sm text-amber-200">{t("erp.live.wall.still")}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={retry} disabled={busy}>
          <RefreshCw size={15} className={busy ? "animate-spin" : ""} />{" "}
          {t(busy ? "erp.live.wall.checking" : "erp.live.wall.retry")}
        </Button>
        <Button variant="ghost" onClick={() => window.location.reload()}>
          {t("erp.live.wall.reload")}
        </Button>
        <Button
          variant="ghost"
          onClick={async () => {
            await logout();
            router.push("/");
          }}
        >
          <LogOut size={15} /> {t("erp.live.wall.logout")}
        </Button>
      </div>
    </Wall>
  );
}
