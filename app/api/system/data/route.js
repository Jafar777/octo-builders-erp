import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/currentUser";
import { forbidden } from "@/lib/apiUtils";
import { canManageAllData, DATA_GROUPS, DATA_SETS, dataSet, hiddenFilter } from "@/lib/allData";

// System → All data (CEO change request #48), lib/allData.js: every kind of record, with
// how many there are.
export async function GET() {
  const user = await requireStaff();
  if (!user || !canManageAllData(user)) return forbidden();
  const sets = [];
  for (const [name, group] of DATA_SETS) {
    const set = dataSet(name);
    if (!set) continue;
    sets.push({ name, group, count: await set.Model.countDocuments(hiddenFilter(name)) });
  }
  return NextResponse.json({ groups: DATA_GROUPS, sets });
}
