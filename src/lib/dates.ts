const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 한국 시간 기준 오늘 (서버는 UTC로 돌아가므로 직접 지정한다) */
export function todayKST(now = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(now);
}

/** 한국 시간 기준 지금이 하루 중 몇 분째인지 */
export function minutesKST(now = new Date()): number {
  const d = new Date(now.getTime() + 9 * 3_600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function isDate(v: unknown): v is string {
  if (typeof v !== "string" || !DATE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export const dateOrNull = (v: unknown): string | null => (isDate(v) ? v : null);

/** AI가 제안한 일정을 오늘~최종 마감일 안으로 맞춘다. */
export function fitSchedule(
  start: unknown,
  due: unknown,
  projectDue: string | null,
  today: string,
): { startDate: string; dueDate: string } {
  let d = dateOrNull(due) ?? projectDue ?? "";
  if (d && projectDue && d > projectDue) d = projectDue;
  if (d && d < today && !(projectDue && projectDue < today)) d = today;
  let s = dateOrNull(start) ?? "";
  if (s && s < today) s = today;
  if (s && d && s > d) s = d;
  return { startDate: s, dueDate: d };
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

export function dday(due: string, today: string): string {
  const n = daysBetween(today, due);
  return n === 0 ? "D-DAY" : n > 0 ? `D-${n}` : `D+${-n}`;
}

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
export function shortDate(v: string | null): string {
  if (!v) return "";
  const d = new Date(`${v}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${WEEK[d.getUTCDay()]})`;
}
