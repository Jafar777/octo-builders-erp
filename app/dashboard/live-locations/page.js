import { requireStaff } from "@/lib/currentUser";
import { canSeeLocations } from "@/lib/liveLocation";
import LiveLocations from "@/components/erp/location/LiveLocations";
import NoAccess from "@/components/erp/NoAccess";

// Live locations (CEO change request #61): the CEO only, as themselves.
export default async function LiveLocationsPage() {
  const user = await requireStaff();
  if (!user || !canSeeLocations(user)) return <NoAccess />;
  return <LiveLocations />;
}
