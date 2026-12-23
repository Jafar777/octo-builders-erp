"use client";

import DeleteOrderButton from "@/components/erp/orders/DeleteOrderButton";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Timer, Trash2, XCircle } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { api, errorText } from "@/lib/clientApi";
import { formatDate, formatDateTime } from "@/lib/formatTime";
import Avatar from "@/components/erp/ui/Avatar";
import TraineeBadge from "@/components/erp/ui/TraineeBadge";
import { Button, Card, ErrorText, Input, PageHeader } from "@/components/erp/ui/fields";
import { SkeletonList } from "@/components/erp/ui/Loading";
import { MonthPicker } from "@/components/erp/hr/hrUi";
import { ORDERS_CHANGED, ordersChanged } from "@/components/erp/orders/ordersChanged";
import { useConfirm, useToast } from "@/components/erp/ui/Feedback";
import { Checkbox, EmptyState, TableToolbar, useTableTools } from "@/components/erp/ui/DataTools";

const STATUS_STYLE = {
  pending: "border-amber-400/40 bg-amber-500/10 text-amber-200",
  approved: "border-emerald-400/40 bg-emerald-500/10 text-emerald-200",
  rejected: "border-red-400/40 bg-red-500/10 text-red-200",
};

// Overtime requests (lib/overtime.js): an employee asks for today; their department
// manager or the CEO approves (the hours count) or rejects (nothing counts). History:
// the month's decided requests and each person's approved total.
// `embedded`: without its own page title. `only`: just that list (the Requests page's queue).
export default function OvertimeRequests({ embedded = false, only = "" }) {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState(only || (["mine", "queue", "unrequested", "history"].includes(searchParams.get("tab")) ? searchParams.get("tab") : "mine"));
  const [month, setMonth] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    // "Without a request" loads its own list; this call only says who may decide.
    api(`/api/overtime?tab=${tab === "unrequested" ? "queue" : tab}${tab === "history" && month ? `&month=${month}` : ""}`)
      .then((d) => {
        setData(d);
        if (tab === "history") setMonth(d.month);
      })
      .catch((err) => setError(errorText(t, err)));
  }, [tab, month, t]);
  useEffect(() => {
    load();
    // A request deleted by the CEO (DeleteOrderButton) leaves the list.
    window.addEventListener(ORDERS_CHANGED, load);
    return () => window.removeEventListener(ORDERS_CHANGED, load);
  }, [load]);

  const pick = (next) => {
    setData(null);
    setError("");
    setTab(next);
    router.replace(`/dashboard/orders?type=overtime&tab=${next}`, { scroll: false });
  };
  // The approvers' tab only for department managers and the CEO (the server says).
  const tabs = ["mine", ...(data?.canDecide || ["queue", "unrequested"].includes(tab) ? ["queue", "unrequested"] : []), "history"];

  return (
    <div className="max-w-5xl">
      {!embedded && !only && <PageHeader title={t("erp.overtime.title")} subtitle={t(data?.approvalNeeded === false ? "erp.overtime.subtitleAuto" : "erp.overtime.subtitle")} />}
      <div className={`mb-5 flex-wrap gap-1 rounded-xl border border-white/10 p-1 ${only ? "hidden" : "flex"}`}>
        {tabs.map((x) => (
          <button key={x} type="button" onClick={() => pick(x)} className={`rounded-lg px-4 py-2 text-sm ${tab === x ? "bg-brand-orange text-white" : "text-white/60 hover:text-white"}`}>
            {t(`erp.overtime.tab.${x}`)}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <SkeletonList rows={4} />}
      {data && tab === "mine" && <Mine data={data} onChanged={load} />}
      {data && tab === "queue" && <Queue data={data} onChanged={() => { load(); ordersChanged(); }} />}
      {data && tab === "unrequested" && <Unrequested />}
      {data && tab === "history" && <History data={data} month={month} onMonth={setMonth} />}
    </div>
  );
}

// Days someone worked past their hours without asking: approve (paid as overtime) or
// reject, seeing what they worked on that day.
function Unrequested() {
  const { t, lang } = useLanguage();
  const toast = useToast();
  const [month, setMonth] = useState("");
  const [data, setData] = useState(null);
  const [hours, setHours] = useState({});
  const [busy, setBusy] = useState("");
  const load = useCallback(() => {
    api(`/api/overtime/unrequested${month ? `?month=${month}` : ""}`)
      .then((d) => {
        setData(d);
        if (!month) setMonth(d.month);
      })
      .catch(() => setData({ items: [] }));
  }, [month]);
  useEffect(() => {
    load();
  }, [load]);
  const decide = async (it, decision) => {
    const key = `${it.userId}|${it.date}`;
    setBusy(key);
    try {
      await api("/api/overtime/unrequested", { method: "POST", body: { userId: it.userId, date: it.date, decision, hours: Number(hours[key] ?? it.hours) } });
      load();
    } catch (err) {
      toast({ text: errorText(t, err), tone: "error" });
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-white/60">{t("erp.overtime.unrequestedHint")}</p>
        {month && <MonthPicker month={month} onChange={setMonth} />}
      </div>
      {!data && <SkeletonList rows={3} />}
      {data && !data.items.length && data.mode && data.mode !== "approval" && (
        <Card className="space-y-2 border-sky-400/20 bg-sky-500/[0.06]">
          <p className="text-sm text-sky-100">{t(data.mode === "unpaid" ? "erp.overtime.unrequestedUnpaid" : "erp.overtime.unrequestedAuto")}</p>
          {data.canRules && (
            <Link href="/dashboard/hr?tab=rules" className="inline-block text-sm font-medium text-brand-orange hover:underline">
              {t("erp.overtime.unrequestedRules")}
            </Link>
          )}
        </Card>
      )}
      {data && !data.items.length && (!data.mode || data.mode === "approval") && <EmptyState compact icon={CheckCircle2} text={t("erp.overtime.unrequestedNone")} />}
      {data?.items.map((it) => {
        const key = `${it.userId}|${it.date}`;
        return (
          <Card key={key} className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <Avatar name={it.name} src={it.avatarUrl} size={36} />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{it.name}</p>
                <p className="text-xs text-white/60">{formatDate(it.date, lang)} · {t("erp.overtime.extraHours", { h: it.hours })}</p>
              </div>
              <div className="w-28">
                <Input type="number" min="0.25" step="0.25" label={t("erp.overtime.approveHours")} value={hours[key] ?? String(it.hours)} onChange={(v) => setHours((h) => ({ ...h, [key]: v }))} dir="ltr" />
              </div>
              <Button onClick={() => decide(it, "approve")} loading={busy === key}>
                <CheckCircle2 size={15} /> {t("erp.overtime.approve")}
              </Button>
              <Button variant="ghost" onClick={() => decide(it, "reject")} disabled={busy === key}>
                <XCircle size={15} /> {t("erp.overtime.reject")}
              </Button>
            </div>
            <p className="text-xs text-white/60">
              {t("erp.overtime.workedOn")}: {it.tasks.length ? it.tasks.map((x) => `#${x.number} ${x.title}`).join(" · ") : t("erp.overtime.noTaskRecorded")}
            </p>
          </Card>
        );
      })}
    </div>
  );
}

function StatusChip({ status }) {
  const { t } = useLanguage();
  return <span className={`inline-flex shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${STATUS_STYLE[status]}`}>{t(`erp.overtime.status.${status}`)}</span>;
}

// One request: who, which day, hours asked / approved, reason, decision.
function RequestRow({ r, showUser, children }) {
  const { t, lang } = useLanguage();
  return (
    <div data-entity={`overtime:${r.id}`} className="rounded-2xl">
    <Card className="space-y-2 !p-4">
      <div className="flex flex-wrap items-center gap-3">
        {showUser && (
          <span className="flex min-w-0 items-center gap-2 font-medium">
            <Avatar name={r.user.name} src={r.user.avatarUrl} size={28} />
            <span className="truncate">{r.user.name}</span>
            <TraineeBadge id={r.user.id} />
          </span>
        )}
        <span className="text-sm text-white/60">{formatDate(r.date, lang)}</span>
        <span className="flex items-center gap-1 text-sm text-white/80">
          <Timer size={14} /> {t("erp.overtime.asked", { h: r.hours })}
        </span>
        {r.status === "approved" && <span className="text-sm text-emerald-200">{t("erp.overtime.approvedHours", { h: r.approvedHours })}</span>}
        <span className="ms-auto flex items-center gap-1">
          <StatusChip status={r.status} />
          <DeleteOrderButton kind="overtime" id={r.id} />
        </span>
      </div>
      {r.reason && <p className="whitespace-pre-wrap text-sm text-white/70">{r.reason}</p>}
      {r.decidedBy && (
        <p className="text-xs text-white/60">
          {t("erp.overtime.decidedBy", { name: r.decidedBy, at: formatDateTime(r.decidedAt, lang) })}
          {r.decisionNote ? ` — ${r.decisionNote}` : ""}
        </p>
      )}
      {children}
    </Card>
    </div>
  );
}

function Mine({ data, onChanged }) {
  const { t, lang } = useLanguage();
  const confirm = useConfirm();
  const mine = data.todayRequest;
  const [hours, setHours] = useState(mine ? String(mine.hours) : "1");
  const [reason, setReason] = useState(mine?.reason || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    setBusy(true);
    setError("");
    try {
      await api("/api/overtime", { method: "POST", body: { hours: Number(hours), reason } });
      onChanged();
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  }
  async function withdraw(id) {
    if (!(await confirm({ text: t("erp.overtime.withdrawConfirm"), danger: true }))) return;
    try {
      await api(`/api/overtime/${id}`, { method: "DELETE" });
      onChanged();
    } catch (err) {
      setError(errorText(t, err));
    }
  }

  return (
    <div className="space-y-5">
      {data.canAsk ? (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 font-semibold">
              <Clock size={16} className="text-brand-orange" /> {t("erp.overtime.askTitle")}
            </p>
            <span className="text-xs text-white/50">{t("erp.overtime.today", { date: formatDate(data.today, lang) })}</span>
          </div>
          <p className="text-xs text-white/50">{t(data.approvalNeeded === false ? "erp.overtime.askHintAuto" : "erp.overtime.askHint")}</p>
          {mine && mine.status !== "pending" ? (
            <p className="text-sm text-white/60">{t("erp.overtime.todayDecided")}</p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
                <Input type="number" min="0.5" max="16" step="0.5" label={t("erp.overtime.hours")} value={hours} onChange={setHours} dir="ltr" />
                <Input label={t("erp.overtime.reason")} value={reason} onChange={setReason} />
              </div>
              <ErrorText>{error}</ErrorText>
              <Button onClick={send} loading={busy} disabled={!(Number(hours) >= 0.5 && Number(hours) <= 16)}>
                {t(mine ? "erp.overtime.update" : "erp.overtime.ask")}
              </Button>
            </>
          )}
        </Card>
      ) : (
        <p className="text-sm text-white/50">{t("erp.overtime.cantAsk")}</p>
      )}

      <div className="space-y-2">
        {data.requests.map((r) => (
          <RequestRow key={r.id} r={r}>
            {r.status === "pending" && (
              <button type="button" onClick={() => withdraw(r.id)} className="inline-flex items-center gap-1.5 text-xs text-red-300 hover:text-red-200">
                <Trash2 size={13} /> {t("erp.overtime.withdraw")}
              </button>
            )}
          </RequestRow>
        ))}
        {data.requests.length === 0 && <EmptyState icon={Timer} compact text={t("erp.overtime.none")} />}
      </div>
    </div>
  );
}

// Tick several requests to approve (the hours asked) or reject them at once.
function Queue({ data, onChanged }) {
  const { t } = useLanguage();
  const toast = useToast();
  const confirm = useConfirm();
  const decidable = data.requests.filter((r) => r.canDecide);
  const tools = useTableTools(decidable);
  const bulk = (decision) => async (rows) => {
    if (decision === "reject" && !(await confirm({ text: t("erp.ux.bulkRejectConfirm", { n: rows.length }), danger: true }))) return;
    let done = 0;
    for (const r of rows) {
      try {
        await api(`/api/overtime/${r.id}`, { method: "PATCH", body: { decision, hours: decision === "approve" ? r.hours : undefined }, quiet: true });
        done += 1;
      } catch {}
    }
    toast({ text: t("erp.ux.bulkDone", { n: done, total: rows.length }), tone: done === rows.length ? "success" : "error" });
    onChanged();
  };
  return (
    <div className="space-y-2">
      {decidable.length > 1 && (
        <>
          <TableToolbar
            tools={tools}
            actions={[
              { label: t("erp.ux.approveSelected"), icon: CheckCircle2, onClick: bulk("approve") },
              { label: t("erp.ux.rejectSelected"), icon: XCircle, onClick: bulk("reject"), danger: true },
            ]}
          />
          {!tools.someOn && (
            <button type="button" onClick={tools.toggleAll} className="mb-1 inline-flex items-center gap-2 text-sm text-white/70 hover:text-white">
              <Checkbox checked={false} onChange={tools.toggleAll} label={t("erp.ux.selectAll")} /> {t("erp.ux.selectAll")}
            </button>
          )}
        </>
      )}
      {data.requests.map((r) => (
        <div key={r.id} className="flex items-start gap-3">
          {decidable.length > 1 && r.canDecide && (
            <span className="pt-5">
              <Checkbox checked={tools.selected.has(r.id)} onChange={() => tools.toggle(r.id)} label={r.user.name} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <RequestRow r={r} showUser>
              {r.canDecide && <Decide r={r} onDone={onChanged} />}
            </RequestRow>
          </div>
        </div>
      ))}
      {data.requests.length === 0 && <EmptyState icon={CheckCircle2} title={t("erp.ux.allClear")} text={t("erp.overtime.noneQueue")} />}
    </div>
  );
}

// Approve (the hours asked, or fewer) or reject.
function Decide({ r, onDone }) {
  const { t } = useLanguage();
  const [hours, setHours] = useState(String(r.hours));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function decide(decision) {
    setBusy(decision);
    setError("");
    try {
      await api(`/api/overtime/${r.id}`, { method: "PATCH", body: { decision, hours: decision === "approve" ? Number(hours) : undefined, note } });
      onDone();
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-2 border-t border-white/10 pt-3">
      <div className="grid gap-2 sm:grid-cols-[140px_1fr]">
        <Input type="number" min="0.5" max={r.hours} step="0.5" label={t("erp.overtime.approveHours")} value={hours} onChange={setHours} dir="ltr" />
        <Input label={t("erp.overtime.note")} value={note} onChange={setNote} />
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => decide("approve")} loading={busy === "approve"} disabled={Boolean(busy) || !(Number(hours) >= 0.5 && Number(hours) <= 16)}>
          <CheckCircle2 size={15} /> {t("erp.overtime.approve")}
        </Button>
        <Button variant="danger" onClick={() => decide("reject")} loading={busy === "reject"} disabled={Boolean(busy)}>
          <XCircle size={15} /> {t("erp.overtime.reject")}
        </Button>
      </div>
    </div>
  );
}

function History({ data, month, onMonth }) {
  const { t } = useLanguage();
  const total = (data.totals || []).reduce((a, x) => a + x.approvedHours, 0);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {month && <MonthPicker month={month} onChange={onMonth} />}
        <span className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100">
          {t("erp.overtime.monthTotal")}: <span className="font-bold" dir="ltr">{t("erp.overtime.totalHours", { h: Math.round(total * 100) / 100 })}</span>
        </span>
      </div>

      {data.totals?.length > 0 && (
        <Card>
          <p className="mb-3 font-semibold">{t("erp.overtime.totalsTitle")}</p>
          <div className="space-y-2">
            {data.totals.map((row) => (
              <div key={row.user.id} className="flex items-center gap-3 text-sm">
                <Avatar name={row.user.name} src={row.user.avatarUrl} size={28} />
                <span className="flex min-w-0 flex-1 items-center gap-1.5">
                  <span className="truncate">{row.user.name}</span>
                  <TraineeBadge id={row.user.id} />
                </span>
                <span className="text-xs text-white/60">{t("erp.overtime.counts", { a: row.approved, r: row.rejected })}</span>
                <span className="w-16 text-end font-semibold text-emerald-200" dir="ltr">
                  {t("erp.overtime.totalHours", { h: row.approvedHours })}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="space-y-2">
        {data.requests.map((r) => (
          <RequestRow key={r.id} r={r} showUser />
        ))}
        {data.requests.length === 0 && <EmptyState icon={Timer} compact text={t("erp.overtime.none")} />}
      </div>
    </div>
  );
}
