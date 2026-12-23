import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { pauseAfterHours } from "@/lib/hybridServer";

// Called every 15 minutes (/etc/cron.d/octa) with "Authorization: Bearer <CRON_SECRET>":
// tasks still running half an hour after their working day ended are paused, so the
// notice arrives that evening. The daily job does it too, in case this one didn't run.
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  await connectDB();
  return NextResponse.json({ ok: true, paused: await pauseAfterHours() });
}
