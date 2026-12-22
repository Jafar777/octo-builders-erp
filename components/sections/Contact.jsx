"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowUpRight, AtSign, Globe, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { contactLinks } from "@/lib/contactLinks";
import { EASE, Magnetic, Reveal, RevealText, spotlightHandlers } from "@/components/sections/motionKit";

const ICONS = {
  email: Mail,
  phone: Phone,
  whatsapp: MessageCircle,
  website: Globe,
  instagram: AtSign,
  address: MapPin,
};

export default function Contact({ data, index }) {
  const { t, lang } = useLanguage();
  const title = data?.title?.[lang] || "";
  const body = data?.body?.[lang] || "";
  const items = contactLinks(data, lang);
  const primary = items.find((i) => i.key === "whatsapp") || items.find((i) => i.key === "email");

  // The giant brand word slides sideways as the section scrolls by.
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const wordX = useTransform(scrollYProgress, [0, 1], ["10%", "-35%"]);

  return (
    <section id="contact" ref={ref} className="relative overflow-hidden bg-brand-navy py-24 sm:py-36">
      <div className="pointer-events-none absolute -top-40 start-1/2 h-80 w-[40rem] -translate-x-1/2 rounded-full bg-brand-orange/10 blur-3xl animate-float-slow rtl:translate-x-1/2" />
      <motion.div
        aria-hidden="true"
        dir="ltr"
        style={{ x: wordX }}
        className="font-display pointer-events-none absolute inset-x-0 bottom-6 select-none whitespace-nowrap text-[18vw] font-bold leading-none text-transparent [-webkit-text-stroke:1px_rgba(255,255,255,0.06)]"
      >
        OCTO BUILDERS · OCTO BUILDERS
      </motion.div>

      <div className="relative mx-auto max-w-5xl px-6 text-center lg:px-8">
        {index && (
          <Reveal y={10} className="mb-4 flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.3em] text-brand-orange">
            <span dir="ltr">{String(index).padStart(2, "0")}</span>
            <span className="h-px w-8 bg-brand-orange/60" />
          </Reveal>
        )}
        <RevealText as="h2" text={title} className="font-display text-4xl font-bold text-white sm:text-6xl" />
        <Reveal delay={0.25} y={20} as="p" className="mx-auto mt-5 max-w-2xl text-lg text-white/60">
          {body}
        </Reveal>

        {primary?.href && (
          <Reveal delay={0.4} y={20} className="mt-10">
            <Magnetic strength={0.4}>
              <a
                href={primary.href}
                target={primary.href.startsWith("http") ? "_blank" : undefined}
                rel="noopener noreferrer"
                className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full bg-brand-orange px-8 py-4 text-base font-semibold text-white shadow-xl shadow-brand-orange/30"
              >
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                <span className="relative">{t("sections.letsTalk")}</span>
                <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white/20 transition-transform duration-500 group-hover:rotate-45">
                  <ArrowUpRight size={18} className="rtl:-scale-x-100" />
                </span>
              </a>
            </Magnetic>
          </Reveal>
        )}

        <div className="mt-14 flex flex-wrap justify-center gap-4">
          {items.map(({ key, value, href }, i) => {
            const Icon = ICONS[key];
            const Tag = href ? "a" : "div";
            return (
              <motion.div
                key={key}
                initial={{ opacity: 0, y: 30, scale: 0.95 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.7, delay: i * 0.08, ease: EASE }}
                className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)]"
              >
                <Tag
                  {...(href
                    ? { href, target: href.startsWith("http") ? "_blank" : undefined, rel: "noopener noreferrer" }
                    : {})}
                  {...spotlightHandlers()}
                  className="spotlight group relative flex h-full items-center gap-4 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-start backdrop-blur-sm transition-colors duration-500 hover:border-brand-orange/40"
                >
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-orange/15 text-brand-orange transition-all duration-500 group-hover:scale-110 group-hover:bg-brand-orange group-hover:text-white">
                    <Icon size={20} />
                  </span>
                  <span className="relative min-w-0">
                    <span className="block text-xs uppercase tracking-wider text-white/40">
                      {t(`sections.${key}`)}
                    </span>
                    <span
                      className="mt-0.5 block truncate text-sm text-white"
                      dir={key === "address" ? undefined : "ltr"}
                    >
                      {value}
                    </span>
                  </span>
                </Tag>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
