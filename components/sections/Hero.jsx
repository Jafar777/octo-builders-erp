"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { scrollToSection } from "@/lib/scrollNav";
import { EASE, EASE_IN_OUT, Magnetic, RevealText, useIntroDone } from "@/components/sections/motionKit";

const SLIDE_MS = 7000;

function SlideMedia({ slide }) {
  if (slide.mediaType === "video") {
    return (
      <video
        src={slide.mediaUrl}
        autoPlay
        muted
        loop
        playsInline
        className="h-full w-full object-cover animate-kenburns"
      />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={slide.mediaUrl} alt="" className="h-full w-full object-cover animate-kenburns" />;
}

// Tell the services / projects sections what the visitor picked in the hero.
function emit(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

export default function Hero({ data, projects = [], servicesSection, services = [] }) {
  const { t, lang, dir } = useLanguage();
  const ready = useIntroDone();
  const rtl = dir === "rtl";
  const title = data?.title?.[lang] || "";
  const subtitle = data?.subtitle?.[lang] || "";

  // The main media first, then any extra slides added in the dashboard.
  const slides = useMemo(
    () =>
      [{ mediaType: data?.mediaType, mediaUrl: data?.mediaUrl }, ...(data?.slides || [])].filter(
        (s) => s && s.mediaUrl
      ),
    [data]
  );

  const [[index, prev], setSlide] = useState([0, null]);
  const [tick, setTick] = useState(0); // restarts the auto-advance timer after a manual change

  const go = useCallback(
    (step) => {
      if (slides.length < 2) return;
      setSlide(([i]) => [(i + step + slides.length) % slides.length, i]);
      setTick((n) => n + 1);
    },
    [slides.length]
  );

  useEffect(() => {
    if (slides.length < 2 || !ready) return;
    const timer = setTimeout(() => go(1), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [go, slides.length, ready, tick]);

  // Service categories that have services become the tabs of the glass bar.
  const tabs = useMemo(() => {
    const used = new Set(services.map((s) => s.category));
    return (servicesSection?.categories || []).filter((c) => used.has(c.key));
  }, [servicesSection, services]);
  const [hoverTab, setHoverTab] = useState(null);

  const featured = useMemo(() => projects.filter((p) => p.imageUrl).slice(0, 3), [projects]);
  const hasRail = featured.length > 0;

  // Scroll: the picture sinks and zooms slowly while the text lifts away and fades.
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const mediaY = useTransform(scrollYProgress, [0, 1], ["0%", "28%"]);
  const mediaScale = useTransform(scrollYProgress, [0, 1], [1, 1.12]);
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -160]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.6], [1, 0]);
  const shade = useTransform(scrollYProgress, [0, 1], [0, 0.65]);

  // New slides wipe in from the end edge (right in English, left in Arabic), like turning a page.
  const wipeFrom = rtl ? "inset(0% 100% 0% 0%)" : "inset(0% 0% 0% 100%)";
  const edgeFrom = rtl ? "0%" : "100%";
  const edgeTo = rtl ? "100%" : "0%";

  return (
    <section
      id="hero"
      ref={ref}
      className="relative flex h-[100svh] min-h-[640px] w-full overflow-hidden bg-brand-navy"
    >
      {/* ---------- media ---------- */}
      <motion.div style={{ y: mediaY, scale: mediaScale }} className="absolute inset-0 will-change-transform">
        {slides.length === 0 && (
          <div className="h-full w-full bg-gradient-to-br from-brand-navy-light via-brand-navy to-black" />
        )}
        {prev !== null && slides[prev] && (
          <div key={`prev-${prev}-${tick}`} className="absolute inset-0">
            <SlideMedia slide={slides[prev]} />
          </div>
        )}
        {slides[index] && (
          <motion.div
            key={`cur-${index}-${tick}`}
            className="absolute inset-0"
            initial={prev === null ? false : { clipPath: wipeFrom }}
            animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
            transition={{ duration: 1.4, ease: EASE_IN_OUT }}
            onAnimationComplete={() => setSlide(([i]) => [i, null])}
          >
            <motion.div
              className="h-full w-full"
              initial={prev === null ? { scale: 1.15 } : { scale: 1.25 }}
              animate={{ scale: 1 }}
              transition={{ duration: prev === null ? 2.6 : 2, ease: EASE }}
            >
              <SlideMedia slide={slides[index]} />
            </motion.div>
          </motion.div>
        )}
        {prev !== null && (
          <motion.div
            key={`edge-${tick}`}
            aria-hidden="true"
            className="absolute inset-y-0 z-10 w-[3px] bg-brand-orange shadow-[0_0_30px_8px_rgba(243,123,32,0.45)]"
            initial={{ left: edgeFrom, opacity: 1 }}
            animate={{ left: edgeTo, opacity: [1, 1, 0] }}
            transition={{ duration: 1.4, ease: EASE_IN_OUT }}
          />
        )}
      </motion.div>

      {/* ---------- shading ---------- */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-brand-navy via-black/35 to-black/55" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(0,0,0,0.55)_100%)]" />
      <motion.div style={{ opacity: shade }} className="pointer-events-none absolute inset-0 bg-brand-navy" />

      {/* ---------- text + glass bar ---------- */}
      <motion.div
        style={{ y: contentY, opacity: contentOpacity }}
        className={`relative z-10 mx-auto flex w-full max-w-7xl flex-col justify-center px-6 pb-28 pt-28 lg:px-8 ${
          hasRail ? "items-start text-start xl:pe-[22rem]" : "items-center text-center"
        }`}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={ready ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 0.8, ease: EASE }}
          className="mb-6 flex items-center gap-3 text-xs font-semibold tracking-[0.35em] text-white/80"
        >
          <motion.span
            className="h-px w-10 bg-brand-orange"
            initial={{ scaleX: 0 }}
            animate={ready ? { scaleX: 1 } : { scaleX: 0 }}
            transition={{ duration: 1, ease: EASE_IN_OUT }}
            style={{ originX: rtl ? 1 : 0 }}
          />
          <span dir="ltr">OCTO BUILDERS</span>
        </motion.div>

        <RevealText
          as="h1"
          text={title}
          play={ready}
          delay={0.15}
          stagger={0.09}
          duration={1.1}
          className="font-display max-w-4xl text-4xl font-bold leading-[1.15] text-white drop-shadow-[0_4px_30px_rgba(0,0,0,0.45)] sm:text-6xl lg:text-7xl"
        />

        {subtitle && (
          <motion.p
            initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
            animate={ready ? { opacity: 1, y: 0, filter: "blur(0px)" } : {}}
            transition={{ duration: 1, delay: 0.75, ease: EASE }}
            className="mt-6 max-w-2xl text-base text-white/75 sm:text-xl"
          >
            {subtitle}
          </motion.p>
        )}

        <motion.div
          initial={{ opacity: 0, y: 30, clipPath: "inset(0% 50% 0% 50% round 20px)" }}
          animate={ready ? { opacity: 1, y: 0, clipPath: "inset(0% 0% 0% 0% round 20px)" } : {}}
          transition={{ duration: 1.2, delay: 1, ease: EASE_IN_OUT }}
          className="mt-10 flex w-full max-w-3xl flex-col gap-2 rounded-[20px] border border-white/15 bg-white/[0.07] p-2 backdrop-blur-xl sm:w-auto sm:flex-row sm:flex-wrap sm:items-center"
        >
          {tabs.length > 0 && (
            <div
              className="flex min-w-0 flex-wrap justify-center gap-1 sm:justify-start sm:pe-2"
              onMouseLeave={() => setHoverTab(null)}
            >
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onMouseEnter={() => setHoverTab(tab.key)}
                  onClick={() => {
                    emit("octa:services-filter", tab.key);
                    scrollToSection("services");
                  }}
                  className="relative whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-medium text-white/80 transition-colors hover:text-white"
                >
                  {hoverTab === tab.key && (
                    <motion.span
                      layoutId="hero-tab-hover"
                      className="absolute inset-0 rounded-xl bg-white/10"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="relative">{tab.name?.[lang]}</span>
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2 sm:ms-auto">
            <Magnetic className="flex-1 sm:flex-none">
              <button
                type="button"
                onClick={() => scrollToSection("contact")}
                className="group flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-orange px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-orange/30 transition-colors hover:bg-brand-peach"
              >
                {t("sections.startProject")}
                <ArrowUpRight
                  size={16}
                  className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
                />
              </button>
            </Magnetic>
            {projects.length > 0 && (
              <button
                type="button"
                onClick={() => scrollToSection("projects")}
                className="flex-1 whitespace-nowrap rounded-xl border border-white/20 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10 sm:flex-none"
              >
                {t("sections.ourWork")}
              </button>
            )}
          </div>
        </motion.div>
      </motion.div>

      {/* ---------- featured projects rail (wide screens) ---------- */}
      {hasRail && (
        <motion.aside
          initial={{ x: rtl ? "-120%" : "120%" }}
          animate={ready ? { x: "0%" } : {}}
          transition={{ duration: 1.3, delay: 0.5, ease: EASE_IN_OUT }}
          style={{ opacity: contentOpacity }}
          className="absolute bottom-24 end-6 top-24 z-20 hidden w-[19rem] flex-col overflow-hidden rounded-2xl bg-brand-offwhite/95 px-5 pb-5 pt-5 text-brand-navy shadow-2xl shadow-black/40 backdrop-blur-md xl:flex"
        >
          <p className="mb-4 text-xs font-semibold tracking-[0.2em] text-brand-brown">{t("sections.featured")}</p>
          <div className="flex flex-1 flex-col gap-5 overflow-hidden">
            {featured.map((p, i) => (
              <motion.button
                key={p.id}
                type="button"
                initial={{ opacity: 0, y: 40 }}
                animate={ready ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.9, delay: 1.1 + i * 0.15, ease: EASE }}
                onClick={() => {
                  emit("octa:open-project", p.id);
                }}
                className="group text-start"
              >
                <div className="relative aspect-[16/10] overflow-hidden rounded-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.imageUrl}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-110"
                  />
                </div>
                <h3 className="font-display mt-2.5 text-[15px] font-bold leading-snug">{p.title?.[lang]}</h3>
                <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-brand-navy/60 transition-colors group-hover:text-brand-orange">
                  {t("sections.details")}
                  <ArrowRight
                    size={12}
                    className="transition-transform duration-300 group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1"
                  />
                </span>
              </motion.button>
            ))}
          </div>
        </motion.aside>
      )}

      {/* ---------- bottom bar: slide counter, scroll cue, arrows ---------- */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={ready ? { opacity: 1 } : {}}
        transition={{ duration: 1, delay: 1.4 }}
        className={`absolute inset-x-0 bottom-0 z-10 mx-auto flex max-w-7xl items-end justify-between px-6 pb-8 lg:px-8 ${
          hasRail ? "xl:pe-[22rem]" : ""
        }`}
      >
        <div className="flex min-w-[8rem] items-center gap-4 text-white">
          {slides.length > 1 && (
            <>
              <span dir="ltr" className="font-display text-sm tabular-nums text-white/80">
                <span className="text-lg text-white">{String(index + 1).padStart(2, "0")}</span>
                {" / "}
                {String(slides.length).padStart(2, "0")}
              </span>
              <div className="flex gap-1.5">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`${t("sections.slide")} ${i + 1}`}
                    onClick={() => i !== index && go(i - index)}
                    className="relative h-[3px] w-8 overflow-hidden rounded-full bg-white/25"
                  >
                    {i === index && (
                      <motion.span
                        key={`bar-${tick}`}
                        className="absolute inset-0 origin-left bg-brand-orange rtl:origin-right"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: ready ? 1 : 0 }}
                        transition={{ duration: SLIDE_MS / 1000, ease: "linear" }}
                      />
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => scrollToSection("about")}
          className="group hidden flex-col items-center gap-2 text-[11px] tracking-[0.25em] text-white/60 transition-colors hover:text-white sm:flex"
        >
          <span className="relative flex h-10 w-6 justify-center rounded-full border border-white/40">
            <motion.span
              className="mt-2 h-2 w-1 rounded-full bg-white"
              animate={{ y: [0, 12, 0], opacity: [1, 0.2, 1] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            />
          </span>
          {t("sections.scrollDown")}
        </button>

        <div className="flex min-w-[8rem] justify-end gap-2">
          {slides.length > 1 && (
            <>
              <button
                type="button"
                aria-label={t("sections.previous")}
                onClick={() => go(-1)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 text-white transition-all hover:scale-110 hover:border-brand-orange hover:bg-brand-orange"
              >
                {rtl ? <ArrowRight size={18} /> : <ArrowLeft size={18} />}
              </button>
              <button
                type="button"
                aria-label={t("sections.next")}
                onClick={() => go(1)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 text-white transition-all hover:scale-110 hover:border-brand-orange hover:bg-brand-orange"
              >
                {rtl ? <ArrowLeft size={18} /> : <ArrowRight size={18} />}
              </button>
            </>
          )}
        </div>
      </motion.div>

    </section>
  );
}
