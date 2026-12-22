"use client";

// Wraps the homepage: a thin orange scroll line under the navbar, and calm motion for
// visitors whose system asks for reduced motion.

import { MotionConfig, motion, useScroll, useSpring } from "framer-motion";

export default function Shell({ children }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-brand-orange rtl:origin-right"
      />
      <div className="overflow-x-clip">{children}</div>
    </MotionConfig>
  );
}
