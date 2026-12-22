"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Gift, Lock, LockOpen, Plus, Trash2, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { api, errorText } from "@/lib/clientApi";
import { formatDateTime } from "@/lib/formatTime";
import Avatar from "@/components/erp/ui/Avatar";
import { Button, Card, ErrorText, Input, PageHeader, Select, Toggle } from "@/components/erp/ui/fields";
import { hm, money, MonthPicker } from "@/components/erp/hr/hrUi";
import PersonMonth from "@/components/erp/hr/PersonMonth";
import FingerprintCenter from "@/components/erp/hr/FingerprintCenter";
import SalaryUnlock from "@/components/erp/hr/SalaryUnlock";
import HrTabs from "@/components/erp/hr/HrTabs";
import { hrTabsOf } from "@/components/erp/hr/hrPages";
import RecruitmentCenter from "@/components/erp/recruitment/RecruitmentCenter";
import { SkeletonTable } from "@/components/erp/ui/Loading";
import TraineeBadge from "@/components/erp/ui/TraineeBadge";
import { useConfirm } from "@/components/erp/ui/Feedback";

// Efficiency colour: actual (task) hours against fingerprint hours.
const effTone = (e) => (e === null || e === undefined ? "text-white/55" : e >= 0.8 ? "text-emerald-300" : e >= 0.6 ? "text-amber-200" : "text-red-300");

function Overview({ data, lookups, onOpen, payroll }) {
  const { t, lang } = useLanguage();
  const th = "px-3 py-3 font-medium whitespace-nowrap";
  const td = "px-3 py-3 tabular-nums whitespace-nowrap";
  // Numbers are written left-to-right inside, but cells keep the page direction so
  // they line up under their headers.
  const ltr = (v) => <span dir="ltr">{v}</span>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/10">
      <table className="w-full min-w-[1000px] text-sm">
        <thead className="bg-white/[0.04] text-xs text-white/50">
          <tr>
            <th className={`${th} text-start`}>{t("auth.name")}</th>
            <th className={`${th} text-center`} title={t("erp.hr.workedHint")}>{t("erp.hr.worked")}</th>
            <th className={`${th} text-center`} title={t("erp.hr.actualHint")}>{t("erp.hr.actualHours")}</th>
            <th className={`${th} text-center`} title={t("erp.hr.efficiencyHint")}>{t("erp.hr.efficiency")}</th>
            <th className={`${th} text-center`}>{t("erp.hr.absent")}</th>
            <th className={`${th} text-center`}>{t("erp.hr.lateCount")}</th>
            <th className={`${th} text-center`}>{t("erp.hr.warnings")}</th>
            <th className={`${th} text-center`}>{t("erp.hr.overtime")}</th>
            <th className={`${th} text-center`}>KPI</th>
            {payroll && <th className={`${th} text-end`}>{t("erp.hr.pay.net")}</th>}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r) => {
            const s = r.summary;
            const exempt = r.staff.attendanceExempt;
            const dash = <span className="text-white/50">—</span>;
            return (
              <tr key={r.staff.id} onClick={() => onOpen(r.staff)} className="cursor-pointer border-t border-white/5 hover:bg-white/[0.04]">
                <td className="px-3 py-3">
                  <span className="flex items-center gap-2.5">
                    <Avatar name={r.staff.name} src={r.staff.avatarUrl} size={32} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 truncate font-medium">
                        <span className="truncate">{r.staff.name}</span>
                        <TraineeBadge id={r.staff.id} />
                      </span>
                      <span className="block truncate text-xs text-white/60">
                        {lookups.dep(r.staff.department)}
                        {!r.staff.badgeId && !exempt && <span className="ms-1 text-amber-300">· {t("erp.hr.noBadge")}</span>}
                      </span>
                    </span>
                  </span>
                </td>
                {exempt ? (
                  <>
                    <td colSpan={2} className={`${td} text-center`}>
                      <span className="rounded-full bg-white/5 px-2.5 py-1 text-xs text-white/50">{t("erp.hr.day.exempt")}</span>
                    </td>
                    <td className={`${td} text-center`}>{dash}</td>
                    <td className={`${td} text-center`}>{dash}</td>
                    <td className={`${td} text-center`}>{dash}</td>
                    <td className={`${td} text-center`}>{dash}</td>
                    <td className={`${td} text-center`}>{dash}</td>
                  </>
                ) : (
                  <>
                    <td className={`${td} text-center`}>
                      {s ? (
                        <>
                          {ltr(hm(s.workedHours))} <span className="text-white/55">/ {ltr(hm(s.requiredToDate))}</span>
                        </>
                      ) : (
                        dash
                      )}
                    </td>
                    <td className={`${td} text-center font-medium text-sky-200`}>{s ? ltr(hm(s.actualHours || 0)) : dash}</td>
                    <td className={`${td} text-center font-medium ${effTone(s?.efficiency)}`}>
                      {s?.efficiency === null || s?.efficiency === undefined ? dash : ltr(`${Math.round(s.efficiency * 100)}%`)}
                    </td>
                    <td className={`${td} text-center ${s?.absentDays ? "text-red-300" : ""}`}>{s?.absentDays ?? "—"}</td>
                    <td className={`${td} text-center ${s?.lateCount ? "text-amber-200" : ""}`}>{s?.lateCount ?? "—"}</td>
                    <td className={`${td} text-center ${s?.warnings >= 4 ? "text-red-300" : ""}`}>{s?.warnings ?? "—"}</td>
                    <td className={`${td} text-center`}>{s ? ltr(hm(s.overtimeHours)) : dash}</td>
                  </>
                )}
                <td className={`${td} text-center`}>
                  {r.kpi ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-semibold">{r.kpi.score}</span>
                      <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-white/60">{r.kpi.grade?.[lang] || ""}</span>
                    </span>
                  ) : (
                    dash
                  )}
                </td>
                {payroll && (
                  <td className={`${td} text-end`}>
                    {r.payroll?.hasSalary ? money(r.payroll.net, r.payroll.currency, lang) : <span className="text-xs text-white/55">{t("erp.hr.noSalary")}</span>}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PayrollPanel({ data, month, onChanged, settings }) {
  const { t, lang } = useLanguage();
  const confirm = useConfirm();
  const [error, setError] = useState("");
  const closed = data.state.closed;

  async function act(action) {
    if (!(await confirm({ text: t(action === "close" ? "erp.hr.confirmClose" : "erp.hr.confirmReopen"), danger: true }))) return;
    setError("");
    try {
      await api(`/api/hr/months/${month}`, { method: "POST", body: { action } });
      onChanged();
    } catch (err) {
      setError(errorText(t, err));
    }
  }

  const totals = {};
  for (const r of data.rows) if (r.payroll?.hasSalary) totals[r.payroll.currency] = (totals[r.payroll.currency] || 0) + r.payroll.net;

  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center gap-4">
        {/* The KPI bonus is managed on the Bonus page only. */}
        <Link href="/dashboard/bonus" className="inline-flex items-center gap-1.5 text-sm text-amber-200 hover:underline">
          <Gift size={15} /> {t("erp.hr.bonusOnBonusPage")}
        </Link>
        <div className="ms-auto flex items-center gap-3">
          {Object.entries(totals).map(([c, v]) => (
            <span key={c} className="text-sm text-white/70">
              {t("erp.hr.totalNet")}: <span className="font-semibold text-white">{money(v, c, lang)}</span>
            </span>
          ))}
          {closed ? (
            <Button variant="ghost" onClick={() => act("reopen")}>
              <LockOpen size={16} /> {t("erp.hr.reopen")}
            </Button>
          ) : (
            <Button onClick={() => act("close")}>
              <Lock size={16} /> {t("erp.hr.closeMonth")}
            </Button>
          )}
        </div>
      </Card>
      {closed && <p className="text-sm text-white/55">{t("erp.hr.closedNote", { at: formatDateTime(data.state.closedAt, lang) })}</p>}
      <ErrorText>{error}</ErrorText>
      <div className="overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-white/[0.04] text-xs text-white/50">
            <tr>
              {["name", "base", "hoursDeduction", "warningDeduction", "overtimePay", "manualBonus", "kpiBonus", "net"].map((h) => (
                <th key={h} className="px-3 py-2.5 text-start font-medium">
                  {h === "name" ? t("auth.name") : t(`erp.hr.pay.${h}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => {
              const p = r.payroll;
              const c = p?.currency || "USD";
              return (
                <tr key={r.staff.id} className="border-t border-white/5">
                  <td className="px-3 py-2.5 font-medium">
                    {r.staff.name} <TraineeBadge id={r.staff.id} />
                  </td>
                  {p?.hasSalary ? (
                    <>
                      <td className="px-3 py-2.5 tabular-nums">{money(p.base, c, lang)}</td>
                      <td className="px-3 py-2.5 tabular-nums text-red-300">{p.hoursDeduction ? `-${money(p.hoursDeduction, c, lang)}` : "—"}</td>
                      <td className="px-3 py-2.5 tabular-nums text-red-300">{p.warningDeduction ? `-${money(p.warningDeduction, c, lang)} (${p.warningPercent}%)` : p.warningsWaived ? <span className="text-emerald-300">{t("erp.hr.pay65.waivedShort")}</span> : "—"}</td>
                      <td className="px-3 py-2.5 tabular-nums text-emerald-300">{p.overtimePay ? money(p.overtimePay, c, lang) : "—"}</td>
                      <td className="px-3 py-2.5 tabular-nums">{p.manualBonus ? money(p.manualBonus, c, lang) : "—"}</td>
                      <td className="px-3 py-2.5 tabular-nums">{p.kpiBonus ? money(p.kpiBonus, c, lang) : "—"}</td>
                      <td className="px-3 py-2.5 font-semibold tabular-nums">{money(p.net, c, lang)}</td>
                    </>
                  ) : (
                    <td colSpan={7} className="px-3 py-2.5 text-white/60">{t("erp.hr.noSalary")}</td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Rules({ settings, onSaved }) {
  const { t } = useLanguage();
  const [value, setValue] = useState(settings.hr);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const set = (f) => (v) => setValue((x) => ({ ...x, [f]: v }));

  async function save() {
    setError("");
    setStatus("");
    try {
      await api("/api/settings", { method: "PUT", body: { key: "hr", value } });
      setStatus(t("common.saved"));
      onSaved();
    } catch (err) {
      setError(errorText(t, err));
    }
  }

  return (
    <Card className="max-w-3xl space-y-5">
      <Input label={t("erp.hr.timezone")} value={value.timezone} onChange={set("timezone")} dir="ltr" />
      <div className="space-y-3">
        <Toggle checked={value.lateIsWarning} onChange={set("lateIsWarning")} label={t("erp.hr.rule.late")} />
        <Toggle checked={value.shortageIsWarning} onChange={set("shortageIsWarning")} label={t("erp.hr.rule.shortage")} />
        <Toggle checked={value.absenceIsWarning} onChange={set("absenceIsWarning")} label={t("erp.hr.rule.absence")} />
        <Toggle checked={value.deductMissingHours} onChange={set("deductMissingHours")} label={t("erp.hr.rule.deductHours")} />
        <Toggle checked={value.payOvertime} onChange={set("payOvertime")} label={t("erp.hr.rule.overtime")} />
        {value.payOvertime && <Toggle checked={Boolean(value.overtimeNeedsApproval)} onChange={set("overtimeNeedsApproval")} label={t("erp.hr.rule.overtimeApproval")} />}
        {value.shortageIsWarning && (
          <Input type="number" min="0" max="240" label={t("erp.hr.rule.shortageGrace")} value={value.shortageGraceMinutes ?? 15} dir="ltr" onChange={(v) => set("shortageGraceMinutes")(Number(v))} />
        )}
      </div>
      <div className="space-y-3 border-t border-white/10 pt-4">
        <Toggle checked={value.salaryCode !== false} onChange={set("salaryCode")} label={t("erp.hr.rule.salaryCode")} />
        <Toggle checked={Boolean(value.webCheckIn)} onChange={set("webCheckIn")} label={t("erp.hr.rule.webCheckIn")} />
        <p className="text-xs text-white/60">{t("erp.hr.rule.webCheckInHint")}</p>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium text-white/70">{t("erp.hr.warningRules")}</p>
        {value.warningRules.map((r, i) => (
          <div key={i} className="mb-2 flex items-end gap-2">
            <Input type="number" label={t("erp.hr.fromWarnings")} value={r.count} dir="ltr" onChange={(v) => set("warningRules")(value.warningRules.map((x, j) => (j === i ? { ...x, count: Number(v) } : x)))} />
            <Input type="number" label={t("erp.hr.deductPercent")} value={r.percent} dir="ltr" onChange={(v) => set("warningRules")(value.warningRules.map((x, j) => (j === i ? { ...x, percent: Number(v) } : x)))} />
            <button type="button" onClick={() => set("warningRules")(value.warningRules.filter((_, j) => j !== i))} className="mb-2.5 text-red-400" aria-label={t("common.delete")}>
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        <Button variant="ghost" onClick={() => set("warningRules")([...value.warningRules, { count: 6, percent: 20 }])}>
          <Plus size={16} /> {t("common.add")}
        </Button>
      </div>
      {/* CEO request #65: how the salary is calculated — every choice is the CEO's. */}
      <div className="space-y-3 border-t border-white/10 pt-4">
        <p className="text-sm font-medium text-white/70">{t("erp.hr.pay65.warningBase")}</p>
        <div className="flex flex-wrap gap-2">
          {["base", "earned"].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => set("warningBase")(k)}
              className={`rounded-xl border px-3 py-2 text-sm ${(value.warningBase || "base") === k ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-white/60"}`}
            >
              {t(`erp.hr.pay65.base_${k}`)}
            </button>
          ))}
        </div>
        <Toggle checked={Boolean(value.waiveWarningsIfHoursMet)} onChange={set("waiveWarningsIfHoursMet")} label={t("erp.hr.pay65.waive")} />
        {value.waiveWarningsIfHoursMet && (
          <Toggle checked={value.waiveNeedsNoAbsence !== false} onChange={set("waiveNeedsNoAbsence")} label={t("erp.hr.pay65.waiveNoAbsence")} />
        )}
        <p className="text-xs text-white/60">{t("erp.hr.pay65.waiveHint")}</p>
      </div>
      <div className="space-y-3 border-t border-white/10 pt-4">
        <p className="text-sm font-medium text-white/70">{t("erp.hr.pay65.paidDays")}</p>
        {[
          ["annual_leave", true],
          ["sick_leave", true],
          ["justified_absence", false],
        ].map(([k, def]) => (
          <Toggle
            key={k}
            checked={value.paidDays?.[k] ?? def}
            onChange={(on) => set("paidDays")({ annual_leave: true, sick_leave: true, justified_absence: false, ...(value.paidDays || {}), [k]: on })}
            label={t(`erp.hr.pay65.paid_${k}`)}
          />
        ))}
        <p className="text-xs text-white/60">{t("erp.hr.pay65.paidHint")}</p>
      </div>
      <ErrorText>{error}</ErrorText>
      {status && <p className="text-sm text-emerald-300">{status}</p>}
      <Button onClick={save}>{t("common.save")}</Button>
    </Card>
  );
}

export default function HrCenter({ initialMonth }) {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const [picked, setTab] = useState(searchParams.get("tab") || "attendance");
  const [month, setMonth] = useState(/^\d{4}-\d{2}$/.test(searchParams.get("month") || "") ? searchParams.get("month") : initialMonth);
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [departments, setDepartments] = useState([]);
  const router = useRouter();
  const [viewing, setViewing] = useState(null);
  const perms = useMemo(() => user?.permissions || [], [user]);
  // HR manages each employee (attendance, profile, salary, documents) from their file on
  // the staff page; department heads only get a read-only look at the month.
  const openPerson = (staff) => {
    if (perms.includes("attendance.manage")) return router.push(`/dashboard/staff?person=${staff.id}`);
    setViewing(staff);
    setTimeout(() => document.getElementById("hr-person-month")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  // Older notifications link to /dashboard/hr?person=<id>.
  const personParam = searchParams.get("person");
  useEffect(() => {
    if (personParam && perms.includes("attendance.manage")) router.replace(`/dashboard/staff?person=${personParam}`);
  }, [personParam, perms, router]);

  // Someone who only does the hiring has no attendance to load.
  const seesAttendance = perms.includes("attendance.view");
  const load = useCallback(() => {
    if (!seesAttendance) return;
    api(`/api/hr/overview?month=${month}`).then(setData).catch(() => {});
  }, [month, seesAttendance]);
  const loadSettings = useCallback(() => api("/api/settings").then((d) => setSettings(d.settings)).catch(() => {}), []);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    loadSettings();
    api("/api/messages/people").then((d) => setDepartments(d.departments)).catch(() => {});
  }, [loadSettings]);

  const ownOnly = Boolean(data && data.rows.length === 1 && data.rows[0].staff.id === user?.id && !perms.includes("attendance.manage"));
  const lookups = { dep: (id) => departments.find((d) => d.id === id)?.name?.[lang] || "—" };
  const visibleTabs = hrTabsOf(user);
  const tab = visibleTabs.includes(picked) ? picked : visibleTabs[0];

  return (
    <div>
      <HrTabs current={tab} onPick={setTab} />
      <PageHeader title={t("erp.nav.hr")} subtitle={t("erp.hr.subtitle")} actions={(tab === "attendance" || tab === "payroll") && <MonthPicker month={month} onChange={setMonth} />} />
      {tab === "attendance" &&
        (data ? (
          <div className="animate-fade-up space-y-4">
            {/* Someone who sees only themselves gets their month straight away, with no
                table row to open (CEO change request #37); it has its own salary lock. */}
            {!ownOnly && data.permissions.salaryLocked && <SalaryUnlock compact onUnlocked={load} />}
            {ownOnly ? (
              <Card>
                <PersonMonth userId={user.id} month={month} />
              </Card>
            ) : (
              <Overview data={data} lookups={lookups} onOpen={openPerson} payroll={data.permissions.payroll} />
            )}
            {/* A department head's look at one person opens under the table, not in a window. */}
            {viewing && (
              <Card id="hr-person-month">
                <div className="mb-3 flex items-center gap-3">
                  <h2 className="flex-1 font-semibold">{viewing.name}</h2>
                  <button type="button" onClick={() => setViewing(null)} className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white" aria-label={t("common.close")}>
                    <X size={16} />
                  </button>
                </div>
                <PersonMonth userId={viewing.id} month={month} />
              </Card>
            )}
          </div>
        ) : (
          <SkeletonTable rows={8} cols={7} />
        ))}
      {tab === "recruitment" && <RecruitmentCenter />}
      {tab === "payroll" &&
        (!data || !settings ? (
          <SkeletonTable rows={8} cols={8} />
        ) : data.permissions.salaryLocked ? (
          <SalaryUnlock onUnlocked={load} />
        ) : (
          <PayrollPanel data={data} month={month} settings={settings} onChanged={load} />
        ))}
      {tab === "devices" && <FingerprintCenter />}
      {tab === "rules" && settings && <Rules settings={settings} onSaved={() => { loadSettings(); load(); }} />}

    </div>
  );
}
