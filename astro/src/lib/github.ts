export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ContributionsData {
  total: number;
  contributions: ContributionDay[];
}

export interface CalendarCell extends ContributionDay {
  col: number;
  row: number;
}

export interface MonthLabel {
  col: number;
  label: string;
}

export interface CalendarGrid {
  cells: CalendarCell[];
  months: MonthLabel[];
  weekCount: number;
  total: number;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function contributionsApiUrl(username: string): string {
  return `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`;
}

export function parseContributionsPayload(payload: unknown): ContributionsData | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as { total?: Record<string, unknown>; contributions?: unknown };
  if (!Array.isArray(record.contributions) || record.contributions.length === 0) return null;

  const contributions: ContributionDay[] = [];
  for (const item of record.contributions) {
    if (!item || typeof item !== "object") return null;
    const { date, count, level } = item as Record<string, unknown>;
    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      typeof count !== "number" ||
      typeof level !== "number"
    ) {
      return null;
    }
    const clampedLevel = Math.max(0, Math.min(4, Math.round(level))) as 0 | 1 | 2 | 3 | 4;
    contributions.push({ date, count, level: clampedLevel });
  }

  const totalFromApi = record.total && typeof record.total.lastYear === "number" ? record.total.lastYear : null;
  const total = totalFromApi ?? contributions.reduce((sum, day) => sum + day.count, 0);

  return { total, contributions };
}

export async function fetchContributions(username: string, timeoutMs = 5000): Promise<ContributionsData | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(contributionsApiUrl(username), {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return parseContributionsPayload(await res.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function buildEmptyContributions(endDate = new Date()): ContributionsData {
  const endUtc = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate()));
  const contributions: ContributionDay[] = [];
  for (let i = 364; i >= 0; i--) {
    const d = new Date(endUtc.getTime() - i * 86_400_000);
    contributions.push({
      date: d.toISOString().slice(0, 10),
      count: 0,
      level: 0,
    });
  }
  return { total: 0, contributions };
}

export function buildCalendarGrid(data: ContributionsData): CalendarGrid {
  const { contributions, total } = data;
  if (contributions.length === 0) {
    return { cells: [], months: [], weekCount: 0, total: 0 };
  }

  const firstDay = new Date(`${contributions[0].date}T00:00:00Z`).getUTCDay();
  const cells: CalendarCell[] = [];
  const months: MonthLabel[] = [];
  let lastMonth = -1;

  for (let i = 0; i < contributions.length; i++) {
    const day = contributions[i];
    const offset = firstDay + i;
    const col = Math.floor(offset / 7);
    const row = offset % 7;
    cells.push({ ...day, col, row });

    const month = Number(day.date.slice(5, 7)) - 1;
    if (month !== lastMonth) {
      const prev = months[months.length - 1];
      if (!prev) {
        months.push({ col, label: MONTH_NAMES[month] });
      } else if (col - prev.col >= 3) {
        months.push({ col, label: MONTH_NAMES[month] });
      } else if (months.length === 1 && prev.col === 0) {
        // Avoid crowding the very first partial month against the next full month
        months[0] = { col, label: MONTH_NAMES[month] };
      }
      lastMonth = month;
    }
  }

  const weekCount = cells[cells.length - 1].col + 1;
  const visibleMonths = months.filter((m) => weekCount - m.col >= 2);
  return { cells, months: visibleMonths, weekCount, total };
}

export function formatContributionLabel(date: string, count: number): string {
  const formattedDate = new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  if (count === 0) return `No contributions on ${formattedDate}`;
  return `${count.toLocaleString("en-US")} contribution${count === 1 ? "" : "s"} on ${formattedDate}`;
}
