"use client";

// Wraps the homepage: a short brand intro on the first visit of a browser session,
// a scroll-progress line under the navbar, and reduced motion for visitors who ask for it.

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from "framer-motion";
import { EASE, EASE_IN_OUT, IntroContext } from "@/components/sections/motionKit";

const INTRO_KEY = "octa_intro_seen";
const BRAND = "OCTO BUILDERS";

// Runs before React hydrates: on a repeat visit the curtain is hidden at once, so it never flashes.
const SKIP_SCRIPT = `try{if(sessionStorage.getItem("${INTRO_KEY}")||matchMedia("(prefers-reduced-motion: reduce)").matches){var s=document.createElement("style");s.textContent=".intro-curtain{display:none!important}";document.head.appendChild(s);window.__octaIntroSkip=1}}catch(e){}`;

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-brand-orange via-brand-peach to-brand-orange rtl:origin-right"
    />
  );
}

function Curtain({ onDone }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 1900);
    return () => clearTimeout(timer);
    // Only once: a new onDone on a re-render must not restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <motion.div
      className="intro-curtain fixed inset-0 z-[100] flex flex-col items-center justify-center bg-brand-navy"
      exit={{ clipPath: "inset(0% 0% 100% 0%)" }}
      transition={{ duration: 1.1, ease: EASE_IN_OUT }}
    >
      <motion.div
        initial={{ scale: 0.6, opacity: 0, rotate: -20 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ duration: 0.9, ease: EASE }}
      >
        <Image src="/brand/00-Icon.png" alt="" width={72} height={72} priority className="h-16 w-16" />
      </motion.div>
      <div dir="ltr" className="mt-6 flex overflow-hidden text-sm font-semibold tracking-[0.5em] text-white/90">
        {BRAND.split("").map((ch, i) => (
          <motion.span
            key={i}
            initial={{ y: "120%" }}
            animate={{ y: "0%" }}
            transition={{ duration: 0.7, delay: 0.35 + i * 0.035, ease: EASE }}
            className="inline-block"
          >
            {ch === " " ? " " : ch}
          </motion.span>
        ))}
      </div>
      <div className="mt-8 h-px w-40 overflow-hidden bg-white/10">
        <motion.div
          className="h-full origin-left bg-brand-orange"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.4, delay: 0.2, ease: EASE_IN_OUT }}
        />
      </div>
    </motion.div>
  );
}

export default function HomeShell({ children }) {
  const [showIntro, setShowIntro] = useState(true);
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    // The decision is made in SKIP_SCRIPT before hydration; mirror it into state once mounted.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (window.__octaIntroSkip) {
      setShowIntro(false);
      setIntroDone(true);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    document.body.style.overflow = showIntro ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [showIntro]);

  function finishIntro() {
    try {
      sessionStorage.setItem(INTRO_KEY, "1");
    } catch {}
    setShowIntro(false);
    // Let the hero start building while the curtain is still lifting.
    setTimeout(() => setIntroDone(true), 350);
  }

  return (
    <MotionConfig reducedMotion="user">
      <script dangerouslySetInnerHTML={{ __html: SKIP_SCRIPT }} />
      <IntroContext.Provider value={introDone}>
        <ScrollProgress />
        <AnimatePresence>
          {showIntro && <Curtain key="curtain" onDone={finishIntro} />}
        </AnimatePresence>
        {/* Cards that slide in from the side must never widen the page. */}
        <div className="overflow-x-clip">{children}</div>
      </IntroContext.Provider>
    </MotionConfig>
  );
}
