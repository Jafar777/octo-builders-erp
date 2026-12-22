"use client";

// How a project runs, as a quiet numbered sheet: four steps a row.

import { motion } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";
import { EASE_IN_OUT, Reveal, SectionLabel, pick } from "@/components/home/kit";

export default function Process({ data }) {
  const { t, lang } = useLanguage();
  const items = data?.items || [];
  if (items.length === 0) return null;

  return (
    <section id="process" className="lp relative bg-[#ebe4d8] text-brand-navy">
      <div className="mx-auto max-w-[1440px] px-6 py-24 lg:px-12 lg:py-36">
        <SectionLabel index={4}>{t("landing.processLabel")}</SectionLabel>
        <Reveal className="mt-10 grid gap-6 lg:grid-cols-12">
          <h2 className="text-balance text-4xl font-light leading-[1.12] tracking-[-0.015em] sm:text-6xl lg:col-span-7 rtl:leading-[1.35] rtl:tracking-normal">
            {pick(data?.title, lang)}
          </h2>
          {pick(data?.subtitle, lang) && (
            <p className="self-end text-base text-brand-navy/60 lg:col-span-4 lg:col-start-9">{pick(data.subtitle, lang)}</p>
          )}
        </Reveal>

        <ol className="mt-16 grid gap-x-8 sm:grid-cols-2 lg:mt-24 lg:grid-cols-4">
          {items.map((step, i) => (
            <li key={i} className="group relative pb-12 pt-8">
              <motion.span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-px bg-brand-navy/20"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{ duration: 1, delay: (i % 4) * 0.12, ease: EASE_IN_OUT }}
                style={{ originX: 0 }}
              />
              <span aria-hidden="true" className="absolute top-0 start-0 h-px w-0 bg-brand-orange transition-[width] duration-700 group-hover:w-full" />
              <Reveal delay={(i % 4) * 0.1}>
                <span dir="ltr" className="lp-num block text-5xl font-light text-brand-navy/20 transition-colors duration-500 group-hover:text-brand-orange rtl:text-end">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-6 text-xl font-normal leading-snug">{pick(step.title, lang)}</h3>
                <p className="mt-3 text-[15px] leading-7 text-brand-navy/60">{pick(step.description, lang)}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
