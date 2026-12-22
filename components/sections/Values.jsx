"use client";

import { motion } from "framer-motion";
import { Award } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { getIcon } from "@/lib/icons";
import SectionHeader from "@/components/sections/SectionHeader";
import { EASE, spotlightHandlers } from "@/components/sections/motionKit";

export default function Values({ data, index }) {
  const { lang } = useLanguage();
  const items = data?.items || [];
  if (items.length === 0) return null;

  return (
    <section id="values" className="relative overflow-hidden bg-brand-navy-light py-24 sm:py-32">
      <div className="pointer-events-none absolute -start-40 top-20 h-96 w-96 rounded-full bg-brand-orange/10 blur-3xl animate-float-slow" />
      <div className="relative mx-auto max-w-7xl px-6 lg:px-8">
        <SectionHeader title={data.title} subtitle={data.subtitle} index={index} />

        <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => {
            const Icon = getIcon(item.icon, Award);
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 50, rotateX: 25 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.9, delay: (i % 3) * 0.12, ease: EASE }}
                style={{ transformPerspective: 900 }}
                {...spotlightHandlers()}
                className="spotlight group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-7 transition-[border-color,background-color,translate] duration-500 hover:-translate-y-1.5 hover:border-brand-orange/40 hover:bg-white/[0.05]"
              >
                <span
                  dir="ltr"
                  className="font-display absolute end-6 top-5 text-5xl font-bold text-white/[0.04] transition-colors duration-500 group-hover:text-brand-orange/15"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-brand-orange/15 text-brand-orange transition-all duration-500 group-hover:scale-110 group-hover:bg-brand-orange group-hover:text-white">
                  <Icon size={22} />
                </span>
                <h3 className="relative mt-5 text-lg font-semibold text-white">{item.title?.[lang]}</h3>
                <p className="relative mt-2 text-sm leading-6 text-white/60">{item.description?.[lang]}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
