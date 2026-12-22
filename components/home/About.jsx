"use client";

// Sand-coloured statement section: who Octo is in one sentence, the key numbers,
// and one tall picture. The rest of the story opens on demand.

import { useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { Minus, Plus } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { EASE, Reveal, SectionLabel, pick } from "@/components/home/kit";

export default function About({ data, stats }) {
  const { t, lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const paragraphs = pick(data?.body, lang).split(/\n+/).filter(Boolean);
  const items = (stats?.items || []).slice(0, 4);

  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], ["-8%", "8%"]);

  return (
    <section id="about" ref={ref} className="lp relative bg-[#ebe4d8] text-brand-navy">
      <div className="mx-auto max-w-[1440px] px-6 py-24 lg:px-12 lg:py-36">
        <SectionLabel index={1}>{t("landing.aboutLabel")}</SectionLabel>

        <div className="mt-12 grid gap-14 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <Reveal>
              <p className="text-balance text-[2rem] font-light leading-[1.2] tracking-[-0.015em] sm:text-5xl lg:text-[3.6rem] rtl:leading-[1.45] rtl:tracking-normal">
                {t("landing.statement")}
              </p>
            </Reveal>

            {paragraphs[0] && (
              <Reveal delay={0.1} className="mt-10 max-w-2xl text-base leading-8 text-brand-navy/75 sm:text-[17px]">
                <p>{paragraphs[0]}</p>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.6, ease: EASE }}
                      className="overflow-hidden"
                    >
                      {paragraphs.slice(1).map((p, i) => (
                        <p key={i} className="mt-5">
                          {p}
                        </p>
                      ))}
                      <div className="mt-8 grid gap-8 border-t border-brand-navy/15 pt-8 sm:grid-cols-2">
                        {[
                          ["vision", data?.vision],
                          ["mission", data?.mission],
                        ]
                          .filter(([, v]) => pick(v, lang))
                          .map(([key, v]) => (
                            <div key={key}>
                              <h3 className="lp-eyebrow text-[11px] text-brand-orange rtl:text-sm">{t(`landing.${key}`)}</h3>
                              <p className="mt-3 text-[15px] leading-7">{pick(v, lang)}</p>
                            </div>
                          ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                {(paragraphs.length > 1 || pick(data?.vision, lang)) && (
                  <button
                    type="button"
                    onClick={() => setOpen((v) => !v)}
                    className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-brand-navy hover:text-brand-orange"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border border-brand-navy/25">
                      {open ? <Minus size={14} /> : <Plus size={14} />}
                    </span>
                    {open ? t("landing.lessText") : t("landing.readMore")}
                  </button>
                )}
              </Reveal>
            )}
          </div>

          <div className="lg:col-span-4 lg:col-start-9">
            <Reveal className="relative aspect-[4/5] overflow-hidden bg-brand-navy/10">
              {data?.imageUrl && (
                <motion.img
                  src={data.imageUrl}
                  alt=""
                  style={{ y: imgY, scale: 1.18 }}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              )}
            </Reveal>
          </div>
        </div>

        {items.length > 0 && (
          <div className="mt-20 grid grid-cols-2 border-t border-brand-navy/15 lg:mt-28 lg:grid-cols-4">
            {items.map((item, i) => (
              <Reveal
                key={i}
                delay={i * 0.08}
                className={`py-8 pe-6 ${i % 2 === 1 ? "ps-6 border-s border-brand-navy/15" : ""} lg:ps-6 lg:first:ps-0 ${i > 0 ? "lg:border-s lg:border-brand-navy/15" : ""}`}
              >
                <div dir="ltr" className="lp-num text-5xl font-light text-brand-navy sm:text-6xl rtl:text-end">
                  {item.value}
                </div>
                <div className="mt-3 text-sm text-brand-navy/60">{pick(item.label, lang)}</div>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
