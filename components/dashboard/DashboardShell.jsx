"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid,
  Palette,
  HardDrive,
  Globe2,
  LogOut,
  MessagesSquare,
  Bell,
  Settings,
  ListChecks,
  ClipboardList,
  FolderKanban,
  Gauge,
  BriefcaseBusiness,
  BarChart3,
  Wallet,
  UserRound,
  GraduationCap,
  Activity,
  ClipboardCheck,
  Star,
  ChevronDown,
  Pin,
  Inbox,
  Contact,
  MapPinned,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { usePollingFallback, useRealtime, useRealtimeEvent, userChannelName } from "@/context/RealtimeContext";
import LanguageSwitch from "@/components/LanguageSwitch";
import NotificationBell from "@/components/NotificationBell";
import MessagesButton from "@/components/MessagesButton";
import Avatar from "@/components/erp/ui/Avatar";
import TopProgress from "@/components/erp/ui/TopProgress";
import MiniChat from "@/components/erp/messages/MiniChat";
import { TraineeProvider } from "@/components/erp/ui/TraineeBadge";
import NoAccess from "@/components/erp/NoAccess";
import { pageForPath } from "@/lib/permissions";
import { pageAllowed } from "@/lib/pageAccess";
import SecurityCard from "@/components/erp/security/SecurityCard";
import SearchPalette from "@/components/erp/search/SearchPalette";
import { FeedbackProvider } from "@/components/erp/ui/Feedback";
import { DashboardMotion, Pop } from "@/components/erp/ui/motion";
import { ShortcutsButton, ShortcutsHelp, ThemeButton, useShortcuts, WelcomeGuide } from "@/components/dashboard/ShellExtras";
import { api } from "@/lib/clientApi";
import { TASK_PAGES } from "@/components/erp/tasks/taskPages";
import { ORDERS_CHANGED } from "@/components/erp/orders/ordersChanged";
import { HR_PAGES } from "@/components/erp/hr/hrPages";
import { PROFILE_PAGES } from "@/components/erp/profile/profilePages";
import { ViewAsBanner, ViewAsButton } from "@/components/dashboard/ViewAs";
import { BottomTabs, MoreSheet, pickTabs, useActiveTabIntoView } from "@/components/dashboard/MobileNav";
import ChangeRequestBar from "@/components/erp/system/ChangeRequestBar";
import LocationBeacon from "@/components/erp/location/LocationBeacon";
import PageNotifications from "@/components/dashboard/PageNotifications";
import { entityKey, focusEntities } from "@/components/dashboard/focusEntity";
import AnimatedBackground from "@/components/erp/appearance/AnimatedBackground";
import { AppearanceProvider, pageColor, useAppearance, useHtmlAppearance } from "@/components/erp/appearance/AppearanceContext";
import { appearanceStyle, bgColorsOf } from "@/lib/appearance";


// Sidebar entries; `perm` hides an entry from roles without that permission,
// `staff` hides it from accounts that have no role yet, and `when(user)` is a custom rule.
// `show(user)` replaces all of them (entries customers see too).
const NAV = [
  {
    group: "main",
    items: [
      { href: "/dashboard", key: "overview", icon: LayoutGrid, exact: true },
      // The executive office: the secretary's workspace (office.manage, and the CEO).
      { href: "/dashboard/office", key: "office", icon: Contact, perm: "office.manage" },
      // Everyone else: their requests to the office, and what it sent them / their department.
      { href: "/dashboard/office/requests", key: "officeRequests", icon: Inbox, also: ["/dashboard/office/inbox"], when: (u) => !u.permissions.includes("office.manage") },
      // Profile, and attendance & salary as a button in its header (PageLinks).
      // Staff find their profile under Human resources (CEO change request #44); a customer's stays here.
      { folder: "profile", icon: UserRound, children: [{ ...PROFILE_PAGES[0], show: (u) => !u.isStaff }] },
      // One "Tasks" link for all the task pages: it opens the first one the person may see,
      // stays lit on all of them, and each page's header links to the others (PageLinks).
      // A single visible page shows as itself.
      { folder: "taskMenu", icon: ListChecks, children: TASK_PAGES },
      // The intake forms open from a button on the Projects page, so it stays lit there too.
      { href: "/dashboard/projects", key: "projects", icon: FolderKanban, staff: true, also: ["/dashboard/intake"] },
      // New-project intake forms: the secretary and department managers fill them, the GM / CEO price them, the CEO accepts the project.
      // Opened from the Projects page; their own sidebar entry only for those who can't open Projects (the restricted GM).
      {
        href: "/dashboard/intake",
        key: "intake",
        icon: ClipboardList,
        when: (u) =>
          !pageAllowed(u, "projects") &&
          (u.permissions.includes("projects.intake") ||
          (u.scope === "all" && u.permissions.includes("projects.manage")) ||
          // Department managers ask for projects here.
          (u.scope === "department" && u.permissions.includes("tasks.review") && u.permissions.includes("projects.manage"))),
      },
      // Leave, overtime and purchases: everyone asks here, whoever decides answers here.
      { href: "/dashboard/orders", key: "orders", icon: ClipboardCheck, staff: true, badge: "orders", also: ["/dashboard/overtime", "/dashboard/purchasing"] },
      { href: "/dashboard/kpi", key: "kpi", icon: Gauge, staff: true },
      { href: "/dashboard/messages", key: "messages", icon: MessagesSquare, staff: true, badge: "messages", exact: true },
      // The company file server (office share through the file gateway).
      { href: "/dashboard/files", key: "files", icon: HardDrive, staff: true },
      { href: "/dashboard/notifications", key: "notifications", icon: Bell, show: (u) => u.isStaff || u.isCustomer },
      // Everyone's own look (and the CEO's company default). Here for everyone without the
      // System page; for those with it, just before it (Management).
      { href: "/dashboard/appearance", key: "appearance", icon: Palette, show: (u) => !u.permissions?.includes("system.health") },
      // Trainees and the CEO only (lib/training.js canOpenTraining).
      { href: "/dashboard/training", key: "training", icon: GraduationCap, show: (u) => (u.trainee && !u.limited) || (u.isStaff && u.permissions.includes("training.manage")) },
      // Performance reviews: everyone's own, managers their team's, appraisals.manage runs the cycles.
      { href: "/dashboard/appraisals", key: "appraisals", icon: Star, staff: true },
    ],
  },
  {
    group: "management",
    items: [
      { href: "/dashboard/analytics", key: "analytics", icon: BarChart3, perm: "analytics.view" },
      // Human resources: attendance, pay and hiring, the staff, the organization and the
      // department heads' results — one link, each page by its own permission.
      { folder: "hrMenu", icon: BriefcaseBusiness, children: HR_PAGES },
      { href: "/dashboard/finance", key: "finance", icon: Wallet, also: ["/dashboard/sales"], when: (u) => ["finance.view", "sales.manage"].some((p) => u.permissions.includes(p)) },
      // Message review is a view of the Messages page (CEO and department managers).
      { href: "/dashboard/settings", key: "settings", icon: Settings, perm: "settings.manage" },
      { href: "/dashboard/website", key: "website", icon: Globe2, perm: "website.manage" },
      { href: "/dashboard/appearance", key: "appearance", icon: Palette, show: (u) => Boolean(u.permissions?.includes("system.health")) },
      // Live locations: the CEO (and the coder) only, as themselves (CEO change request #61).
      { href: "/dashboard/live-locations", key: "liveLocations", icon: MapPinned, show: (u) => Boolean(u.isStaff && ["ceo", "coder"].includes(u.role) && !u.actingAs) },
      { href: "/dashboard/system", key: "system", icon: Activity, also: ["/dashboard/audit", "/dashboard/roles"], when: (u) => ["system.health", "audit.view", "roles.manage"].some((p) => u.permissions.includes(p)) },
    ],
  },
];

// Pages the CEO took away on the Roles page (shared with the server: lib/pageAccess.js).
export { pageAllowed };

// Is a sidebar entry shown to `user`? (Also the Roles page's "what they see" preview.)
export function navItemVisible(item, user) {
  if (!pageAllowed(user, item.key)) return false;
  // The CEO viewing as someone doesn't open their chats.
  if (item.key === "messages" && user.actingAs) return false;
  if (item.show) return item.show(user);
  return (!item.staff || user.isStaff) && (!item.perm || user.permissions.includes(item.perm)) && (!item.when || (user.isStaff && item.when(user)));
}

// A group's entries for `user`: a folder becomes one link to its first visible page,
// lit on all of them (or that page itself when it's the only one).
function visibleEntries(items, user) {
  return items.flatMap((i) => {
    if (!i.children) return navItemVisible(i, user) ? [i] : [];
    const kids = i.children.filter((c) => navItemVisible(c, user));
    if (kids.length < 2) return kids;
    return [{ key: i.folder, icon: i.icon, href: kids[0].href, also: kids.flatMap((k, n) => [...(n ? [k.href] : []), ...(k.also || [])]), badge: kids.find((k) => k.badge)?.badge, children: kids }];
  });
}
const pagesOf = (entries) => entries.flatMap((i) => i.children || [i]);

// The sidebar keys `user` sees, in order.
export const visibleNavKeys = (user) => NAV.flatMap((g) => pagesOf(visibleEntries(g.items, user)).map((i) => i.key));

// The dashboard frame, with the person's look (Appearance page) around it.
export default function DashboardShell({ user, traineeIds = [], companyAppearance = null, children }) {
  return (
    // Appearance turned off for them (Roles page): the company look only.
    <AppearanceProvider
      initialMine={pageAllowed(user, "appearance") ? user.ui?.appearance : null}
      initialCompany={companyAppearance}
      legacyTheme={pageAllowed(user, "appearance") ? user.ui?.theme : null}
      actingAs={Boolean(user.actingAs)}
    >
      <ShellFrame user={user} traineeIds={traineeIds}>
        {children}
      </ShellFrame>
    </AppearanceProvider>
  );
}

function ShellFrame({ user, traineeIds = [], children }) {
  const trainees = useMemo(() => new Set(traineeIds), [traineeIds]);
  const { t, lang } = useLanguage();
  const { logout, refresh } = useAuth();
  const { connected } = useRealtime();
  const router = useRouter();
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  useActiveTabIntoView(pathname);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [pendingReviews, setPendingReviews] = useState(0);
  const [waitingOrders, setWaitingOrders] = useState(0);
  // Unread notifications per page address, shown on the sidebar link that page belongs to.
  const [pageCounts, setPageCounts] = useState({});
  const canReview = (user.isStaff && user.permissions.includes("tasks.review")) || user.isCustomer;

  const loadUnread = useCallback(() => {
    if (!user.isStaff || user.actingAs) return;
    fetch("/api/messages/unread", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setUnreadMessages(data.unread || 0))
      .catch(() => {});
  }, [user.isStaff, user.actingAs]);

  const loadReviews = useCallback(() => {
    if (!canReview) return;
    fetch("/api/reviews?tab=queue", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setPendingReviews(data.tasks?.length || 0))
      .catch(() => {});
  }, [canReview]);

  const loadOrders = useCallback(() => {
    if (!user.isStaff || user.limited) return;
    fetch("/api/orders", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => d && setWaitingOrders(d.counts.leave + d.counts.overtime + d.counts.purchase + (d.counts.work || 0)))
      .catch(() => {});
  }, [user.isStaff, user.limited]);

  const loadPageCounts = useCallback(() => {
    fetch("/api/notifications/pages", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setPageCounts(data.counts || {}))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadUnread();
    loadReviews();
    loadOrders();
    window.addEventListener(ORDERS_CHANGED, loadOrders);
    return () => window.removeEventListener(ORDERS_CHANGED, loadOrders);
  }, [loadUnread, loadReviews, loadOrders]);

  usePollingFallback(loadPageCounts, 30000);
  usePollingFallback(loadUnread, 20000);
  usePollingFallback(loadReviews, 30000);
  usePollingFallback(loadOrders, 60000);

  const channel = userChannelName(user.id);
  useRealtimeEvent(channel, "conversation:updated", loadUnread);
  useRealtimeEvent(channel, "task:updated", loadReviews);
  useRealtimeEvent(channel, "notification:new", loadPageCounts);
  useRealtimeEvent(channel, "notification:new", loadOrders);
  useRealtimeEvent(channel, "notification:read", loadPageCounts);
  // Role or permissions changed by the GM: reload server data and navigation.
  useRealtimeEvent(channel, "user:updated", () => {
    refresh();
    router.refresh();
  });

  const groups = NAV.map((g) => ({ ...g, items: visibleEntries(g.items, user) })).filter((g) => g.items.length > 0);
  const allItems = groups.flatMap((g) => pagesOf(g.items).map((i) => ({ ...i, group: g.group })));
  const under = (href) => pathname === href || pathname.startsWith(`${href}/`);
  const isActive = (link) => (link.exact ? pathname === link.href : under(link.href) || Boolean(link.also?.some(under)));

  // Each notified page counts on the sidebar page whose address matches it best; a
  // folder link (Tasks, My profile) adds up its pages.
  const notifByKey = {};
  for (const [path, n] of Object.entries(pageCounts)) {
    const within = (href) => path === href || path.startsWith(`${href}/`);
    const owner = allItems
      .map((i) => ({ i, len: Math.max(...[i.href, ...(i.also || [])].map((h) => (i.exact ? (path === h ? h.length : -1) : within(h) ? h.length : -1))) }))
      .filter((x) => x.len >= 0)
      .sort((a, b) => b.len - a.len)[0];
    if (owner) notifByKey[owner.i.key] = (notifByKey[owner.i.key] || 0) + n;
  }
  // The page on screen: the longest sidebar address that matches.
  const current = allItems.filter(isActive).sort((a, b) => b.href.length - a.href.length)[0] || null;

  // Opening a sidebar page lists, on top of it, everything its badge counted
  // (PageNotifications) — its own address, the ones it also covers (Projects: the intake
  // forms) and the pages under it (lib/pageLinks.js) — then counts them as seen, which
  // clears the badge. A page outside the sidebar: its own address.
  const noteScope = JSON.stringify(current ? { paths: [current.href, ...(current.also || [])], exact: Boolean(current.exact) } : { paths: [pathname], exact: true });
  const [pageNotes, setPageNotes] = useState({ scope: null, list: [] });
  useEffect(() => {
    if (!pathname?.startsWith("/dashboard")) return undefined;
    const scope = JSON.parse(noteScope);
    let gone = false;
    fetch(`/api/notifications?unread=1&paths=${encodeURIComponent(scope.paths.join(","))}${scope.exact ? "&exact=1" : ""}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (gone) return;
        const list = data.notifications || [];
        setPageNotes({ scope: noteScope, list });
        // Scroll to the things they're about on this page, and make them glow.
        focusEntities(list.map(entityKey));
      })
      .catch(() => {})
      .finally(() =>
        fetch("/api/notifications/pages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(scope) })
          .catch(() => {})
          .finally(loadPageCounts)
      );
    return () => {
      gone = true;
    };
    // Only when the sidebar page changes: moving inside it keeps the list on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteScope, loadPageCounts]);
  const pageKeys = allItems.map((i) => i.key).join(",");
  const pages = useMemo(
    () => allItems.map((i) => ({ key: i.key, href: i.href, icon: i.icon, label: t(`erp.nav.${i.key}`) })),
    // allItems is rebuilt from the access rules each render; the keys say when it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pageKeys, t]
  );

  // Their own set-up: theme, pinned pages and folded groups are saved on the account
  // (every device).
  // Light / dark and the rest of the look: lib/appearance.js (the Appearance page).
  const { appearance, setMode } = useAppearance();
  const theme = appearance.mode;
  const [favorites, setFavorites] = useState(user.ui?.favorites || []);
  const [collapsed, setCollapsed] = useState(user.ui?.collapsed || []);
  const [helpOpen, setHelpOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(Boolean(user.isStaff && !user.actingAs && !user.ui?.welcomed && !(user.mfaRequired && !user.mfaEnabled)));
  // Viewing as someone (CEO) never changes their screen set-up.
  const savePrefs = useCallback((ui) => (user.actingAs ? Promise.resolve() : api("/api/auth/me", { method: "PATCH", body: { ui }, quiet: true }).catch(() => {})), [user.actingAs]);

  const changeTheme = (next) => setMode(next);
  const togglePin = (key) => {
    const next = favorites.includes(key) ? favorites.filter((k) => k !== key) : [...favorites, key];
    setFavorites(next);
    savePrefs({ favorites: next });
  };
  const toggleGroup = (group) => {
    const next = collapsed.includes(group) ? collapsed.filter((g) => g !== group) : [...collapsed, group];
    setCollapsed(next);
    savePrefs({ collapsed: next });
  };
  const finishGuide = () => {
    setGuideOpen(false);
    savePrefs({ welcomed: true });
  };

  // Pop-ups shown outside the dashboard frame (the notification panel) follow the theme too.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("erp-dash");
    root.classList.toggle("erp-light", theme === "light");
    return () => root.classList.remove("erp-light", "erp-dash");
  }, [theme]);
  const dir = lang === "ar" ? "rtl" : "ltr";
  useHtmlAppearance(appearance, dir);
  const frameStyle = useMemo(() => appearanceStyle(appearance, dir), [appearance, dir]);
  const animated = appearance.background.kind !== "none";


  const openHelp = () => setHelpOpen(true);
  useShortcuts({ pages, onHelp: openHelp });

  const byKey = Object.fromEntries(allItems.map((i) => [i.key, i]));
  const pinned = favorites.map((k) => byKey[k]).filter(Boolean);

  async function handleLogout() {
    await logout();
    router.push("/");
  }

  function badgeOf(link) {
    const keys = link.children ? link.children.map((c) => c.key) : [link.key];
    // Task reviews show the waiting queue itself (pendingReviews), not its notifications.
    const notified = keys.reduce((sum, k) => sum + (k === "reviews" ? 0 : notifByKey[k] || 0), 0);
    // Messages count their own way (unread chats), so their notifications aren't added.
    return link.badge === "messages" ? unreadMessages : link.badge === "orders" && waitingOrders > 0 ? waitingOrders : notified + (keys.includes("reviews") ? pendingReviews : 0);
  }
  // Phones: the bottom tabs, and what the "More" sheet adds up (the pages not on a tab).
  const entries = groups.flatMap((g) => g.items);
  const tabs = pickTabs(entries);
  const moreBadge = entries.filter((e) => !tabs.includes(e)).reduce((sum, e) => sum + badgeOf(e), 0);
  const messagesTab = tabs.some((x) => x.key === "messages");

  function renderLink(link, place, small = false) {
    const active = isActive(link);
    const Icon = link.icon;
    const badge = badgeOf(link);
    const isPinned = favorites.includes(link.key);
    return (
      <div key={`${place}-${link.key}`} className="group relative">
        <Link
          href={link.href}
          aria-current={active ? "page" : undefined}
          className={`nav-link relative isolate flex items-center gap-3 rounded-xl px-4 ${small ? "py-2" : "py-2.5"} pe-10 text-sm font-medium transition-colors duration-200 ${
            active ? "text-white" : "text-white/75 hover:bg-white/10 hover:text-white"
          }`}
        >
          {/* The orange highlight slides from the old page's link to the new one. */}
          {active && (
            <motion.span
              layoutId={`nav-active-${place === "pin" ? "pin" : "main"}`}
              transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.8 }}
              className="nav-active absolute inset-0 -z-10 rounded-xl bg-brand-orange"
            />
          )}
          <Icon size={small ? 16 : 18} className="nav-icon shrink-0" />
          <span className="flex-1 truncate">{t(`erp.nav.${link.key}`)}</span>
          {badge > 0 && (
            <Pop value={badge} className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${active ? "bg-white text-brand-orange" : "bg-brand-orange text-white"}`}>
              {badge > 99 ? "99+" : badge}
            </Pop>
          )}
        </Link>
        {badge === 0 && !link.children && (
          <button
            type="button"
            onClick={() => togglePin(link.key)}
            aria-label={t(isPinned ? "erp.ux.unpin" : "erp.ux.pin")}
            title={t(isPinned ? "erp.ux.unpin" : "erp.ux.pin")}
            className={`absolute end-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg transition ${
              isPinned && place === "pin" ? "opacity-70" : "opacity-0 focus:opacity-100 group-hover:opacity-70"
            } ${active ? "text-white hover:bg-white/20" : "text-white/70 hover:bg-white/10"}`}
          >
            <Pin size={13} className={isPinned ? "fill-current" : ""} />
          </button>
        )}
      </div>
    );
  }

  const Sidebar = (
    <div className="flex h-full flex-col justify-between p-5">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Image src="/brand/00-Icon.png" alt="Octo Builders" width={36} height={36} className="mb-6 h-9 w-9" />

        {pinned.length > 0 && (
          <nav className="mb-5 space-y-1" aria-label={t("erp.ux.pinned")}>
            <p className="flex items-center gap-1.5 px-4 pb-1.5 text-xs font-semibold uppercase tracking-wider text-white/55">
              <Pin size={12} /> {t("erp.ux.pinned")}
            </p>
            {pinned.map((link) => renderLink(link, "pin"))}
          </nav>
        )}

        {groups.map((g) => {
          const folded = collapsed.includes(g.group) && !g.items.some(isActive);
          return (
            <nav key={g.group} className="mb-5 space-y-1" aria-label={t(`erp.nav.group_${g.group}`)}>
              <button
                type="button"
                onClick={() => toggleGroup(g.group)}
                aria-expanded={!folded}
                className="flex w-full items-center justify-between rounded-lg px-4 pb-1.5 pt-1 text-xs font-semibold uppercase tracking-wider text-white/55 hover:text-white"
              >
                {t(`erp.nav.group_${g.group}`)}
                <ChevronDown size={14} className={`transition-transform duration-300 ${folded ? "-rotate-90 rtl:rotate-90" : ""}`} />
              </button>
              <AnimatePresence initial={false}>
                {!folded && (
                  <motion.div
                    key="items"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ height: { type: "spring", stiffness: 380, damping: 36 }, opacity: { duration: 0.18 } }}
                    className="space-y-1 overflow-hidden"
                  >
                    {g.items.map((link) => renderLink(link, g.group))}
                  </motion.div>
                )}
              </AnimatePresence>
            </nav>
          );
        })}
      </div>

      <div className="space-y-4 border-t border-white/10 pt-4">
        <div className="flex items-center gap-3 px-2">
          <Avatar name={user.name || user.email} src={user.avatarUrl} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{user.name || user.email}</p>
            <p className="truncate text-xs text-white/60">{user.roleName?.[lang] || user.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/10"
        >
          <LogOut size={18} />
          {t("nav.logout")}
        </button>
      </div>
    </div>
  );

  return (
    <DashboardMotion enabled={appearance.effects.motion}>
    <FeedbackProvider>
    <div
      className={`erp-root flex min-h-screen bg-brand-navy text-white ${theme === "light" ? "erp-light" : ""} ${animated ? "has-bg" : ""} ${appearance.effects.motion ? "" : "erp-still"}`}
      style={frameStyle}
    >
      {/* The animated background (Appearance page), behind everything. */}
      {animated && (
        <AnimatedBackground
          settings={{ ...appearance.background, colors: bgColorsOf(appearance) }}
          bg={pageColor(appearance)}
          still={!appearance.effects.motion}
          className="pointer-events-none fixed inset-0 z-0 h-full w-full"
        />
      )}
      <TopProgress />
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 border-e border-white/10 lg:block">{Sidebar}</aside>

      <div className="relative flex min-w-0 flex-1 flex-col">
        {user.actingAs && <ViewAsBanner user={user} />}
        {/* The CEO's orange line: ask the programmer for a change from any page — also
            while viewing as someone (the request keeps whose view it was). */}
        {(user.role === "ceo" || user.actingAs?.role === "ceo") && (
          <Suspense fallback={null}>
            <ChangeRequestBar pageKey={pathname.startsWith("/dashboard/live-locations") ? "liveLocations" : pageForPath(pathname)} viewAs={user.actingAs?.role === "ceo" ? user.name || user.email : ""} />
          </Suspense>
        )}
        <header className="erp-topbar sticky top-0 z-30 flex min-h-14 items-center justify-between border-b border-white/10 bg-brand-navy/90 px-3 pt-[env(safe-area-inset-top)] backdrop-blur-xl sm:px-6 lg:h-16">
          {/* Phones: the app's mark at the start of the bar (the pages are in the bottom tabs). */}
          <Link href="/dashboard" aria-label={t("erp.nav.overview")} className="flex h-9 w-9 shrink-0 items-center justify-center lg:hidden">
            <Image src="/brand/00-Icon.png" alt="" width={28} height={28} className="h-7 w-7" />
          </Link>
          {/* Where you are: the section and the page. */}
          <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current?.key || "home"}
            initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex min-w-0 flex-1 items-center gap-2 px-2 text-sm lg:px-0"
          >
            {current && current.key !== "overview" ? (
              <>
                <span className="hidden text-white/50 sm:inline">{t(`erp.nav.group_${current.group}`)}</span>
                <span className="hidden text-white/50 sm:inline" aria-hidden>
                  /
                </span>
                <span className="flex min-w-0 items-center gap-2 text-base font-semibold sm:text-sm">
                  <current.icon size={16} className="hidden shrink-0 text-brand-orange sm:block" />
                  <span className="truncate">{t(`erp.nav.${current.key}`)}</span>
                </span>
              </>
            ) : (
              <span className="truncate text-base font-semibold sm:text-sm sm:font-normal sm:text-white/60">
                <span className="hidden sm:inline">{t("dashboard.welcome")}, </span>
                {user.name || user.email}
              </span>
            )}
          </motion.div>
          </AnimatePresence>
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
            <span
              title={connected ? t("erp.realtimeOn") : t("erp.realtimeOff")}
              className={`hidden h-2.5 w-2.5 rounded-full lg:block ${connected ? "bg-emerald-400" : "bg-white/25"}`}
            />
            {user.isStaff && !user.limited && <SearchPalette pages={pages} />}
            {/* On phones these live in the "More" sheet. */}
            <span className="hidden items-center gap-2 lg:flex">
              {["ceo", "coder"].includes(user.role) && !user.actingAs && <ViewAsButton />}
              {/* Hidden when the CEO turned Appearance off for them (Roles page). */}
              {pageAllowed(user, "appearance") && <ThemeButton theme={theme} onChange={changeTheme} />}
              <ShortcutsButton onClick={openHelp} />
              <LanguageSwitch compact />
            </span>
            {/* Phones with a Messages tab don't need the button too. */}
            {!user.actingAs && (
              <span className={messagesTab ? "hidden lg:contents" : "contents"}>
                <MessagesButton />
              </span>
            )}
            <NotificationBell />
          </div>
        </header>

        <main className="erp-main min-w-0 flex-1 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pt-6 lg:p-10">
          {user.mfaRequired && !user.mfaEnabled && !user.actingAs && !pathname.startsWith("/dashboard/profile") ? (
            <div className="mx-auto max-w-xl">
              <SecurityCard forced />
            </div>
          ) : !pageAllowed(user, pageForPath(pathname)) ? <NoAccess /> : (
            <>
              {/* What this page's sidebar badge was about. */}
              {pageNotes.scope === noteScope && <PageNotifications list={pageNotes.list} onClose={() => setPageNotes({ scope: null, list: [] })} />}
              <TraineeProvider ids={trainees}>{children}</TraineeProvider>
            </>
          )}
        </main>
        {/* Live locations (#61): an employee's browser sends where they are while the system is open. */}
        <LocationBeacon user={user} />
      </div>

      {/* The floating chat is for large screens; phones have the Messages tab. */}
      {user.isStaff && !user.actingAs && !pathname.startsWith("/dashboard/messages") && (
        <div className="hidden lg:block">
          <MiniChat meId={user.id} canAnnounce={user.permissions.includes("messages.announce")} unread={unreadMessages} />
        </div>
      )}

      <BottomTabs tabs={tabs} isActive={isActive} badgeOf={badgeOf} moreOpen={moreOpen} moreBadge={moreBadge} onMore={() => setMoreOpen((o) => !o)} />
      <MoreSheet
        open={moreOpen}
        onClose={closeMore}
        groups={groups}
        pinned={pinned}
        isActive={isActive}
        badgeOf={badgeOf}
        user={user}
        theme={theme}
        onTheme={pageAllowed(user, "appearance") ? changeTheme : null}
        onLogout={handleLogout}
        extras={
          <>
            <LanguageSwitch compact />
            {["ceo", "coder"].includes(user.role) && !user.actingAs && <ViewAsButton />}
          </>
        }
      />
    </div>
    <ShortcutsHelp
      open={helpOpen}
      onClose={() => setHelpOpen(false)}
      pages={pages}
      onGuide={() => {
        setHelpOpen(false);
        setGuideOpen(true);
      }}
    />
    <WelcomeGuide open={guideOpen} onDone={finishGuide} user={user} pages={pages} />
    </FeedbackProvider>
    </DashboardMotion>
  );
}
