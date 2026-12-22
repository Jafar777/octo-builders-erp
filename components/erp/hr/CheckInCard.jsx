"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarRange, Fingerprint, Hourglass, Lock, LogIn, LogOut, Timer, Wallet } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { api, errorText } from "@/lib/clientApi";
import { formatClock } from "@/lib/formatTime";
import { Button, ErrorText } from "@/components/erp/ui/fields";
import { Skeleton } from "@/components/erp/ui/Loading";
import { hm, money } from "@/components/erp/hr/hrUi";

const HOUR = 3600000;

// One number in the strip next to the check-in.
function Cell({ icon: Icon, label, value, hint, tone = "" }) {
  return (
    <div className="flex min-w-[9.5rem] flex-1 items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
      <Icon size={18} className={`shrink-0 ${tone || "text-white/50"}`} />
      <div className="min-w-0">
        <p className="text-[11px] text-white/55">{label}</p>
        <p className={`text-lg font-bold tabular-nums leading-tight ${tone}`}>{value}</p>
        {hint && <p className="text-[11px] text-white/45">{hint}</p>}
      </div>
    </div>
  );
}

// Today's punches and — when HR enabled it — a check-in / check-out button (backup for
// the fingerprint device). Next to it, in this order (CEO change request #43): the time
// left until the end of the working day, overtime (when there is any), warnings, and the
// hours worked this month out of the month's required hours. `month`: the overview's
// myMonth (app/api/home).
export default function CheckInCard({ month = null }) {
  const { t, lang } = useLanguage();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(() => api("/api/attendance/checkin").then(setData).catch(() => setData({ enabled: false, punches: [] })), []);
  useEffect(() => {
    load();
  }, [load]);
  // The countdown moves every half minute.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  async function punch() {
    setBusy(true);
    setError("");
    try {
      await api("/api/attendance/checkin", { method: "POST" });
      await load();
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <Skeleton className="h-24 w-full rounded-2xl" />;
  const showMonth = Boolean(month && !month.exempt);
  // Nothing to show or do: no button, no punches and no month (e.g. owners without a fingerprint ID).
  if ((!data.enabled || !data.hasBadge) && data.punches.length === 0 && !showMonth) return null;
  const first = data.punches[0];
  const last = data.punches.length > 1 ? data.punches.at(-1) : null;
  const checkedIn = data.punches.length > 0;

  // The end of today's work: the check-in + the day's hours. Gone home (a last punch):
  // the day is over, nothing counts down.
  const dayHours = data.day?.working ? data.day.hours : 0;
  const endsAt = first && dayHours ? new Date(first.time).getTime() + dayHours * HOUR : null;
  const leftMs = endsAt && !last ? endsAt - now : null;
  const todayExtra = endsAt ? Math.max(0, (last ? new Date(last.time).getTime() : now) - endsAt) / HOUR : 0;
  const monthOvertime = (month?.overtime || 0) + (last ? 0 : todayExtra);
  const required = month?.requiredMonth || month?.required || 0;

  return (
    <div className="animate-fade-up flex flex-wrap items-stretch gap-3 rounded-2xl border border-white/10 bg-gradient-to-br from-brand-orange/[0.08] to-transparent p-3">
      {/* 1. The morning fingerprint. */}
      <div className="flex min-w-[14rem] flex-1 items-center gap-3 px-1">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-orange/15 text-brand-orange">
          <Fingerprint size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("erp.checkin.today")}</p>
          <p className="text-sm text-white/55">
            {first ? (
              <>
                {t("erp.checkin.in")} <span dir="ltr">{formatClock(first.time, lang)}</span>
                {last && (
                  <>
                    {" · "}
                    {t("erp.checkin.out")} <span dir="ltr">{formatClock(last.time, lang)}</span>
                  </>
                )}
              </>
            ) : (
              t("erp.checkin.none")
            )}
          </p>
        </div>
        {data.enabled && data.hasBadge && (
          <Button onClick={punch} loading={busy} variant={checkedIn ? "ghost" : "primary"}>
            {checkedIn ? <LogOut size={16} className="rtl:rotate-180" /> : <LogIn size={16} className="rtl:rotate-180" />}
            {checkedIn ? t("erp.checkin.checkOut") : t("erp.checkin.checkIn")}
          </Button>
        )}
      </div>

      {/* 2. Left until the end of the working day. */}
      {endsAt && !last && (
        <Cell
          icon={Hourglass}
          label={t("erp.checkin.left")}
          value={leftMs > 0 ? hm(leftMs / HOUR) : t("erp.checkin.dayDone")}
          hint={t("erp.checkin.endsAt", { time: formatClock(new Date(endsAt), lang) })}
          tone={leftMs > 0 ? "text-sky-200" : "text-emerald-300"}
        />
      )}
      {/* 3. Overtime, when there is any. */}
      {showMonth && monthOvertime > 0.01 && (
        <Cell icon={Timer} label={t("erp.checkin.overtime")} value={hm(monthOvertime)} hint={todayExtra > 0.01 ? t("erp.checkin.overtimeToday", { h: hm(todayExtra) }) : t("erp.checkin.thisMonth")} tone="text-amber-200" />
      )}
      {/* 4. Warnings. */}
      {showMonth && (
        <Cell icon={AlertTriangle} label={t("erp.hr.warnings")} value={month.warnings ?? 0} hint={t("erp.checkin.thisMonth")} tone={month.warnings >= 4 ? "text-red-300" : month.warnings ? "text-amber-200" : ""} />
      )}
      {/* 5. Hours this month out of the month's required hours. */}
      {showMonth && (
        <Cell icon={CalendarRange} label={t("erp.checkin.monthHours")} value={hm(month.worked || 0)} hint={required ? `${t("erp.hr.of")} ${hm(required)}` : ""} />
      )}
      {/* 6. Earned this month: starts at 0, every counted hour adds the month's rate. */}
      {showMonth && month.pay?.locked && (
        <Link href="/dashboard/hr" className="flex min-w-[9.5rem] flex-1 items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5 hover:bg-white/[0.07]">
          <Lock size={18} className="shrink-0 text-white/50" />
          <div className="min-w-0">
            <p className="text-[11px] text-white/55">{t("erp.hr.earn.title")}</p>
            <p className="text-sm font-semibold text-white/80">{t("erp.hr.earn.unlock")}</p>
          </div>
        </Link>
      )}
      {showMonth && month.pay && !month.pay.locked && (
        <Cell
          icon={Wallet}
          label={t("erp.hr.earn.title")}
          value={money(month.pay.earned, month.pay.currency, lang)}
          hint={t("erp.hr.earn.cardHint", { rate: money(month.pay.hourlyRate, month.pay.currency, lang), full: money(month.pay.fullMonth, month.pay.currency, lang) })}
          tone="text-emerald-300"
        />
      )}
      <div className="w-full empty:hidden">
        <ErrorText>{error}</ErrorText>
      </div>
    </div>
  );
}
