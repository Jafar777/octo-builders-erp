"use client";

// Full-screen opening: Octo's own projects, one after another. On load an orange
// construction line is drawn across the screen and the picture opens from it.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { ArrowDownLeft, ArrowDownRight, ArrowUpLeft, ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { scrollToSection } from "@/lib/scrollNav";
import { EASE, EASE_IN_OUT, pick } from "@/components/home/kit";

const SLIDE_MS = 6500;
const INTRO = 0.9; // seconds until the picture starts opening

// Projects with a picture first (the ones that are not only drawings), else the hero media from the editor.
function buildSlides(hero, projects) {
  const fromProjects = projects
    .filter((p) => p.imageUrl && !(p.categories || []).every((c) => c === "shop-drawing"))
    .slice(0, 5)
    .map((p) => ({ url: p.imageUrl, type: "image", project: p }));
  if (fromProjects.length) return fromProjects;
  return [{ url: hero?.mediaUrl, type: hero?.mediaType }, ...(hero?.slides || []).map((s) => ({ url: s.mediaUrl, type: s.mediaType }))].filter(
    (s) => s.url
  );
}

function Media({ slide }) {
  if (slide.type === "video") {
    return <video src={slide.url} autoPlay muted loop playsInline className="h-full w-full object-cover" />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={slide.url} alt="" className="h-full w-full object-cover animate-kenburns" />;
}

export function openProject(id) {
  window.dispatchEvent(new CustomEvent("octa:open-project", { detail: id }));
}

export default function Hero({ data, projects = [] }) {
  const { t, lang, dir } = useLanguage();
  const rtl = dir === "rtl";
  const slides = useMemo(() => buildSlides(data, projects), [data, projects]);
  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);

  const go = useCallback(
    (to) => {
      setIndex(((to % slides.length) + slides.length) % slides.length);
      setTick((n) => n + 1);
    },
    [slides.length]
  );

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setTimeout(() => go(index + 1), SLIDE_MS + (tick === 0 ? INTRO * 1000 : 0));
    return () => clearTimeout(timer);
  }, [go, index, tick, slides.length]);

  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const mediaY = useTransform(scrollYProgress, [0, 1], ["0%", "22%"]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -120]);
  const fade = useTransform(scrollYProgress, [0, 0.55], [1, 0]);

  const title = pick(data?.title, lang);
  const subtitle = pick(data?.subtitle, lang);
  const words = title.split(/\s+/).filter(Boolean);
  const current = slides[index];
  const project = current?.project;
  const Arrow = rtl ? ArrowUpLeft : ArrowUpRight;
  const Down = rtl ? ArrowDownLeft : ArrowDownRight;

  return (
    <section id="hero" ref={ref} className="lp relative h-[100svh] min-h-[680px] w-full overflow-hidden bg-[#0b1822] text-white">
      {/* ---------- picture, opening from the construction line ---------- */}
      <motion.div
        className="absolute inset-0"
        initial={{ clipPath: "inset(50% 0% 50% 0%)" }}
        animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
        transition={{ duration: 1.5, delay: INTRO, ease: EASE_IN_OUT }}
      >
        <motion.div style={{ y: mediaY }} className="absolute inset-0 will-change-transform">
          <AnimatePresence initial={false}>
            {current && (
              <motion.div
                key={`${index}-${tick}`}
                className="absolute inset-0"
                initial={{ opacity: 0, scale: 1.06 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.6, ease: EASE }}
              >
                <Media slide={current} />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b1822] via-[#0b1822]/30 to-black/40" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 via-black/10 to-transparent rtl:bg-gradient-to-l" />
      </motion.div>

      <motion.div
        aria-hidden="true"
        className="absolute inset-x-0 top-1/2 h-px origin-left bg-brand-orange rtl:origin-right"
        initial={{ scaleX: 0, opacity: 1 }}
        animate={{ scaleX: 1, opacity: [1, 1, 0] }}
        transition={{ scaleX: { duration: 0.9, ease: EASE_IN_OUT }, opacity: { duration: 1.6, times: [0, 0.6, 1], delay: 0.6 } }}
      />

      {/* ---------- drawing-sheet column lines ---------- */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 mx-auto hidden max-w-[1440px] px-6 md:block lg:px-12">
        <div className="relative h-full">
          {[0, 25, 50, 75, 100].map((left, i) => (
            <motion.span
              key={left}
              className="absolute top-0 h-full w-px origin-top bg-white/[0.07]"
              style={{ left: `${left}%` }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 1.6, delay: 1.2 + i * 0.08, ease: EASE_IN_OUT }}
            />
          ))}
        </div>
      </div>

      {/* ---------- words ---------- */}
      <motion.div style={{ y: textY, opacity: fade }} className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-end px-6 pb-12 pt-28 lg:px-12 lg:pb-16">
        <div className="grid items-end gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: INTRO + 0.6, ease: EASE }}
              className="lp-eyebrow mb-6 text-[11px] text-white/70 rtl:text-sm"
            >
              {t("landing.tagline")}
            </motion.p>
            <h1 className="max-w-4xl text-balance text-[2.9rem] font-light leading-[1.08] tracking-[-0.02em] sm:text-7xl lg:text-[6.2rem] rtl:leading-[1.25] rtl:tracking-normal">
              {words.map((word, i) => (
                <span key={`${word}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                  <motion.span
                    className="inline-block"
                    initial={{ y: "110%" }}
                    animate={{ y: "0%" }}
                    transition={{ duration: 1.1, delay: INTRO + 0.5 + i * 0.09, ease: EASE }}
                  >
                    {word}
                  </motion.span>
                  {i < words.length - 1 && " "}
                </span>
              ))}
            </h1>
            {subtitle && (
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, delay: INTRO + 1, ease: EASE }}
                className="mt-6 max-w-xl text-base font-light text-white/75 sm:text-lg"
              >
                {subtitle}
              </motion.p>
            )}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: INTRO + 1.15, ease: EASE }}
              className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4"
            >
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection("contact");
                }}
                className="group inline-flex items-center gap-3 rounded-full bg-brand-orange py-3.5 pe-3.5 ps-7 text-sm font-medium text-white transition-colors hover:bg-[#e06c12]"
              >
                {t("landing.startProject")}
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 group-hover:rotate-45">
                  <Arrow size={16} />
                </span>
              </a>
              <a
                href="#projects"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection("projects");
                }}
                className="group relative text-sm font-medium text-white/85 hover:text-white"
              >
                {t("landing.seeWork")}
                <span className="absolute -bottom-1.5 start-0 h-px w-full origin-left bg-white/40 transition-transform duration-500 group-hover:scale-x-0 rtl:origin-right" />
              </a>
            </motion.div>
          </div>

          {/* current project + slide controls */}
          {slides.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: INTRO + 1.3 }}
              className="lg:col-span-4 lg:col-start-9"
            >
              <AnimatePresence mode="wait">
                {project && (
                  <motion.button
                    key={project.id}
                    type="button"
                    onClick={() => {
                      scrollToSection("projects");
                      setTimeout(() => openProject(project.id), 700);
                    }}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.6, ease: EASE }}
                    className="group block w-full text-start"
                  >
                    <span className="lp-eyebrow text-[10px] text-brand-peach rtl:text-xs">{t("landing.featured")}</span>
                    <span className="mt-2 flex items-center justify-between gap-4">
                      <span className="text-xl font-normal sm:text-2xl">{pick(project.title, lang)}</span>
                      <Arrow size={20} className="shrink-0 text-white/60 transition-transform duration-500 group-hover:-translate-y-1 group-hover:text-white" />
                    </span>
                    <span className="mt-1 block text-sm text-white/55">
                      {[pick(project.location, lang), project.year].filter(Boolean).join(" · ")}
                    </span>
                  </motion.button>
                )}
              </AnimatePresence>
              {slides.length > 1 && (
                <div className="mt-6 flex items-center gap-4">
                  <span dir="ltr" className="lp-num text-xs text-white/70">
                    {String(index + 1).padStart(2, "0")} <span className="text-white/35">/ {String(slides.length).padStart(2, "0")}</span>
                  </span>
                  <div className="flex flex-1 gap-1.5">
                    {slides.map((s, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={`${i + 1}`}
                        onClick={() => go(i)}
                        className="relative h-6 flex-1"
                      >
                        <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 overflow-hidden bg-white/20">
                          {i === index && (
                            <motion.span
                              key={tick}
                              className="absolute inset-0 origin-left bg-white rtl:origin-right"
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{ duration: (SLIDE_MS + (tick === 0 ? INTRO * 1000 : 0)) / 1000, ease: "linear" }}
                            />
                          )}
                          {i < index && <span className="absolute inset-0 bg-white/60" />}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </div>

        <motion.a
          href="#about"
          onClick={(e) => {
            e.preventDefault();
            scrollToSection("about");
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: INTRO + 1.6, duration: 1 }}
          className="mt-10 hidden items-center gap-3 self-start text-xs text-white/50 hover:text-white lg:flex"
        >
          <Down size={14} />
          <span className="lp-eyebrow text-[10px] rtl:text-xs">{t("landing.scroll")}</span>
        </motion.a>
      </motion.div>
    </section>
  );
}
