"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useInView,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  MapPin,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import SectionHeader from "@/components/sections/SectionHeader";
import ProjectModal from "@/components/sections/ProjectModal";
import { EASE, EASE_IN_OUT } from "@/components/sections/motionKit";

// One project: wiped open on scroll with a slow parallax; on hover it darkens and shows
// the details button, quick facts and arrows to flip through its photos.
function ProjectCard({ project, index, onOpen }) {
  const { t, lang, dir } = useLanguage();
  const images = useMemo(
    () => [project.imageUrl, ...(project.gallery || [])].filter(Boolean),
    [project],
  );
  const [shown, setShown] = useState(0);

  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const imgY = useTransform(scrollYProgress, [0, 1], ["-8%", "8%"]);
  // Watched on the unclipped wrapper: Chrome never reports a fully clipped element as visible.
  const inView = useInView(ref, { once: true, amount: 0.15 });

  const flip = (step) => (e) => {
    e.stopPropagation();
    setShown((i) => (i + step + images.length) % images.length);
  };

  const facts = [
    [t("sections.year"), project.year],
    [t("sections.area"), project.area],
    [t("sections.style"), project.style?.[lang]],
  ].filter(([, v]) => v);

  return (
    <motion.div
      ref={ref}
      layout
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.35 } }}
      className="relative aspect-[16/11]"
    >
      <motion.div
        initial={{ clipPath: "inset(100% 0% 0% 0%)" }}
        animate={inView ? { clipPath: "inset(0% 0% 0% 0%)" } : {}}
        transition={{
          duration: 1.2,
          delay: (index % 2) * 0.15,
          ease: EASE_IN_OUT,
        }}
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(e) =>
          (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())
        }
        className="group absolute inset-0 cursor-pointer overflow-hidden bg-brand-navy-light outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
      >
        <motion.div
          style={{ y: imgY }}
          className="absolute -inset-y-[10%] inset-x-0"
        >
          {images.length > 0 ? (
            <AnimatePresence initial={false} mode="sync">
              <motion.img
                key={shown}
                src={images[shown]}
                alt={project.title?.[lang] || ""}
                loading="lazy"
                initial={{ opacity: 0, scale: 1.08 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8, ease: EASE }}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.6s] ease-out group-hover:scale-105"
              />
            </AnimatePresence>
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <ImageIcon size={40} className="text-white/20" />
            </div>
          )}
        </motion.div>

        {/* light shade at rest, deep shade on hover */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.5)_0%,rgba(0,0,0,0.15)_70%)] transition-opacity duration-500" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-black/0 transition-colors duration-500 group-hover:bg-black/55" />

        {/* title in the middle, lifts a little on hover */}
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center transition-transform duration-500 ease-out group-hover:-translate-y-4">
          <h3 className="font-display text-2xl font-bold text-white [text-shadow:0_2px_24px_rgba(0,0,0,0.7)] sm:text-3xl">
            {project.title?.[lang]}
          </h3>
          {project.location?.[lang] && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-white/80">
              <MapPin size={14} className="text-brand-orange" />
              {project.location[lang]}
            </p>
          )}
          <span className="mt-5 translate-y-3 rounded-full border border-white/60 px-5 py-2 text-sm text-white opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100 group-hover:delay-100 hover:bg-white hover:text-brand-navy">
            {t("sections.details")}
          </span>
        </div>

        {/* quick facts slide up from the bottom edge */}
        {facts.length > 0 && (
          <div className="absolute inset-x-0 bottom-0 flex translate-y-full justify-center gap-6 bg-gradient-to-t from-black/70 to-transparent px-4 pb-4 pt-8 text-xs text-white/85 transition-transform duration-500 ease-out group-hover:translate-y-0">
            {facts.map(([label, value]) => (
              <span key={label}>
                <span className="text-white/55">{label}: </span>
                <span dir="auto">{value}</span>
              </span>
            ))}
          </div>
        )}

        {/* photo arrows + dots */}
        {images.length > 1 && (
          <>
            {[-1, 1].map((step) => {
              const start = step === -1;
              const Icon =
                (dir === "rtl") === start ? ChevronRight : ChevronLeft;
              return (
                <button
                  key={step}
                  type="button"
                  aria-label={t(start ? "sections.previous" : "sections.next")}
                  onClick={flip(step)}
                  className={`absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white opacity-0 backdrop-blur transition-all duration-300 hover:bg-brand-orange group-hover:opacity-100 ${
                    start
                      ? "start-4 group-hover:start-5"
                      : "end-4 group-hover:end-5"
                  }`}
                >
                  <Icon size={20} />
                </button>
              );
            })}
            <div className="absolute inset-x-0 top-4 flex justify-center gap-1.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
              {images.map((_, i) => (
                <span
                  key={i}
                  className={`h-1 rounded-full transition-all duration-500 ${
                    i === shown ? "w-6 bg-brand-orange" : "w-1.5 bg-white/50"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}

export default function Projects({ data, items, index }) {
  const { t, lang } = useLanguage();
  const projects = useMemo(() => items || [], [items]);

  const categories = useMemo(() => {
    const used = new Set(projects.flatMap((p) => p.categories || []));
    return (data?.categories || []).filter((c) => used.has(c.key));
  }, [data, projects]);

  const [active, setActive] = useState("all");
  const [openId, setOpenId] = useState(null);
  const visible =
    active === "all"
      ? projects
      : projects.filter((p) => (p.categories || []).includes(active));
  const tabs =
    categories.length > 1 ? [{ key: "all", name: null }, ...categories] : [];
  const openProject = projects.find((p) => p.id === openId);

  // The hero's featured-projects rail opens a project here.
  useEffect(() => {
    const onOpen = (e) => setOpenId(e.detail);
    window.addEventListener("octa:open-project", onOpen);
    return () => window.removeEventListener("octa:open-project", onOpen);
  }, []);

  return (
    <section id="projects" className="relative bg-brand-navy py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <SectionHeader
          title={data?.title}
          subtitle={data?.subtitle}
          index={index}
        />

        {tabs.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.3, ease: EASE }}
            className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-2"
          >
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActive(tab.key)}
                className="relative pb-2 text-sm font-medium text-white/55 transition-colors hover:text-white data-[active=true]:text-white"
                data-active={active === tab.key}
              >
                {tab.name ? tab.name[lang] : t("sections.all")}
                {active === tab.key && (
                  <motion.span
                    layoutId="projects-tab-line"
                    className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand-orange"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
              </button>
            ))}
          </motion.div>
        )}

        {projects.length > 0 ? (
          <motion.div
            layout
            className="mt-12 grid gap-3 sm:grid-cols-2 sm:gap-4"
          >
            <AnimatePresence mode="popLayout">
              {visible.map((project, i) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  index={i}
                  onOpen={() => setOpenId(project.id)}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, ease: EASE }}
            className="mx-auto mt-12 max-w-xl rounded-3xl border border-dashed border-white/15 px-8 py-14 text-center"
          >
            <ImageIcon size={32} className="mx-auto text-brand-orange/70" />
            <p className="mt-4 text-white/60">{t("sections.projectsSoon")}</p>
          </motion.div>
        )}
      </div>

      <AnimatePresence>
        {openProject && (
          <ProjectModal
            key={openProject.id}
            project={openProject}
            categories={data?.categories || []}
            onClose={() => setOpenId(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
