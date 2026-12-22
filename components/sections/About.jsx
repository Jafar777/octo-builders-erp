"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { Eye, Target } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { ClipReveal, EASE, Reveal, RevealText, spotlightHandlers } from "@/components/sections/motionKit";

export default function About({ data, index }) {
  const { t, lang } = useLanguage();
  const title = data?.title?.[lang] || "";
  const body = data?.body?.[lang] || "";
  const paragraphs = body.split(/\n\s*\n/).filter(Boolean);

  // The photo drifts against the scroll; the orange frame drifts the other way.
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], ["-10%", "10%"]);
  const frameY = useTransform(scrollYProgress, [0, 1], [60, -60]);

  const pillars = [
    { key: "vision", icon: Eye, text: data?.vision?.[lang] },
    { key: "mission", icon: Target, text: data?.mission?.[lang] },
  ].filter((p) => p.text);

  return (
    <section id="about" ref={ref} className="relative overflow-hidden bg-brand-navy py-24 sm:py-36">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-6 lg:grid-cols-2 lg:gap-20 lg:px-8">
        <div className="relative">
          <motion.div
            style={{ y: frameY }}
            className="absolute -bottom-6 -end-6 hidden h-40 w-40 rounded-3xl border-2 border-brand-orange/60 sm:block"
          />
          <ClipReveal className="relative aspect-[4/5] overflow-hidden rounded-3xl sm:aspect-[4/3] lg:aspect-[4/5]">
            <motion.div style={{ y: imgY }} className="absolute -inset-y-[12%] inset-x-0">
              {data?.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={data.imageUrl} alt={title} className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-brand-navy-light to-brand-navy" />
              )}
            </motion.div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
          </ClipReveal>
        </div>

        <div>
          {index && (
            <Reveal y={10} className="mb-4 flex items-center gap-3 text-xs font-semibold tracking-[0.3em] text-brand-orange">
              <span dir="ltr">{String(index).padStart(2, "0")}</span>
              <span className="h-px w-8 bg-brand-orange/60" />
            </Reveal>
          )}
          <RevealText as="h2" text={title} className="font-display text-4xl font-bold text-white sm:text-5xl" />
          <motion.span
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.1, delay: 0.3, ease: EASE }}
            className="mt-5 block h-0.5 w-20 origin-left rounded-full bg-gradient-to-r from-brand-orange to-brand-peach rtl:origin-right"
          />
          {paragraphs.map((p, i) => (
            <Reveal key={i} delay={0.2 + i * 0.12} y={24} className="mt-6 whitespace-pre-line text-lg leading-8 text-white/70">
              {p}
            </Reveal>
          ))}
        </div>
      </div>

      {pillars.length > 0 && (
        <div className="mx-auto mt-20 grid max-w-7xl gap-6 px-6 md:grid-cols-2 lg:px-8">
          {pillars.map(({ key, icon: Icon, text }, i) => (
            <Reveal
              key={key}
              delay={i * 0.15}
              {...spotlightHandlers()}
              className="spotlight group relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.01] p-8 transition-colors duration-500 hover:border-brand-orange/40"
            >
              <div className="relative flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-orange/15 text-brand-orange transition-transform duration-500 group-hover:rotate-[360deg]">
                  <Icon size={22} />
                </span>
                <h3 className="font-display text-2xl font-bold text-white">{t(`sections.${key}`)}</h3>
              </div>
              <p className="relative mt-5 leading-7 text-white/70">{text}</p>
            </Reveal>
          ))}
        </div>
      )}
    </section>
  );
}
