"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, animate } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";
import { EASE } from "@/components/sections/motionKit";

// Counts up the leading number of values like "14+" or "340 m²" once visible;
// anything that doesn't start with a number is shown as-is.
function CountUp({ value, delay = 0 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const match = /^(\d+)(.*)$/.exec(value || "");
  const [display, setDisplay] = useState(match ? `0${match[2]}` : value);

  useEffect(() => {
    if (!inView || !match) return;
    const target = Number(match[1]);
    const suffix = match[2];
    const controls = animate(0, target, {
      duration: 2,
      delay,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(`${Math.round(v)}${suffix}`),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, value]);

  return (
    <span ref={ref} dir="ltr">
      {display}
    </span>
  );
}

export default function Stats({ data }) {
  const { lang } = useLanguage();
  const items = data?.items || [];
  if (items.length === 0) return null;

  return (
    <section className="relative z-10 -mt-16 px-4 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 60, scale: 0.96 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 1, ease: EASE }}
        className="mx-auto grid max-w-6xl grid-cols-2 overflow-hidden rounded-3xl border border-white/10 bg-brand-navy-light/80 shadow-2xl shadow-black/40 backdrop-blur-xl lg:grid-cols-4"
      >
        {items.map((item, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: 0.8, delay: 0.2 + i * 0.1, ease: EASE }}
            className="group relative border-white/10 p-6 text-center sm:p-8 [&:not(:last-child)]:border-e max-lg:[&:nth-child(2n)]:border-e-0 max-lg:[&:nth-child(-n+2)]:border-b"
          >
            <span className="absolute inset-x-6 top-0 h-px origin-center scale-x-0 bg-brand-orange transition-transform duration-500 group-hover:scale-x-100" />
            <div className="font-display text-4xl font-bold text-brand-orange sm:text-5xl">
              <CountUp value={item.value} delay={0.2 + i * 0.1} />
            </div>
            <div className="mt-2 text-sm text-white/70 sm:text-base">{item.label?.[lang]}</div>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}
