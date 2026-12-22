"use client";

import { useLayoutEffect, useRef } from "react";

// Every dashboard page (and its loading skeleton) enters with a short choreography:
// the page rises out of a soft blur and its blocks follow one after another
// (.page-enter in app/globals.css). Plain CSS with `backwards` fill, so nothing is
// left on the elements afterwards — a lasting transform or filter would trap the
// page's fixed pop-ups inside it.
//
// Pages often swap a block for an identical copy when their data arrives (a toolbar
// rendered again under a new parent branch). A copy of a block that has already
// entered is marked data-settled so it doesn't play the entrance twice; blocks that
// are really new (the content replacing a skeleton) still rise in.
const signature = (el) => `${el.tagName}|${el.getAttribute("class") || ""}`;

export default function DashboardTemplate({ children }) {
  const box = useRef(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const seen = new Set();
    const scan = () => {
      for (const root of el.children) {
        for (const child of root.children) {
          if (child.dataset.entered) continue;
          const sig = signature(child);
          if (seen.has(sig)) child.dataset.settled = "1";
          seen.add(sig);
          child.dataset.entered = "1";
        }
      }
    };
    scan();
    // Mutation callbacks run before the next paint, so a settled copy never shows a frame of the entrance.
    const watch = new MutationObserver(scan);
    watch.observe(el, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={box} className="page-enter">
      {children}
    </div>
  );
}
