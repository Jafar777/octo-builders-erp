"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/erp/ui/fields";
import { navItemVisible } from "@/components/dashboard/DashboardShell";

// Header buttons to the other pages of one sidebar link (TASK_PAGES, PROFILE_PAGES) that
// this person may open, by the sidebar's own rules. Nothing if they may open just one.
export default function PageLinks({ pages, current, hide = [] }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const visible = user ? pages.filter((p) => navItemVisible(p, user)) : [];
  // The number waiting on a page (the sidebar's "Tasks" count is the reviews waiting:
  // CEO request #59 — it shows on the button that leads to them too).
  const wantsReviews = visible.some((p) => p.badge === "reviews" && p.key !== current && !hide.includes(p.key));
  const [reviews, setReviews] = useState(0);
  useEffect(() => {
    if (!wantsReviews) return;
    fetch("/api/reviews?tab=queue", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setReviews(data.tasks?.length || 0))
      .catch(() => {});
  }, [wantsReviews]);
  if (!user || visible.length < 2) return null;
  return visible
    .filter((p) => p.key !== current && !hide.includes(p.key))
    .map(({ key, href, icon: Icon, badge }) => (
      <Link key={key} href={href}>
        <Button variant="ghost">
          <Icon size={16} /> {t(`erp.nav.${key}`)}
          {badge === "reviews" && reviews > 0 && (
            <span className="ms-1 inline-flex min-w-5 items-center justify-center rounded-full bg-brand-orange px-1.5 text-[11px] font-bold leading-5 text-white">{reviews}</span>
          )}
        </Button>
      </Link>
    ));
}
