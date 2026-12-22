"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Check, Loader2, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import BilingualField from "@/components/dashboard/BilingualField";
import MediaUploader from "@/components/dashboard/MediaUploader";
import { isBilingualComplete } from "@/lib/validateBilingual";

export default function HeroEditor({ initial }) {
  const { t } = useLanguage();
  const [hero, setHero] = useState({ ...initial, slides: initial?.slides || [] });
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  async function handleSave() {
    if (!isBilingualComplete(hero.title) || !isBilingualComplete(hero.subtitle)) {
      setError(t("errors.bilingual_required"));
      return;
    }
    setError("");
    setStatus("saving");
    try {
      // Slides still waiting for a file are left out.
      const data = { ...hero, slides: (hero.slides || []).filter((s) => s.mediaUrl) };
      const res = await fetch("/api/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: "hero", data }),
      });
      if (!res.ok) throw new Error("save failed");
      setStatus("saved");
      setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setError(t("errors.server_error"));
      setStatus("idle");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <label className="mb-2 block text-sm font-medium text-white/70">{t("dashboard.heroMediaType")}</label>
        <div className="flex gap-2">
          {["image", "video"].map((typeOption) => (
            <button
              key={typeOption}
              type="button"
              onClick={() => setHero({ ...hero, mediaType: typeOption })}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                hero.mediaType === typeOption
                  ? "bg-brand-orange text-white"
                  : "border border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              {t(`dashboard.${typeOption}`)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-white/70">{t("dashboard.heroMedia")}</label>
        <MediaUploader
          kind={hero.mediaType}
          accept={hero.mediaType === "video" ? "video/*" : "image/*"}
          previewUrl={hero.mediaUrl}
          onUploaded={(url) => setHero({ ...hero, mediaUrl: url })}
        />
      </div>

      <SlidesField slides={hero.slides} onChange={(slides) => setHero({ ...hero, slides })} />

      <BilingualField
        label={t("dashboard.title")}
        value={hero.title}
        onChange={(title) => setHero({ ...hero, title })}
      />
      <BilingualField
        label={t("dashboard.subtitle")}
        value={hero.subtitle}
        onChange={(subtitle) => setHero({ ...hero, subtitle })}
      />

      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}

      <button
        type="button"
        onClick={handleSave}
        disabled={status === "saving"}
        className="flex items-center gap-2 rounded-xl bg-brand-orange px-6 py-3 text-sm font-semibold text-white transition-transform hover:scale-[1.01] disabled:opacity-60"
      >
        {status === "saving" && <Loader2 size={16} className="animate-spin" />}
        {status === "saved" && <Check size={16} />}
        {status === "saved" ? t("common.saved") : t("common.save")}
      </button>
    </div>
  );
}

// Extra hero media that the homepage rotates through after the main one.
function SlidesField({ slides, onChange }) {
  const { t } = useLanguage();

  const update = (i, patch) => onChange(slides.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i, step) => {
    const next = [...slides];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    onChange(next);
  };

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-white/70">{t("dashboard.heroSlides")}</label>
      <p className="mb-3 text-xs text-white/45">{t("dashboard.heroSlidesHint")}</p>
      <div className="space-y-3">
        {slides.map((slide, i) => (
          <div key={i} data-slide={i} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-white">{t("dashboard.slideN", { n: i + 2 })}</span>
              <div className="flex gap-1">
                {["image", "video"].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => update(i, { mediaType: type, mediaUrl: "" })}
                    className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                      slide.mediaType === type
                        ? "bg-brand-orange text-white"
                        : "border border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                    }`}
                  >
                    {t(`dashboard.${type}`)}
                  </button>
                ))}
              </div>
              <div className="ms-auto flex gap-1">
                <button
                  type="button"
                  aria-label={t("dashboard.moveUp")}
                  title={t("dashboard.moveUp")}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white disabled:opacity-30"
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  aria-label={t("dashboard.moveDown")}
                  title={t("dashboard.moveDown")}
                  disabled={i === slides.length - 1}
                  onClick={() => move(i, 1)}
                  className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white disabled:opacity-30"
                >
                  <ArrowDown size={16} />
                </button>
                <button
                  type="button"
                  aria-label={t("dashboard.removeSlide")}
                  title={t("dashboard.removeSlide")}
                  onClick={() => onChange(slides.filter((_, j) => j !== i))}
                  className="rounded-lg p-1.5 text-red-400/80 hover:bg-red-500/10 hover:text-red-400"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            <MediaUploader
              kind={slide.mediaType}
              accept={slide.mediaType === "video" ? "video/*" : "image/*"}
              previewUrl={slide.mediaUrl}
              onUploaded={(url) => update(i, { mediaUrl: url })}
            />
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange([...slides, { mediaType: "image", mediaUrl: "" }])}
        className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-white/20 px-4 py-2 text-sm text-white/70 transition-colors hover:border-brand-orange/60 hover:text-white"
      >
        <Plus size={16} />
        {t("dashboard.addSlide")}
      </button>
    </div>
  );
}
