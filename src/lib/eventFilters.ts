/**
 * Shared event filter builder, used by both GET /api/events and
 * GET /api/events/export so the table and the Excel download always match.
 *
 * Supported query params:
 *   year        – only events in that calendar year (e.g. 2026)
 *   month       – with year: only that month (used by the calendar views)
 *   dateFrom/dateTo – narrower date range; always intersected with `year`
 *   trainer, status, source – exact/contains matches, case-insensitive
 *   client, title – "contains" search, case-insensitive
 */

// Prisma's `mode: "insensitive"` is supported on PostgreSQL but not SQLite
// (SQLite's LIKE is already case-insensitive for ASCII), so only add it when
// the database isn't a SQLite file.
const isSqlite = (process.env.DATABASE_URL ?? "").startsWith("file:");
export const ci: { mode?: "insensitive" } = isSqlite ? {} : { mode: "insensitive" };

export function buildEventWhere(sp: URLSearchParams): { where: any; error?: string } {
  const where: any = {};

  const year = sp.get("year");
  const month = sp.get("month");
  const dateFrom = sp.get("dateFrom");
  const dateTo = sp.get("dateTo");

  if (year && month) {
    const y = parseInt(year);
    const m = parseInt(month);
    where.date = {
      gte: new Date(y, m - 1, 1),
      lt: new Date(y, m, 1),
    };
  } else {
    const range: any = {};
    if (year) {
      const y = parseInt(year, 10);
      if (isNaN(y) || y < 1900 || y > 2200) return { where, error: "Invalid year." };
      range.gte = new Date(Date.UTC(y, 0, 1));
      range.lt = new Date(Date.UTC(y + 1, 0, 1));
    }
    // A date range can only narrow the selected year, never widen it.
    if (dateFrom) {
      const d = new Date(dateFrom);
      if (isNaN(d.getTime())) return { where, error: "Invalid dateFrom." };
      if (!range.gte || d > range.gte) range.gte = d;
    }
    if (dateTo) {
      const d = new Date(dateTo);
      if (isNaN(d.getTime())) return { where, error: "Invalid dateTo." };
      range.lte = d;
    }
    if (Object.keys(range).length) where.date = range;
  }

  const trainer = sp.get("trainer");
  const status = sp.get("status");
  const source = sp.get("source");
  const client = sp.get("client")?.trim();
  const title = sp.get("title")?.trim();

  if (trainer && trainer !== "All") where.trainerCalendar = { contains: trainer, ...ci };
  if (status && status !== "All") where.status = { equals: status, ...ci };
  if (source && source !== "All") where.source = { equals: source, ...ci };
  if (client) where.client = { contains: client, ...ci };
  if (title) where.title = { contains: title, ...ci };

  return { where };
}
