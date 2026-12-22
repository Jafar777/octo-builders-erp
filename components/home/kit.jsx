"use client";

// Small shared pieces of the public homepage.

import { motion } from "framer-motion";

export const EASE = [0.22, 1, 0.36, 1];
export const EASE_IN_OUT = [0.77, 0, 0.175, 1];

// Bilingual field → text in the current language (falls back to the other one).
export function pick(field, lang) {
  if (!field) return "";
  if (typeof field === "string") return field;
  return field[lang] || field[lang === "ar" ? "en" : "ar"] || "";
}

// Fades and lifts its children in once they scroll into view.
export function Reveal({ children, className = "", delay = 0, y = 28, as = "div" }) {
  const Tag = motion[as] || motion.div;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.9, delay, ease: EASE }}
    >
      {children}
    </Tag>
  );
}

// "02 ——— SELECTED WORK": the numbered label that opens each section, like a sheet number.
export function SectionLabel({ index, children, tone = "dark" }) {
  const muted = tone === "light" ? "text-white/55" : "text-brand-navy/55";
  return (
    <div className={`flex items-center gap-4 text-[11px] font-medium rtl:text-[13px] ${muted}`}>
      <span dir="ltr" className="lp-num text-brand-orange">
        {String(index).padStart(2, "0")}
      </span>
      <motion.span
        className={`h-px w-12 ${tone === "light" ? "bg-white/30" : "bg-brand-navy/25"}`}
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, ease: EASE_IN_OUT }}
        style={{ originX: 0 }}
      />
      <span className="lp-eyebrow">{children}</span>
    </div>
  );
}
