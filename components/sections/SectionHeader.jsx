"use client";

import { motion } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";
import { EASE, EASE_IN_OUT, RevealText } from "@/components/sections/motionKit";

// Section title: a small numbered label, the title rising word by word, a drawn line and the subtitle.
export default function SectionHeader({ title, subtitle, index, align = "center" }) {
  const { lang } = useLanguage();
  const titleText = title?.[lang] || "";
  const subtitleText = subtitle?.[lang] || "";
  const center = align === "center";

  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl text-start"}>
      {index && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.8 }}
          transition={{ duration: 0.7, ease: EASE }}
          className={`mb-4 flex items-center gap-3 text-xs font-semibold tracking-[0.3em] text-brand-orange ${
            center ? "justify-center" : ""
          }`}
        >
          <span dir="ltr">{String(index).padStart(2, "0")}</span>
          <span className="h-px w-8 bg-brand-orange/60" />
        </motion.div>
      )}
      <RevealText as="h2" text={titleText} className="font-display text-4xl font-bold text-white sm:text-5xl" />
      <motion.span
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, amount: 0.5 }}
        transition={{ duration: 1.1, delay: 0.3, ease: EASE_IN_OUT }}
        className={`mt-5 block h-0.5 w-20 rounded-full bg-gradient-to-r from-brand-orange to-brand-peach ${
          center ? "mx-auto origin-center" : "origin-left rtl:origin-right"
        }`}
      />
      {subtitleText && (
        <motion.p
          initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
          whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.9, delay: 0.35, ease: EASE }}
          className="mt-5 text-lg text-white/60"
        >
          {subtitleText}
        </motion.p>
      )}
    </div>
  );
}
