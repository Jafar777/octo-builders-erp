"use client";

// Last screen before the footer: the clients who trusted Octo, then one large invitation to talk.

import { motion } from "framer-motion";
import { ArrowUpLeft, ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { contactLinks } from "@/lib/contactLinks";
import { EASE, Reveal, SectionLabel, pick } from "@/components/home/kit";

function Logos({ items }) {
  // Two copies side by side make the endless loop (the marquee moves by half its width).
  const row = [...items, ...items];
  return (
    <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]" dir="ltr">
      {/* Solid track colour: the logos blend into it (a moving layer cannot blend with the page behind it). */}
      <div className="animate-marquee flex w-max items-center gap-6 bg-[#10212f] hover:[animation-play-state:paused]">
        {row.map((c, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={c.logoUrl} alt={c.name} title={c.name} className="lp-logo h-24 w-24 shrink-0 object-contain sm:h-28 sm:w-28" aria-hidden={i >= items.length} />
        ))}
      </div>
    </div>
  );
}

export default function Closing({ clients, contact }) {
  const { t, lang, dir } = useLanguage();
  const Arrow = dir === "rtl" ? ArrowUpLeft : ArrowUpRight;
  const logos = (clients?.items || []).filter((c) => c.logoUrl);
  const links = contactLinks(contact, lang).filter((l) => l.key !== "website");
  const primary = links.find((l) => l.key === "whatsapp") || links.find((l) => l.key === "email");
  const details = links.filter((l) => l !== primary);

  return (
    <section className="lp lp-blueprint relative overflow-hidden text-white">
      {logos.length > 0 && (
        <div className="border-b border-white/10 py-14 lg:py-20">
          <div className="mx-auto mb-10 max-w-[1440px] px-6 lg:px-12">
            <SectionLabel index={5} tone="light">
              {t("landing.clientsLabel")}
            </SectionLabel>
          </div>
          <Logos items={logos} />
        </div>
      )}

      <div id="contact" className="mx-auto max-w-[1440px] scroll-mt-20 px-6 py-24 lg:px-12 lg:py-36">
        <SectionLabel index={logos.length ? 6 : 5} tone="light">
          {t("landing.contactLabel")}
        </SectionLabel>

        <Reveal>
          <h2 className="mt-10 max-w-5xl text-balance text-[2.6rem] font-light leading-[1.1] tracking-[-0.02em] sm:text-7xl lg:text-[6rem] rtl:leading-[1.3] rtl:tracking-normal">
            {t("landing.contactTitle")}
          </h2>
        </Reveal>

        <div className="mt-14 grid gap-12 lg:mt-20 lg:grid-cols-12">
          <Reveal delay={0.1} className="lg:col-span-5">
            {pick(contact?.body, lang) && <p className="max-w-md text-lg font-light leading-8 text-white/65">{pick(contact.body, lang)}</p>}
            {primary?.href && (
              <motion.a
                href={primary.href}
                target={primary.href.startsWith("http") ? "_blank" : undefined}
                rel="noopener noreferrer"
                whileHover={{ scale: 1.02 }}
                transition={{ duration: 0.4, ease: EASE }}
                className="group mt-10 inline-flex items-center gap-4 rounded-full bg-brand-orange py-4 pe-4 ps-8 text-base font-medium text-white hover:bg-[#e06c12]"
              >
                {primary.key === "whatsapp" ? t("landing.whatsapp") : primary.value}
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 group-hover:rotate-45">
                  <Arrow size={18} />
                </span>
              </motion.a>
            )}
          </Reveal>

          <div className="grid gap-px self-start overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2 lg:col-span-6 lg:col-start-7">
            {details.map(({ key, value, href }, i) => {
              const Tag = href ? "a" : "div";
              return (
                <Tag
                  key={key}
                  {...(href ? { href, target: href.startsWith("http") ? "_blank" : undefined, rel: "noopener noreferrer" } : {})}
                  className={`group block bg-[#10212f] p-6 transition-colors ${href ? "hover:bg-[#152b3d]" : ""} ${details.length % 2 === 1 && i === details.length - 1 ? "sm:col-span-2" : ""}`}
                >
                  <span className="lp-eyebrow text-[10px] text-white/40 rtl:text-xs">{t(`landing.${key}`)}</span>
                  <span dir={key === "address" ? undefined : "ltr"} className="mt-3 flex items-center justify-between gap-3 text-[15px] text-white/90 rtl:justify-end">
                    <span className="truncate">{value}</span>
                    {href && <Arrow size={14} className="shrink-0 text-white/35 transition-colors group-hover:text-brand-orange" />}
                  </span>
                </Tag>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
