"use client";

// Shared animation pieces for the public homepage: word-by-word text reveals,
// image wipe-ins, a cursor-following glow and magnetic buttons.

import { createContext, useContext, useRef } from "react";
import { motion, useInView, useMotionValue, useSpring } from "framer-motion";

export const EASE = [0.22, 1, 0.36, 1];
export const EASE_IN_OUT = [0.77, 0, 0.175, 1];

// True once the intro curtain has lifted (or straight away when it is skipped).
export const IntroContext = createContext(true);
export const useIntroDone = () => useContext(IntroContext);

const TAGS = { h1: motion.h1, h2: motion.h2, h3: motion.h3, p: motion.p, div: motion.div, span: motion.span };

// Each word slides up out of its own mask. `play` drives it by hand (the hero
// waits for the intro); without it the text plays when it scrolls into view.
export function RevealText({ text, as = "h2", className = "", delay = 0, stagger = 0.07, duration = 0.95, play }) {
  const Tag = TAGS[as] || motion.div;
  const words = String(text || "").split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;

  const trigger =
    play === undefined
      ? { initial: "hidden", whileInView: "show", viewport: { once: true, amount: 0.35 } }
      : { initial: "hidden", animate: play ? "show" : "hidden" };

  return (
    <Tag
      className={className}
      aria-label={text}
      variants={{ hidden: {}, show: { transition: { staggerChildren: stagger, delayChildren: delay } } }}
      {...trigger}
    >
      {words.map((word, i) => (
        <span key={i} aria-hidden="true">
          <span className="-mb-[0.2em] -mt-[0.1em] inline-block overflow-hidden pb-[0.2em] pt-[0.1em] align-bottom">
            <motion.span
              className="inline-block will-change-transform"
              variants={{
                hidden: { y: "115%", opacity: 0 },
                show: { y: "0%", opacity: 1, transition: { duration, ease: EASE } },
              }}
            >
              {word}
            </motion.span>
          </span>
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </Tag>
  );
}

// Fades and lifts its children in when scrolled into view.
export function Reveal({ children, className = "", delay = 0, y = 32, amount = 0.25, as = "div", ...rest }) {
  const Tag = TAGS[as] || motion.div;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{ duration: 0.9, delay, ease: EASE }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

// An image block that is wiped open from the bottom while the picture settles from a zoom.
// The wrapper is what gets watched: Chrome never reports a fully clipped element as visible.
export function ClipReveal({ children, className = "", delay = 0, from = "bottom" }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const start = {
    bottom: "inset(100% 0% 0% 0%)",
    top: "inset(0% 0% 100% 0%)",
    start: "inset(0% 100% 0% 0%)",
    end: "inset(0% 0% 0% 100%)",
  }[from];
  return (
    <div ref={ref} className={className}>
      <motion.div
        className="absolute inset-0"
        initial={{ clipPath: start }}
        animate={inView ? { clipPath: "inset(0% 0% 0% 0%)" } : {}}
        transition={{ duration: 1.3, delay, ease: EASE_IN_OUT }}
      >
        <motion.div
          className="relative h-full w-full overflow-hidden"
          initial={{ scale: 1.25 }}
          animate={inView ? { scale: 1 } : {}}
          transition={{ duration: 1.8, delay, ease: EASE }}
        >
          {children}
        </motion.div>
      </motion.div>
    </div>
  );
}

// A soft orange light that follows the cursor across the element (see .spotlight in globals.css).
export function spotlightHandlers() {
  return {
    onMouseMove(e) {
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
      e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
    },
  };
}

// Pulls its content a little toward the cursor, springing back on leave.
export function Magnetic({ children, strength = 0.3, className = "" }) {
  const ref = useRef(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 15, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 220, damping: 15, mass: 0.4 });

  return (
    <motion.div
      ref={ref}
      className={`inline-block ${className}`}
      style={{ x: sx, y: sy }}
      onMouseMove={(e) => {
        const r = ref.current.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onMouseLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}
