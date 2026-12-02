"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, ImageIcon, Link2, Mic, Paperclip, Square, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { uploadFile } from "@/lib/uploadFile";
import { OFFICE_MEDIA_FOLDER } from "@/lib/office";
import { inputCls } from "@/components/erp/office/officeUi";

// Files, pictures, voice notes and links on executive office entries (CEO change request
// #13). `value`: [{url, name, type}] — sent as `attachments`; the server keeps only our
// own uploads and http(s) links (lib/office.js cleanAttachments).

const kindOf = (file) => (file.type?.startsWith("image/") ? "image" : file.type?.startsWith("audio/") ? "audio" : "file");

export function MediaPicker({ value, onChange, compact = false }) {
  const { t } = useLanguage();
  const fileRef = useRef(null);
  const imageRef = useRef(null);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState("");
  const [linking, setLinking] = useState(false);
  const [link, setLink] = useState("");
  const [recording, setRecording] = useState(null); // { recorder, started }
  const [seconds, setSeconds] = useState(0);
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const add = (items) => onChange([...(latest.current || []), ...items].slice(0, 10));

  useEffect(() => {
    if (!recording) return undefined;
    const id = setInterval(() => setSeconds(Math.round((Date.now() - recording.started) / 1000)), 500);
    return () => clearInterval(id);
  }, [recording]);

  async function upload(files) {
    setError("");
    for (const file of files) {
      setBusy((n) => n + 1);
      try {
        const r = await uploadFile(file, { folder: OFFICE_MEDIA_FOLDER });
        add([{ url: r.url, name: file.name || r.name || "", type: kindOf(file) }]);
      } catch (err) {
        setError(t(err?.message === "file_too_large" ? "erp.office.media.tooLarge" : "erp.office.media.uploadFailed"));
      } finally {
        setBusy((n) => n - 1);
      }
    }
  }

  async function startVoice() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setError(t("erp.office.media.noMic"));
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const type = recorder.mimeType || "audio/webm";
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        const blob = new Blob(chunks, { type });
        if (blob.size) upload([new File([blob], `voice-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.${ext}`, { type })]);
      };
      recorder.start();
      setSeconds(0);
      setRecording({ recorder, started: Date.now() });
    } catch {
      setError(t("erp.office.media.noMic"));
    }
  }
  function stopVoice() {
    recording?.recorder.stop();
    setRecording(null);
  }

  function addLink() {
    const url = link.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) return setError(t("erp.office.media.badLink"));
    add([{ url, name: url, type: "link" }]);
    setLink("");
    setLinking(false);
    setError("");
  }

  const btn = "flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-xs text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-40";
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${compact ? "" : "basis-full"}`}>
      <input ref={fileRef} type="file" multiple hidden onChange={(e) => (upload([...e.target.files]), (e.target.value = ""))} />
      <input ref={imageRef} type="file" accept="image/*" multiple hidden onChange={(e) => (upload([...e.target.files]), (e.target.value = ""))} />
      <button type="button" className={btn} onClick={() => fileRef.current?.click()} title={t("erp.office.media.file")}>
        <Paperclip size={13} /> {!compact && t("erp.office.media.file")}
      </button>
      <button type="button" className={btn} onClick={() => imageRef.current?.click()} title={t("erp.office.media.image")}>
        <ImageIcon size={13} /> {!compact && t("erp.office.media.image")}
      </button>
      {recording ? (
        <button type="button" className={`${btn} !bg-red-500/20 !text-red-100`} onClick={stopVoice}>
          <Square size={13} /> {t("erp.office.media.stop")} {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </button>
      ) : (
        <button type="button" className={btn} onClick={startVoice} title={t("erp.office.media.voice")}>
          <Mic size={13} /> {!compact && t("erp.office.media.voice")}
        </button>
      )}
      <button type="button" className={btn} onClick={() => setLinking((v) => !v)} title={t("erp.office.media.link")}>
        <Link2 size={13} /> {!compact && t("erp.office.media.link")}
      </button>
      {busy > 0 && <span className="text-xs text-white/50">{t("erp.office.media.uploading")}</span>}
      {linking && (
        <span className="flex items-center gap-1">
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addLink())}
            placeholder="https://…"
            dir="ltr"
            className={`${inputCls} !py-1 text-xs sm:w-56`}
            autoFocus
          />
          <button type="button" className={btn} onClick={addLink}>
            {t("erp.office.media.addLink")}
          </button>
        </span>
      )}
      {error && <span className="text-xs text-red-300">{error}</span>}
      {value?.length > 0 && (
        <div className="basis-full">
          <MediaList items={value} onRemove={(url) => onChange(value.filter((a) => a.url !== url))} />
        </div>
      )}
    </div>
  );
}

// Shows attachments: pictures as thumbnails, voice notes as players, files and links as chips.
export function MediaList({ items, onRemove }) {
  if (!items?.length) return null;
  const remove = (url) =>
    onRemove && (
      <button type="button" onClick={() => onRemove(url)} className="text-white/50 hover:text-red-300" aria-label="×">
        <X size={12} />
      </button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((a) =>
        a.type === "image" ? (
          <span key={a.url} className="relative">
            <a href={a.url} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.url} alt={a.name} className="h-16 w-16 rounded-lg border border-white/10 object-cover" />
            </a>
            {onRemove && <span className="absolute -end-1 -top-1 rounded-full bg-black/70 p-0.5">{remove(a.url)}</span>}
          </span>
        ) : a.type === "audio" ? (
          <span key={a.url} className="flex items-center gap-1">
            <audio controls preload="none" src={a.url} className="h-8 max-w-[240px]" />
            {remove(a.url)}
          </span>
        ) : (
          <span key={a.url} className="flex max-w-[260px] items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-xs">
            {a.type === "link" ? <Link2 size={12} className="shrink-0 text-sky-300" /> : <FileText size={12} className="shrink-0 text-white/60" />}
            <a href={a.url} target="_blank" rel="noreferrer" className="truncate text-sky-200 hover:underline" dir={a.type === "link" ? "ltr" : undefined}>
              {a.name || a.url}
            </a>
            {remove(a.url)}
          </span>
        )
      )}
    </div>
  );
}
