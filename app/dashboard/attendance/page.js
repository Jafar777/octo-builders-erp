import { redirect } from "next/navigation";
import { getCurrentUser, hasPermission, requireStaff } from "@/lib/currentUser";
import { todayIn } from "@/lib/hr";
import { getSettings } from "@/lib/settings";
import MyAttendance from "@/components/erp/hr/MyAttendance";
import NoAccess from "@/components/erp/NoAccess";

export default async function AttendancePage({ searchParams }) {
  // Leave moved to the Requests page (older links).
  if ((await searchParams).leave) redirect("/dashboard/orders?type=leave");
  if (!(await requireStaff())) return <NoAccess />;
  // The HR page's Attendance tab shows the same (CEO request #54: no page twice).
  const user = await getCurrentUser();
  if (!user.limited && ["attendance.view", "recruitment.manage"].some((p) => hasPermission(user, p))) redirect("/dashboard/hr");
  const settings = await getSettings();
  return <MyAttendance initialMonth={todayIn(settings.hr.timezone).slice(0, 7)} />;
}
