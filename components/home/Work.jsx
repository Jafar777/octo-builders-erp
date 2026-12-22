"use client";

// The heart of the page: Octo's projects as a large, editorial picture grid.
// Each picture opens the project's full gallery (ProjectModal).

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpLeft, ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import ProjectModal from "@/components/sections/ProjectModal";
import { EASE, EASE_IN_OUT, Reveal, SectionLabel, pick } from "@/components/home/kit";

const FIRST = 6;

// Repeating editorial rhythm on wide screens: big + small, then small + big, slightly offset.
const LAYOUT = [
  { cell: "lg:col-span-7", frame: "aspect-[4/3]" },
  { cell: "lg:col-span-4 lg:col-start-9 lg:mt-44", frame: "aspect-[4/5]" },
  { cell: "lg:col-span-5", frame: "aspect-[4/5]" },
  { cell: "lg:col-span-6 lg:col-start-7 lg:mt-32", frame: "aspect-[4/3]" },
];

function ProjectCard({ project, number, layout, categories, onOpen }) {
  const { t, lang, dir } = useLanguage();
  const Arrow = dir === "rtl" ? ArrowUpLeft : ArrowUpRight;
  const catNames = (project.categories || [])
    .map((key) => pick(categories.find((c) => c.key === key)?.name, lang))
    .filter(Boolean);

  return (
    <motion.article
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      className={layout.cell}
    >
      <button type="button" onClick={onOpen} className="group block w-full text-start" aria-label={`${t("landing.viewProject")}: ${pick(project.title, lang)}`}>
        <motion.div
          className={`relative overflow-hidden bg-brand-navy/10 ${layout.frame}`}
          initial={{ clipPath: "inset(12% 0% 0% 0%)" }}
          whileInView={{ clipPath: "inset(0% 0% 0% 0%)" }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 1.2, ease: EASE_IN_OUT }}
        >
          {project.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={project.imageUrl}
              alt={pick(project.title, lang)}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
            />
          )}
          <span className="absolute inset-0 bg-brand-navy/0 transition-colors duration-700 group-hover:bg-brand-navy/25" />
          <span className="absolute bottom-5 end-5 flex h-14 w-14 scale-75 items-center justify-center rounded-full bg-brand-orange text-white opacity-0 transition-all duration-500 group-hover:scale-100 group-hover:opacity-100">
            <Arrow size={20} />
          </span>
        </motion.div>

        <div className="mt-5 flex items-start gap-5">
          <span dir="ltr" className="lp-num pt-2 text-xs text-brand-orange">
            {String(number).padStart(2, "0")}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-2xl font-light leading-snug text-brand-navy sm:text-[1.7rem]">
              <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-[position:0_100%] bg-no-repeat transition-[background-size] duration-700 group-hover:bg-[length:100%_1px] rtl:bg-[position:100%_100%]">
                {pick(project.title, lang)}
              </span>
            </h3>
            <p className="mt-1.5 text-sm text-brand-navy/55">
              {[pick(project.location, lang), project.year].filter(Boolean).join(" · ")}
            </p>
          </div>
          {catNames.length > 0 && (
            <p className="hidden max-w-[40%] pt-2 text-end text-xs leading-5 text-brand-navy/45 sm:block">{catNames.join(" / ")}</p>
          )}
        </div>
      </button>
    </motion.article>
  );
}

export default function Work({ data, items = [] }) {
  const { t, lang } = useLanguage();
  const categories = useMemo(() => data?.categories || [], [data]);
  const tabs = useMemo(() => {
    const used = new Set(items.flatMap((p) => p.categories || []));
    return categories.filter((c) => used.has(c.key));
  }, [categories, items]);

  const [filter, setFilter] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const [openId, setOpenId] = useState(null);

  const list = filter === "all" ? items : items.filter((p) => (p.categories || []).includes(filter));
  const visible = showAll ? list : list.slice(0, FIRST);
  const opened = items.find((p) => p.id === openId);

  // The hero's "featured project" opens its project here.
  useEffect(() => {
    const onOpen = (e) => setOpenId(e.detail);
    window.addEventListener("octa:open-project", onOpen);
    return () => window.removeEventListener("octa:open-project", onOpen);
  }, []);

  return (
    <section id="projects" className="lp relative bg-[#f6f3ee] text-brand-navy">
      <div className="mx-auto max-w-[1440px] px-6 py-24 lg:px-12 lg:py-36">
        <SectionLabel index={2}>{t("landing.workLabel")}</SectionLabel>

        <div className="mt-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <Reveal>
            <h2 className="text-5xl font-light tracking-[-0.02em] sm:text-7xl lg:text-[5.5rem] rtl:tracking-normal">
              {pick(data?.title, lang)}
            </h2>
            {pick(data?.subtitle, lang) && <p className="mt-4 max-w-lg text-base text-brand-navy/60">{pick(data.subtitle, lang)}</p>}
          </Reveal>

          {tabs.length > 1 && (
            <Reveal delay={0.1} className="lp-noscroll -mx-6 flex gap-2 overflow-x-auto px-6 lg:mx-0 lg:px-0">
              {[{ key: "all", name: null }, ...tabs].map((tab) => {
                const active = filter === tab.key;
                const count = tab.key === "all" ? items.length : items.filter((p) => (p.categories || []).includes(tab.key)).length;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setFilter(tab.key);
                      setShowAll(false);
                    }}
                    className={`relative shrink-0 rounded-full border px-5 py-2.5 text-sm transition-colors ${
                      active ? "border-brand-navy bg-brand-navy text-white" : "border-brand-navy/20 text-brand-navy/70 hover:border-brand-navy/50 hover:text-brand-navy"
                    }`}
                  >
                    {tab.key === "all" ? t("landing.all") : pick(tab.name, lang)}
                    <sup dir="ltr" className={`lp-num ms-1.5 text-[10px] ${active ? "text-brand-peach" : "text-brand-navy/40"}`}>
                      {count}
                    </sup>
                  </button>
                );
              })}
            </Reveal>
          )}
        </div>

        {items.length === 0 ? (
          <Reveal className="mt-16 border-t border-brand-navy/15 pt-10 text-lg font-light text-brand-navy/60">{t("landing.noProjects")}</Reveal>
        ) : (
          <motion.div layout className="mt-16 grid gap-x-10 gap-y-16 lg:mt-24 lg:grid-cols-12 lg:gap-y-24">
            <AnimatePresence mode="popLayout">
              {visible.map((project, i) => (
                <ProjectCard
                  key={`${filter}-${project.id}`}
                  project={project}
                  number={i + 1}
                  layout={LAYOUT[i % LAYOUT.length]}
                  categories={categories}
                  onOpen={() => setOpenId(project.id)}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        {list.length > FIRST && (
          <div className="mt-20 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="rounded-full border border-brand-navy/25 px-8 py-4 text-sm font-medium transition-colors hover:border-brand-navy hover:bg-brand-navy hover:text-white"
            >
              {showAll ? t("landing.showLess") : `${t("landing.showAll")} (${list.length})`}
            </button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {opened && <ProjectModal key={opened.id} project={opened} categories={categories} onClose={() => setOpenId(null)} />}
      </AnimatePresence>
    </section>
  );
}
