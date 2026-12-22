"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { api, errorText } from "@/lib/clientApi";
import Modal from "@/components/erp/ui/Modal";
import { Button, ErrorText, PageHeader, Select } from "@/components/erp/ui/fields";
import FinanceOverview from "@/components/erp/finance/FinanceOverview";
import ProjectAccounts from "@/components/erp/finance/ProjectAccounts";
import EntryForm from "@/components/erp/finance/EntryForm";
import EntryList from "@/components/erp/finance/EntryList";
import Transfers from "@/components/erp/finance/Transfers";
import Clients from "@/components/erp/finance/Clients";
import PricingCalculator from "@/components/erp/finance/PricingCalculator";
import FinanceSettings from "@/components/erp/finance/FinanceSettings";
import PurchasingCenter from "@/components/erp/purchasing/PurchasingCenter";
import SalesCenter from "@/components/erp/sales/SalesCenter";
import Invoices from "@/components/erp/finance/Invoices";
import Books from "@/components/erp/finance/Books";
import Budgets from "@/components/erp/finance/Budgets";
import CashForecast from "@/components/erp/finance/CashForecast";
import BankMatching from "@/components/erp/finance/BankMatching";
import FinanceSalaries from "@/components/erp/finance/FinanceSalaries";
import { useFinanceLookups } from "@/components/erp/finance/useFinanceLookups";
import { SkeletonCards, SkeletonChart } from "@/components/erp/ui/Loading";

const TABS = ["overview", "projects", "sales", "invoices", "books", "budgets", "forecast", "expenses", "salaries", "purchases", "transfers", "bank", "clients", "pricing", "settings"];
// Tabs that need more than finance.view: invoices are also open to invoices.manage alone.
const NEEDS_MANAGE = ["settings", "bank"];

function Expenses({ lookups, year, canManage, onChanged }) {
  const { t } = useLanguage();
  const [entries, setEntries] = useState(null);
  const [editing, setEditing] = useState(null);
  const load = useCallback(() => {
    api(`/api/finance/entries?kind=operating_expense&year=${year}`).then((d) => setEntries(d.entries)).catch(() => {});
  }, [year]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      {canManage && (
        <Button onClick={() => setEditing("new")}>
          <Plus size={16} /> {t("erp.finance.addExpense")}
        </Button>
      )}
      <EntryList entries={entries} lookups={lookups} canManage={canManage} onEdit={setEditing} onChanged={() => { load(); onChanged(); }} />
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={t("erp.finance.addExpense")} wide>
        {editing && (
          <EntryForm
            lookups={lookups}
            kinds={["operating_expense"]}
            entry={editing === "new" ? null : editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              load();
              onChanged();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

export default function FinanceCenter() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const lookups = useFinanceLookups();
  const [picked, setTab] = useState(searchParams.get("tab") || "overview");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [summary, setSummary] = useState(null);
  const [projectId, setProjectId] = useState(searchParams.get("project") || null);
  const [error, setError] = useState("");
  const canManage = user?.permissions?.includes("finance.manage");

  const load = useCallback(async () => {
    try {
      setSummary(await api(`/api/finance/summary?year=${year}`));
    } catch (err) {
      setError(errorText(t, err));
    }
  }, [year, t]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const years = Array.from({ length: 5 }, (_, i) => String(new Date().getFullYear() - i));
  // The purchase record, suppliers and assets: those who approve purchases or keep the assets.
  const seesPurchases = ["purchasing.approve", "assets.manage"].some((p) => user?.permissions?.includes(p));
  const visible = TABS.filter((k) => (!NEEDS_MANAGE.includes(k) || canManage) && (k !== "purchases" || seesPurchases) && (k !== "sales" || user?.permissions?.includes("sales.manage")) && (k !== "salaries" || ["payroll.view", "attendance.view"].every((p) => user?.permissions?.includes(p))));
  const tab = visible.includes(picked) ? picked : "overview";

  return (
    <div>
      <PageHeader
        title={t("erp.nav.finance")}
        subtitle={t("erp.finance.subtitle")}
        actions={
          <div className="w-32">
            <Select value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />
          </div>
        }
      />
      <div className="relative mb-6 flex flex-wrap gap-1 border-b border-white/10">
        {visible.map((key) => (
          <button key={key} type="button" onClick={() => setTab(key)} className="relative px-4 py-3 text-sm font-medium text-white/60 data-[active=true]:text-white" data-active={tab === key}>
            {t(`erp.finance.tab.${key}`)}
            {tab === key && <motion.span layoutId="finance-tab" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-orange" />}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>

      {!lookups.settings || !summary ? (
        <div className="space-y-6">
          <SkeletonCards count={8} />
          <SkeletonChart />
        </div>
      ) : (
        <>
          {tab === "overview" && (
            <FinanceOverview
              data={summary}
              lookups={lookups}
              onOpenProject={(id) => {
                setProjectId(id);
                setTab("projects");
              }}
            />
          )}
          {tab === "projects" && <ProjectAccounts lookups={lookups} summary={summary} projectId={projectId} onProject={setProjectId} canManage={canManage} onChanged={load} />}
          {tab === "expenses" && <Expenses lookups={lookups} year={year} canManage={canManage} onChanged={load} />}
          {tab === "sales" && <SalesCenter />}
          {tab === "invoices" && <Invoices lookups={lookups} />}
          {tab === "books" && <Books lookups={lookups} canManage={canManage} />}
          {tab === "budgets" && <Budgets lookups={lookups} year={year} canManage={canManage} />}
          {tab === "forecast" && <CashForecast />}
          {tab === "salaries" && <FinanceSalaries />}
          {tab === "bank" && canManage && <BankMatching lookups={lookups} />}
          {tab === "purchases" && seesPurchases && <PurchasingCenter mode="finance" />}
          {tab === "transfers" && <Transfers lookups={lookups} canManage={canManage} onChanged={load} />}
          {tab === "clients" && <Clients lookups={lookups} canManage={canManage} />}
          {tab === "pricing" && <PricingCalculator embedded />}
          {tab === "settings" && canManage && (
            <FinanceSettings
              settings={lookups.settings}
              onSaved={() => {
                lookups.reloadSettings();
                load();
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
