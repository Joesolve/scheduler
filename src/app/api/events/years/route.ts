import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";

// ─── GET /api/events/years ────────────────────────────────────────────────────
// Returns every year that can be selected in the Manage Events year filter:
// the full span from the earliest to the latest event, plus the current year.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const where: any = {};
  if (session.user.role === "trainer") {
    if (!session.user.trainerName) return NextResponse.json({ years: [new Date().getFullYear()] });
    where.trainerCalendar = { contains: session.user.trainerName };
  }

  const agg = await prisma.event.aggregate({ where, _min: { date: true }, _max: { date: true } });
  const current = new Date().getFullYear();
  const min = agg._min.date ? agg._min.date.getUTCFullYear() : current;
  const max = agg._max.date ? agg._max.date.getUTCFullYear() : current;

  const from = Math.min(min, current);
  const to = Math.max(max, current);
  const years: number[] = [];
  for (let y = to; y >= from; y--) years.push(y); // newest first
  return NextResponse.json({ years });
}
