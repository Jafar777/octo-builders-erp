"use client";

import { DeleteTaskButton } from "@/components/erp/projects/DeletedItems";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, HandHelping, Loader2, Lock, Pause, Play, Plus, Repeat, Send, ShieldCheck, XCircle, RotateCcw } from "lucide-react";
import DeliveryEditor from "@/components/erp/files/DeliveryEditor";
import { LinkOrPath, ServerRefList } from "@/components/erp/files/ServerRefs";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { COMPANY_TASKS_CHANNEL, useRealtimeEvent } from "@/context/RealtimeContext";
import { api, errorText } from "@/lib/clientApi";
import { formatDate, formatDateTime } from "@/lib/formatTime";
import { hm } from "@/components/erp/hr/hrUi";
import Modal from "@/components/erp/ui/Modal";
import Avatar from "@/components/erp/ui/Avatar";
import { Button, ErrorText, Input, Label, Select, Toggle } from "@/components/erp/ui/fields";
import { StatusBadge, taskHeading } from "@/components/erp/tasks/TaskRow";
import TaskCancel from "@/components/erp/tasks/TaskCancel";
import LevelBadge from "@/components/erp/tasks/LevelBadge";
import { pendingLevel, reviewPlan } from "@/lib/reviewFlow";
import { canRouteStages } from "@/components/erp/projects/StageRouting";
import Stars from "@/components/erp/tasks/Stars";
import { DependencyPicker, recurrenceText } from "@/components/erp/tasks/TaskPlanning";
import { Skeleton, SkeletonText } from "@/components/erp/ui/Loading";
import {
  formatDuration,
  liveActiveMs,
  PRIORITY_STYLE,
  revisionLabel,
  toLocalInput,
  useNow,
} from "@/components/erp/tasks/taskUi";
import TraineeBadge from "@/components/erp/ui/TraineeBadge";
import { ExternalReviewBox } from "@/components/erp/tasks/ExternalReview";
import ClientChange from "@/components/erp/tasks/ClientChange";
import TaskChecklist from "@/components/erp/tasks/TaskChecklist";
import { useConfirm } from "@/components/erp/ui/Feedback";
import { MediaList, MediaPicker } from "@/components/erp/office/OfficeMedia";

const TAG_KINDS = ["neutral", "excellent", "contribution", "error"];

function Detail({ label, children }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-white/60">{label}</p>
      <div className="mt-1 text-sm text-white">{children || "—"}</div>
    </div>
  );
}

// The CEO / GM or the employee's department manager change the task's hours, also once
// it's started (the employee picked them when starting). The due time follows.
function HoursEditor({ task, onDone }) {
  const { t } = useLanguage();
  const current = task.maxHours || task.estimatedHours || "";
  const [hours, setHours] = useState(String(current));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const value = Number(hours);
  const valid = value >= 0.5 && value <= 200 && Math.round(value * 2) === value * 2;

  async function save() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/tasks/${task.id}/action`, { method: "POST", body: { action: "set_hours", hours: value } });
      onDone();
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-xs text-white/60">{t(task.startedAt ? "erp.tasks.setHoursHintStarted" : "erp.tasks.setHoursHint")}</p>
      <div className="flex items-end gap-2">
        <div className="w-32">
          <Input type="number" min="0.5" max="200" step="0.5" dir="ltr" label={t("erp.tasks.setHours")} value={hours} onChange={setHours} />
        </div>
        <Button variant="ghost" onClick={save} disabled={busy || !valid || value === Number(current)}>
          {t("erp.tasks.setHoursSave")}
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

// Each level's review, with "Edit" while its giver (or the CEO) may still change it:
// stars, tags, notes, attachments and the reject cause — never the decision.
function ReviewBoxes({ task, lookups, editable, onDone }) {
  const { t, lang } = useLanguage();
  const [editing, setEditing] = useState(null);
  return task.reviews.map((r, i) => {
    const at = new Date(r.at).toISOString();
    if (editing === at)
      return (
        <ReviewEdit
          key={i}
          task={task}
          review={r}
          lookups={lookups}
          onCancel={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            onDone();
          }}
        />
      );
    return (
      <div key={i} className={`rounded-2xl border p-4 text-sm ${r.decision === "approve" ? "border-emerald-500/30 bg-emerald-500/[0.06]" : "border-red-500/30 bg-red-500/[0.06]"}`}>
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          <LevelBadge level={r.level} onBehalf={r.onBehalf} />
          {t(`erp.reviews.decision.${r.decision}`)} · {r.by?.name} · {formatDateTime(r.at, lang)}
          {r.editedAt && <span className="text-xs font-normal text-white/50">· {t("erp.tasks.reviewEdited")}</span>}
          {editable.includes(at) && (
            <button type="button" onClick={() => setEditing(at)} className="ms-auto text-xs font-normal text-brand-orange hover:underline">
              {t("erp.tasks.editReview")}
            </button>
          )}
        </p>
        {r.stars > 0 && <Stars value={r.stars} size={18} className="mt-2" />}
        {r.ratings.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {r.ratings.map((x) => (
              <span key={x} className={`rounded-full px-2.5 py-0.5 text-xs ${lookups.tag(x)?.kind === "error" ? "bg-red-500/20 text-red-200" : "bg-emerald-500/20 text-emerald-200"}`}>
                {lookups.tag(x)?.name?.[lang] || x}
              </span>
            ))}
          </div>
        )}
        {r.notes && <p className="mt-2 whitespace-pre-wrap text-white/80">{r.notes}</p>}
        {r.attachments?.length > 0 && (
          <div className="mt-2">
            <MediaList items={r.attachments} />
          </div>
        )}
        {r.rejectCause && <p className="mt-1 text-xs text-white/50">{t(`erp.tasks.cause.${r.rejectCause}`)}</p>}
      </div>
    );
  });
}

function ReviewEdit({ task, review, lookups, onCancel, onDone }) {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const approve = review.decision === "approve";
  const forCustomer = review.level === "customer";
  const [stars, setStars] = useState(review.stars || 0);
  const [ratings, setRatings] = useState(review.ratings || []);
  const [notes, setNotes] = useState(review.notes || "");
  const [attachments, setAttachments] = useState(review.attachments || []);
  const [cause, setCause] = useState(review.rejectCause || "employee");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toggle = (key) => setRatings((r) => (r.includes(key) ? r.filter((x) => x !== key) : [...r, key]));

  async function save() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/reviews/${task.id}`, {
        method: "PATCH",
        body: { at: review.at, stars, ratings, notes, attachments, ...(!approve && !forCustomer ? { rejectCause: cause } : {}) },
      });
      onDone();
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-brand-orange/30 bg-brand-orange/[0.06] p-3">
      <p className="text-xs text-white/60">{t("erp.tasks.editReviewHint")}</p>
      {approve && <Stars value={stars} onChange={setStars} size={24} />}
      {!(forCustomer && !review.onBehalf) && (
        <div className="flex flex-wrap gap-1.5">
          {lookups.settings.ratingTags
            .filter((r) => (r.kind === "error") !== approve)
            .map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => toggle(r.key)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  ratings.includes(r.key) ? (approve ? "border-emerald-400 bg-emerald-500/20 text-emerald-200" : "border-red-400 bg-red-500/20 text-red-200") : "border-white/10 text-white/60 hover:text-white"
                }`}
              >
                {r.name?.[lang]}
              </button>
            ))}
        </div>
      )}
      <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm outline-none focus:border-white/30" />
      {user?.isStaff && <MediaPicker value={attachments} onChange={setAttachments} />}
      {!approve && !forCustomer && (
        <Select label={t("erp.tasks.rejectCause")} value={cause} onChange={setCause} options={["employee", "management", "project"].map((c) => ({ value: c, label: t(`erp.tasks.cause.${c}`) }))} />
      )}
      <div className="flex gap-2">
        <Button onClick={save} disabled={busy || (approve && !stars)}>
          {t("common.save")}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          {t("common.cancel")}
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function ReviewForm({ task, lookups, access, onDone }) {
  const { user } = useAuth();
  // The redo gets the same hours and is scheduled automatically; only the GM / CEO pick a date.
  const pickHours = canRouteStages(user);
  const originalHours = task.maxHours || task.estimatedHours || "";
  // The GM / CEO reviewing in the customer's place: stars and notes, like the customer.
  const forCustomer = access?.level === "customer";
  // The department manager may accept it only if the CEO accepts too (it then waits for
  // the CEO). Not when the task goes to the CEO already, nor for the CEO themselves.
  const canAskCeo = access?.level === "manager" && !access.covers?.includes("gm");
  const decisions = canAskCeo ? ["approve_ceo", "approve", "reject"] : ["approve", "reject"];
  const { t, lang } = useLanguage();
  // Plain "accept" is always the default.
  const [decision, setDecision] = useState("approve");
  const [ratings, setRatings] = useState([]);
  const [stars, setStars] = useState(0);
  const [notes, setNotes] = useState("");
  // Voice notes (and pictures, files, links) with the notes — CEO change request #70.
  const [attachments, setAttachments] = useState([]);
  const [cause, setCause] = useState("employee");
  const [redoHours, setRedoHours] = useState(String(originalHours));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Approve: stars and the good tags. Reject: the mistakes only, no stars.
  const rejecting = decision === "reject";
  const kindShown = (kind) => (kind === "error") === rejecting;
  function choose(d) {
    setDecision(d);
    const reject = d === "reject";
    const keep = new Set(lookups.settings.ratingTags.filter((r) => (r.kind === "error") === reject).map((r) => r.key));
    setRatings((r) => r.filter((k) => keep.has(k)));
    if (reject) setStars(0);
  }

  const toggle = (key) => setRatings((r) => (r.includes(key) ? r.filter((x) => x !== key) : [...r, key]));

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/tasks/${task.id}/action`, {
        method: "POST",
        body: {
          action: "review",
          decision,
          stars: rejecting ? 0 : stars,
          ratings,
          notes,
          attachments,
          rejectCause: cause,
          redoHours: decision === "reject" && pickHours && redoHours !== "" ? Number(redoHours) : null,
        },
      });
      onDone();
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-brand-orange/30 bg-brand-orange/[0.06] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">{t("erp.tasks.reviewTitle")}</p>
        {access?.level && <LevelBadge level={access.level} onBehalf={access.onBehalf} />}
      </div>
      <div className={`grid gap-2 ${decisions.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {decisions.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => choose(d)}
            className={`flex items-center justify-center gap-2 rounded-xl border px-2 py-2.5 text-center text-sm font-semibold leading-tight ${
              decision === d
                ? d === "approve"
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                  : d === "approve_ceo"
                    ? "border-sky-400 bg-sky-500/20 text-sky-200"
                    : "border-red-400 bg-red-500/20 text-red-200"
                : "border-white/10 text-white/60"
            }`}
          >
            {d === "approve" ? <CheckCircle2 size={16} className="shrink-0" /> : d === "approve_ceo" ? <ShieldCheck size={16} className="shrink-0" /> : <XCircle size={16} className="shrink-0" />}
            {t(`erp.tasks.${d}`)}
          </button>
        ))}
      </div>
      {decision === "approve_ceo" && <p className="-mt-2 text-xs text-sky-200/80">{t("erp.tasks.approveCeoHint")}</p>}

      {!rejecting && (
        <div>
          <Label>{t("erp.tasks.stars")}</Label>
          <Stars value={stars} onChange={setStars} size={26} />
        </div>
      )}

      {!forCustomer && (
        <div>
          <Label>{t(rejecting ? "erp.tasks.ratingsMistakes" : "erp.tasks.ratings")}</Label>
          <div className="space-y-2">
            {TAG_KINDS.filter(kindShown).map((kind) => {
              const tags = lookups.settings.ratingTags.filter((r) => r.kind === kind);
              if (!tags.length) return null;
              return (
                <div key={kind} className="flex flex-wrap gap-1.5">
                  {tags.map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => toggle(r.key)}
                      className={`rounded-full border px-3 py-1 text-xs ${
                        ratings.includes(r.key)
                          ? kind === "error"
                            ? "border-red-400 bg-red-500/20 text-red-200"
                            : "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                          : "border-white/10 text-white/60 hover:text-white"
                      }`}
                    >
                      {r.name?.[lang]}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <Label>{t("erp.tasks.headNotes")}</Label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm outline-none focus:border-white/30"
        />
        {user?.isStaff && (
          <div className="mt-2">
            <MediaPicker value={attachments} onChange={setAttachments} />
          </div>
        )}
      </div>

      {decision === "reject" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {forCustomer ? (
            <p className="self-end text-xs text-white/50">{t("erp.tasks.cause.customer")}</p>
          ) : (
            <Select
            label={t("erp.tasks.rejectCause")}
            value={cause}
            onChange={setCause}
            options={["employee", "management", "project"].map((c) => ({ value: c, label: t(`erp.tasks.cause.${c}`) }))}
          />
          )}
          {pickHours ? (
            <div>
              <Input type="number" min="0.5" max="200" step="0.5" label={t("erp.tasks.revisionHours")} value={redoHours} onChange={setRedoHours} dir="ltr" />
              <p className="mt-1 text-[11px] text-white/60">{t("erp.tasks.revisionHoursHint", { h: originalHours || "—" })}</p>
            </div>
          ) : (
            <p className="self-end text-xs text-sky-200">{t("erp.scale.revisionInfo", { h: task.maxHours || task.estimatedHours })}</p>
          )}
          <p className="text-xs text-white/50 sm:col-span-2">{t("erp.tasks.rejectHint", { rev: revisionLabel(task.revision + 1) })}</p>
        </div>
      )}

      <ErrorText>{error}</ErrorText>
      <Button
        onClick={submit}
        disabled={busy || (decision !== "reject" && !stars) || (decision === "reject" && pickHours && redoHours !== "" && !(Number(redoHours) >= 0.5 && Number(redoHours) <= 200))}
        className="w-full"
      >
        {busy && <Loader2 size={16} className="animate-spin" />}
        {t("erp.tasks.confirmReview")}
      </Button>
    </div>
  );
}

// The task's reviewers in order: done, waiting now, or still to come.
function ReviewChain({ task }) {
  const { t } = useLanguage();
  // The GM / CEO's own work: nobody above them reviews it.
  if (task.selfReview && task.status !== "submitted") {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-white/60">{t("erp.reviews.chain")}</span>
        <span className="rounded-full border border-emerald-400/40 px-2.5 py-0.5 text-emerald-200">{t("erp.reviews.selfReview")}</span>
      </div>
    );
  }
  const levels = reviewPlan(task);
  const waiting = task.status === "submitted" ? pendingLevel(task) : null;
  const approved = new Set(task.status === "approved" ? levels : task.reviews.filter((r) => r.decision === "approve").map((r) => r.level));
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-white/60">{t("erp.reviews.chain")}</span>
      {levels.map((l, i) => (
        <span key={l} className="flex items-center gap-2">
          {i > 0 && <span className="text-white/60">→</span>}
          <span
            className={`rounded-full border px-2.5 py-0.5 ${
              approved.has(l) ? "border-emerald-400/40 text-emerald-200" : waiting === l ? "border-amber-400/60 bg-amber-500/10 text-amber-200" : "border-white/10 text-white/50"
            }`}
          >
            {approved.has(l) ? "✓ " : waiting === l ? "⏳ " : ""}
            {t(`erp.reviews.level.${l}`)}
          </span>
        </span>
      ))}
    </div>
  );
}

// The history line of an event: some say why it happened.
function eventKey(a) {
  if (a.type === "rescheduled") {
    if (a.data?.notStarted) return "rescheduled_late";
    if (a.data?.pulled) return "rescheduled_earlier";
    if (a.data?.code) return "rescheduled_client";
    return "rescheduled";
  }
  if (a.type === "auto_paused" && a.data?.late) return "auto_paused_late";
  return a.type;
}

export default function TaskDrawer({ taskId, lookups, onClose, onChanged, onOpenTask }) {
  const { t, lang } = useLanguage();
  const confirm = useConfirm();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState(null); // "help" | "submit" | "pause"
  const [pauseWhy, setPauseWhy] = useState("");
  const [changing, setChanging] = useState(null); // the task a client change is being set up for
  const [helperId, setHelperId] = useState("");
  const [note, setNote] = useState("");
  const [helpHours, setHelpHours] = useState("1");
  const [hoursLeft, setHoursLeft] = useState("");
  // The delivery: files on the company server and / or an outside link.
  const [delivery, setDelivery] = useState({ deliveryLink: "", deliveryFiles: [] });
  const [comment, setComment] = useState("");
  const [manage, setManage] = useState({ assigneeId: "", dueAt: "" });
  const [deps, setDeps] = useState(null); // editing predecessors

  const load = useCallback(async () => {
    if (!taskId) return;
    try {
      const d = await api(`/api/tasks/${taskId}`);
      setData(d);
      setDelivery({ deliveryLink: d.task.deliveryLink || "", deliveryFiles: d.task.deliveryFiles || [] });
      setManage({ assigneeId: d.task.assignee?.id || "", dueAt: toLocalInput(d.task.dueAt) });
    } catch (err) {
      setError(errorText(t, err));
    }
  }, [taskId, t]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  // Company-wide channel: colleagues looking at someone else's task get updates too.
  useRealtimeEvent(COMPANY_TASKS_CHANNEL, "task:updated", (e) => {
    if (e.id === taskId) load();
  });

  const task = data?.task;
  const now = useNow(task?.status === "in_progress");

  async function act(action, extra = {}) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/tasks/${taskId}/action`, { method: "POST", body: { action, ...extra } });
      setPanel(null);
      setNote("");
      await load();
      onChanged?.();
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  }

  async function patch(body) {
    setError("");
    try {
      await api(`/api/tasks/${taskId}`, { method: "PATCH", body });
      await load();
      onChanged?.();
    } catch (err) {
      setError(errorText(t, err));
    }
  }

  async function addComment() {
    if (!comment.trim()) return;
    await api(`/api/tasks/${taskId}/comments`, { method: "POST", body: { text: comment } }).catch(() => {});
    setComment("");
    load();
  }

  const p = data?.permissions || {};
  const s = task?.status;

  return (
    <Modal open={Boolean(taskId)} onClose={onClose} title={task ? `#${task.number} · ${task.project?.name?.[lang] || taskHeading(task, lang)}` : "…"} wide>
      {!task ? (
        error ? (
          <ErrorText>{error}</ErrorText>
        ) : (
          <div className="space-y-6">
            <div className="flex gap-2">
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {Array.from({ length: 9 }, (_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-2.5 w-16" />
                  <Skeleton className="h-3.5 w-28" />
                </div>
              ))}
            </div>
            <SkeletonText lines={4} />
          </div>
        )
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={s} />
            {task.kind !== "task" && (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs">{t(`erp.tasks.kind.${task.kind}`)}</span>
            )}
            {task.stage && task.project && (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs" dir="ltr">
                {revisionLabel(task.revision)}
              </span>
            )}
            {task.priority !== "normal" && (
              <span className={`rounded-full px-2.5 py-0.5 text-xs ${PRIORITY_STYLE[task.priority]}`}>
                {t(`erp.tasks.priority.${task.priority}`)}
              </span>
            )}
            {task.late && <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs text-red-300">{t("erp.tasks.late")}</span>}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Detail label={t("erp.tasks.project")}>{task.project?.name?.[lang]}</Detail>
            {/* The header shows the project's name; the task's own name is here. */}
            {task.project && <Detail label={t("erp.tasks.taskName")}>{taskHeading(task, lang)}</Detail>}
            <Detail label={t("erp.tasks.type")}>{lookups.typeName(task.type)}</Detail>
            <Detail label={t("erp.tasks.assignee")}>
              {task.assignee && (
                <span className="flex items-center gap-2">
                  <Avatar name={task.assignee.name} src={task.assignee.avatarUrl} size={22} />
                  {task.assignee.name}
                  <TraineeBadge id={task.assignee.id} />
                </span>
              )}
            </Detail>
            <Detail label={t("erp.tasks.dueAt")}>{formatDateTime(task.dueAt, lang)}</Detail>
            {task.maxHours > 0 && (
              <Detail label={t("erp.scale.maxAllowed")}>
                <span className="inline-flex items-center gap-1 text-sky-200" title={t("erp.scale.lockedHint")}>
                  <Lock size={12} /> {t("erp.scale.hours", { h: task.maxHours })}
                </span>
              </Detail>
            )}
            <Detail label={t("erp.tasks.timeSpent")}>
              <span
                dir="ltr"
                className={task.maxHours > 0 && liveActiveMs(task, now) > task.maxHours * 3600000 ? "text-red-300" : s === "in_progress" ? "text-sky-300" : ""}
              >
                {formatDuration(liveActiveMs(task, now))}
                {task.maxHours > 0 && <span className="text-white/60"> / {formatDuration(task.maxHours * 3600000)}</span>}
              </span>
              {task.holdMs > 0 && (
                <span className="ms-2 text-xs text-white/60" dir="ltr">
                  ({t("erp.tasks.onHoldTime")} {formatDuration(task.holdMs)})
                </span>
              )}
            </Detail>
            <Detail label={t("erp.tasks.createdBy")}>{task.createdBy?.name}</Detail>
            <Detail label={t("erp.tasks.submittedAt")}>{formatDateTime(task.submittedAt, lang)}</Detail>
            <Detail label={t("erp.files.delivery.title")}>
              {(task.deliveryFiles?.length > 0 || task.deliveryLink) && (
                <span className="flex flex-col items-start gap-1.5">
                  <ServerRefList refs={task.deliveryFiles} ctx={{ for: "task", id: task.id }} />
                  <LinkOrPath text={task.deliveryLink} ctx={{ for: "task", id: task.id }} />
                </span>
              )}
            </Detail>
          </div>

          {task.description && <p className="whitespace-pre-wrap rounded-xl bg-white/5 p-3 text-sm text-white/80">{task.description}</p>}

          <TaskChecklist key={task.id} taskId={task.id} items={task.checklist} canEdit={(p.isAssignee || p.canManage || p.canStartFor) && task.status !== "cancelled"} />

          {/* Waiting for other tasks */}
          {task.blocked && (
            <div className="flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-3 text-sm text-amber-200">
              <Lock size={16} className="mt-0.5 shrink-0" />
              <span>
                {t("erp.tasks.blockedBy")}{" "}
                {task.dependsOn
                  // Not handed in yet, or out for an external review that isn't back.
                  .filter((d) => !["submitted", "approved", "done", "cancelled"].includes(d.status) || d.awaitingReview)
                  .map((d) => (
                    <button key={d.id} type="button" onClick={() => onOpenTask?.(d.id)} className="me-1 underline" dir="ltr">
                      #{d.number}
                    </button>
                  ))}
              </span>
            </div>
          )}

          {/* Out for an external review after delivery (another office checks it). */}
          <ExternalReviewBox
            task={task}
            onChanged={() => {
              load();
              onChanged?.();
            }}
          />

          {/* Planning: predecessors, repeat rule */}
          <div className="space-y-3 rounded-2xl border border-white/10 p-4">

            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-white/70">{t("erp.tasks.dependsOn")}</p>
                {p.canPlan && deps === null && !["approved", "done", "cancelled"].includes(s) && (
                  <button type="button" onClick={() => setDeps(task.dependsOn.map((d) => d.id))} className="text-xs text-brand-orange hover:underline">
                    {t("common.edit")}
                  </button>
                )}
              </div>
              {deps === null ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {task.dependsOn.length === 0 && <span className="text-sm text-white/60">—</span>}
                  {task.dependsOn.map((d) => (
                    <button key={d.id} type="button" onClick={() => onOpenTask?.(d.id)} className="flex items-center gap-1.5 rounded-full border border-white/10 py-0.5 pe-1 ps-2.5 text-xs hover:bg-white/5">
                      <span dir="ltr">#{d.number}</span>
                      <StatusBadge status={d.status} />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  <DependencyPicker value={deps} onChange={setDeps} projectId={task.project?.id || ""} excludeId={task.id} />
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => setDeps(null)}>
                      {t("common.cancel")}
                    </Button>
                    <Button onClick={() => patch({ dependsOn: deps }).then(() => setDeps(null))}>{t("common.save")}</Button>
                  </div>
                </div>
              )}
            </div>

            {(task.recurrence || task.recurrenceOf) && (
              <div className="flex flex-wrap items-center gap-2 text-sm text-white/70">
                <Repeat size={14} />
                {task.recurrence ? (
                  <>
                    <span>{recurrenceText(t, task.recurrence, (d) => formatDate(d, lang))}</span>
                    {p.canPlan && (
                      <button
                        type="button"
                        onClick={async () => (await confirm({ text: t("erp.tasks.confirmStopRepeat"), danger: true })) && patch({ recurrence: null })}
                        className="text-xs text-red-300 hover:underline"
                      >
                        {t("erp.tasks.stopRepeat")}
                      </button>
                    )}
                  </>
                ) : (
                  <button type="button" onClick={() => onOpenTask?.(task.recurrenceOf)} className="hover:underline">
                    {t("erp.tasks.repeatCopy")}
                  </button>
                )}
              </div>
            )}

          </div>

          {p.pendingChange && <p className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-200">{t("erp.clientChange.pendingBanner", { code: p.pendingChange })}</p>}
          {task.waitsForChange?.length > 0 && <p className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-200">{t("erp.tasks.waitingChange")} <span dir="ltr">{task.waitsForChange.map((x) => `#${x.number}`).join(", ")}</span></p>}
          {changing === task.id && (
            <ClientChange
              key={task.id}
              taskId={task.id}
              lookups={lookups}
              onClose={() => setChanging(null)}
              onDone={() => {
                setChanging(null);
                load();
                onChanged?.();
              }}
            />
          )}
          {/* A change the client asks for after approval: new revisions of what it affects. */}
          {task.status === "approved" && ["task", "revision"].includes(task.kind) && p.canChange && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setChanging(task.id)}
              className="flex items-center gap-1.5 text-sm text-amber-200 hover:text-amber-100"
            >
              <RotateCcw size={14} /> {t("erp.clientChange.open")}
            </button>
          )}

          {/* The hybrid way of working (lib/hybrid.js). */}
          {task.origin === "self" && (
            <p className="rounded-xl bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
              {t("erp.startWork.selfBadge")}
              {task.pushed?.length > 0 && ` · ${t("erp.workRequests.pushedRow", { list: task.pushed.map((n) => `#${n}`).join(" · "), reason: task.startReason })}`}
            </p>
          )}
          {task.autoPausedAt && <p className="rounded-xl bg-white/5 px-4 py-3 text-sm text-white/70">{t("erp.startWork.autoPaused", { at: formatDateTime(task.autoPausedAt, lang) })}</p>}
          {task.promisedAt && task.dueAt && new Date(task.promisedAt).getTime() !== new Date(task.dueAt).getTime() && <p className="text-xs text-white/60">{t("erp.startWork.promised", { at: formatDateTime(task.promisedAt, lang) })}</p>}
          {p.canFix ? (
            <Toggle checked={Boolean(task.fixed)} onChange={(v) => patch({ fixed: v })} label={t("erp.startWork.fix")} />
          ) : (
            task.fixed && s === "todo" && <p className="text-xs text-amber-200">{t("erp.startWork.fixedBadge")}</p>
          )}

          <DeleteTaskButton
            task={task}
            onDeleted={() => {
              onChanged?.();
              onClose?.();
            }}
          />

          {/* Who reviews it, in order, and where it stands (lib/reviewFlow). */}
          {["task", "revision", "help"].includes(task.kind) && <ReviewChain task={task} />}

          {/* Each level's review (editable by its giver, or the CEO, while the month is open) */}
          {task.reviews?.length > 0 && (
            <ReviewBoxes
              task={task}
              lookups={lookups}
              editable={p.editReviews || []}
              onDone={() => {
                load();
                onChanged?.();
              }}
            />
          )}

          {/* Review result (tasks reviewed before review levels) */}
          {task.reviewedAt && !task.reviews?.length && (
            <div className={`rounded-2xl border p-4 text-sm ${s === "approved" ? "border-emerald-500/30 bg-emerald-500/[0.06]" : "border-red-500/30 bg-red-500/[0.06]"}`}>
              <p className="font-semibold">
                {t(`erp.tasks.status.${s}`)} · {task.reviewedBy?.name} · {formatDateTime(task.reviewedAt, lang)}
              </p>
              {task.stars > 0 && <Stars value={task.stars} size={18} className="mt-2" />}
              {task.ratings.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {task.ratings.map((r) => (
                    <span key={r} className={`rounded-full px-2.5 py-0.5 text-xs ${lookups.tag(r)?.kind === "error" ? "bg-red-500/20 text-red-200" : "bg-emerald-500/20 text-emerald-200"}`}>
                      {lookups.tag(r)?.name?.[lang] || r}
                    </span>
                  ))}
                </div>
              )}
              {task.headNotes && <p className="mt-2 whitespace-pre-wrap text-white/80">{task.headNotes}</p>}
              {task.rejectCause && <p className="mt-1 text-xs text-white/50">{t(`erp.tasks.cause.${task.rejectCause}`)}</p>}
            </div>
          )}

          {/* A department manager starts (or resumes) the work for their employee. */}
          {p.canStartFor && ["todo", "on_hold"].includes(s) && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-sky-400/30 bg-sky-400/[0.06] p-3">
              <Button onClick={() => act(s === "todo" ? "start" : "resume")} disabled={busy || task.blocked}>
                <Play size={16} /> {t("erp.tasks.startFor", { name: task.assignee?.name || "" })}
              </Button>
              <span className="text-xs text-white/50">{t("erp.tasks.startForHint")}</span>
            </div>
          )}

          {/* Assignee actions */}
          {p.isAssignee && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {s === "todo" && (
                  <Button onClick={() => act("start")} disabled={busy || task.blocked}>
                    <Play size={16} /> {t("erp.tasks.start")}
                  </Button>
                )}
                {s === "in_progress" && !p.pauseNeedsApproval && (
                  <Button variant="ghost" onClick={() => act("pause")} disabled={busy}>
                    <Pause size={16} /> {t("erp.tasks.pause")}
                  </Button>
                )}
                {/* Project work pauses only once the manager (or the CEO) approves. */}
                {s === "in_progress" && p.pauseNeedsApproval && !p.pausePending && (
                  <Button variant="ghost" onClick={() => setPanel(panel === "pause" ? null : "pause")} disabled={busy}>
                    <Pause size={16} /> {t("erp.tasks.pauseAsk")}
                  </Button>
                )}
                {(s === "on_hold" || s === "help") && (
                  <Button onClick={() => act("resume")} disabled={busy}>
                    <Play size={16} /> {t("erp.tasks.resume")}
                  </Button>
                )}
                {(s === "in_progress" || s === "on_hold") && task.kind !== "help" && (
                  <Button variant="ghost" onClick={() => setPanel(panel === "help" ? null : "help")} disabled={busy}>
                    <HandHelping size={16} /> {t("erp.tasks.askHelp")}
                  </Button>
                )}
                {["in_progress", "on_hold", "help"].includes(s) && (
                  <Button onClick={() => setPanel(panel === "submit" ? null : "submit")} disabled={busy}>
                    <Send size={16} className="rtl:rotate-180" /> {t(`erp.tasks.submit_${task.kind === "meeting" || task.kind === "personal" ? "finish" : "review"}`)}
                  </Button>
                )}
              </div>

              {s === "in_progress" && p.pausePending && (
                <p className="rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">{t("erp.tasks.pausePending")}</p>
              )}
              {panel === "pause" && (
                <div className="space-y-3 rounded-2xl border border-amber-400/30 bg-amber-400/[0.06] p-4">
                  <Input label={t("erp.tasks.pauseWhy")} value={pauseWhy} onChange={setPauseWhy} />
                  <div className="flex justify-end">
                    <Button
                      onClick={async () => {
                        await act("pause", { reason: pauseWhy });
                        setPauseWhy("");
                      }}
                      disabled={busy || !pauseWhy.trim()}
                    >
                      <Send size={16} className="rtl:rotate-180" /> {t("erp.tasks.pauseSend")}
                    </Button>
                  </div>
                </div>
              )}
              {panel === "help" && (
                <div className="space-y-3 rounded-2xl border border-violet-500/30 bg-violet-500/[0.06] p-4">
                  <Select
                    label={t("erp.tasks.helper")}
                    value={helperId}
                    onChange={setHelperId}
                    placeholder="—"
                    // Colleagues who can work on it (the server checks the same): not the
                    // CEO / GM, of the task's department, mine, or opened to them.
                    options={lookups.people
                      .filter(
                        (x) =>
                          x.id !== user?.id &&
                          x.active !== false &&
                          !["ceo", "gm", "coder"].includes(x.role) &&
                          ((user?.department && x.department === user.department) || x.work === "all" || (Array.isArray(x.work) && x.work.includes(task.department)))
                      )
                      .map((x) => ({ value: x.id, label: x.name }))}
                  />
                  <Input label={t("erp.tasks.helpNote")} value={note} onChange={setNote} />
                  <Input type="number" min="0.5" max="8" step="0.5" label={t("erp.tasks.helpHours")} value={helpHours} onChange={setHelpHours} dir="ltr" />
                  <Button onClick={() => act("help", { helperId, note, hours: Number(helpHours) || 1 })} disabled={!helperId || busy}>
                    {t("erp.tasks.sendHelp")}
                  </Button>
                </div>
              )}

              {/* Past its due time: the employee says how long it still needs, and the plan follows. */}
              {["in_progress", "help"].includes(s) && task.kind !== "meeting" && task.dueAt && new Date(task.dueAt).getTime() < now && (
                <div className="space-y-2 rounded-2xl border border-red-500/30 bg-red-500/[0.06] p-4">
                  <p className="text-xs text-red-200">{t("erp.tasks.hoursLeftHint")}</p>
                  <div className="flex items-end gap-2">
                    <div className="w-32">
                      <Input type="number" min="0.5" max="200" step="0.5" label={t("erp.tasks.hoursLeft")} value={hoursLeft} onChange={setHoursLeft} dir="ltr" />
                    </div>
                    <Button variant="ghost" onClick={() => act("hours_left", { hours: Number(hoursLeft) }).then(() => setHoursLeft(""))} disabled={busy || !(Number(hoursLeft) >= 0.5)}>
                      {t("erp.tasks.hoursLeftSave")}
                    </Button>
                  </div>
                </div>
              )}

              {panel === "submit" && (
                <div className="space-y-3 rounded-2xl border border-brand-orange/30 bg-brand-orange/[0.06] p-4">
                  <DeliveryEditor task={task} value={delivery} onChange={setDelivery} />
                  <Input label={t("erp.tasks.employeeNotes")} value={note} onChange={setNote} />
                  <Button onClick={() => act("submit", { ...delivery, employeeNotes: note })} disabled={busy}>
                    {t("erp.tasks.confirmSubmit")}
                  </Button>
                </div>
              )}

              {/* The delivery can be prepared while working, and saved before handing in. */}
              {["todo", "in_progress", "on_hold", "help"].includes(s) && panel !== "submit" && (
                <div className="space-y-2 rounded-2xl border border-white/10 p-4">
                  <p className="text-sm font-medium text-white/70">{t("erp.files.delivery.title")}</p>
                  <DeliveryEditor task={task} value={delivery} onChange={setDelivery} />
                  <div className="flex justify-end">
                    <Button
                      variant="ghost"
                      onClick={() => patch(delivery)}
                      disabled={delivery.deliveryLink === (task.deliveryLink || "") && JSON.stringify(delivery.deliveryFiles) === JSON.stringify(task.deliveryFiles || [])}
                    >
                      {t("common.save")}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {p.canSetHours && (
            <HoursEditor
              key={`${task.id}-${task.maxHours || task.estimatedHours}`}
              task={task}
              onDone={() => {
                load();
                onChanged?.();
              }}
            />
          )}

          {/* Undo a mistaken start; cancel (or ask the GM / CEO to); decide; restore. */}
          <TaskCancel
            task={task}
            who={{ isAssignee: p.isAssignee, canManage: p.canManage, canPlan: p.canPlan }}
            onDone={() => {
              load();
              onChanged?.();
            }}
          />

          {/* Head review */}
          {p.canReview && s === "submitted" && <ReviewForm task={task} lookups={lookups} access={p.review} onDone={() => { load(); onChanged?.(); }} />}

          {/* Give a not-started task to another employee: the CEO to anyone, a department
              manager among their departments' employees. The Gantt places it in the new
              employee's schedule — nobody sets a delivery date by hand. */}
          {p.canReassign && s === "todo" && !p.isAssignee && (
            <div className="grid items-end gap-3 rounded-2xl border border-white/10 p-4 sm:grid-cols-[1fr_auto]">
              <Select
                label={t("erp.tasks.assignee")}
                value={manage.assigneeId}
                onChange={(v) => setManage((m) => ({ ...m, assigneeId: v }))}
                options={lookups.people
                  // Their departments' people, minus anyone the chart moved to another
                  // manager, plus the people moved to them (lib/reporting.js).
                  .filter((x) => !p.departments || (x.chartManager ? x.chartManager === user?.id : p.departments.includes(x.department)))
                  .map((x) => ({ value: x.id, label: x.name }))}
              />
              <Button variant="ghost" onClick={() => patch({ assigneeId: manage.assigneeId })} disabled={!manage.assigneeId || manage.assigneeId === task.assignee?.id}>
                {t("common.save")}
              </Button>
              <p className="text-[11px] text-white/60 sm:col-span-2">{t("erp.tasks.reassignHint")}</p>
            </div>
          )}

          {/* The customer follows this task as a milestone (its title and done / not done). */}
          {p.canManage && task.project && (
            <div className="space-y-1 rounded-2xl border border-white/10 p-4">
              <Toggle checked={Boolean(task.customerMilestone)} onChange={(v) => patch({ customerMilestone: v })} label={t("erp.tasks.customerMilestone")} />
              <p className="text-[11px] text-white/60">{t("erp.tasks.customerMilestoneHint")}</p>
            </div>
          )}

          <ErrorText>{error}</ErrorText>

          {/* Revisions of this task (rejected → R-01 → R-02…) */}
          {data.history.length > 1 && (
            <div>
              <p className="mb-2 text-sm font-medium text-white/70">{t("erp.tasks.revisions")}</p>
              <div className="flex flex-wrap gap-2">
                {data.history.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onOpenTask?.(h.id)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${h.id === task.id ? "border-brand-orange" : "border-white/10 hover:bg-white/5"}`}
                  >
                    <span dir="ltr">{revisionLabel(h.revision)}</span>
                    <StatusBadge status={h.status} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Activity & comments */}
          <div>
            <p className="mb-2 text-sm font-medium text-white/70">{t("erp.tasks.activity")}</p>
            <div className="space-y-2">
              {data.activity.map((a) => (
                <div key={a.id} className="flex gap-3 text-sm">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-white/25" />
                  <div className="min-w-0">
                    <p className="text-white/80">
                      <span className="font-medium">{a.actorName}</span>{" "}
                      <span className="text-white/55">{t(`erp.tasks.event.${eventKey(a)}`, { n: a.data?.number || "" })}</span>
                    </p>
                    {a.text && <p className="whitespace-pre-wrap text-white/70">{a.text}</p>}
                    {a.type === "pause_credit" && a.data?.to && (
                      <p className="text-xs text-white/60">{t("erp.tasks.pauseCreditText", { h: hm(a.data.hours || 0), to: formatDateTime(a.data.to, lang) })}</p>
                    )}
                    {a.data?.attachments?.length > 0 && (
                      <div className="mt-1">
                        <MediaList items={a.data.attachments} />
                      </div>
                    )}
                    <p className="text-xs text-white/55">{formatDateTime(a.createdAt, lang)}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addComment()}
                placeholder={t("erp.tasks.addComment")}
                className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-white/30"
              />
              <Button variant="ghost" onClick={addComment} disabled={!comment.trim()}>
                {t("erp.messages.send")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
