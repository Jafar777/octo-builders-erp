"use client";

import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { api, errorText } from "@/lib/clientApi";
import { ErrorText } from "@/components/erp/ui/fields";
import { MonthPicker } from "@/components/erp/hr/hrUi";
import MonthEarnings from "@/components/erp/hr/MonthEarnings";
import SalaryUnlock from "@/components/erp/hr/SalaryUnlock";
import { SkeletonTable } from "@/components/erp/ui/Loading";

// Finance → Salaries: what every employee has earned this month, hour by hour, in
// detail (the same figures as HR → Payroll; behind the salary code).
export default function FinanceSalaries() {
  const { t } = useLanguage();
  const [month, setMonth] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    // No month yet: the server picks the HR month (company time zone).
    api(`/api/hr/overview?month=${month || ""}`)
      .then((d) => {
        setError("");
        setData(d);
      })
      .catch((err) => setError(errorText(t, err)));
  }, [month, t]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-white/60">{t("erp.hr.earn.financeHint")}</p>
        {(month || data?.month) && <MonthPicker month={month || data.month} onChange={setMonth} />}
      </div>
      <ErrorText>{error}</ErrorText>
      {!data && !error ? (
        <SkeletonTable rows={8} cols={9} />
      ) : data?.permissions.salaryLocked ? (
        <SalaryUnlock onUnlocked={load} />
      ) : data ? (
        <MonthEarnings rows={data.rows} closed={data.state.closed} />
      ) : null}
    </div>
  );
}
