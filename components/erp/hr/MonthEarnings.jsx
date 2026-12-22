"use client";

import { Fragment, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { hm, money } from "@/components/erp/hr/hrUi";
import { Payslip } from "@/components/erp/hr/PersonMonth";
import TraineeBadge from "@/components/erp/ui/TraineeBadge";

// Every employee's month, earned hour by hour (CEO, 22 Dec 2026): the salary ÷ THIS
// month's working hours = the month's rate; the month starts at 0 and each counted hour
// adds it. Warnings are shown, never deducted. Used by HR → Payroll and Finance →
// Salaries. A row opens that person's payslip underneath.
export default function MonthEarnings({ rows, closed }) {
  const { t, lang } = useLanguage();
  const [open, setOpen] = useState(null);
  const th = "px-3 py-2.5 text-start font-medium whitespace-nowrap";
  const td = "px-3 py-2.5 tabular-nums whitespace-nowrap";

  const totals = {};
  for (const r of rows) {
    const p = r.payroll;
    if (!p?.hasSalary) continue;
    const x = (totals[p.currency] ||= { net: 0, full: 0 });
    x.net += p.net;
    x.full += p.fixed ? p.net : p.fullMonthPay ?? p.net;
  }
  const cols = ["name", "base", "monthHours", "rate", "hours", "earnedPay", "overtimePay", "bonus", "warnings", "net"];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {Object.entries(totals).map(([c, v]) => (
          <div key={c} className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
            <p className="text-xs text-white/55">{closed ? t("erp.hr.earn.totalClosed") : t("erp.hr.earn.totalSoFar")}</p>
            <p className="text-xl font-bold tabular-nums text-emerald-300">{money(v.net, c, lang)}</p>
            {!closed && <p className="text-xs text-white/55">{t("erp.hr.earn.totalFull", { v: money(v.full, c, lang) })}</p>}
          </div>
        ))}
      </div>
      <p className="text-xs text-white/60">{t("erp.hr.earn.explain")}</p>
      <div className="overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="bg-white/[0.04] text-xs text-white/50">
            <tr>
              {cols.map((h) => (
                <th key={h} className={th}>
                  {h === "name" ? t("auth.name") : t(`erp.hr.earn.col.${h}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const p = r.payroll;
              const c = p?.currency || "USD";
              const isOpen = open === r.staff.id;
              return (
                <Fragment key={r.staff.id}>
                  <tr className={`cursor-pointer border-t border-white/5 hover:bg-white/[0.03] ${isOpen ? "bg-white/[0.04]" : ""}`} onClick={() => setOpen(isOpen ? null : r.staff.id)}>
                    <td className="px-3 py-2.5 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <ChevronDown size={14} className={`text-white/40 transition ${isOpen ? "rotate-180" : ""}`} />
                        {r.staff.name} <TraineeBadge id={r.staff.id} />
                      </span>
                    </td>
                    {!p?.hasSalary ? (
                      <td colSpan={cols.length - 1} className="px-3 py-2.5 text-white/60">
                        {t("erp.hr.noSalary")}
                      </td>
                    ) : p.fixed || !p.earnsHourly ? (
                      <>
                        <td className={td}>{money(p.base, c, lang)}</td>
                        <td colSpan={cols.length - 3} className="px-3 py-2.5 text-xs text-white/55">
                          {p.fixed ? t("erp.hr.fixedSalary") : t("erp.hr.earn.oldRule")}
                        </td>
                        <td className={`${td} font-semibold`}>{money(p.net, c, lang)}</td>
                      </>
                    ) : (
                      <>
                        <td className={td}>{money(p.base, c, lang)}</td>
                        <td className={td} dir="ltr">{hm(p.monthHours)}</td>
                        <td className={`${td} text-sky-200`}>{money(p.hourlyRate, c, lang)}</td>
                        <td className={td}>
                          <span dir="ltr">{hm(p.earnedHours)}</span>
                          <span className="text-xs text-white/45"> / {hm(Math.max(0, p.requiredHours - (p.absentHours || 0)))}</span>
                        </td>
                        <td className={td}>{money(p.earnedPay, c, lang)}</td>
                        <td className={`${td} text-emerald-300`}>{p.overtimePay ? `${money(p.overtimePay, c, lang)} (${hm(p.overtimeHours)})` : "—"}</td>
                        <td className={td}>{p.manualBonus + p.kpiBonus ? money(p.manualBonus + p.kpiBonus, c, lang) : "—"}</td>
                        <td className={`${td} ${p.warnings >= 4 ? "text-red-300" : p.warnings ? "text-amber-200" : "text-white/45"}`}>{p.warnings || "—"}</td>
                        <td className={`${td} font-semibold text-emerald-300`}>
                          {money(p.net, c, lang)}
                          {!closed && <span className="block text-[11px] font-normal text-white/45">{t("erp.hr.earn.ofFull", { v: money(p.fullMonthPay, c, lang) })}</span>}
                        </td>
                      </>
                    )}
                  </tr>
                  {isOpen && p?.hasSalary && (
                    <tr className="border-t border-white/5 bg-black/10">
                      <td colSpan={cols.length} className="p-3">
                        <div className="max-w-xl">
                          <Payslip payroll={p} closed={closed} />
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
