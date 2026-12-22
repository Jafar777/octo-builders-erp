import { UserRound } from "lucide-react";

// One "My profile" sidebar link: the profile, and attendance & salary for staff
// (accounts with no role yet see the profile alone). See TASK_PAGES.
export const PROFILE_PAGES = [
  { href: "/dashboard/profile", key: "profile", icon: UserRound },
  // "My attendance and salary" isn't linked from here any more: it's the HR page's
  // Attendance tab (CEO request #54, the same page twice).
];
