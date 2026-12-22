"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Hammer } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { getIcon } from "@/lib/icons";
import SectionHeader from "@/components/sections/SectionHeader";
import { EASE, spotlightHandlers } from "@/components/sections/motionKit";

export default function Services({ data, items, index }) {
  const { t, lang } = useLanguage();
  const services = useMemo(() => items || [], [items]);

  // Only show category tabs that actually have services, plus "all".
  const categories = useMemo(() => {
    const used = new Set(services.map((s) => s.category));
    return (data?.categories || []).filter((c) => used.has(c.key));
  }, [data, services]);

  const [active, setActive] = useState("all");
  const visible = active === "all" ? services : services.filter((s) => s.category === active);
  const tabs = categories.length > 1 ? [{ key: "all", name: null }, ...categories] : [];

  // A tab picked in the hero's glass bar filters this list.
  useEffect(() => {
    const onFilter = (e) => setActive(e.detail || "all");
    window.addEventListener("octa:services-filter", onFilter);
    return () => window.removeEventListener("octa:services-filter", onFilter);
  }, []);

  return (
    <section id="services" className="bg-brand-navy py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <SectionHeader title={data?.title} subtitle={data?.subtitle} index={index} />

        {tabs.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.3, ease: EASE }}
            className="mx-auto mt-10 flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-2xl border border-white/10 bg-white/[0.03] p-1.5"
          >
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActive(tab.key)}
                className="relative rounded-xl px-5 py-2 text-sm font-medium text-white/65 transition-colors hover:text-white data-[active=true]:text-white"
                data-active={active === tab.key}
              >
                {active === tab.key && (
                  <motion.span
                    layoutId="services-tab-pill"
                    className="absolute inset-0 rounded-xl bg-brand-orange shadow-lg shadow-brand-orange/25"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="relative">{tab.name ? tab.name[lang] : t("sections.all")}</span>
              </button>
            ))}
          </motion.div>
        )}

        <motion.div layout className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {visible.map((service, i) => {
              const Icon = getIcon(service.icon, Hammer);
              const category = categories.find((c) => c.key === service.category);
              return (
                <motion.div
                  layout
                  key={service.id}
                  initial={{ opacity: 0, y: 40, scale: 0.96 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.15 }}
                  exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.3 } }}
                  transition={{ duration: 0.7, delay: (i % 3) * 0.08, ease: EASE }}
                  {...spotlightHandlers()}
                  className="spotlight group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-colors duration-500 hover:border-brand-orange/40 hover:bg-white/[0.05]"
                >
                  <div className="absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-gradient-to-r from-brand-orange to-brand-peach transition-transform duration-700 group-hover:scale-x-100 rtl:origin-right" />
                  <div className="relative flex items-start justify-between gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/10 text-white/80 transition-all duration-500 group-hover:-rotate-6 group-hover:bg-brand-orange/15 group-hover:text-brand-orange">
                      {service.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={service.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Icon size={24} />
                      )}
                    </div>
                    {category && (
                      <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/50">
                        {category.name?.[lang]}
                      </span>
                    )}
                  </div>
                  <h3 className="relative mt-5 text-lg font-semibold text-white">{service.title?.[lang]}</h3>
                  <p className="relative mt-2 text-sm leading-6 text-white/60">{service.description?.[lang]}</p>
                </motion.div>
              );
            })}
          </AnimatePresence>
          {services.length === 0 && <p className="col-span-full text-center text-white/40">—</p>}
        </motion.div>
      </div>
    </section>
  );
}
