"use client";

// Dark drawing-sheet section: the three stages Octo covers (design, technical office,
// execution). Picking a stage swaps the picture with an orange scan line.

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";
import { EASE, EASE_IN_OUT, Reveal, SectionLabel, pick } from "@/components/home/kit";

// Used until a service of that stage has its own picture in the website editor.
const STAGE_IMAGES = {
  design: "/profile/kadakoy-8.jpg",
  technical: "/profile/admin-3.jpg",
  execution: "/profile/morjan-1.jpg",
};

export default function Services({ data, items = [] }) {
  const { t, lang } = useLanguage();
  const stages = useMemo(
    () =>
      (data?.categories || [])
        .map((c) => {
          const list = items.filter((s) => s.category === c.key);
          return { ...c, list, image: list.find((s) => s.imageUrl)?.imageUrl || STAGE_IMAGES[c.key] || "" };
        })
        .filter((c) => c.list.length > 0),
    [data, items]
  );
  const [active, setActive] = useState(0);
  const stage = stages[active];

  if (stages.length === 0) return null;

  return (
    <section id="services" className="lp lp-blueprint relative text-white">
      <div className="mx-auto max-w-[1440px] px-6 py-24 lg:px-12 lg:py-36">
        <SectionLabel index={3} tone="light">
          {t("landing.servicesLabel")}
        </SectionLabel>

        <div className="mt-12 grid gap-14 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <Reveal>
              <h2 className="text-balance text-4xl font-light leading-[1.12] tracking-[-0.015em] sm:text-6xl rtl:leading-[1.35] rtl:tracking-normal">
                {t("landing.servicesTitle")}
              </h2>
              <p className="mt-6 max-w-xl text-base leading-8 text-white/60">{t("landing.servicesBody")}</p>
            </Reveal>

            <div className="mt-14 border-t border-white/12">
              {stages.map((s, i) => {
                const on = i === active;
                return (
                  <div key={s.key} className="border-b border-white/12">
                    <button
                      type="button"
                      onClick={() => setActive(i)}
                      onMouseEnter={() => setActive(i)}
                      className="group flex w-full items-center gap-6 py-7 text-start"
                      aria-expanded={on}
                    >
                      <span dir="ltr" className={`lp-num text-xs transition-colors ${on ? "text-brand-orange" : "text-white/35"}`}>
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className={`flex-1 text-2xl font-light transition-colors sm:text-[2rem] ${on ? "text-white" : "text-white/45 group-hover:text-white/80"}`}>
                        {pick(s.name, lang)}
                      </span>
                      <motion.span
                        className="h-px w-10 bg-brand-orange"
                        animate={{ scaleX: on ? 1 : 0 }}
                        style={{ originX: 0 }}
                        transition={{ duration: 0.6, ease: EASE_IN_OUT }}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {on && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.55, ease: EASE }}
                          className="overflow-hidden"
                        >
                          <div className="pb-8 ps-[2.6rem]">
                            {t(`landing.disciplines.${s.key}`) !== `landing.disciplines.${s.key}` && (
                              <p className="max-w-lg text-[15px] leading-7 text-white/65">{t(`landing.disciplines.${s.key}`)}</p>
                            )}
                            <ul className="mt-5 flex flex-wrap gap-2">
                              {s.list.map((svc) => (
                                <li key={svc.id} className="rounded-full border border-white/15 px-4 py-2 text-sm text-white/85">
                                  {pick(svc.title, lang)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>

          {/* picture of the active stage */}
          <div className="lg:col-span-5 lg:col-start-8">
            <div className="lg:sticky lg:top-28">
              <Reveal className="relative aspect-[4/5] overflow-hidden bg-white/5">
                <AnimatePresence initial={false}>
                  <motion.div
                    key={stage.key}
                    className="absolute inset-0"
                    initial={{ clipPath: "inset(0% 0% 100% 0%)" }}
                    animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
                    exit={{ opacity: 0, transition: { delay: 0.9, duration: 0.01 } }}
                    transition={{ duration: 0.9, ease: EASE_IN_OUT }}
                  >
                    {stage.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={stage.image} alt="" className="h-full w-full object-cover" />
                    )}
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-x-0 h-[2px] bg-brand-orange shadow-[0_0_24px_4px_rgba(243,123,32,0.5)]"
                      initial={{ top: "0%", opacity: 1 }}
                      animate={{ top: "100%", opacity: [1, 1, 0] }}
                      transition={{ duration: 0.9, ease: EASE_IN_OUT }}
                    />
                  </motion.div>
                </AnimatePresence>
                {/* drawing-sheet corner marks */}
                {["top-3 start-3 border-t border-s", "top-3 end-3 border-t border-e", "bottom-3 start-3 border-b border-s", "bottom-3 end-3 border-b border-e"].map((c) => (
                  <span key={c} aria-hidden="true" className={`pointer-events-none absolute h-5 w-5 border-white/70 ${c}`} />
                ))}
              </Reveal>
              <div className="mt-4 flex items-center justify-between text-xs text-white/45">
                <span className="lp-eyebrow text-[10px] rtl:text-xs">{pick(stage.name, lang)}</span>
                <span dir="ltr" className="lp-num">
                  {String(active + 1).padStart(2, "0")} / {String(stages.length).padStart(2, "0")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
