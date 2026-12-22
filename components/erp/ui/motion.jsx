"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { MotionConfig, animate } from "framer-motion";
import { useAutoAnimate } from "@formkit/auto-animate/react";

// The dashboard's motion layer. One switch decides whether anything moves: the
// Appearance page's "Motion" setting AND the device's "reduce motion" preference.
// Everything here (framer-motion, list animations, count-ups)
// reads that switch, and the CSS side reads the .erp-still class on the frame.

const MotionOn = createContext(true);
export const useMotionOn = () => useContext(MotionOn);

function useSystemReduced() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return undefined;
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return reduced;
}

// Wraps the dashboard. `enabled` is the Appearance setting.
export function DashboardMotion({ enabled, children }) {
  const reduced = useSystemReduced();
  const on = enabled && !reduced;
  return (
    <MotionOn.Provider value={on}>
      <MotionConfig reducedMotion={on ? "never" : "always"}>{children}</MotionConfig>
    </MotionOn.Provider>
  );
}

// Lists whose rows slide into place when items are added, removed or reordered.
// Use: const ref = useListMotion(); <div ref={ref}>{items.map(...)}</div>
export function useListMotion(duration = 260) {
  const on = useMotionOn();
  const [ref, enable] = useAutoAnimate({ duration, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  useEffect(() => enable(on), [on, enable]);
  return ref;
}

// A number that counts up to its value (and from the old value to the new one when it
// changes). Text such as "SAR 12,500.00" or "-3" keeps its prefix, suffix, separators and
// decimals; anything that isn't a single plain number ("3:20", "—") is shown as is.
const NUMBER = /^([^\d]*?)(-?\d[\d,]*(?:\.\d+)?)([^\d]*)$/s;

function parse(value) {
  const text = typeof value === "number" ? String(value) : typeof value === "string" ? value : null;
  const m = text && NUMBER.exec(text);
  if (!m) return null;
  const raw = m[2];
  const decimals = raw.includes(".") ? raw.split(".")[1].length : 0;
  const n = Number(raw.replace(/,/g, ""));
  return Number.isFinite(n) ? { pre: m[1], post: m[3], n, decimals, grouped: raw.includes(",") } : null;
}

function show(p, n) {
  const fixed = Math.abs(n).toFixed(p.decimals);
  const [int, frac] = fixed.split(".");
  const body = p.grouped ? int.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : int;
  return `${p.pre}${n < 0 && Math.round(n * 10 ** p.decimals) !== 0 ? "-" : ""}${body}${frac ? `.${frac}` : ""}${p.post}`;
}

export function CountUp({ value, duration = 1.1 }) {
  const on = useMotionOn();
  const p = parse(value);
  const el = useRef(null);
  const from = useRef(0);
  const target = p?.n;
  useLayoutEffect(() => {
    if (target === undefined || !el.current) return undefined;
    const start = from.current;
    from.current = target;
    if (!on || start === target) {
      el.current.textContent = show(p, target);
      return undefined;
    }
    const controls = animate(start, target, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (n) => {
        if (el.current) el.current.textContent = show(p, n);
      },
    });
    return () => controls.stop();
    // `p` is re-derived from `value` each render; the target number is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, on, duration]);
  if (!p) return value;
  // The first paint already shows the final text (no flash of 0 for crawlers, prints and
  // users with motion off); the effect rewinds it to count up before the browser paints.
  return <span ref={el}>{show(p, p.n)}</span>;
}

// Re-plays a small "pop" whenever `value` changes (badges, counters).
export function Pop({ value, className = "", children }) {
  const on = useMotionOn();
  // A new value bumps the key during render (React's "adjust state on prop change"),
  // which remounts the span and restarts its CSS animation.
  const [seen, setSeen] = useState(value);
  const [tick, setTick] = useState(0);
  if (seen !== value) {
    setSeen(value);
    if (on) setTick(tick + 1);
  }
  return (
    <span key={tick} className={`${tick ? "pop-in" : ""} ${className}`}>
      {children}
    </span>
  );
}

// A list container whose rows slide into place (see useListMotion). Handy inside .map().
export function MotionList({ as: Tag = "div", className = "", children, ...rest }) {
  const ref = useListMotion();
  return (
    <Tag ref={ref} className={className} {...rest}>
      {children}
    </Tag>
  );
}
