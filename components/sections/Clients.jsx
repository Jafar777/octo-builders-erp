"use client";

import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal } from "@/components/sections/motionKit";

function Row({ items, reverse }) {
  // The track holds the logos twice and slides by half its width, so the loop is seamless.
  const track = [...items, ...items];
  return (
    <div
      dir="ltr"
      className="group relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]"
    >
      <div
        className={`flex w-max gap-6 group-hover:[animation-play-state:paused] ${
          reverse ? "animate-marquee-reverse" : "animate-marquee"
        }`}
      >
        {track.map((client, i) => (
          <div
            key={i}
            aria-hidden={i >= items.length}
            className="flex h-28 w-44 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-brand-navy p-3 transition-all duration-500 hover:-translate-y-1 hover:border-brand-orange/40 sm:h-32 sm:w-52"
            title={client.name}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={client.logoUrl}
              alt={client.name || ""}
              loading="lazy"
              className="max-h-full max-w-full object-contain opacity-80 grayscale transition-all duration-500 hover:scale-105 hover:opacity-100 hover:grayscale-0"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Clients({ data, index }) {
  const items = (data?.items || []).filter((c) => c.logoUrl);
  if (items.length === 0) return null;

  // With many logos, two rows drift in opposite directions.
  const split = items.length >= 8;
  const half = Math.ceil(items.length / 2);

  return (
    <section id="clients" className="overflow-hidden bg-brand-navy-light py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <SectionHeader title={data.title} subtitle={data.subtitle} index={index} />
      </div>

      <Reveal delay={0.2} className="mt-14 space-y-6">
        {split ? (
          <>
            <Row items={items.slice(0, half)} />
            <Row items={items.slice(half)} reverse />
          </>
        ) : (
          <Row items={items} />
        )}
      </Reveal>
    </section>
  );
}
