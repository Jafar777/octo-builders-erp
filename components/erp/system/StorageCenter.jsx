"use client";

import { useCallback, useEffect, useState } from "react";
import { Archive, Database, Download, FolderOpen, HardDrive, Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { api, errorText } from "@/lib/clientApi";
import { formatDate } from "@/lib/formatTime";
import { Button, Card, ErrorText, Select } from "@/components/erp/ui/fields";
import { SkeletonTable } from "@/components/erp/ui/Loading";
import { useConfirm, useToast } from "@/components/erp/ui/Feedback";

// The System page's Storage tab (CEO change request #31): what takes room on the server
// and cleaning it up — lib/storageAdmin.js, app/api/system/storage.

export function bytes(n, lang) {
  if (!n) return "0";
  const units = lang === "ar" ? ["بايت", "ك.ب", "م.ب", "غ.ب", "ت.ب"] : ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

function Bar({ part, total, color = "bg-brand-orange" }) {
  const pct = total ? Math.min(100, (part / total) * 100) : 0;
  return (
    <span className="mt-2 block h-2 w-full rounded-full bg-white/[0.06]">
      <span className={`block h-full rounded-full ${color}`} style={{ width: `${Math.max(pct, part ? 1 : 0)}%` }} />
    </span>
  );
}

function Files({ folder, canClean, onChanged }) {
  const { t, lang } = useLanguage();
  const confirm = useConfirm();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState(new Set());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    api(`/api/system/storage/files?folder=${encodeURIComponent(folder)}`)
      .then(setData)
      .catch((err) => setError(errorText(t, err)));
  }, [folder, t]);
  useEffect(() => {
    load();
  }, [load]);

  const toggle = (p) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(p)) n.delete(p);
      else n.add(p);
      return n;
    });

  // Archive (#51): a .zip of the picked files is saved on this computer first; only then
  // are they deleted from the server.
  async function archive(paths) {
    const list = data.files.filter((f) => paths.includes(f.path));
    const size = list.reduce((a, f) => a + f.size, 0);
    if (!(await confirm({ text: t("erp.system.storage.confirmArchiveFiles", { n: list.length, size: bytes(size, lang) }) }))) return;
    const usedCount = list.filter((f) => f.used).length;
    if (usedCount && !(await confirm({ text: t("erp.system.storage.confirmDeleteUsed", { n: usedCount }), danger: true }))) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/system/storage/zip", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paths }) });
      if (!res.ok) throw new Error("archive_failed");
      const blob = await res.blob();
      if (!blob.size) throw new Error("archive_failed");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `octa-archive-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      const r = await api("/api/system/storage/files", { method: "DELETE", body: { paths }, quiet: true });
      toast({ text: t("erp.system.storage.archivedFiles", { n: r.deleted }) });
      setPicked(new Set());
      load();
      onChanged();
    } catch {
      setError(t("erp.system.storage.archiveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function remove(paths) {
    const list = data.files.filter((f) => paths.includes(f.path));
    const size = list.reduce((a, f) => a + f.size, 0);
    if (!(await confirm({ text: t("erp.system.storage.confirmDelete", { n: list.length, size: bytes(size, lang) }), danger: true }))) return;
    const usedCount = list.filter((f) => f.used).length;
    if (usedCount && !(await confirm({ text: t("erp.system.storage.confirmDeleteUsed", { n: usedCount }), danger: true }))) return;
    setBusy(true);
    setError("");
    try {
      const r = await api("/api/system/storage/files", { method: "DELETE", body: { paths }, quiet: true });
      toast({ text: t("erp.system.storage.deleted", { n: r.deleted }) });
      setPicked(new Set());
      load();
      onChanged();
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  }

  if (!data) return error ? <ErrorText>{error}</ErrorText> : <SkeletonTable rows={5} cols={4} />;
  return (
    <div className="space-y-3">
      <p className="text-xs text-white/50">{t("erp.system.storage.usedHint")}</p>
      <div className="flex flex-wrap items-center gap-2">
        {data.total > data.files.length && <span className="text-xs text-white/50">{t("erp.system.storage.shownOf", { n: data.files.length, total: data.total })}</span>}
        {canClean && (
          <>
            <Button variant="ghost" onClick={() => setPicked(new Set(data.files.filter((f) => f.used === false).map((f) => f.path)))}>
              {t("erp.system.storage.selectUnused")}
            </Button>
            <Button variant="ghost" disabled={!picked.size || busy} onClick={() => archive([...picked])}>
              <Archive size={15} /> {t("erp.system.storage.archiveSelected", { n: picked.size })}
            </Button>
            <Button variant="danger" disabled={!picked.size} loading={busy} onClick={() => remove([...picked])}>
              <Trash2 size={15} /> {t("erp.system.storage.deleteSelected", { n: picked.size })}
            </Button>
          </>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="max-h-[28rem] overflow-auto rounded-xl border border-white/10">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="sticky top-0 bg-[#13202b] text-xs text-white/50">
            <tr>
              {canClean && <th className="w-8 px-3 py-2" />}
              <th className="px-3 py-2 text-start font-medium">{t("erp.system.storage.name")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("erp.system.storage.size")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("erp.system.storage.date")}</th>
              <th className="px-3 py-2 text-start font-medium" />
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {data.files.map((f) => (
              <tr key={f.path} className="border-t border-white/5">
                {canClean && (
                  <td className="px-3 py-2">
                    <input type="checkbox" checked={picked.has(f.path)} onChange={() => toggle(f.path)} aria-label={f.name} />
                  </td>
                )}
                <td className="max-w-[22rem] truncate px-3 py-2" dir="ltr" title={f.path}>
                  {f.name}
                </td>
                <td className="whitespace-nowrap px-3 py-2 tabular-nums">{bytes(f.size, lang)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-white/60">{formatDate(new Date(f.mtime), lang)}</td>
                <td className="px-3 py-2">
                  {f.used !== null && (
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${f.used ? "bg-emerald-500/15 text-emerald-200" : "bg-white/5 text-white/55"}`}>
                      {t(f.used ? "erp.system.storage.used" : "erp.system.storage.unused")}
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-end">
                  <a href={f.url} download={f.name} className="inline-flex rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white" title={t("erp.system.storage.download")}>
                    <Download size={15} />
                  </a>
                  {canClean && (
                    <button type="button" onClick={() => remove([f.path])} className="inline-flex rounded-lg p-1.5 text-white/60 hover:bg-red-500/15 hover:text-red-300" title={t("erp.system.storage.delete")}>
                      <Trash2 size={15} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ArchivePanel({ months, setMonths, counts, canClean, onChanged }) {
  const { t } = useLanguage();
  const confirm = useConfirm();
  const toast = useToast();
  const [error, setError] = useState("");
  async function archive(kind) {
    setError("");
    // 1. the file first, so nothing is removed without a copy.
    const a = document.createElement("a");
    a.href = `/api/system/storage/archive?kind=${kind}&months=${months}`;
    a.click();
    if (!(await confirm({ text: t("erp.system.storage.confirmArchive", { n: counts[kind] }), danger: true }))) return;
    try {
      const r = await api("/api/system/storage/archive", { method: "POST", body: { kind, months }, quiet: true });
      toast({ text: t("erp.system.storage.archived", { n: r.deleted }) });
      onChanged();
    } catch (err) {
      setError(errorText(t, err));
    }
  }
  return (
    <Card className="space-y-3">
      <h3 className="flex items-center gap-2 font-semibold">
        <Archive size={17} /> {t("erp.system.storage.archive")}
      </h3>
      <p className="text-sm text-white/55">{t("erp.system.storage.archiveHint")}</p>
      <label className="flex items-center gap-2 text-sm">
        {t("erp.system.storage.olderThan")}
        <Select value={String(months)} onChange={(v) => setMonths(Number(v))} options={[1, 3, 6, 12, 24].map((m) => ({ value: String(m), label: t("erp.system.storage.months", { n: m }) }))} />
      </label>
      <div className="flex flex-wrap gap-2">
        {Object.keys(counts).map((k) => (
          <div key={k} className="flex flex-1 items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
            <span className="flex-1 text-sm">{t(`erp.system.storage.kind.${k}`)}</span>
            {canClean ? (
              <Button variant="ghost" disabled={!counts[k]} onClick={() => archive(k)}>
                {t("erp.system.storage.archiveNow", { n: counts[k] })}
              </Button>
            ) : (
              <span className="tabular-nums text-white/70">{counts[k]}</span>
            )}
          </div>
        ))}
      </div>
      {!canClean && <p className="text-xs text-white/45">{t("erp.system.storage.onlyCeo")}</p>}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

export default function StorageCenter() {
  const { t, lang } = useLanguage();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);
  const [months, setMonths] = useState(6);
  const load = useCallback(() => {
    api(`/api/system/storage?months=${months}`)
      .then(setData)
      .catch((err) => setError(errorText(t, err)));
  }, [months, t]);
  useEffect(() => {
    load();
  }, [load]);

  if (!data) return error ? <ErrorText>{error}</ErrorText> : <SkeletonTable rows={6} cols={4} />;
  const folderLabel = (k) => (k === "_root" ? t("erp.system.storage.rootFolder") : t(`erp.system.storage.folderName.${k}`) === `erp.system.storage.folderName.${k}` ? k : t(`erp.system.storage.folderName.${k}`));
  const box = "rounded-2xl border border-white/10 bg-white/[0.03] p-4";
  return (
    <div className="space-y-5">
      <p className="text-sm text-white/55">{t("erp.system.storage.subtitle")}</p>
      <div className="grid gap-3 md:grid-cols-3">
        {data.disk && (
          <div className={box}>
            <p className="flex items-center gap-2 text-sm text-white/60">
              <HardDrive size={16} /> {t("erp.system.storage.disk")}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{Math.round((data.disk.used / data.disk.total) * 100)}%</p>
            <Bar part={data.disk.used} total={data.disk.total} color={data.disk.free / data.disk.total < 0.15 ? "bg-red-400" : "bg-sky-400"} />
            <p className="mt-1.5 text-xs text-white/50">{t("erp.system.storage.diskUsed", { used: bytes(data.disk.used, lang), total: bytes(data.disk.total, lang), free: bytes(data.disk.free, lang) })}</p>
          </div>
        )}
        <div className={box}>
          <p className="flex items-center gap-2 text-sm text-white/60">
            <FolderOpen size={16} /> {t("erp.system.storage.uploads")}
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{bytes(data.uploads.size, lang)}</p>
          <p className="text-xs text-white/50">{t("erp.system.storage.files", { n: data.uploads.count })}</p>
        </div>
        <div className={box}>
          <p className="flex items-center gap-2 text-sm text-white/60">
            <Database size={16} /> {t("erp.system.storage.database")}
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{bytes(data.db.size, lang)}</p>
          <p className="text-xs text-white/50">{t("erp.system.storage.records")}: {data.db.collections.reduce((a, c) => a + c.count, 0)}</p>
        </div>
      </div>

      <Card className="space-y-2 p-0">
        <h3 className="px-5 pt-5 font-semibold">{t("erp.system.storage.folders")}</h3>
        <div className="divide-y divide-white/5">
          {data.uploads.folders.map((f) => (
            <div key={f.key} className="px-5 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{folderLabel(f.key)}</span>
                  <Bar part={f.size} total={data.uploads.size} />
                </span>
                <span className="w-20 text-end text-sm tabular-nums">{bytes(f.size, lang)}</span>
                <span className="w-20 text-end text-xs text-white/50">{t("erp.system.storage.files", { n: f.count })}</span>
                <Button variant="ghost" onClick={() => setOpen(open === f.key ? null : f.key)} disabled={!f.count}>
                  <FolderOpen size={15} /> {t("erp.system.storage.open")}
                </Button>
                <a
                  href={`/api/system/storage/zip?folder=${encodeURIComponent(f.key)}`}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white ${f.count ? "" : "pointer-events-none opacity-40"}`}
                >
                  <Download size={15} /> {t("erp.system.storage.zip")}
                </a>
              </div>
              {open === f.key && (
                <div className="mt-3">
                  <Files folder={f.key} canClean={data.canClean} onChanged={load} />
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      <ArchivePanel months={months} setMonths={setMonths} counts={data.archivable} canClean={data.canClean} onChanged={load} />

      <Card className="overflow-x-auto p-0">
        <h3 className="px-5 pt-5 font-semibold">{t("erp.system.storage.collections")}</h3>
        <table className="mt-3 w-full min-w-[420px] text-sm">
          <thead className="bg-white/[0.04] text-xs text-white/50">
            <tr>
              <th className="px-4 py-2 text-start font-medium">{t("erp.system.storage.name")}</th>
              <th className="px-4 py-2 text-start font-medium">{t("erp.system.storage.records")}</th>
              <th className="px-4 py-2 text-start font-medium">{t("erp.system.storage.size")}</th>
            </tr>
          </thead>
          <tbody>
            {data.db.collections.slice(0, 25).map((c) => (
              <tr key={c.name} className="border-t border-white/5">
                <td className="px-4 py-2" dir="ltr">
                  {c.name}
                </td>
                <td className="px-4 py-2 tabular-nums">{c.count}</td>
                <td className="px-4 py-2 tabular-nums">{bytes(c.size, lang)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
