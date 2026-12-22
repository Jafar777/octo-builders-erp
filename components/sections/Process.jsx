"use client";

import { useRef } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";
import SectionHeader from "@/components/sections/SectionHeader";
import { EASE, spotlightHandlers } from "@/components/sections/motionKit";

export default function Process({ data, index }) {
  const { t, lang, dir } = useLanguage();
  const items = data?.items || [];
  const listRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: listRef, offset: ["start 75%", "end 60%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  const side = dir === "rtl" ? -1 : 1;

  if (items.length === 0) return null;

  return (
    <section id="process" className="bg-brand-navy-light py-24 sm:py-32">
      <div className="mx-auto max-w-5xl px-6 lg:px-8">
        <SectionHeader title={data.title} subtitle={data.subtitle} index={index} />

        <ol ref={listRef} className="relative mt-16">
          {/* Timeline rail; the orange part fills as the visitor scrolls, with a glowing tip. */}
          <div className="absolute inset-y-0 start-6 w-px bg-white/10 md:start-1/2" />
          <motion.div
            style={{ scaleY: progress }}
            className="absolute inset-y-0 start-6 w-px origin-top bg-gradient-to-b from-brand-peach to-brand-orange shadow-[0_0_12px_rgba(243,123,32,0.7)] md:start-1/2"
          />

          {items.map((step, i) => {
            const even = i % 2 === 0;
            // On wide screens cards come in from their own side of the rail.
            const fromX = (even ? -60 : 60) * side;
            return (
              <li key={i} className="relative mb-10 last:mb-0 md:grid md:grid-cols-2 md:gap-16">
                <motion.span
                  initial={{ scale: 0, rotate: -90 }}
                  whileInView={{ scale: 1, rotate: 0 }}
                  viewport={{ once: true, amount: 0.8 }}
                  transition={{ type: "spring", stiffness: 260, damping: 18 }}
                  className="absolute start-6 top-4 z-10 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full border-2 border-brand-orange bg-brand-navy text-sm font-bold text-white shadow-[0_0_0_6px_rgba(243,123,32,0.12)] md:start-1/2 rtl:translate-x-1/2"
                >
                  {i + 1}
                </motion.span>

                <motion.div
                  initial={{ opacity: 0, x: fromX, y: 20 }}
                  whileInView={{ opacity: 1, x: 0, y: 0 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.9, ease: EASE }}
                  {...spotlightHandlers()}
                  className={`spotlight group relative ms-16 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-colors duration-500 hover:border-brand-orange/40 md:ms-0 ${
                    even ? "md:col-start-1 md:text-end" : "md:col-start-2"
                  }`}
                >
                  <span className="relative text-xs font-semibold uppercase tracking-wider text-brand-orange">
                    {t("sections.step")} {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="relative mt-2 text-lg font-semibold text-white">{step.title?.[lang]}</h3>
                  <p className="relative mt-2 text-sm leading-6 text-white/60">{step.description?.[lang]}</p>
                </motion.div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
