"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArchiveRestore, ChevronLeft, ChevronRight, Database, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { api, errorText } from "@/lib/clientApi";
import { formatDateTime } from "@/lib/formatTime";
import Modal from "@/components/erp/ui/Modal";
import { Button, Card, ErrorText, Input, Label, Select, Toggle } from "@/components/erp/ui/fields";
import { SkeletonTable } from "@/components/erp/ui/Loading";
import { useConfirm, useToast } from "@/components/erp/ui/Feedback";

// System → All data (CEO change request #48), lib/allData.js: pick a kind of record, find
// it, then edit, add or delete. The form comes from the record's schema; deleted records
// wait 30 days in "Deleted records" and can be put back.
const textCls = "w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm outline-none focus:border-white/30";

function fieldName(t, path) {
  const parts = path.split(".");
  const words = parts.map((p) => {
    const k = `erp.allData.field.${p}`;
    const w = t(k);
    return w === k ? p : w;
  });
  return words.join(" ← ");
}

function shortValue(f, v, refs, t) {
  if (v === null || v === undefined || v === "") return "—";
  if (f.type === "boolean") return v ? t("erp.allData.yes") : t("erp.allData.no");
  if (f.type === "date") return formatDateTime(v, "ar").replace(/\u200f/g, "");
  if (f.type === "ref") return refs[v] || v;
  if (f.type === "refs") return v.length ? v.map((id) => refs[id] || id).join("، ") : "—";
  if (Array.isArray(v)) return v.length ? (typeof v[0] === "object" ? `[${v.length}]` : v.join("، ")) : "—";
  if (typeof v === "object") return "{…}";
  return String(v);
}

const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};

function RefPicker({ refModel, value, label, onChange, multi = false }) {
  const { t } = useLanguage();
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState([]);
  const [labels, setLabels] = useState({});
  useEffect(() => {
    let live = true;
    const id = setTimeout(() => {
      api(`/api/system/data/${refModel}?options=1&q=${encodeURIComponent(q)}`, { quiet: true })
        .then((d) => {
          if (!live) return;
          setOpts(d.options);
          setLabels((l) => ({ ...l, ...Object.fromEntries(d.options.map((o) => [o.id, o.label])) }));
        })
        .catch(() => live && setOpts([]));
    }, 250);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [q, refModel]);
  const chosen = multi ? value || [] : value ? [value] : [];
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-1.5">
        {chosen.map((id) => (
          <span key={id} className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-xs">
            {labels[id] || value?.label || id}
            <button type="button" onClick={() => onChange(multi ? chosen.filter((x) => x !== id) : null)} aria-label="×">
              <X size={12} />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("erp.allData.searchRef")} className={`${textCls} !py-2`} />
        <select
          value=""
          onChange={(e) => e.target.value && onChange(multi ? [...new Set([...chosen, e.target.value])] : e.target.value)}
          className={`${textCls} !py-2 [&_option]:bg-brand-navy`}
        >
          <option value="">{t("erp.allData.pick", { n: opts.length })}</option>
          {opts.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function Field({ f, value, refs, onChange }) {
  const { t } = useLanguage();
  const label = (
    <span>
      {fieldName(t, f.path)}
      {f.required && <span className="text-red-300"> *</span>} <span className="text-[10px] text-white/35" dir="ltr">{f.path}</span>
    </span>
  );
  if (f.type === "boolean") return <Toggle checked={Boolean(value)} onChange={onChange} label={label} />;
  if (f.type === "enum")
    return <Select label={label} value={value ?? ""} onChange={onChange} placeholder="—" options={f.enum.filter((e) => e !== "").map((e) => ({ value: e, label: e }))} />;
  if (f.type === "number") return <Input label={label} type="number" value={value ?? ""} onChange={onChange} dir="ltr" step="any" />;
  if (f.type === "date") return <Input label={label} type="datetime-local" value={toLocalInput(value)} onChange={(v) => onChange(v ? new Date(v).toISOString() : null)} dir="ltr" />;
  if (f.type === "ref") return <RefPicker refModel={f.ref} value={value} label={label} onChange={onChange} key={`${f.path}-${refs[value] || ""}`} />;
  if (f.type === "refs") return <RefPicker refModel={f.ref} value={value} label={label} onChange={onChange} multi />;
  if (f.type === "strings" || f.type === "numbers")
    return (
      <div>
        <Label>{label}</Label>
        <textarea rows={3} className={textCls} value={Array.isArray(value) ? value.join("\n") : value || ""} onChange={(e) => onChange(e.target.value.split("\n"))} placeholder={t("erp.allData.onePerLine")} />
      </div>
    );
  if (f.type === "json")
    return (
      <div>
        <Label>{label}</Label>
        <textarea
          rows={Math.min(14, Math.max(3, String(value ?? "").split("\n").length))}
          dir="ltr"
          spellCheck={false}
          className={`${textCls} font-mono text-xs`}
          value={typeof value === "string" ? value : value == null ? "" : JSON.stringify(value, null, 2)}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    );
  const long = /note|description|summary|text|reason|body|content|address|answer|how|changes/i.test(f.path) || String(value || "").length > 80;
  if (long)
    return (
      <div>
        <Label>{label}</Label>
        <textarea rows={3} className={textCls} value={value ?? ""} onChange={(e) => onChange(e.target.value)} dir="auto" />
      </div>
    );
  if (f.type === "id") return <Input label={label} value={value ?? ""} onChange={onChange} dir="ltr" />;
  return <Input label={label} value={value ?? ""} onChange={onChange} dir="auto" />;
}

function RecordForm({ set, id, onClose, onSaved }) {
  const { t } = useLanguage();
  const toast = useToast();
  const confirm = useConfirm();
  const [rec, setRec] = useState(null);
  const [values, setValues] = useState({});
  const [touched, setTouched] = useState(new Set());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    const url = id ? `/api/system/data/${set}/${id}` : `/api/system/data/${set}?page=0&q=__none__`;
    api(url, { quiet: true })
      .then((d) => {
        setRec({ fields: d.fields, refs: d.refs || {}, label: d.label, createdAt: d.createdAt, updatedAt: d.updatedAt });
        setValues(id ? d.values : {});
      })
      .catch((err) => setError(errorText(t, err)));
  }, [set, id, t]);

  const change = (path) => (v) => {
    setValues((s) => ({ ...s, [path]: v }));
    setTouched((s) => new Set(s).add(path));
  };

  async function save() {
    setBusy(true);
    setError("");
    try {
      const out = {};
      for (const p of touched) {
        const f = rec.fields.find((x) => x.path === p);
        let v = values[p];
        if (f?.type === "json" && typeof v === "string" && v.trim()) {
          try {
            v = JSON.parse(v);
          } catch {
            const bad = new Error("bad_json");
            bad.local = t("erp.allData.badJson", { field: fieldName(t, p) });
            throw bad;
          }
        }
        out[p] = v;
      }
      if (id) await api(`/api/system/data/${set}/${id}`, { method: "PATCH", body: { values: out } });
      else await api(`/api/system/data/${set}`, { method: "POST", body: { values: out } });
      toast({ text: t("erp.allData.saved") });
      onSaved();
    } catch (err) {
      const field = err?.data?.field;
      setError(err?.local || (field ? `${t("erp.allData.invalid")} — ${fieldName(t, field)}${err.data.message ? `: ${err.data.message}` : ""}` : errorText(t, err)));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!(await confirm({ text: t("erp.allData.confirmDelete", { name: rec.label }), danger: true }))) return;
    setBusy(true);
    try {
      await api(`/api/system/data/${set}/${id}`, { method: "DELETE" });
      toast({ text: t("erp.allData.deleted") });
      onSaved();
    } catch (err) {
      setError(errorText(t, err));
      setBusy(false);
    }
  }

  const shown = (rec?.fields || []).filter((f) => !filter || f.path.toLowerCase().includes(filter.toLowerCase()) || fieldName(t, f.path).includes(filter));
  return (
    <Modal open onClose={onClose} wide title={`${t(`erp.allData.set.${set}`)} · ${id ? rec?.label || "…" : t("erp.allData.new")}`}>
      {!rec && !error && <SkeletonTable rows={6} cols={2} />}
      {rec && (
        <div className="space-y-4">
          {id && (
            <p className="text-xs text-white/45" dir="auto">
              {t("erp.allData.meta", { id })}
              {rec.updatedAt ? ` · ${t("erp.allData.updated")} ${formatDateTime(rec.updatedAt, "ar")}` : ""}
            </p>
          )}
          <p className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2 text-xs text-amber-100">{t("erp.allData.warning")}</p>
          {rec.fields.length > 12 && <Input value={filter} onChange={setFilter} placeholder={t("erp.allData.findField")} />}
          <div className="grid gap-4 sm:grid-cols-2">
            {shown.map((f) => (
              <div key={f.path} className={f.type === "json" || f.type === "refs" || f.type === "strings" ? "sm:col-span-2" : ""}>
                <Field f={f} value={values[f.path]} refs={rec.refs} onChange={change(f.path)} />
              </div>
            ))}
          </div>
          <ErrorText>{error}</ErrorText>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {id ? (
              <Button variant="danger" onClick={remove} disabled={busy}>
                <Trash2 size={15} /> {t("erp.allData.delete")}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button variant="ghost" onClick={onClose}>
                {t("erp.allData.cancel")}
              </Button>
              <Button onClick={save} loading={busy} disabled={!touched.size}>
                {t("erp.allData.save")}
              </Button>
            </div>
          </div>
        </div>
      )}
      {error && !rec && <ErrorText>{error}</ErrorText>}
    </Modal>
  );
}

function Records({ set }) {
  const { t, lang } = useLanguage();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null); // record id | "new"
  const load = useCallback(() => {
    api(`/api/system/data/${set}?page=${page}&q=${encodeURIComponent(query)}`, { quiet: true })
      .then((d) => {
        setError("");
        setData(d);
      })
      .catch((err) => setError(errorText(t, err)));
  }, [set, page, query, t]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const id = setTimeout(() => {
      setPage(0);
      setQuery(q);
    }, 350);
    return () => clearTimeout(id);
  }, [q]);

  // A few telling columns: simple fields first.
  const cols = useMemo(() => {
    const f = data?.fields || [];
    const simple = f.filter((x) => ["string", "enum", "number", "date", "ref", "boolean"].includes(x.type) && !/\./.test(x.path) && !/note|description|text|summary/i.test(x.path));
    return simple.slice(0, 5);
  }, [data]);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-white/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("erp.allData.search")} className={`${textCls} !ps-9`} />
        </div>
        <Button onClick={() => setOpen("new")}>
          <Plus size={15} /> {t("erp.allData.add")}
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <SkeletonTable rows={8} cols={4} />}
      {data && (
        <>
          <p className="text-xs text-white/50">{t("erp.allData.total", { n: data.total })}</p>
          <div className="overflow-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-white/[0.03] text-xs text-white/50">
                <tr>
                  <th className="px-3 py-2 text-start font-medium">{t("erp.allData.record")}</th>
                  {cols.map((c) => (
                    <th key={c.path} className="px-3 py-2 text-start font-medium">
                      {fieldName(t, c.path)}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-start font-medium">{t("erp.allData.created")}</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id} className="cursor-pointer border-t border-white/5 hover:bg-white/[0.04]" onClick={() => setOpen(r.id)}>
                    <td className="max-w-[16rem] truncate px-3 py-2 font-medium" dir="auto">
                      {r.label}
                    </td>
                    {cols.map((c) => (
                      <td key={c.path} className="max-w-[12rem] truncate px-3 py-2 text-white/70" dir="auto">
                        {shortValue(c, r.values[c.path], data.refs, t)}
                      </td>
                    ))}
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-white/50">{r.createdAt ? formatDateTime(r.createdAt, lang) : "—"}</td>
                    <td className="px-3 py-2 text-white/40">
                      <Pencil size={14} />
                    </td>
                  </tr>
                ))}
                {!data.rows.length && (
                  <tr>
                    <td colSpan={cols.length + 3} className="px-3 py-8 text-center text-white/50">
                      {t("erp.allData.none")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <div className="flex items-center justify-center gap-3 text-sm">
              <Button variant="ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="prev">
                <ChevronRight size={15} className="rtl:rotate-0 ltr:rotate-180" />
              </Button>
              <span className="tabular-nums text-white/60">
                {page + 1} / {pages}
              </span>
              <Button variant="ghost" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)} aria-label="next">
                <ChevronLeft size={15} className="rtl:rotate-0 ltr:rotate-180" />
              </Button>
            </div>
          )}
        </>
      )}
      {open && (
        <RecordForm
          set={set}
          id={open === "new" ? null : open}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function DeletedRecords({ onChanged }) {
  const { t, lang } = useLanguage();
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    api("/api/system/data/trash", { quiet: true })
      .then((d) => setItems(d.items))
      .catch((err) => setError(errorText(t, err)));
  }, [t]);
  useEffect(() => {
    load();
  }, [load]);
  async function restore(id) {
    try {
      await api("/api/system/data/trash", { method: "POST", body: { id } });
      toast({ text: t("erp.allData.restored") });
      load();
      onChanged();
    } catch (err) {
      setError(errorText(t, err));
    }
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-white/60">{t("erp.allData.trashHint")}</p>
      <ErrorText>{error}</ErrorText>
      {!items && !error && <SkeletonTable rows={4} cols={3} />}
      {items && !items.length && <Card className="text-center text-sm text-white/50">{t("erp.allData.trashNone")}</Card>}
      {items?.map((i) => (
        <Card key={i.id} className="flex flex-wrap items-center gap-3 !py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium" dir="auto">
              {i.model ? `${t(`erp.allData.set.${i.model}`)} · ` : ""}
              {i.label.replace(/^[A-Za-z]+: /, "")}
            </p>
            <p className="text-xs text-white/50">
              {t("erp.allData.deletedBy", { name: i.deletedBy || "—", when: formatDateTime(i.deletedAt, lang), until: formatDateTime(i.purgeAt, lang) })}
            </p>
          </div>
          <Button variant="ghost" onClick={() => restore(i.id)}>
            <ArchiveRestore size={15} /> {t("erp.allData.restore")}
          </Button>
        </Card>
      ))}
    </div>
  );
}

export default function AllData() {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [set, setSet] = useState("");
  const [filter, setFilter] = useState("");
  const load = useCallback(() => {
    api("/api/system/data", { quiet: true })
      .then((d) => {
        setData(d);
        setSet((s) => s || d.sets[0]?.name || "");
      })
      .catch((err) => setError(errorText(t, err)));
  }, [t]);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <ErrorText>{error}</ErrorText>;
  if (!data) return <SkeletonTable rows={8} cols={3} />;
  const match = (s) => !filter || t(`erp.allData.set.${s.name}`).includes(filter) || s.name.toLowerCase().includes(filter.toLowerCase());
  return (
    <div className="space-y-4">
      <p className="text-sm text-white/60">{t("erp.allData.subtitle")}</p>
      <div className="grid gap-4 lg:grid-cols-[250px_1fr]">
        <Card className="max-h-[75vh] space-y-3 overflow-auto !p-3">
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t("erp.allData.findSet")} className={`${textCls} !py-2`} />
          {data.groups.map((g) => {
            const list = data.sets.filter((s) => s.group === g && match(s));
            if (!list.length) return null;
            return (
              <div key={g}>
                <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">{t(`erp.allData.group.${g}`)}</p>
                {list.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => setSet(s.name)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-start text-sm ${set === s.name ? "bg-brand-orange/20 text-white" : "text-white/70 hover:bg-white/[0.05]"}`}
                  >
                    <span className="truncate">{t(`erp.allData.set.${s.name}`)}</span>
                    <span className="text-xs tabular-nums text-white/40">{s.count}</span>
                  </button>
                ))}
              </div>
            );
          })}
          <div className="border-t border-white/10 pt-2">
            <button
              type="button"
              onClick={() => setSet("__trash")}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-sm ${set === "__trash" ? "bg-brand-orange/20 text-white" : "text-white/70 hover:bg-white/[0.05]"}`}
            >
              <Trash2 size={14} /> {t("erp.allData.trash")}
            </button>
          </div>
        </Card>
        <div className="min-w-0">
          <div className="mb-3 flex items-center gap-2">
            <Database size={17} className="text-brand-orange" />
            <h2 className="text-lg font-semibold">{set === "__trash" ? t("erp.allData.trash") : t(`erp.allData.set.${set}`)}</h2>
          </div>
          {set === "__trash" ? <DeletedRecords onChanged={load} /> : set && <Records key={set} set={set} />}
        </div>
      </div>
    </div>
  );
}
