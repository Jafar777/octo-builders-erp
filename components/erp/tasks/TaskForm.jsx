"use client";

import { rowLabel } from "@/lib/projectRows";
import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { api, errorText } from "@/lib/clientApi";
import { Button, ErrorText, Input, Label, Select } from "@/components/erp/ui/fields";
import { canRouteStages } from "@/components/erp/projects/StageRouting";
import { useConfirm } from "@/components/erp/ui/Feedback";
import { Timer } from "lucide-react";
import { ReviewBoxes } from "@/components/erp/projects/ProjectForm";


// Create a task. `preset` fixes the project / stage when opened from a board
// cell, `preset.assigneeId` the employee (free time on the Gantt), or `preset.parent`
// (a task) for a sub-task. A project task gets the working
// hours entered here and is scheduled in the employee's queue automatically: the Gantt
// decides when it's delivered, nobody types a delivery date.
export default function TaskForm({ lookups, preset = {}, onCreated, onCancel }) {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const confirm = useConfirm();
  const canAssign = user?.permissions?.includes("tasks.assign");
  const isScheduler = canRouteStages(user);
  const parent = preset.parent || null;
  // One kind of task on this form ("personal task" / "meeting" were removed, change
  // request CR-6): project work given by the GM / CEO is a project task; anything else
  // (no project, or added by someone who doesn't plan project hours) is kept as the
  // old "personal" kind underneath, shown simply as a task.
  const [form, setForm] = useState({
    projectId: preset.projectId || "",
    stage: preset.stage || "",
    // Spaces / sheets projects: the row the work is for ("" = the project as a whole).
    itemId: preset.itemId || "",
    type: "",
    title: preset.title || "",
    // Chosen in the list (a preset employee from the Gantt's free time, else nobody yet).
    assigneeId: preset.assigneeId || "",
    // A stage's planned employee and hours (project settings, CEO change request #25).
    hours: preset.hours ? String(preset.hours) : "",
    priority: "normal",
    description: preset.description || "",
    review: { manager: true, gm: false, customer: false }, // who reviews project work (GM / CEO choose)
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));

  const openProjects = lookups.projects.filter((p) => ["active", "on_hold"].includes(p.status));
  const project = lookups.projects.find((p) => p.id === form.projectId);
  const stage = project?.stages.find((s) => s.key === form.stage);
  const fixedCell = Boolean(preset.stage);
  const row = project?.rows ? (project.items || []).find((i) => i.id === form.itemId) || null : null;
  // Department managers give project work in their departments' stages too, with its
  // hours (CEO change request #19); the GM / CEO in any project.
  const myDeps = user?.departments?.length ? user.departments : [user?.department].filter(Boolean);
  const stageDept = stage?.department || project?.department || null;
  const managesWork = isScheduler || Boolean(user?.permissions?.includes("projects.manage") && stageDept && myDeps.includes(stageDept));
  const kind = parent || (managesWork && project) ? "task" : "personal";
  // Project tasks need their working hours (the GM / CEO may give a due date instead).
  // An employee's sub-task is a step inside its task's time: no hours of its own.
  const needsHours = kind === "task" && Boolean(project || parent?.project) && (isScheduler || !parent);
  const missingHours = needsHours && !(Number(form.hours) >= 0.5);
  // The people the creator may give work to: the CEO anyone; a department manager the
  // employees of their departments (and themselves); everyone else only themselves.
  const myDepartments = user?.departments?.length ? user.departments : [user?.department].filter(Boolean);
  // ...and employees of other departments the CEO opened this work's department to.
  const workDepartment = stage?.department || project?.department || null;
  // Someone the CEO moved to a manager in the chart is only that manager's (lib/reporting.js).
  const assignable = lookups.people.filter(
    (p) =>
      isScheduler ||
      p.id === user?.id ||
      (p.chartManager
        ? p.chartManager === user?.id
        : myDepartments.includes(p.department) ||
          (workDepartment && myDepartments.includes(workDepartment) && (p.work === "all" || p.work?.includes(workDepartment))))
  );
  // Someone who can't give work to others is the task's employee themselves.
  const assigneeId = canAssign ? form.assigneeId : user?.id;
  const missingAssignee = !assigneeId;
  // Project work: the GM / CEO pick its reviewers (manager, GM / CEO, the project's customer).
  const picksReview = isScheduler && kind === "task" && Boolean(project) && !parent;
  const review = { ...form.review, customer: Boolean(project?.customer) && form.review.customer };
  // The department manager always reviews (lib/reviewFlow): nothing can be missing.
  const missingReview = false;

  async function save(duplicateOk = false) {
    setSaving(true);
    setError("");
    try {
      const body = {
        ...form,
        kind,
        type: form.type || stage?.taskType || "",
        assigneeId,
        dueAt: null,
        hours: needsHours ? Number(form.hours) || 0 : 0,
      };
      if (!row) delete body.itemId;
      if (body.kind !== "task" && !body.projectId) {
        body.stage = "";
      }
      if (duplicateOk) body.duplicateOk = true;
      if (parent) body.parentTaskId = parent.id;
      if (picksReview) body.review = review;
      else delete body.review;
      const { task } = await api("/api/tasks", { method: "POST", body });
      onCreated(task);
    } catch (err) {
      if (err.message === "place_open" && !duplicateOk && (await confirm({ text: errorText(t, err) }))) return save(true);
      setError(errorText(t, err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {parent && (
        <p className="rounded-xl bg-white/5 px-3 py-2 text-sm text-white/70">
          {t("erp.tasks.subtaskOf")} <span dir="ltr">#{parent.number}</span>
        </p>
      )}

      {!fixedCell && !parent && (
        <Select
          label={`${t("erp.tasks.project")}${isScheduler ? "" : ` ${t("dashboard.optional")}`}`}
          value={form.projectId}
          onChange={(projectId) => setForm((f) => ({ ...f, projectId, stage: "", itemId: "" }))}
          placeholder="—"
          options={openProjects.map((p) => ({ value: p.id, label: `${p.code ? `${p.code} · ` : ""}${p.name?.[lang]}` }))}
        />
      )}

      {project && !fixedCell && !parent && (
        <Select
          label={t("erp.tasks.stage")}
          value={form.stage}
          onChange={set("stage")}
          placeholder="—"
          options={project.stages.map((s) => ({ value: s.key, label: s.name?.[lang] }))}
        />
      )}

      {project?.rows && !fixedCell && !parent && (
        <Select
          label={t(`erp.rows.${project.rows}.one`)}
          value={form.itemId}
          onChange={set("itemId")}
          placeholder={t("erp.rows.whole")}
          options={(project.items || []).filter((i) => !i.archived).map((i) => ({ value: i.id, label: rowLabel(i) }))}
        />
      )}

      {fixedCell && project && (
        <p className="rounded-xl bg-white/5 px-3 py-2 text-sm text-white/70">
          {[project.name?.[lang], row ? rowLabel(row) : "", stage?.name?.[lang]].filter(Boolean).join(" · ")}
        </p>
      )}

      {/* A row's work is called after the row. */}
      {!row && (
        <Input
          label={`${t("erp.tasks.title")}${kind === "task" ? ` ${t("dashboard.optional")}` : ""}`}
          value={form.title}
          onChange={set("title")}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label={t("erp.tasks.type")}
          value={form.type || stage?.taskType || ""}
          onChange={set("type")}
          placeholder="—"
          options={lookups.settings.taskTypes.filter((tt) => tt.key !== "meeting").map((tt) => ({ value: tt.key, label: tt.name?.[lang] }))}
        />
        {canAssign ? (
          <Select
            label={t("erp.tasks.assignee")}
            value={form.assigneeId}
            onChange={set("assigneeId")}
            placeholder="—"
            options={assignable.map((p) => ({ value: p.id, label: p.id === user?.id ? `${p.name} (${t("erp.messages.you")})` : p.name }))}
          />
        ) : (
          <Select
            label={t("erp.tasks.priorityLabel")}
            value={form.priority}
            onChange={set("priority")}
            options={["normal", "important", "urgent"].map((p) => ({ value: p, label: t(`erp.tasks.priority.${p}`) }))}
          />
        )}
        {needsHours && (
          <Input type="number" min="0.5" max="200" step="0.5" label={t("erp.plan.hours")} value={form.hours} onChange={set("hours")} dir="ltr" />
        )}
        {canAssign && (
          <Select
            label={t("erp.tasks.priorityLabel")}
            value={form.priority}
            onChange={set("priority")}
            options={["normal", "important", "urgent"].map((p) => ({ value: p, label: t(`erp.tasks.priority.${p}`) }))}
          />
        )}
      </div>

      {canAssign && lookups.peopleFailed && (
        <p className="flex flex-wrap items-center gap-3 text-sm text-red-300">
          {t("erp.tasks.peopleFailed")}
          <Button variant="ghost" onClick={lookups.reloadPeople}>
            {t("erp.tasks.peopleRetry")}
          </Button>
        </p>
      )}

      {needsHours && (
        <p className="flex items-start gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-sm text-sky-100">
          <Timer size={16} className="mt-0.5 shrink-0" />
          <span>
            {t("erp.plan.formInfo")}
          </span>
        </p>
      )}

      {picksReview && (
        <div className="space-y-1">
          <ReviewBoxes value={review} onChange={set("review")} hasCustomer={Boolean(project?.customer)} t={t} />
          {missingReview && <p className="text-[11px] text-red-300">{t("errors.review_required")}</p>}
        </div>
      )}

      <div>
        <Label>{`${t("erp.tasks.description")} ${t("dashboard.optional")}`}</Label>
        <textarea
          rows={3}
          value={form.description}
          onChange={(e) => set("description")(e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm outline-none focus:border-white/30"
        />
      </div>

      <ErrorText>{error}</ErrorText>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button onClick={() => save()} disabled={saving || missingHours || missingReview || missingAssignee}>
          {t("erp.tasks.create")}
        </Button>
      </div>
    </div>
  );
}
